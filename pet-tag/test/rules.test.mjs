// セキュリティルールのテスト（エミュレーター上で実行）
// npm test
import { test, before, after, beforeEach } from 'node:test';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import {
  initializeTestEnvironment, assertFails, assertSucceeds,
} from '@firebase/rules-unit-testing';
import {
  doc, getDoc, setDoc, updateDoc, deleteDoc, collection, getDocs, query, where, limit,
  writeBatch, increment, serverTimestamp, Bytes, getCountFromServer,
} from 'firebase/firestore';

let env;

before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-pettag',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
  });
});
after(async () => { await env.cleanup(); });
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'admins/admin1'), {});
    await setDoc(doc(db, 'config/bootstrap'), { by: 'admin1' });
    await setDoc(doc(db, 'tags/TAG1'), { batch: 'b1' });
    await setDoc(doc(db, 'claims/CODE1'), { tagId: 'TAG1', batch: 'b1' });
    await setDoc(doc(db, 'tags/TAG2'), { batch: 'b1' });
    await setDoc(doc(db, 'claims/CODE2'), { tagId: 'TAG2', batch: 'b1' });
  });
});

const db = (uid) => (uid ? env.authenticatedContext(uid) : env.unauthenticatedContext()).firestore();
const claim = (uid, tagId, code) =>
  setDoc(doc(db(uid), `owners/${tagId}`), { uid, claimCode: code, claimedAt: serverTimestamp() });
const profile = (extra = {}) => ({ name: 'モカ', photos: [], updatedAt: serverTimestamp(), ...extra });
const jpeg = Bytes.fromUint8Array(new Uint8Array([0xff, 0xd8, 0xff, 0xd9]));
const photo = (tagId, extra = {}) => ({ tagId, jpeg, createdAt: serverTimestamp(), ...extra });

test('正しい登録コードで登録できる', async () => {
  await assertSucceeds(claim('alice', 'TAG1', 'CODE1'));
});

test('ログインしていないと登録できない', async () => {
  await assertFails(setDoc(doc(db(null), 'owners/TAG1'), { uid: 'x', claimCode: 'CODE1', claimedAt: serverTimestamp() }));
});

test('間違ったコード・別のタグのコードでは登録できない', async () => {
  await assertFails(claim('alice', 'TAG1', 'WRONG'));
  await assertFails(claim('alice', 'TAG1', 'CODE2'));
});

test('他人になりすまして登録できない', async () => {
  await assertFails(setDoc(doc(db('alice'), 'owners/TAG1'), { uid: 'bob', claimCode: 'CODE1', claimedAt: serverTimestamp() }));
});

test('登録済みのタグは他の人が登録し直せない', async () => {
  await assertSucceeds(claim('alice', 'TAG1', 'CODE1'));
  await assertFails(claim('bob', 'TAG1', 'CODE1'));
});

test('飼い主はプロフィールを作成・更新できる', async () => {
  await claim('alice', 'TAG1', 'CODE1');
  await assertSucceeds(setDoc(doc(db('alice'), 'profiles/TAG1'), profile({ lost: true, phone: '090' })));
  await assertSucceeds(setDoc(doc(db('alice'), 'profiles/TAG1'), profile({ lost: true, lostDate: '2026-12-10' })));
  await assertFails(setDoc(doc(db('alice'), 'profiles/TAG1'), profile({ lost: true, lostDate: 'yesterday' })));
  await assertSucceeds(setDoc(doc(db('alice'), 'profiles/TAG1'), profile({ name: 'モカちゃん' })));
});

test('飼い主以外はプロフィールを書き換えられない', async () => {
  await claim('alice', 'TAG1', 'CODE1');
  await setDoc(doc(db('alice'), 'profiles/TAG1'), profile());
  await assertFails(setDoc(doc(db('bob'), 'profiles/TAG1'), profile({ name: '乗っ取り' })));
  await assertFails(setDoc(doc(db(null), 'profiles/TAG1'), profile()));
  await assertFails(deleteDoc(doc(db('bob'), 'profiles/TAG1')));
});

test('決められていない項目・長すぎる文・写真6枚は保存できない', async () => {
  await claim('alice', 'TAG1', 'CODE1');
  await assertFails(setDoc(doc(db('alice'), 'profiles/TAG1'), profile({ hacker: 1 })));
  await assertFails(setDoc(doc(db('alice'), 'profiles/TAG1'), profile({ letter: 'あ'.repeat(2001) })));
  await assertFails(setDoc(doc(db('alice'), 'profiles/TAG1'), profile({ photos: ['1', '2', '3', '4', '5', '6'] })));
  await assertFails(setDoc(doc(db('alice'), 'profiles/TAG1'), { name: 'x', photos: [], updatedAt: new Date(0) }));
});

test('プロフィールは誰でも1件読めるが一覧は取れない', async () => {
  await claim('alice', 'TAG1', 'CODE1');
  await setDoc(doc(db('alice'), 'profiles/TAG1'), profile());
  await assertSucceeds(getDoc(doc(db(null), 'profiles/TAG1')));
  await assertFails(getDocs(collection(db(null), 'profiles')));
  await assertFails(getDocs(collection(db('bob'), 'profiles')));
});

test('登録コードの一覧・飼い主情報は他人に見えない', async () => {
  await claim('alice', 'TAG1', 'CODE1');
  await assertFails(getDocs(collection(db('bob'), 'claims')));
  await assertFails(getDocs(collection(db(null), 'tags')));
  await assertFails(getDoc(doc(db('bob'), 'owners/TAG1')));
  await assertSucceeds(getDoc(doc(db('alice'), 'owners/TAG1')));
  await assertSucceeds(getDocs(query(collection(db('alice'), 'owners'), where('uid', '==', 'alice'))));
  await assertFails(getDocs(collection(db('alice'), 'owners')));
});

test('タグと登録コードを作れるのは管理者だけ', async () => {
  await assertFails(setDoc(doc(db('alice'), 'tags/NEW'), { batch: 'x' }));
  await assertFails(setDoc(doc(db('alice'), 'claims/NEWCODE'), { tagId: 'TAG1' }));
  await assertSucceeds(setDoc(doc(db('admin1'), 'tags/NEW'), { batch: 'x' }));
  await assertSucceeds(setDoc(doc(db('admin1'), 'claims/NEWCODE'), { tagId: 'NEW' }));
  await assertSucceeds(getDocs(collection(db('admin1'), 'claims')));
});

test('最初の管理者登録は一度だけ（2人目は自分で管理者になれない）', async () => {
  await env.withSecurityRulesDisabled(async (ctx) => {
    await deleteDoc(doc(ctx.firestore(), 'config/bootstrap'));
    await deleteDoc(doc(ctx.firestore(), 'admins/admin1'));
  });
  const o = db('owner');
  const first = writeBatch(o);
  first.set(doc(o, 'admins/owner'), {});
  first.set(doc(o, 'config/bootstrap'), { by: 'owner' });
  await assertSucceeds(first.commit());

  const m = db('mallory');
  const second = writeBatch(m);
  second.set(doc(m, 'admins/mallory'), {});
  await assertFails(second.commit());
  await assertFails(setDoc(doc(db('mallory'), 'admins/mallory'), {}));
});

test('管理者は飼い主を変更・解除できる', async () => {
  await claim('alice', 'TAG1', 'CODE1');
  await assertSucceeds(updateDoc(doc(db('admin1'), 'owners/TAG1'), { uid: 'carol' }));
  await assertFails(updateDoc(doc(db('alice'), 'owners/TAG1'), { uid: 'alice2' }));
});

test('写真：飼い主だけ追加・削除でき、誰でも1件見られる（一覧・書き換え不可）', async () => {
  await claim('alice', 'TAG1', 'CODE1');
  await assertSucceeds(setDoc(doc(db('alice'), 'photos/P1'), photo('TAG1')));
  await assertSucceeds(getDoc(doc(db(null), 'photos/P1')));
  await assertFails(getDocs(collection(db(null), 'photos')));
  await assertFails(setDoc(doc(db('bob'), 'photos/P2'), photo('TAG1')));
  await assertFails(setDoc(doc(db('alice'), 'photos/P3'), photo('TAG2')));
  await assertFails(setDoc(doc(db('alice'), 'photos/P1'), photo('TAG1')));
  await assertFails(setDoc(doc(db('alice'), 'photos/P4'), photo('TAG1', { jpeg: 'not-bytes' })));
  await assertFails(setDoc(doc(db('alice'), 'photos/P5'), photo('TAG1', { extra: 1 })));
  await assertFails(setDoc(doc(db('alice'), 'photos/P6'),
    photo('TAG1', { jpeg: Bytes.fromUint8Array(new Uint8Array(301 * 1024)) })));
  await assertFails(deleteDoc(doc(db('bob'), 'photos/P1')));
  await assertSucceeds(deleteDoc(doc(db('admin1'), 'photos/P1')));
  await assertSucceeds(setDoc(doc(db('alice'), 'photos/P7'), photo('TAG1')));
  await assertSucceeds(deleteDoc(doc(db('alice'), 'photos/P7')));
});

