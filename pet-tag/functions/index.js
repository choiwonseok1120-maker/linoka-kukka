// 近所の迷子のお知らせ（プッシュ通知）を送るサーバー側の処理（Blaze プランで動く）
// 동네 미아 알림：켠 지 5분 뒤 1.6km → 둘째 날 5km → 셋째 날 10km（앞에서 받은 사람에게는 다시 보내지 않음）
// 운영자 승인 없이 자동으로 돈다（사용자 원칙：운영자가 없어도 사이트가 돌아가야 한다）. 그래서 안전장치를 서버에서 지킨다：
// - 공개 동의 + 사진 1장 이상 + 지도 핀 + 잃어버린 날이 있어야 시작（핀 없는 '지역 전체' 알림은 보내지 않음）
// - 켠 뒤 5분 기다림（화면에 카운트다운・취소 버튼）：그 안에 끄면 아무에게도 안 간다
// - 보호자 한 명당 7일에 2번만 시작（alertStarts/{uid}）
// - 한 휴대폰은 7일에 3번까지만 받음（pushRecv/{token}）
// - 밤 10시~아침 7시（도쿄）는 「밤에도 받기」를 켠 사람에게만, 나머지는 아침 7시에
// - 둘째・셋째 단계는 첫 알림을 실제로 보낸 시각부터 하루씩
// - 받은 사람 신고 3번이면 그 알림은 멈춤（alertReports → alerts.stopped）
// 계산（거리・단계・고르기・한도）은 alertlogic.js（node --test 로 확인）
import { initializeApp } from 'firebase-admin/app';
import { getFirestore, FieldValue, Timestamp } from 'firebase-admin/firestore';
import { getMessaging } from 'firebase-admin/messaging';
import { onDocumentWritten, onDocumentCreated } from 'firebase-functions/v2/firestore';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { JP, KR } from './regiondata.js';
import { STAGES, LIMITS, latBand, pickTokens, nextAt, dueStage, sinceText, eligible, isQuiet, lastWeek, canStart, canReceive } from './alertlogic.js';

initializeApp();
const db = getFirestore();
const NAMES = new Map([...JP, ...KR].map(([c, ...n]) => [c, n]));
const LANGS = ['ja', 'ko', 'en'];
const REGION = 'asia-northeast1';

const TEXT = {
  nearTitle: ['🚨 近所の迷子のお知らせ（約{km}km以内）', '🚨 근처 미아 알림 (약 {km}km 안)', '🚨 Lost pet nearby (within ~{km} km)'],
  body: ['「{name}」を探しています{since}。見かけたら押して飼い主に知らせてください。{msg}', '「{name}」를 찾고 있어요{since}. 보시면 눌러서 보호자에게 알려 주세요. {msg}', 'We are looking for {name}{since}. If you see them, tap to let the owner know. {msg}'],
};
const fill = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');
const tokyoToday = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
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
    const data = { title: fill(TEXT[title.key][i], v), body: fill(TEXT.body[i], v).trim(), link: `/t/${tagId}?from=alert`, tag: `lost-${tagId}` };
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

