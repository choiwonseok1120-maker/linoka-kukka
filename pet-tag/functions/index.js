// 近所の迷子のお知らせ（プッシュ通知）を送るサーバー側の処理（Blaze プランで動く）
// - 迷子モードがオンになったら：同じ地域で通知をオンにしている人へ「迷子のお知らせ」
// - 迷子モードがオフ（再会）になったら：同じ地域の人へ「再会できました！ありがとう」
import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getMessaging } from 'firebase-admin/messaging';
import { onDocumentWritten } from 'firebase-functions/v2/firestore';
import { JP, KR } from './regiondata.js';

initializeApp();
const db = getFirestore();
const NAMES = new Map([...JP, ...KR].map(([c, ...n]) => [c, n]));
const LANGS = ['ja', 'ko', 'en'];

const TEXT = {
  lostTitle: ['🚨 迷子のお知らせ（{region}）', '🚨 미아 알림 ({region})', '🚨 Lost pet alert ({region})'],
  lostBody: ['「{name}」を探しています。見かけたら押して飼い主に知らせてください。{msg}', '「{name}」를 찾고 있어요. 보시면 눌러서 보호자에게 알려 주세요. {msg}', 'We are looking for {name}. If you see them, tap to let the owner know. {msg}'],
  foundTitle: ['🎉 再会できました！（{region}）', '🎉 다시 만났어요! ({region})', '🎉 Reunited! ({region})'],
  foundBody: ['「{name}」がおうちに帰りました。一緒に探してくださったみなさん、本当にありがとうございました！', '「{name}」가 집으로 돌아왔어요. 함께 찾아주신 모든 분들 정말 감사합니다!', '{name} is back home. Thank you so much to everyone who helped!'],
};
const fill = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');

export const neighborAlert = onDocumentWritten({ document: 'profiles/{tagId}', region: 'asia-northeast1' }, async (event) => {
  const before = event.data?.before?.data() || {};
  const after = event.data?.after?.data();
  if (!after?.lostPublic || !after.lostRegion) return;
  const kind = !before.lost && after.lost ? 'lost' : before.lost && !after.lost && after.reunited ? 'found' : null;
  if (!kind) return;

  const { tagId } = event.params;
  const owner = (await db.doc(`owners/${tagId}`).get()).data()?.uid;
  // 地域は2つまで登録できる（region・region2）。同じ端末に2回送らない
  // 「日本全国」など国ぜんたい（コードの頭2文字）を選んだ人にも届ける
  const codes = [after.lostRegion, after.lostRegion.slice(0, 2)];
  const [a, b] = await Promise.all(['region', 'region2'].map((f) => db.collection('pushTokens').where(f, 'in', codes).get()));
  const seen = new Set();
  const tokens = [...a.docs, ...b.docs].filter((d) => !seen.has(d.id) && seen.add(d.id) && d.data().uid !== owner);
  if (!tokens.length) return;

  const byLang = new Map();
  for (const d of tokens) {
    const i = Math.max(0, LANGS.indexOf(d.data().lang));
    byLang.set(i, [...(byLang.get(i) || []), d.id]);
  }
  for (const [i, ids] of byLang) {
    const v = { region: NAMES.get(after.lostRegion)?.[i] || '', name: after.name, msg: (after.lostMessage || '').slice(0, 80) };
    for (let k = 0; k < ids.length; k += 500) {
      const chunk = ids.slice(k, k + 500);
      const data = { title: fill(TEXT[`${kind}Title`][i], v), body: fill(TEXT[`${kind}Body`][i], v), link: `/t/${tagId}`, tag: `${kind}-${tagId}` };
      if (process.env.FUNCTIONS_EMULATOR === 'true') { console.log('PUSH', chunk.length, JSON.stringify(data)); continue; }
      const res = await getMessaging().sendEachForMulticast({
        tokens: chunk,
        data,
        webpush: { headers: { Urgency: 'high', TTL: '86400' } },
      });
      // 使えなくなった端末は消す
      await Promise.all(res.responses.map((r, j) => (!r.success && /registration-token-not-registered|invalid-argument/.test(r.error?.code || '')
        ? db.doc(`pushTokens/${chunk[j]}`).delete() : null)));
    }
  }
});