test('発見位置：だれでも送れるが、見られるのは飼い主と管理者だけ', async () => {
  await claim('alice', 'TAG1', 'CODE1');
  const spot = (extra = {}) => ({ tagId: 'TAG1', lat: 35.68, lng: 139.76, acc: 20, at: serverTimestamp(), ...extra });
  await assertSucceeds(setDoc(doc(db(null), 'sightings/S1'), spot({ note: '公園の入口にいます' })));
  await assertFails(setDoc(doc(db(null), 'sightings/S2'), spot({ tagId: 'NOPE' })));
  await assertFails(setDoc(doc(db(null), 'sightings/S3'), spot({ lat: 200 })));
  await assertFails(setDoc(doc(db(null), 'sightings/S4'), spot({ extra: 1 })));
  await assertFails(setDoc(doc(db(null), 'sightings/S5'), spot({ note: 'x'.repeat(301) })));
  await assertFails(setDoc(doc(db(null), 'sightings/S1'), spot()));
  await assertFails(getDoc(doc(db(null), 'sightings/S1')));
  await assertFails(getDoc(doc(db('bob'), 'sightings/S1')));
  await assertSucceeds(getDoc(doc(db('alice'), 'sightings/S1')));
  await assertSucceeds(getDocs(query(collection(db('alice'), 'sightings'), where('tagId', '==', 'TAG1'))));
  await assertFails(getDocs(query(collection(db('bob'), 'sightings'), where('tagId', '==', 'TAG1'))));
  await assertFails(getDocs(collection(db('alice'), 'sightings')));
  await assertSucceeds(getDocs(collection(db('admin1'), 'sightings')));
  await assertFails(deleteDoc(doc(db('bob'), 'sightings/S1')));
  await assertSucceeds(deleteDoc(doc(db('alice'), 'sightings/S1')));
});

test('一覧：迷子中で掲載に同意した子だけ取れる（それ以外の一覧は不可）', async () => {
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'profiles/TAG1'), { name: 'a', photos: [], lost: true, lostPublic: true });
    await setDoc(doc(ctx.firestore(), 'profiles/TAG2'), { name: 'b', photos: [], lost: true, lostPublic: false });
  });
  const q = query(collection(db(null), 'profiles'), where('lost', '==', true), where('lostPublic', '==', true));
  const snap = await assertSucceeds(getDocs(q));
  assert.deepEqual(snap.docs.map((d) => d.id), ['TAG1']);
  await assertFails(getDocs(query(collection(db(null), 'profiles'), where('lost', '==', true))));
  await assertFails(getDocs(collection(db(null), 'profiles')));
});

test('掲載の同意 lostPublic は true/false だけ', async () => {
  await claim('alice', 'TAG1', 'CODE1');
  await assertSucceeds(setDoc(doc(db('alice'), 'profiles/TAG1'), profile({ lost: true, lostPublic: true })));
  await assertFails(setDoc(doc(db('alice'), 'profiles/TAG1'), profile({ lostPublic: 'yes' })));
});

test('住んでいる地域：本人だけ読み書きでき、地域ごとの迷子一覧が取れる', async () => {
  await assertSucceeds(setDoc(doc(db('alice'), 'members/alice'), { region: 'JP-13', updatedAt: serverTimestamp() }));
  await assertSucceeds(setDoc(doc(db('alice'), 'members/alice'), { region: 'JP-13', region2: 'KR-11', updatedAt: serverTimestamp() }));
  await assertSucceeds(getDoc(doc(db('alice'), 'members/alice')));
  await assertFails(getDoc(doc(db('bob'), 'members/alice')));
  await assertFails(setDoc(doc(db('bob'), 'members/alice'), { region: 'JP-13', updatedAt: serverTimestamp() }));
  await assertFails(setDoc(doc(db('alice'), 'members/alice'), { region: 'JP-13', email: 'x', updatedAt: serverTimestamp() }));
  await assertFails(getDocs(collection(db('alice'), 'members')));
  await claim('carol', 'TAG1', 'CODE1');
  await assertSucceeds(setDoc(doc(db('carol'), 'profiles/TAG1'), profile({ lost: true, lostPublic: true, lostRegion: 'JP-13' })));
  const q = query(collection(db('alice'), 'profiles'), where('lost', '==', true), where('lostPublic', '==', true), where('lostRegion', '==', 'JP-13'));
  assert.equal((await assertSucceeds(getDocs(q))).size, 1);
});

test('再会：掲載に同意した「再会できた」子は一覧に出せる', async () => {
  await claim('alice', 'TAG1', 'CODE1');
  await assertSucceeds(setDoc(doc(db('alice'), 'profiles/TAG1'), profile({ lost: false, lostPublic: true, reunited: true, foundAt: serverTimestamp() })));
  const q = query(collection(db(null), 'profiles'), where('reunited', '==', true), where('lostPublic', '==', true));
  assert.equal((await assertSucceeds(getDocs(q))).size, 1);
  await assertFails(getDocs(query(collection(db(null), 'profiles'), where('reunited', '==', true))));
  await assertFails(setDoc(doc(db('alice'), 'profiles/TAG1'), profile({ foundAt: 'today' })));
});

test('プッシュ通知の端末：本人だけ登録・削除でき、他人のものは読めない／公開鍵は管理者だけ設定', async () => {
  const tok = (uid, extra = {}) => ({ uid, region: 'JP-13', lang: 'ja', updatedAt: serverTimestamp(), ...extra });
  await assertSucceeds(setDoc(doc(db('alice'), 'pushTokens/T1'), tok('alice')));
  await assertFails(setDoc(doc(db('bob'), 'pushTokens/T1'), tok('bob')));
  await assertFails(setDoc(doc(db('bob'), 'pushTokens/T2'), tok('alice')));
  await assertFails(getDoc(doc(db('bob'), 'pushTokens/T1')));
  await assertFails(getDocs(collection(db('alice'), 'pushTokens')));
  await assertSucceeds(deleteDoc(doc(db('alice'), 'pushTokens/T1')));
  await assertFails(setDoc(doc(db('alice'), 'config/push'), { vapidKey: 'x' }));
  await assertSucceeds(setDoc(doc(db('admin1'), 'config/push'), { vapidKey: 'x' }));
  await assertSucceeds(getDoc(doc(db(null), 'config/push')));
  await assertFails(setDoc(doc(db('alice'), 'config/maps'), { key: 'x' }));
  await assertSucceeds(setDoc(doc(db('admin1'), 'config/maps'), { key: 'AIza' }));
  await assertFails(setDoc(doc(db('admin1'), 'config/maps'), { key: 'AIza', other: 1 }));
  await assertSucceeds(getDoc(doc(db(null), 'config/maps')));
});

test('ミッション：本人だけ読み書きでき、ポイントは実際にしたことの分だけ（同じ保存の繰り返しでは増えない）', async () => {
  const m = (points, extra = {}) => ({ points, streak: 1, lastCheck: '2026-12-10', updatedAt: serverTimestamp(), ...extra });
  await assertSucceeds(setDoc(doc(db('alice'), 'missions/alice'), m(10)));
  await assertSucceeds(setDoc(doc(db('alice'), 'missions/alice'), m(30, { shareDay: '2026-12-10' })));
  // 같은 날 그대로 +30 다시：불가（예전 구멍）
  await assertFails(setDoc(doc(db('alice'), 'missions/alice'), m(60, { shareDay: '2026-12-10' })));
  await assertFails(setDoc(doc(db('alice'), 'missions/alice'), m(40, { shareDay: '2026-12-10' })));
  // 다음 날 출석：+10 만. 미래 날짜・되돌린 날짜：불가
  await assertFails(setDoc(doc(db('alice'), 'missions/alice'), m(40, { shareDay: '2026-12-10', lastCheck: '2099-01-01', streak: 2 })));
  await assertFails(setDoc(doc(db('alice'), 'missions/alice'), m(40, { shareDay: '2026-12-10', lastCheck: '2026-12-01', streak: 2 })));
  await assertSucceeds(setDoc(doc(db('alice'), 'missions/alice'), m(40, { shareDay: '2026-12-10', lastCheck: '2026-12-11', streak: 2 })));
  // 출석 없이 연속 일수만 올리기：불가
  await assertFails(setDoc(doc(db('alice'), 'missions/alice'), m(40, { shareDay: '2026-12-10', lastCheck: '2026-12-11', streak: 9 })));
  await assertFails(setDoc(doc(db('alice'), 'missions/alice'), m(100)));
  await assertFails(setDoc(doc(db('alice'), 'missions/alice'), m(-5)));
  await assertFails(setDoc(doc(db('alice'), 'missions/alice'), m(40, { coupon: 'x' })));
  await assertFails(setDoc(doc(db('bob'), 'missions/alice'), m(10)));
  await assertFails(getDoc(doc(db('bob'), 'missions/alice')));
  await assertSucceeds(getDoc(doc(db('alice'), 'missions/alice')));
  await assertFails(setDoc(doc(db('bob'), 'missions/bob'), m(31)));
});

