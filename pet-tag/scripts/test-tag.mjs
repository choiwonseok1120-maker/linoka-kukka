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
