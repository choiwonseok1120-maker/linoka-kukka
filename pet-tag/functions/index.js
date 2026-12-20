// 近所の迷子のお知らせ（プッシュ通知）を送るサーバー側の処理（Blaze プランで動く）
// 동네 미아 알림：첫째 날 1.7km → 둘째 날 5km → 셋째 날 10km（앞에서 받은 사람에게는 다시 보내지 않음）
// - 미아 모드가 켜지면（공개 동의한 경우만）：alerts/{번호} 를 만들고 1단계를 바로 보낸다
// - 1시간마다：다음 단계 시각이 된 alerts 를 찾아 보낸다（아직 미아이고 공개일 때만）
// - 찾았어요（미아 모드 끔）・공개 해제・삭제：alerts 를 지워 더 보내지 않는다
// - 지도 핀이 없는 신고：예전처럼 같은 지역（도도부현）에 1번만 보낸다
// 계산（거리・단계・고르기）은 alertlogic.js（node --test 로 확인）
import { initializeApp } from 'firebase-admin/app';
import { getFirestore, FieldValue, Timestamp } from 'firebase-admin/firestore';
import { getMessaging } from 'firebase-admin/messaging';
import { onDocumentWritten } from 'firebase-functions/v2/firestore';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { JP, KR } from './regiondata.js';
import { STAGES, latBand, pickTokens, nextAt, dueStage, sinceText } from './alertlogic.js';

initializeApp();
const db = getFirestore();
const NAMES = new Map([...JP, ...KR].map(([c, ...n]) => [c, n]));
const LANGS = ['ja', 'ko', 'en'];
const REGION = 'asia-northeast1';

const TEXT = {
  nearTitle: ['🚨 近所の迷子のお知らせ（約{km}km以内）', '🚨 근처 미아 알림 (약 {km}km 안)', '🚨 Lost pet nearby (within ~{km} km)'],
  regionTitle: ['🚨 迷子のお知らせ（{region}）', '🚨 미아 알림 ({region})', '🚨 Lost pet alert ({region})'],
  body: ['「{name}」を探しています{since}。見かけたら押して飼い主に知らせてください。{msg}', '「{name}」를 찾고 있어요{since}. 보시면 눌러서 보호자에게 알려 주세요. {msg}', 'We are looking for {name}{since}. If you see them, tap to let the owner know. {msg}'],
};
const fill = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');
const tokyoToday = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
const hasGeo = (p) => typeof p?.lostLat === 'number' && typeof p?.lostLng === 'number';
const tokenRow = (d) => ({ id: d.id, ...d.data() });

async function ownerOf(tagId) {
  return (await db.doc(`owners/${tagId}`).get()).data()?.uid || '';
}

// 언어별로 나눠 500개씩 보낸다. 못 쓰게 된 토큰은 지운다. 보낸 토큰 id 목록을 돌려준다
async function send(tokens, p, tagId, title) {
  const byLang = new Map();
  for (const tk of tokens) {
    const i = Math.max(0, LANGS.indexOf(tk.lang));
    byLang.set(i, [...(byLang.get(i) || []), tk.id]);
  }
  const sent = [];
  for (const [i, ids] of byLang) {
    const v = { ...title.vars, region: NAMES.get(p.lostRegion)?.[i] || '', name: p.name, msg: (p.lostMessage || '').slice(0, 80), since: sinceText(p.lostDate, tokyoToday(), i) };
    const data = { title: fill(TEXT[title.key][i], v), body: fill(TEXT.body[i], v).trim(), link: `/t/${tagId}`, tag: `lost-${tagId}` };
    for (let k = 0; k < ids.length; k += 500) {
      const chunk = ids.slice(k, k + 500);
      if (process.env.FUNCTIONS_EMULATOR === 'true') { console.log('PUSH', chunk.length, JSON.stringify(data)); sent.push(...chunk); continue; }
      const res = await getMessaging().sendEachForMulticast({ tokens: chunk, data, webpush: { headers: { Urgency: 'high', TTL: '86400' } } });
      await Promise.all(res.responses.map((r, j) => {
        if (r.success) { sent.push(chunk[j]); return null; }
        return /registration-token-not-registered|invalid-argument/.test(r.error?.code || '') ? db.doc(`pushTokens/${chunk[j]}`).delete() : null;
      }));
    }
  }
  return sent;
}