test('フード寄付：10日完走か100P寄付と同じ batch でだけ +1、ほかは不可', async () => {
  const c = db('carol');
  const m = (extra = {}) => ({ points: 150, streak: 9, lastCheck: '2026-12-09', updatedAt: serverTimestamp(), ...extra });
  await env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), 'missions/carol'), { points: 150, streak: 9, lastCheck: '2026-12-09', updatedAt: new Date() }));
  // 사료만 혼자 늘리기：불가
  await assertFails(setDoc(doc(c, 'stats/food'), { meals: 1 }));
  // 10일 완주와 함께：열 끼（+10）만 가능
  let b = writeBatch(c);
  b.set(doc(c, 'missions/carol'), m({ points: 160, streak: 10, lastCheck: '2026-12-10', laps: 1 }));
  b.set(doc(c, 'stats/food'), { meals: increment(1) }, { merge: true });
  await assertFails(b.commit());
  b = writeBatch(c);
  b.set(doc(c, 'missions/carol'), m({ points: 160, streak: 10, lastCheck: '2026-12-10', laps: 1 }));
  b.set(doc(c, 'stats/food'), { meals: increment(10) }, { merge: true });
  b.set(doc(c, 'donors/c1'), { pet: 'ポチ', at: serverTimestamp(), n: 10 });
  await assertSucceeds(b.commit());
  // 완주가 아닌 날 laps 만 올리기：불가
  await assertFails(setDoc(doc(c, 'missions/carol'), m({ points: 160, streak: 10, lastCheck: '2026-12-10', laps: 2 })));
  // 100P 기부와 함께：사료 열 끼（+10）만 가능（포인트가 정확히 100 줄어야）
  b = writeBatch(c);
  b.set(doc(c, 'missions/carol'), m({ points: 60, streak: 10, lastCheck: '2026-12-10', laps: 1, gave: 1 }));
  b.set(doc(c, 'stats/food'), { meals: increment(1) }, { merge: true });
  await assertFails(b.commit());
  // 기부자 명단은 언제나 열 끼（n: 10）. n 없이（예전처럼 「한 끼」）는 안 됨
  b = writeBatch(c);
  b.set(doc(c, 'missions/carol'), m({ points: 60, streak: 10, lastCheck: '2026-12-10', laps: 1, gave: 1 }));
  b.set(doc(c, 'stats/food'), { meals: increment(10) }, { merge: true });
  b.set(doc(c, 'donors/c2'), { pet: 'ポチ', at: serverTimestamp() });
  await assertFails(b.commit());
  b = writeBatch(c);
  b.set(doc(c, 'missions/carol'), m({ points: 60, streak: 10, lastCheck: '2026-12-10', laps: 1, gave: 1 }));
  b.set(doc(c, 'stats/food'), { meals: increment(10) }, { merge: true });
  b.set(doc(c, 'donors/c2'), { pet: 'ポチ', at: serverTimestamp(), n: 10 });
  await assertSucceeds(b.commit());
  await assertFails(setDoc(doc(c, 'missions/carol'), m({ points: 60, streak: 10, lastCheck: '2026-12-10', laps: 1, gave: 2 })));
  await assertFails(setDoc(doc(c, 'stats/food'), { meals: 99 }));
  await assertSucceeds(getDoc(doc(db(null), 'stats/food')));
});

test('クイズ分布：missions の qn/qok・レベル点数 qx が増えた分だけ stats/quiz の g（10点で1Lv）を動かせる。1日5問まちがえると10点下がる', async () => {
  const c = db('dave');
  const m = (extra = {}) => ({ points: 0, streak: 1, lastCheck: '2026-12-10', quizDay: '2026-12-18', qv: 2, updatedAt: serverTimestamp(), ...extra });
  await env.withSecurityRulesDisabled((x) => setDoc(doc(x.firestore(), 'missions/dave'), { points: 0, streak: 1, lastCheck: '2026-12-10' }));
  const go = (mm, st) => { const b = writeBatch(c); b.set(doc(c, 'missions/dave'), mm); if (st) b.set(doc(c, 'stats/quiz'), st, { merge: true }); return b.commit(); };
  // 1回目（新しく参加）：users・u2 +1、5問正解・1問まちがい → 5点、0番の箱
  await assertFails(go(m({ points: 10, qn: 6, qok: 5, qx: 5, qw: 1 }), { users: increment(1), n: increment(6), ok: increment(5), g: { 0: increment(1) } }));
  await assertSucceeds(go(m({ points: 10, quizRound: 1, qn: 6, qok: 5, qx: 5, qw: 1 }), { users: increment(1), u2: increment(1), n: increment(6), ok: increment(5), g: { 0: increment(1) } }));
  // 2回目：全問正解 → 11点 → 1番の箱へ
  await assertSucceeds(go(m({ points: 27, quizRound: 2, qn: 12, qok: 11, qx: 11, qw: 1 }), { n: increment(6), ok: increment(6), g: { 0: increment(-1), 1: increment(1) } }));
  // 3回目：全問まちがい → きょうのまちがい 7（5を超えた）→ 10点下がる。下げずに保存・6点だけ下げるのは不可
  await assertFails(go(m({ points: 20, qn: 18, qok: 11, qx: 11, qw: 7 }), { n: increment(6), ok: increment(0) }));
  await assertFails(go(m({ points: 20, qn: 18, qok: 11, qx: 5, qw: 7 }), { n: increment(6), ok: increment(0), g: { 1: increment(-1), 0: increment(1) } }));
  // 箱が変わるのに g を送らない：不可
  await assertFails(go(m({ points: 20, qn: 18, qok: 11, qx: 1, qw: 7 }), { n: increment(6), ok: increment(0) }));
  await assertSucceeds(go(m({ points: 27, quizRound: 3, qn: 18, qok: 11, qx: 1, qw: 7 }), { n: increment(6), ok: increment(0), g: { 1: increment(-1), 0: increment(1) } }));
  // 次の日：まちがいは0から。5問まちがい → 0点（0より下には行かない）。箱が同じなら空の g は不可・g なしなら可
  await assertFails(go(m({ points: 20, quizDay: '2026-12-19', qn: 24, qok: 12, qx: 0, qw: 5 }), { n: increment(6), ok: increment(1), g: {} }));
  await assertFails(go(m({ points: 20, quizDay: '2026-12-19', qn: 24, qok: 12, qx: 0, qw: 12 }), { n: increment(6), ok: increment(1) }));
  await assertSucceeds(go(m({ points: 29, quizRound: 1, quizDay: '2026-12-19', qn: 24, qok: 12, qx: 0, qw: 5 }), { n: increment(6), ok: increment(1) }));
  // 古い表 h は動かせない
  await assertFails(go(m({ points: 20, quizDay: '2026-12-19', qn: 30, qok: 18, qx: 6, qw: 5 }), { n: increment(6), ok: increment(6), h: { 3: increment(1) } }));
  // クイズ以外の保存（出席など）では点数は変えられない
  await assertFails(setDoc(doc(c, 'missions/dave'), m({ points: 20, quizDay: '2026-12-19', qn: 24, qok: 12, qx: 40, qw: 5 })));
  await assertFails(setDoc(doc(c, 'missions/dave'), m({ points: 30, quizRound: 1, quizDay: '2026-12-19', qn: 24, qok: 12, qx: 0, qw: 5 })));
  await assertSucceeds(setDoc(doc(c, 'missions/dave'), m({ points: 29, quizRound: 1, quizDay: '2026-12-19', qn: 24, qok: 12, qx: 0, qw: 5 })));
  // 4번째 세트（하루 3세트 넘게）：불가
  await assertFails(go(m({ points: 29, quizRound: 4, quizDay: '2026-12-19', qn: 30, qok: 12, qx: 0, qw: 11 }), { n: increment(6), ok: increment(0) }));
  // 箱を動かさずに人数だけ増やす：不可
  await assertFails(go(m({ points: 30, quizDay: '2026-12-19', qn: 30, qok: 18, qx: 6, qw: 5 }), { u2: increment(1), n: increment(6), ok: increment(6) }));
  // 7問以上いっぺんに・正解数が解いた数より多く増える：不可
  await assertFails(setDoc(doc(c, 'missions/dave'), m({ points: 30, quizDay: '2026-12-19', qn: 31, qok: 12, qx: 0, qw: 12 })));
  await assertFails(setDoc(doc(c, 'missions/dave'), m({ points: 30, quizDay: '2026-12-19', qn: 25, qok: 14, qx: 2, qw: 5 })));
  // stats だけ：不可
  await assertFails(setDoc(doc(c, 'stats/quiz'), { users: 9, n: 99, ok: 99, g: {} }));
  await assertSucceeds(getDoc(doc(db(null), 'stats/quiz')));
  // 以前からの人（qx・qv なし、古い表 h にいる）：正解数 qok から始まり、新しい表 g には +1 だけ（30 → 36 点、3番の箱）
  const e = db('erin');
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'missions/erin'), { points: 0, streak: 1, quizDay: '2026-12-17', qn: 40, qok: 30 });
    await setDoc(doc(ctx.firestore(), 'stats/quiz'), { h: { 5: 1 } }, { merge: true });
  });
  const b = writeBatch(e);
  b.set(doc(e, 'missions/erin'), { points: 17, streak: 1, quizDay: '2026-12-18', quizRound: 1, qn: 46, qok: 36, qx: 36, qw: 0, qv: 2, updatedAt: serverTimestamp() });
  b.set(doc(e, 'stats/quiz'), { u2: increment(1), n: increment(6), ok: increment(6), g: { 3: increment(1) } }, { merge: true });
  await assertSucceeds(b.commit());
});