// 반경 단계 하나 보내기：위도로 먼저 거르고（cellLat 범위）, 거리로 고른다. 내 동네가 없는 토큰에는 보내지 않는다
async function sendStage(tagId, p, alert, i, { nightOnly = false } = {}) {
  const at = { lat: p.lostLat, lng: p.lostLng };
  const { km } = STAGES[i];
  const [lo, hi] = latBand(at.lat, km);
  const rows = (await db.collection('pushTokens').where('cellLat', '>=', lo).where('cellLat', '<=', hi).get()).docs.map(tokenRow);
  const now = Date.now();
  let picked = pickTokens(rows, { at, radiusKm: km, sent: alert.sent || [], ownerUid: alert.owner, nightOnly });
  // 한 휴대폰은 7일에 LIMITS.recvPerWeek 번까지
  const recv = new Map();
  for (let k = 0; k < picked.length; k += 300) {
    const snaps = await db.getAll(...picked.slice(k, k + 300).map((tk) => db.doc(`pushRecv/${tk.id}`)));
    for (const sn of snaps) recv.set(sn.id, lastWeek(sn.data()?.times, now));
  }
  picked = picked.filter((tk) => canReceive(recv.get(tk.id), now));
  const sent = picked.length ? await send(picked, p, tagId, { key: 'nearTitle', vars: { km } }) : [];
  for (let k = 0; k < sent.length; k += 400) {
    const b = db.batch();
    for (const id of sent.slice(k, k + 400)) b.set(db.doc(`pushRecv/${id}`), { times: [...(recv.get(id) || []), now] });
    await b.commit();
  }
  const ref = db.doc(`alerts/${tagId}`);
  const add = sent.length ? { sent: FieldValue.arrayUnion(...sent) } : {};
  if (nightOnly) {
    // 밤：이 단계는 아직 끝나지 않음（아침 7시에 나머지에게）. 밤새 1분마다 다시 읽지 않게 표시만
    await ref.set({ ...add, nightStage: i, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
  } else {
    const firstMs = i === 0 ? now : alert.firstMs;
    const next = nextAt({ startMs: alert.startMs, firstMs }, i);
    await ref.set({
      stage: i,
      ...(i === 0 ? { firstMs } : {}),
      ...add,
      ...(next ? { nextAt: Timestamp.fromMillis(next) } : { nextAt: FieldValue.delete(), done: true }),
      updatedAt: FieldValue.serverTimestamp(),
    }, { merge: true });
  }
  console.log('stage', tagId, i, `${km}km`, nightOnly ? 'night' : 'day', 'candidates', rows.length, 'sent', sent.length);
}

export const neighborAlert = onDocumentWritten({ document: 'profiles/{tagId}', region: REGION }, async (event) => {
  const { tagId } = event.params;
  const before = event.data?.before?.data() || {};
  const after = event.data?.after?.data();
  // 찾았어요・공개 해제・삭제：더 보내지 않는다（신고로 멈춘 기록은 남겨서 다시 켜도 안 가게）
  if (!after?.lost || !after.lostPublic) {
    if (before.lost) {
      const a = await db.doc(`alerts/${tagId}`).get();
      if (a.exists && !a.data().stopped) await a.ref.delete();
    }
    return;
  }
  // 미아 모드가 막 켜졌을 때만（이미 켜져 있던 글을 고치는 것은 새 알림이 아니다）
  if (before.lost) return;
  if (!eligible(after)) { console.log('skip (not eligible)', tagId); return; }
  const owner = await ownerOf(tagId);
  const now = Date.now();
  const startsRef = db.doc(`alertStarts/${owner || 'none'}`);
  const ok = await db.runTransaction(async (tx) => {
    const starts = lastWeek((await tx.get(startsRef)).data()?.times, now);
    if (!canStart(starts, now)) return 'owner-limit';
    const aRef = db.doc(`alerts/${tagId}`);
    if ((await tx.get(aRef)).exists) return 'exists'; // 같은 켜짐에 두 번 불림・신고로 멈춘 알림
    tx.create(aRef, { owner, startMs: now, stage: -1, sent: [], start: Timestamp.fromMillis(now), nextAt: Timestamp.fromMillis(nextAt({ startMs: now }, -1)), updatedAt: FieldValue.serverTimestamp() });
    tx.set(startsRef, { times: [...starts, now] });
    return 'ok';
  });
  console.log('start', tagId, ok);
});

// 받은 사람의 신고：LIMITS.reportsToStop 번 쌓이면 그 알림을 멈춘다
export const alertReport = onDocumentCreated({ document: 'alertReports/{id}', region: REGION }, async (event) => {
  const tagId = event.data?.data()?.tagId;
  if (!tagId) return;
  const n = (await db.collection('alertReports').where('tagId', '==', tagId).count().get()).data().count;
  if (n >= LIMITS.reportsToStop) {
    await db.doc(`alerts/${tagId}`).set({ stopped: true, nextAt: FieldValue.delete(), stoppedAt: FieldValue.serverTimestamp() }, { merge: true });
    console.log('stopped by reports', tagId, n);
  }
});

// 1분마다 다음 단계 보내기（밤에는 쉬고 아침 7시에）
export const neighborAlertNext = onSchedule({ schedule: 'every 1 minutes', region: REGION, timeZone: 'Asia/Tokyo' }, async () => {
  const now = Date.now();
  const night = isQuiet(now);
  const due = await db.collection('alerts').where('nextAt', '<=', Timestamp.fromMillis(now)).limit(50).get();
  for (const d of due.docs) {
    const alert = d.data();
    if (alert.stopped) continue;
    const i = dueStage(alert, now);
    if (i < 0) continue;
    if (night && alert.nightStage === i) continue; // 이 단계의 밤 알림은 이미 보냄 → 아침 7시까지 기다림
    const p = (await db.doc(`profiles/${d.id}`).get()).data();
    if (!eligible(p)) { await d.ref.delete(); continue; }
    await sendStage(d.id, p, alert, i, { nightOnly: night });
  }
});
