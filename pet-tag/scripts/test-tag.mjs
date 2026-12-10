// 動作確認用のテストタグ（TEST0000 / 登録コード 0000-0000）を本番に1つだけ用意する。
// すでにある場合は何もしない（登録済みの状態を消さない）。公開時に GitHub Actions から実行。
import { initializeApp, applicationDefault } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';

const projectId = process.argv[2];
initializeApp({ credential: applicationDefault(), projectId });
const db = getFirestore();
const TAG = 'TEST0000';
const CODE = '00000000';
const tag = db.doc(`tags/${TAG}`);
if ((await tag.get()).exists) {
  console.log(`${TAG} はすでにあります`);
} else {
  const b = db.batch();
  b.create(tag, { batch: 'test', createdAt: FieldValue.serverTimestamp() });
  b.set(db.doc(`claims/${CODE}`), { tagId: TAG, batch: 'test', createdAt: FieldValue.serverTimestamp() });
  await b.commit();
  console.log(`${TAG} を作りました`);
}

// 状態の確認（個人情報は出さない：ログは公開されるため）
import { getAuth } from 'firebase-admin/auth';
const owner = await db.doc(`owners/${TAG}`).get();
const prof = await db.doc(`profiles/${TAG}`).get();
const photos = await db.collection('photos').where('tagId', '==', TAG).get();
console.log('owner:', owner.exists, 'profile:', prof.exists, 'photos:', photos.size);
if (owner.exists) {
  const o = owner.data();
  const u = await getAuth().getUser(o.uid).catch(() => null);
  const admin = (await db.doc(`admins/${o.uid}`).get()).exists;
  console.log('owner claimCode ok:', o.claimCode === CODE, 'claimedAt:', o.claimedAt?.toDate?.().toISOString(),
    'providers:', u?.providerData.map((p) => p.providerId).join(','), 'created:', u?.metadata.creationTime, 'isAdmin:', admin);
}
const users = await getAuth().listUsers(100);
console.log('users:', users.users.map((u) => `${u.providerData.map((p) => p.providerId).join('+')}/${u.metadata.creationTime}`).join(' | '));

// 一回だけ：2026-12-10 の動作確認で、プロフィールが保存できないまま残った登録を外す
if (owner.exists && !prof.exists && owner.data().claimedAt?.toMillis() < Date.parse('2026-12-10T07:00:00Z')) {
  await owner.ref.delete();
  console.log('reset: TEST0000 の登録を外しました');
}