test('寄付者名簿：フード +10 と同じ batch でだけ、ペットの名前で', async () => {
  const c = db('erin');
  await env.withSecurityRulesDisabled((x) => setDoc(doc(x.firestore(), 'missions/erin'), { points: 150, streak: 1, lastCheck: '2026-12-09', updatedAt: new Date() }));
  const m = { points: 50, streak: 1, lastCheck: '2026-12-09', gave: 1, updatedAt: serverTimestamp() };
  await assertFails(setDoc(doc(c, 'donors/x1'), { pet: 'ポチ', at: serverTimestamp() }));
  let b = writeBatch(c);
  b.set(doc(c, 'missions/erin'), m);
  b.set(doc(c, 'stats/food'), { meals: increment(10) }, { merge: true });
  b.set(doc(c, 'donors/x2'), { pet: 'ポチ', at: serverTimestamp(), n: 10 });
  await assertSucceeds(b.commit());
  await assertFails(setDoc(doc(c, 'donors/x3'), { pet: 'ポチ', at: serverTimestamp(), email: 'a@b.c' }));
  // 기부 없이 열 끼라고 적기：불가
  await assertFails(setDoc(doc(c, 'donors/x4'), { pet: 'ポチ', at: serverTimestamp(), n: 10 }));
  await assertSucceeds(getDocs(query(collection(db(null), 'donors'), limit(5))));
});

test('迷子：最後に見た場所 lostPlace は100文字まで', async () => {
  await claim('alice', 'TAG1', 'CODE1');
  await assertSucceeds(setDoc(doc(db('alice'), 'profiles/TAG1'), profile({ lost: true, lostPlace: '代々木公園の入口' })));
  await assertFails(setDoc(doc(db('alice'), 'profiles/TAG1'), profile({ lostPlace: 'x'.repeat(101) })));
});

test('クイズ：だれでも1問読めるが、作成・編集・一覧は管理者だけ', async () => {
  const tri = (s) => ({ ja: s, ko: s, en: s });
  const q = (extra = {}) => ({ lv: 2, emoji: '🐶', q: tri('Q'), o: [tri('A'), tri('B'), tri('C')], a: [0, 1], w: tri('W'), on: true, updatedAt: serverTimestamp(), ...extra });
  await assertSucceeds(setDoc(doc(db('admin1'), 'quiz/q0001'), q()));
  await assertFails(setDoc(doc(db('alice'), 'quiz/q0002'), q()));
  await assertSucceeds(getDoc(doc(db(null), 'quiz/q0001')));
  await assertFails(getDocs(collection(db('alice'), 'quiz')));
  await assertSucceeds(getDocs(collection(db('admin1'), 'quiz')));
  await assertFails(setDoc(doc(db('admin1'), 'quiz/q0003'), q({ lv: 5 })));
  await assertFails(setDoc(doc(db('admin1'), 'quiz/q0003'), q({ a: [0, 1, 2] })));
  await assertFails(setDoc(doc(db('admin1'), 'quiz/q0003'), q({ o: [tri('A')], a: [] })));
  await assertFails(setDoc(doc(db('admin1'), 'quiz/q0003'), q({ hack: 1 })));
  await assertSucceeds(setDoc(doc(db('admin1'), 'config/quiz'), { count: 1, seed: 1 }));
  await assertFails(setDoc(doc(db('alice'), 'config/quiz'), { count: 99 }));
  await assertSucceeds(getDoc(doc(db(null), 'config/quiz')));
  const img = { jpeg: Bytes.fromUint8Array(new Uint8Array(100)), createdAt: serverTimestamp() };
  await assertFails(setDoc(doc(db('alice'), 'quizImages/i1'), img));
  await assertSucceeds(setDoc(doc(db('admin1'), 'quizImages/i1'), img));
  await assertSucceeds(getDoc(doc(db(null), 'quizImages/i1')));
});

test('ミッション：クイズの点数と○×を保存できる', async () => {
  const m = { points: 0, streak: 0, quizDay: '2026-12-10', quizScore: 6, quizMarks: 'OOOOOO', updatedAt: serverTimestamp() };
  await assertSucceeds(setDoc(doc(db('alice'), 'missions/alice'), m));
  await assertFails(setDoc(doc(db('alice'), 'missions/alice'), { ...m, quizMarks: 'O'.repeat(11) }));
  await assertSucceeds(setDoc(doc(db('alice'), 'missions/alice'), { ...m, quizRound: 2 }));
  await assertFails(setDoc(doc(db('alice'), 'missions/alice'), { ...m, quizRound: 6 }));
});

test('함께 가요：業者も含めてすぐ公開（承認なし）・1日5か所まで。本人と管理者だけ直せる', async () => {
  const pl = (extra = {}) => ({ kind: 'offleash', name: '駒沢ドッグラン', region: 'JP-13', uid: 'u1', status: 'live', createdAt: serverTimestamp(), updatedAt: serverTimestamp(), ...extra });
  // 등록은 하루 횟수（placeQuota）와 같은 번에
  const n = {};
  const add = (uid, id, data) => {
    const f = db(uid);
    const b = writeBatch(f);
    b.set(doc(f, `placeQuota/${uid}`), { n: (n[uid] || 0) + 1, at: serverTimestamp() });
    b.set(doc(f, `places/${id}`), data);
    return b.commit().then(() => { n[uid] = (n[uid] || 0) + 1; });
  };
  await assertFails(setDoc(doc(db(null), 'places/p1'), pl()));
  await assertFails(add('u2', 'p1', pl())); // 他人の uid
  await assertFails(setDoc(doc(db('u1'), 'places/p1'), pl())); // 횟수 기록 없이
  await assertSucceeds(add('u1', 'p1', pl({ lat: 35.6, lng: 139.6, url: 'https://example.com' })));
  await assertFails(add('u1', 'p2', pl({ url: 'javascript:alert(1)' })));
  await assertFails(add('u1', 'p2', pl({ kind: 'biz', biz: 'funeral', status: 'pending' }))); // 확인 대기는 이제 없음
  await assertFails(add('u1', 'p2', pl({ src: 'osm' }))); // 出典「OpenStreetMap」は運営だけ
  await assertSucceeds(add('u1', 'p2', pl({ kind: 'biz', biz: 'funeral' })));
  // 동물취급업 번호：적고 싶은 업체만（확인 표시는 없음）
  await assertFails(add('u1', 'p4', pl({ kind: 'biz', biz: 'hotel', regNo: '東京都 第123456号', regOk: true })));
  await assertSucceeds(add('u1', 'p4', pl({ kind: 'biz', biz: 'hotel', regNo: '東京都 第123456号' })));
  await assertFails(add('u1', 'p3', pl({ kind: 'event', start: '12/10' })));
  await assertSucceeds(add('u1', 'p3', pl({ kind: 'event', start: '2026-12-20', end: '2026-12-21' })));
  // 하루 5곳까지（p1・p2・p4・p3 다음 p5 가 5번째）
  await assertSucceeds(add('u1', 'p5', pl()));
  await assertFails(add('u1', 'p6', pl()));
  // 횟수를 건너뛰거나 되돌릴 수 없음
  await assertFails(setDoc(doc(db('u1'), 'placeQuota/u1'), { n: 1, at: serverTimestamp() }));
  await assertFails(setDoc(doc(db('u2'), 'placeQuota/u1'), { n: 1, at: serverTimestamp() }));
  // 一覧：公開中はだれでも
  await assertSucceeds(getDocs(query(collection(db(null), 'places'), where('status', '==', 'live'))));
  await assertFails(getDocs(collection(db('u2'), 'places')));
  await assertSucceeds(getDoc(doc(db('u2'), 'places/p2')));
  await assertSucceeds(getDocs(query(collection(db('u1'), 'places'), where('uid', '==', 'u1'))));
  await assertSucceeds(getDocs(collection(db('admin1'), 'places')));
  // 他人は直せない・管理者は隠せる・隠されたものは本人が戻せない
  await assertSucceeds(updateDoc(doc(db('u1'), 'places/p2'), { name: '新しい名前', updatedAt: serverTimestamp() }));
  await assertFails(updateDoc(doc(db('u1'), 'places/p2'), { regOk: true, updatedAt: serverTimestamp() }));
  await assertFails(updateDoc(doc(db('u2'), 'places/p1'), { name: 'x', updatedAt: serverTimestamp() }));
  await assertSucceeds(updateDoc(doc(db('admin1'), 'places/p1'), { status: 'hidden', updatedAt: serverTimestamp() }));
  await assertFails(updateDoc(doc(db('u1'), 'places/p1'), { status: 'live', updatedAt: serverTimestamp() }));
  await assertFails(getDoc(doc(db('u2'), 'places/p1')));
  await assertFails(deleteDoc(doc(db('u2'), 'places/p3')));
  await assertSucceeds(deleteDoc(doc(db('u1'), 'places/p3')));
});