// 반경 단계 하나 보내기：위도로 먼저 거르고（cellLat 범위）, 거리로 고른다. 마지막 단계는 내 동네 없는 예전 토큰（같은 지역）도
async function sendStage(tagId, p, alert, i) {
  const at = { lat: p.lostLat, lng: p.lostLng };
  const { km } = STAGES[i];
  const last = i === STAGES.length - 1;
  const [lo, hi] = latBand(at.lat, km);
  const reads = [db.collection('pushTokens').where('cellLat', '>=', lo).where('cellLat', '<=', hi).get()];
  if (last && p.lostRegion) {
    const codes = [p.lostRegion, p.lostRegion.slice(0, 2)];
    reads.push(db.collection('pushTokens').where('region', 'in', codes).get(), db.collection('pushTokens').where('region2', 'in', codes).get());
  }
  const rows = (await Promise.all(reads)).flatMap((q) => q.docs.map(tokenRow));
  const picked = pickTokens(rows, { at, radiusKm: km, sent: alert.sent || [], ownerUid: alert.owner, region: p.lostRegion, last });
  const sent = picked.length ? await send(picked, p, tagId, { key: 'nearTitle', vars: { km } }) : [];
  const next = nextAt(alert.startMs, i);
  await db.doc(`alerts/${tagId}`).set({
    stage: i,
    ...(sent.length ? { sent: FieldValue.arrayUnion(...sent) } : {}),
    ...(next ? { nextAt: Timestamp.fromMillis(next) } : { nextAt: FieldValue.delete(), done: true }),
    updatedAt: FieldValue.serverTimestamp(),
  }, { merge: true });
  console.log('stage', tagId, i, `${km}km`, 'candidates', rows.length, 'sent', sent.length);
}

export const neighborAlert = onDocumentWritten({ document: 'profiles/{tagId}', region: REGION }, async (event) => {
  const { tagId } = event.params;
  const before = event.data?.before?.data() || {};
  const after = event.data?.after?.data();
  // 찾았어요・공개 해제・삭제：더 보내지 않는다（찾았을 때 인사는 보호자가 직접）
  if (!after?.lost || !after.lostPublic) {
    if (before.lost) await db.doc(`alerts/${tagId}`).delete().catch(() => {});
    return;
  }
  // 미아 모드가 막 켜졌을 때만（이미 켜져 있던 글을 고치는 것은 새 알림이 아니다）
  if (before.lost) return;
  const owner = await ownerOf(tagId);

  if (!hasGeo(after)) {
    // 핀이 없으면 반경을 알 수 없다：같은 지역에 1번만
    if (!after.lostRegion) return;
    const codes = [after.lostRegion, after.lostRegion.slice(0, 2)];
    const [a, b] = await Promise.all(['region', 'region2'].map((f) => db.collection('pushTokens').where(f, 'in', codes).get()));
    const seen = new Set();
    const tokens = [...a.docs, ...b.docs].map(tokenRow).filter((d) => !seen.has(d.id) && seen.add(d.id) && d.uid !== owner);
    if (tokens.length) await send(tokens, after, tagId, { key: 'regionTitle', vars: {} });
    return;
  }

  // 같은 켜짐에 두 번 불려도 한 번만 시작（create 는 이미 있으면 실패）
  const startMs = Date.now();
  const alert = { owner, startMs, stage: -1, sent: [] };
  try {
    await db.doc(`alerts/${tagId}`).create({ ...alert, start: Timestamp.fromMillis(startMs), updatedAt: FieldValue.serverTimestamp() });
  } catch {
    return;
  }
  await sendStage(tagId, after, alert, 0);
});

// 1시간마다 다음 단계 보내기
export const neighborAlertNext = onSchedule({ schedule: 'every 60 minutes', region: REGION, timeZone: 'Asia/Tokyo' }, async () => {
  const now = Date.now();
  const due = await db.collection('alerts').where('nextAt', '<=', Timestamp.fromMillis(now)).limit(50).get();
  for (const d of due.docs) {
    const alert = d.data();
    const p = (await db.doc(`profiles/${d.id}`).get()).data();
    if (!p?.lost || !p.lostPublic || !hasGeo(p)) { await d.ref.delete(); continue; }
    const i = dueStage(alert, now);
    if (i < 0) continue;
    await sendStage(d.id, p, alert, i);
  }
});