test('후기：누구나 읽고、본인만 한 곳에 하나（별점 1〜5・사진 3장까지）', async () => {
  const rv = (extra = {}) => ({ place: 'o-n123', uid: 'u1', stars: 4, text: '広くてきれい', tags: ['big'], photos: [], at: serverTimestamp(), ...extra });
  await assertFails(setDoc(doc(db(null), 'reviews/o-n123__u1'), rv()));
  await assertFails(setDoc(doc(db('u2'), 'reviews/o-n123__u1'), rv())); // 남의 이름으로
  await assertFails(setDoc(doc(db('u1'), 'reviews/o-n999__u1'), rv())); // 열쇠와 장소가 다름
  await assertSucceeds(setDoc(doc(db('u1'), 'reviews/d-tk001__u1'), rv({ place: 'd-tk001' }))); // 운영팀 조사 장소
  await assertFails(setDoc(doc(db('u1'), 'reviews/d-x1__u1'), rv({ place: 'd-x1' })));
  await assertFails(setDoc(doc(db('u1'), 'reviews/x-1__u1'), rv({ place: 'x-1' })));
  await assertFails(setDoc(doc(db('u1'), 'reviews/o-n123__u1'), rv({ stars: 6 })));
  await assertFails(setDoc(doc(db('u1'), 'reviews/o-n123__u1'), rv({ photos: ['a', 'b', 'c', 'd'] })));
  await assertFails(setDoc(doc(db('u1'), 'reviews/o-n123__u1'), rv({ text: 'あ'.repeat(301) })));
  await assertSucceeds(setDoc(doc(db('u1'), 'reviews/o-n123__u1'), rv()));
  await assertSucceeds(setDoc(doc(db('u1'), 'reviews/o-n123__u1'), rv({ stars: 5 }))); // 고치기
  await assertSucceeds(setDoc(doc(db('u2'), 'reviews/p-abc__u2'), rv({ place: 'p-abc', uid: 'u2' })));
  await assertSucceeds(getDocs(query(collection(db(null), 'reviews'), where('place', '==', 'o-n123'))));
  await assertFails(deleteDoc(doc(db('u2'), 'reviews/o-n123__u1')));
  await assertSucceeds(deleteDoc(doc(db('admin1'), 'reviews/p-abc__u2')));
  await assertSucceeds(deleteDoc(doc(db('u1'), 'reviews/o-n123__u1')));
  // 사진
  const ph = { uid: 'u1', jpeg, createdAt: serverTimestamp() };
  await assertFails(setDoc(doc(db(null), 'reviewPhotos/r1'), ph));
  await assertFails(setDoc(doc(db('u2'), 'reviewPhotos/r1'), ph));
  await assertSucceeds(setDoc(doc(db('u1'), 'reviewPhotos/r1'), ph));
  await assertSucceeds(getDoc(doc(db(null), 'reviewPhotos/r1')));
  await assertFails(getDocs(collection(db('u1'), 'reviewPhotos')));
  await assertFails(deleteDoc(doc(db('u2'), 'reviewPhotos/r1')));
  await assertSucceeds(deleteDoc(doc(db('u1'), 'reviewPhotos/r1')));
});

test('신고：한 사람이 한 곳에 한 번、관리자만 목록을 본다. 신고 수는 같은 번에 1씩만', async () => {
  const rp = (uid, extra = {}) => ({ place: 'o-n123', uid, reason: 'closed', name: 'ABC動物病院', at: serverTimestamp(), ...extra });
  const report = async (uid, n, extra) => {
    const f = db(uid);
    const b = writeBatch(f);
    b.set(doc(f, `reports/o-n123__${uid}`), rp(uid, extra));
    b.set(doc(f, 'flags/o-n123'), { n, at: serverTimestamp() });
    return b.commit();
  };
  await assertFails(report('u1', 5)); // 한 번에 5
  await assertFails(report('u1', 1, { reason: 'hate' }));
  await assertFails(setDoc(doc(db('u1'), 'flags/o-n123'), { n: 1, at: serverTimestamp() })); // 신고 없이
  await assertSucceeds(report('u1', 1));
  await assertFails(report('u1', 2)); // 같은 사람이 또
  await assertFails(setDoc(doc(db('u1'), 'flags/o-n123'), { n: 2, at: serverTimestamp() }));
  await assertSucceeds(report('u2', 2));
  await assertSucceeds(report('u3', 3));
  await assertSucceeds(getDocs(query(collection(db(null), 'flags'), where('n', '>=', 3))));
  await assertFails(getDocs(collection(db('u1'), 'reports')));
  await assertSucceeds(getDocs(collection(db('admin1'), 'reports')));
  await assertSucceeds(deleteDoc(doc(db('admin1'), 'reports/o-n123__u1')));
  await assertSucceeds(deleteDoc(doc(db('admin1'), 'flags/o-n123')));
});

test('使用量：管理者だけ数を数えて保存・閲覧できる（他の人は不可・余計な項目は不可）', async () => {
  const u = (extra = {}) => ({ pets: 1, members: 2, photos: 3, places: 4, sightings: 0, mb: 0.6, at: serverTimestamp(), ...extra });
  await assertSucceeds(getCountFromServer(collection(db('admin1'), 'profiles')));
  await assertSucceeds(getCountFromServer(collection(db('admin1'), 'photos')));
  await assertSucceeds(getCountFromServer(collection(db('admin1'), 'members')));
  await assertFails(getCountFromServer(collection(db('bob'), 'photos')));
  await assertSucceeds(setDoc(doc(db('admin1'), 'usage/2026-12-11'), u()));
  await assertSucceeds(getDocs(collection(db('admin1'), 'usage')));
  await assertFails(getDocs(collection(db('bob'), 'usage')));
  await assertFails(setDoc(doc(db('bob'), 'usage/2026-12-11'), u()));
  await assertFails(setDoc(doc(db('admin1'), 'usage/2026-12-12'), u({ email: 'x' })));
  await assertSucceeds(setDoc(doc(db('admin1'), 'usage/2026-12-13'), u({ users: 5, tags: 9 })));
});

test('会員数：本人が「来た日」だけ書ける・数えるのは管理者だけ', async () => {
  const v = (extra = {}) => ({ day: '2026-12-11', at: serverTimestamp(), first: serverTimestamp(), ...extra });
  await assertSucceeds(setDoc(doc(db('u1'), 'users/u1'), v()));
  await assertFails(setDoc(doc(db('u1'), 'users/u2'), v()));
  await assertFails(setDoc(doc(db('u2'), 'users/u2'), v({ email: 'x@example.com' })));
  await assertFails(getDocs(collection(db('u1'), 'users')));
  await assertSucceeds(getCountFromServer(collection(db('admin1'), 'users')));
  await assertSucceeds(getCountFromServer(collection(db('admin1'), 'tags')));
  await assertSucceeds(getCountFromServer(collection(db('admin1'), 'owners')));
});

test('미아 게시글：공유 수는 누구나 1씩, 댓글 수는 댓글과 같은 번에만 ±1, 지우기는 쓴 사람・보호자', async () => {
  await env.withSecurityRulesDisabled(async (ctx) => {
    const a = ctx.firestore();
    await setDoc(doc(a, 'owners/TAG1'), { uid: 'alice', claimCode: 'CODE1', claimedAt: new Date() });
    await setDoc(doc(a, 'profiles/TAG1'), { name: 'モカ', lost: true, lostPublic: true });
    await setDoc(doc(a, 'profiles/TAG2'), { name: 'ハナ', lost: false });
  });
  const bz = (u, t, v) => setDoc(doc(db(u), `buzz/${t}`), { ...v, at: serverTimestamp() }, { merge: true });
  // 공유：로그인 없이도 1씩
  await assertSucceeds(bz(null, 'TAG1', { s: increment(1) }));
  await assertSucceeds(bz(null, 'TAG1', { s: increment(1) }));
  await assertFails(bz(null, 'TAG1', { s: increment(2) }));
  await assertFails(bz(null, 'TAG1', { c: increment(1) }));
  await assertFails(bz(null, 'TAG2', { s: increment(1) })); // 미아가 아닌 아이
  const post = (u, id, t = 'TAG1', extra = {}) => {
    const d = db(u);
    const b = writeBatch(d);
    b.set(doc(d, `cheers/${id}`), { tag: t, uid: u, text: '駅で見ました', at: serverTimestamp(), ...extra });
    b.set(doc(d, `buzz/${t}`), { c: increment(1), last: id, at: serverTimestamp() }, { merge: true });
    return b.commit();
  };
  await assertFails(post(null, 'x0'));
  await assertSucceeds(post('bob', 'c1'));
  await assertSucceeds(post('carol', 'c2', 'TAG1', { photo: 'p1', text: '' }));
  await assertFails(post('bob', 'c3', 'TAG2'));
  await assertFails(post('bob', 'c4', 'TAG1', { k: 'other' }));
  await assertFails(post('bob', 'c5', 'TAG1', { text: '' }));
  // 댓글 없이 숫자만 올리기는 안 된다
  await assertFails(bz('bob', 'TAG1', { c: increment(1), last: 'c9' }));
  // 댓글만 쓰고 숫자를 안 올리면 안 된다
  await assertFails(setDoc(doc(db('bob'), 'cheers/c6'), { tag: 'TAG1', uid: 'bob', k: 'cheer', text: 'a', at: serverTimestamp() }));
  let b0;
  await env.withSecurityRulesDisabled(async (ctx) => { b0 = (await getDoc(doc(ctx.firestore(), 'buzz/TAG1'))).data(); });
  assert.equal(b0.c, 2);
  assert.equal(b0.s, 2);
  const del = (u, id) => {
    const d = db(u);
    const b = writeBatch(d);
    b.delete(doc(d, `cheers/${id}`));
    b.set(doc(d, 'buzz/TAG1'), { c: increment(-1), del: id, at: serverTimestamp() }, { merge: true });
    return b.commit();
  };
  await assertFails(del('dave', 'c1')); // 남의 댓글
  await assertFails(deleteDoc(doc(db('bob'), 'cheers/c1'))); // 숫자를 안 줄이면 안 된다
  await assertSucceeds(del('bob', 'c1')); // 쓴 사람
  await assertSucceeds(del('alice', 'c2')); // 보호자
  await assertSucceeds(getDocs(query(collection(db(null), 'cheers'), where('tag', '==', 'TAG1'))));
  // 사진
  const ph = (u, extra = {}) => setDoc(doc(db(u), `cheerPhotos/p-${u}`), { uid: u, tag: 'TAG1', jpeg, createdAt: serverTimestamp(), ...extra });
  await assertFails(ph(null));
  await assertSucceeds(ph('bob'));
  await assertFails(ph('carol', { uid: 'bob' }));
  await assertSucceeds(getDoc(doc(db(null), 'cheerPhotos/p-bob')));
  await assertFails(deleteDoc(doc(db('dave'), 'cheerPhotos/p-bob')));
  await assertSucceeds(deleteDoc(doc(db('alice'), 'cheerPhotos/p-bob')));
});

// 迷子札なしの「探している子」の登録（すでにいなくなった子を探すため）
const lostReport = (uid, id, n = 1) => {
  const d = db(uid); // batch と doc は同じインスタンスで
  const b = writeBatch(d);
  b.set(doc(d, `owners/${id}`), { uid, kind: 'lost', claimedAt: serverTimestamp() });
  b.set(doc(d, `lostQuota/${uid}`), { n, at: serverTimestamp() });
  return b.commit();
};

test('迷子札なし：ログインした人は L 番号で登録でき、そのあとプロフィール・迷子モードを書ける', async () => {
  await assertSucceeds(lostReport('alice', 'LABCDEFGH2'));
  await assertSucceeds(setDoc(doc(db('alice'), 'profiles/LABCDEFGH2'), profile({ lost: true, lostPublic: true, lostDate: '2026-12-10', lostLat: 35.71, lostLng: 139.79 })));
  await assertFails(setDoc(doc(db('bob'), 'profiles/LABCDEFGH2'), profile()));
  const snap = await getDocs(query(collection(db(null), 'profiles'), where('lost', '==', true), where('lostPublic', '==', true)));
  assert.equal(snap.size, 1);
});

test('迷子札なし：回数の記録なし・番号の形が違う・他人の名義・ログインなしでは登録できない', async () => {
  await assertFails(setDoc(doc(db('alice'), 'owners/LABCDEFGH2'), { uid: 'alice', kind: 'lost', claimedAt: serverTimestamp() }));
  await assertFails(lostReport('alice', 'TAG3'));
  await assertFails(lostReport('alice', 'LABCDEFGH0')); // 0 は使わない文字
  await assertFails(lostReport('alice', 'LABCDEFGH23'));
  const da = db('alice');
  const b = writeBatch(da);
  b.set(doc(da, 'owners/LABCDEFGH2'), { uid: 'bob', kind: 'lost', claimedAt: serverTimestamp() });
  b.set(doc(da, 'lostQuota/alice'), { n: 1, at: serverTimestamp() });
  await assertFails(b.commit());
  await assertFails(setDoc(doc(db(null), 'owners/LABCDEFGH2'), { uid: 'x', kind: 'lost', claimedAt: serverTimestamp() }));
});

test('迷子札なし：発行済みのタグ番号・登録済みの番号は取れない', async () => {
  await env.withSecurityRulesDisabled(async (ctx) => { await setDoc(doc(ctx.firestore(), 'tags/LTAGTAGTA2'), { batch: 'b1' }); });
  await assertFails(lostReport('alice', 'LTAGTAGTA2'));
  await assertSucceeds(lostReport('alice', 'LABCDEFGH2'));
  await assertFails(lostReport('bob', 'LABCDEFGH2'));
});

test('迷子札なし：1日3件まで', async () => {
  await assertSucceeds(lostReport('alice', 'LAAAAAAAA2', 1));
  await assertSucceeds(lostReport('alice', 'LAAAAAAAA3', 2));
  await assertSucceeds(lostReport('alice', 'LAAAAAAAA4', 3));
  await assertFails(lostReport('alice', 'LAAAAAAAA5', 4));
  await assertFails(lostReport('alice', 'LAAAAAAAA6', 1)); // 数え直しはできない
  await assertFails(getDoc(doc(db('bob'), 'lostQuota/alice')));
});

test('プッシュ通知の「近所」：約500m区画の数字だけ保存でき、片方だけ・文字は不可。送った記録 alerts はだれも読み書きできない', async () => {
  const tok = (extra = {}) => ({ uid: 'alice', region: 'JP-13', lang: 'ja', updatedAt: serverTimestamp(), ...extra });
  await assertSucceeds(setDoc(doc(db('alice'), 'pushTokens/T1'), tok({ cellLat: 35.7125, cellLng: 139.7975 })));
  await assertFails(setDoc(doc(db('alice'), 'pushTokens/T2'), tok({ cellLat: 35.7125 })));
  await assertFails(setDoc(doc(db('alice'), 'pushTokens/T3'), tok({ cellLat: '35.7', cellLng: '139.7' })));
  await assertFails(setDoc(doc(db('alice'), 'pushTokens/T4'), tok({ cellLat: 135, cellLng: 139.7 })));
  await assertFails(setDoc(doc(db('alice'), 'alerts/TAG1'), { stage: 0 }));
  await assertFails(getDoc(doc(db('alice'), 'alerts/TAG1')));
});

test('미아 알림 신고：로그인한 사람이 미아 중인 아이에 한 번만, 보호자 본인은 불가, 다른 사람 것은 못 봄', async () => {
  await claim('alice', 'TAG1', 'CODE1');
  await setDoc(doc(db('alice'), 'profiles/TAG1'), profile({ lost: true, lostPublic: true }));
  const rep = (uid, tagId = 'TAG1', id = `${tagId}__${uid}`) => setDoc(doc(db(uid), `alertReports/${id}`), { tagId, uid, at: serverTimestamp() });
  await assertSucceeds(rep('bob'));
  await assertFails(rep('bob')); // 두 번째（덮어쓰기）는 불가
  await assertFails(rep('alice')); // 보호자 본인
  await assertFails(rep('carol', 'TAG1', 'TAG1__someone'));
  await assertFails(setDoc(doc(db(null), 'alertReports/TAG1__x'), { tagId: 'TAG1', uid: 'x', at: serverTimestamp() }));
  await assertFails(rep('carol', 'TAG2')); // 등록 안 된 아이
  await assertFails(getDoc(doc(db('carol'), 'alertReports/TAG1__bob')));
  await assertFails(setDoc(doc(db('bob'), 'alertStarts/bob'), { times: [] }));
  await assertFails(setDoc(doc(db('bob'), 'pushRecv/T1'), { times: [] }));
});

test('미아 모드를 켠 시각 lostAt（시각만）·「밤에도 받기」night（참/거짓만）', async () => {
  await claim('alice', 'TAG1', 'CODE1');
  await assertSucceeds(setDoc(doc(db('alice'), 'profiles/TAG1'), profile({ lost: true, lostAt: serverTimestamp() })));
  await assertFails(setDoc(doc(db('alice'), 'profiles/TAG1'), profile({ lost: true, lostAt: 'now' })));
  const tok = (extra = {}) => ({ uid: 'alice', region: 'JP-13', lang: 'ja', updatedAt: serverTimestamp(), ...extra });
  await assertSucceeds(setDoc(doc(db('alice'), 'pushTokens/T1'), tok({ night: true })));
  await assertFails(setDoc(doc(db('alice'), 'pushTokens/T2'), tok({ night: 'yes' })));
});

test('친구 레벨의 들어온 날：하루에 한 번 +1, 처음엔 지금까지 출석만큼까지, 날짜를 마음대로 못 바꿈', async () => {
  const ref = doc(db('alice'), 'missions/alice');
  const base = { points: 0, streak: 0, updatedAt: serverTimestamp() };
  await assertSucceeds(setDoc(ref, { ...base, days: 1, seenAt: serverTimestamp() }));
  // 같은 날 또 +1 은 안 됨
  await assertFails(setDoc(ref, { ...base, days: 2, seenAt: serverTimestamp() }));
  // 다른 사람 것은 못 씀
  await assertFails(setDoc(doc(db('bob'), 'missions/alice'), { ...base, days: 1, seenAt: serverTimestamp() }));
  // 예전 회원：완주 2번(20일) + 연속 3일 → 처음엔 23일까지 옮겨 올 수 있음, 그 이상은 안 됨
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'missions/carol'), { points: 50, streak: 3, laps: 2 });
    await setDoc(doc(ctx.firestore(), 'missions/dave'), { points: 50, streak: 3, laps: 2 });
  });
  await assertFails(setDoc(doc(db('carol'), 'missions/carol'), { points: 50, streak: 3, laps: 2, days: 99, seenAt: serverTimestamp(), updatedAt: serverTimestamp() }));
  await assertSucceeds(setDoc(doc(db('dave'), 'missions/dave'), { points: 50, streak: 3, laps: 2, days: 23, seenAt: serverTimestamp(), updatedAt: serverTimestamp() }));
});

test('테스트 포인트：관리자는 관리자 계정에만, 기록과 함께, 한 번에 100P 만 넣을 수 있다', async () => {
  await env.withSecurityRulesDisabled(async (c) => {
    await setDoc(doc(c.firestore(), 'admins/admin2'), {});
    await setDoc(doc(c.firestore(), 'missions/admin2'), { points: 40, streak: 3, updatedAt: new Date() });
  });
  const a = db('admin1');
  const grant = (to, pts, extra = {}) => {
    const b = writeBatch(a);
    const log = doc(collection(a, 'testPoints'));
    b.set(doc(a, `missions/${to}`), { points: pts, updatedAt: serverTimestamp(), tpLog: log.id, ...extra }, { merge: true });
    b.set(log, { by: 'admin1', to, at: serverTimestamp(), n: 100 });
    return b.commit();
  };
  // 다른 관리자에게（문서 있음）・나에게（문서 없음）
  await assertSucceeds(grant('admin2', increment(100)));
  assert.equal((await getDoc(doc(a, 'missions/admin2'))).data().points, 140);
  await assertSucceeds(grant('admin1', increment(100)));
  // 일반 회원에게는 안 됨
  await assertFails(grant('alice', increment(100)));
  // 100 이 아닌 양・다른 칸 건드리기는 안 됨
  await assertFails(grant('admin2', increment(200)));
  await assertFails(grant('admin2', increment(100), { streak: 50 }));
  // 기록 없이는 안 됨
  await assertFails(setDoc(doc(a, 'missions/admin2'), { points: increment(100), updatedAt: serverTimestamp(), tpLog: 'nolog' }, { merge: true }));
  // 관리자가 아니면 안 됨
  const bob = db('bob');
  const b = writeBatch(bob);
  const log = doc(collection(bob, 'testPoints'));
  b.set(doc(bob, 'missions/admin2'), { points: increment(100), updatedAt: serverTimestamp(), tpLog: log.id }, { merge: true });
  b.set(log, { by: 'bob', to: 'admin2', at: serverTimestamp(), n: 100 });
  await assertFails(b.commit());
  // 관리자는 관리자 계정 포인트만 읽을 수 있다
  await assertSucceeds(getDoc(doc(a, 'missions/admin2')));
  await assertFails(getDoc(doc(a, 'missions/alice')));
  await assertFails(getDocs(collection(bob, 'testPoints')));
});

test('관리자 이메일：본인만, 로그인한 이메일 그대로만 적을 수 있다', async () => {
  const me = env.authenticatedContext('admin1', { email: 'a1@example.com' }).firestore();
  await assertSucceeds(setDoc(doc(me, 'admins/admin1'), { email: 'a1@example.com', name: 'Won' }, { merge: true }));
  await assertFails(setDoc(doc(me, 'admins/admin1'), { email: 'other@example.com' }, { merge: true }));
  await assertFails(setDoc(doc(me, 'admins/admin1'), { boss: true }, { merge: true }));
  const bob = env.authenticatedContext('bob', { email: 'bob@example.com' }).firestore();
  await assertFails(setDoc(doc(bob, 'admins/admin1'), { email: 'bob@example.com' }, { merge: true }));
});

test('관리자 이메일 초대：관리자만 초대, 인증된 그 이메일로 로그인한 사람만 스스로 관리자가 된다', async () => {
  const a = db('admin1');
  await assertSucceeds(setDoc(doc(a, 'adminInvites/new@example.com'), { by: 'admin1', at: serverTimestamp() }));
  await assertFails(setDoc(doc(db('bob'), 'adminInvites/bob@example.com'), { by: 'bob', at: serverTimestamp() }));
  await assertFails(setDoc(doc(a, 'adminInvites/Upper@Example.com'), { by: 'admin1', at: serverTimestamp() }));
  const join = (ctx, uid, email) => {
    const b = writeBatch(ctx);
    b.set(doc(ctx, `admins/${uid}`), { email, createdAt: serverTimestamp(), addedBy: 'admin1', addedVia: 'email', addedWith: email.toLowerCase() });
    b.delete(doc(ctx, `adminInvites/${email.toLowerCase()}`));
    return b.commit();
  };
  // 다른 이메일・인증 안 된 이메일：불가
  await assertFails(join(env.authenticatedContext('eve', { email: 'eve@example.com', email_verified: true }).firestore(), 'eve', 'eve@example.com'));
  await assertFails(join(env.authenticatedContext('nv', { email: 'new@example.com', email_verified: false }).firestore(), 'nv', 'new@example.com'));
  // 인증된 그 이메일：가능
  await assertSucceeds(join(env.authenticatedContext('newbie', { email: 'new@example.com', email_verified: true }).firestore(), 'newbie', 'new@example.com'));
  // 사용자 ID 로 추가（관리자）：기록과 함께 가능
  await assertSucceeds(setDoc(doc(a, 'admins/u9'), { createdAt: serverTimestamp(), addedBy: 'admin1', addedVia: 'uid', addedWith: 'u9' }));
});

// ---------- 커뮤니티 게시판 ----------
const PID = 'P'.repeat(19) + '1';
const PID2 = 'P'.repeat(19) + '2';
const CID = 'C'.repeat(19) + '1';
const dayStr = (offset) => new Date(Date.now() + offset * 864e5).toISOString().slice(0, 10);
const bizInfo = (extra = {}) => ({
  biz: '株式会社テスト', office: 'テストペット', bizAddr: '東京都世田谷区1-1', regNo: '第1234号',
  regDate: dayStr(-400), regEnd: dayStr(400), manager: '山田 花子', contact: '03-1234-5678', ...extra,
});
async function writePost(uid, id, data, { photos = [], quota = true } = {}) {
  const d = db(uid);
  const b = writeBatch(d);
  photos.forEach(([pid, bytes]) => b.set(doc(d, `postPhotos/${pid}`), { uid, jpeg: bytes || jpeg, createdAt: serverTimestamp() }));
  b.set(doc(d, `posts/${id}`), { uid, at: serverTimestamp(), ...data });
  if (quota) b.set(doc(d, `postQuota/${uid}`), { n: 1, at: serverTimestamp() });
  return b.commit();
}

test('게시판：글은 하루 횟수와 같은 번에만. 게시판・파트・글자 수・항목을 확인한다', async () => {
  await assertSucceeds(writePost('alice', PID, { board: 'brag', part: 'tattoo', text: 'うちの子タトゥー', nick: 'won' }));
  await env.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), 'postQuota/bob'), { n: 1, at: new Date(Date.now() - 3 * 864e5) }));
  await assertFails(writePost('bob', PID2, { board: 'brag', part: 'pet', text: 'x' }, { quota: false })); // 횟수 기록 없이
  await assertFails(writePost('bob', PID2, { board: 'brag', part: 'cat', text: 'x' })); // 없는 파트
  await assertFails(writePost('bob', PID2, { board: 'ask', part: 'pet', text: 'x' })); // 다른 게시판은 파트 없음
  await assertFails(writePost('bob', PID2, { board: 'shop', text: 'x' }));
  await assertFails(writePost('bob', PID2, { board: 'ask', text: '' }));
  await assertFails(writePost('bob', PID2, { board: 'ask', text: 'a'.repeat(1001) }));
  await assertFails(writePost('bob', PID2, { board: 'family', text: 'x', regNo: '1' })); // 업체 항목은 업체 분양에서만
  await assertFails(writePost('bob', PID2, { board: 'ask', text: 'x', uid: 'alice' }));
  await assertSucceeds(writePost('bob', PID2, { board: 'family', text: '里親さがし', species: 'cat', area: '世田谷', age: '2歳' }));
  await assertSucceeds(writePost('carol', 'Q'.repeat(20), { board: 'brag', text: 'うちの子' })); // 파트 없이
  await assertSucceeds(writePost('dave', 'R'.repeat(20), { board: 'foster', text: '一時預かりできます', species: 'dog', area: '目黒' }));
  await assertSucceeds(writePost('erin', 'S'.repeat(20), { board: 'training', text: 'トイレのしつけ' }));
  await assertSucceeds(getDocs(query(collection(db(null), 'posts'), where('board', '==', 'family'))));
});

test('떠도는 아이 목격：지도 핀 필수, 다른 게시판엔 핀 없음, 「안전해졌어요」는 쓴 사람만', async () => {
  await assertFails(writePost('alice', PID, { board: 'stray', text: '公園で見かけました' })); // 핀 없음
  await assertFails(writePost('alice', PID, { board: 'stray', text: 'x', lat: '35.6', lng: 139.7 }));
  await assertFails(writePost('alice', PID, { board: 'ask', text: 'x', lat: 35.6, lng: 139.7 }));
  await assertFails(writePost('alice', PID, { board: 'owner', text: 'x' })); // 예전 「주인을 찾아요」는 없어짐
  await assertSucceeds(writePost('alice', PID, { board: 'stray', text: '公園で見かけました', species: 'dog', area: '駒沢公園', date: dayStr(0), lat: 35.6251, lng: 139.6612 }));
  await assertFails(updateDoc(doc(db('bob'), `posts/${PID}`), { done: true }));
  await assertFails(updateDoc(doc(db('alice'), `posts/${PID}`), { done: true, text: 'changed' }));
  await assertSucceeds(updateDoc(doc(db('alice'), `posts/${PID}`), { done: true }));
});

test('게시판：하루 5개까지', async () => {
  await env.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), 'postQuota/alice'), { n: 5, at: new Date() }));
  const d = db('alice');
  const b = writeBatch(d);
  b.set(doc(d, `posts/${PID}`), { uid: 'alice', board: 'ask', text: 'x', at: serverTimestamp() });
  b.set(doc(d, 'postQuota/alice'), { n: 6, at: serverTimestamp() });
  await assertFails(b.commit());
});

test('게시판 사진：글과 같은 번에만, 1장 200KB, 글의 사진 목록에 있는 번호만', async () => {
  const big = Bytes.fromUint8Array(new Uint8Array(200 * 1024 + 1));
  await assertFails(writePost('alice', PID, { board: 'brag', part: 'pet', text: 'x', photos: [`${PID}_0`] }, { photos: [[`${PID}_0`, big]] }));
  await assertFails(writePost('alice', PID, { board: 'brag', part: 'pet', text: 'x', photos: [`${PID}_0`] }, { photos: [[`${PID}_1`]] }));
  await assertSucceeds(writePost('alice', PID, { board: 'brag', part: 'pet', text: 'x', photos: [`${PID}_0`, `${PID}_1`] }, { photos: [[`${PID}_0`], [`${PID}_1`]] }));
  await assertSucceeds(getDoc(doc(db(null), `postPhotos/${PID}_0`)));
  // 이미 있는 글에 사진만 따로 더하기는 안 된다
  await assertFails(setDoc(doc(db('alice'), `postPhotos/${PID}_2`), { uid: 'alice', jpeg, createdAt: serverTimestamp() }));
  await assertFails(deleteDoc(doc(db('bob'), `postPhotos/${PID}_0`)));
  // 쓴 사람은 사진과 글을 지울 수 있다
  const d = db('alice');
  const b = writeBatch(d);
  b.delete(doc(d, `postPhotos/${PID}_0`)); b.delete(doc(d, `postPhotos/${PID}_1`)); b.delete(doc(d, `posts/${PID}`));
  await assertSucceeds(b.commit());
});

test('업체 분양：업체 정보 필수・유효기간・생후 56일이 지난 개・고양이만', async () => {
  const base = { board: 'breeder', text: '元気な子です', species: 'dog', breed: 'トイプードル', area: '世田谷' };
  await assertSucceeds(writePost('alice', PID, { ...base, birth: dayStr(-60), ...bizInfo() }));
  await assertFails(writePost('bob', PID2, { ...base, birth: dayStr(-30), ...bizInfo() })); // 생후 30일
  await assertFails(writePost('bob', PID2, { ...base, birth: dayStr(-56), ...bizInfo() })); // 생후 56일（아직）
  await assertFails(writePost('bob', PID2, { ...base, ...bizInfo() })); // 태어난 날 없음
  await assertFails(writePost('bob', PID2, { ...base, birth: dayStr(-60), ...bizInfo({ regNo: '' }) }));
  const noMgr = bizInfo(); delete noMgr.manager;
  await assertFails(writePost('bob', PID2, { ...base, birth: dayStr(-60), ...noMgr }));
  await assertFails(writePost('bob', PID2, { ...base, birth: dayStr(-60), ...bizInfo({ regEnd: dayStr(-1) }) })); // 유효기간 지남
  await assertSucceeds(writePost('bob', PID2, { ...base, species: 'other', breed: 'ウサギ', ...bizInfo() })); // 그 밖의 동물은 태어난 날 없어도
});

test('게시판 댓글：글의 댓글 수와 같은 번에만. 지우기는 쓴 사람・글쓴이（수도 같이 -1）', async () => {
  await env.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), `posts/${PID}`), { uid: 'alice', board: 'ask', text: 'x', at: new Date() }));
  const comment = (uid, id, { counter = true, quota = true, text = 'がんばって' } = {}) => {
    const d = db(uid);
    const b = writeBatch(d);
    b.set(doc(d, `postComments/${id}`), { post: PID, uid, text, at: serverTimestamp() });
    if (counter) b.update(doc(d, `posts/${PID}`), { cc: increment(1), last: id });
    if (quota) b.set(doc(d, `commentQuota/${uid}`), { n: 1, at: serverTimestamp() });
    return b.commit();
  };
  await assertFails(comment('bob', CID, { counter: false }));
  await assertFails(comment('bob', CID, { quota: false }));
  await assertFails(comment('bob', CID, { text: 'a'.repeat(301) }));
  await assertSucceeds(comment('bob', CID));
  // 글의 다른 칸은 남이 못 바꾼다・숫자만 올리기도 안 된다
  await assertFails(updateDoc(doc(db('bob'), `posts/${PID}`), { text: 'hacked' }));
  await assertFails(updateDoc(doc(db('bob'), `posts/${PID}`), { cc: increment(1), last: CID }));
  const remove = (uid) => {
    const d = db(uid);
    const b = writeBatch(d);
    b.delete(doc(d, `postComments/${CID}`));
    b.update(doc(d, `posts/${PID}`), { cc: increment(-1), del: CID });
    return b.commit();
  };
  await assertFails(remove('carol'));
  await assertFails(deleteDoc(doc(db('bob'), `postComments/${CID}`))); // 숫자를 안 줄이면 안 된다
  await assertSucceeds(remove('alice')); // 글쓴이
  await assertSucceeds(getDocs(query(collection(db(null), 'postComments'), where('post', '==', PID))));
});

test('게시판 신고：한 사람이 한 번, 신고 수는 같은 번에 1씩. 목록은 관리자만', async () => {
  const key = `p-${PID}`;
  const report = (uid, n) => {
    const d = db(uid);
    const b = writeBatch(d);
    b.set(doc(d, `postReports/${key}__${uid}`), { key, uid, reason: 'spam', at: serverTimestamp() });
    b.set(doc(d, `postFlags/${key}`), { n, at: serverTimestamp() });
    return b.commit();
  };
  await assertFails(setDoc(doc(db('bob'), `postFlags/${key}`), { n: 1, at: serverTimestamp() })); // 신고 없이 숫자만
  await assertSucceeds(report('bob', 1));
  await assertFails(report('bob', 2)); // 같은 사람 두 번
  await assertFails(report('carol', 3)); // 2 대신 3
  await assertSucceeds(report('carol', 2));
  await assertSucceeds(report('dave', 3));
  await assertSucceeds(getDocs(query(collection(db(null), 'postFlags'), where('n', '>=', 3))));
  await assertFails(getDocs(collection(db('bob'), 'postReports')));
  await assertSucceeds(getDocs(collection(db('admin1'), 'postReports')));
});
