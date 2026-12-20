// 동네 미아 알림의 계산（데이터베이스·푸시를 쓰지 않는 순수한 부분. node --test 로 바로 확인）
// 첫째 날 1.6km（켠 지 5분 뒤）→ 첫 알림 24시간 뒤 5km → 첫 알림 48시간 뒤 10km. 앞에서 받은 사람에게는 다시 보내지 않는다
// 밤에 켜서 첫 알림이 아침 7시에 갔다면, 둘째・셋째 단계도 그 아침 7시부터 하루씩 센다
// 운영자 승인 없이 자동으로 돈다（운영자가 없어도 돌아가야 함）. 대신 아래 안전장치
export const STAGES = [
  { km: 1.6, afterMin: 5 }, // 켠 시각부터. 5분 안에 끄면（실수・금방 찾음）아무에게도 안 간다（화면에 카운트다운）
  { km: 5, afterMin: 24 * 60 }, // 첫 알림을 보낸 시각부터
  { km: 10, afterMin: 48 * 60 }, // 첫 알림을 보낸 시각부터
];
const MIN = 60e3;
const DAY = 864e5;
export const LIMITS = {
  ownerStartsPerWeek: 2, // 보호자 한 명이 7일에 알림을 시작할 수 있는 횟수（껐다 켜기 반복 막기）
  recvPerWeek: 3, // 한 휴대폰이 7일에 받는 미아 알림 수
  reportsToStop: 3, // 받은 사람 신고가 이만큼 쌓이면 그 알림은 멈춘다
  quietFrom: 22, // 도쿄 시간 22시부터
  quietTo: 7, // 7시까지는 보내지 않고 아침에 보낸다
};

// 두 점 사이 거리（km）
export function km(a, b) {
  const r = (d) => (d * Math.PI) / 180;
  const dLat = r(b.lat - a.lat);
  const dLng = r(b.lng - a.lng);
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(x));
}

// 위도로 먼저 거르는 범위（1도 ≈ 111km）. 서버는 cellLat 이 이 안인 토큰만 읽는다
export const latBand = (lat, radiusKm) => [lat - radiusKm / 111, lat + radiusKm / 111];

// 이번 단계에 보낼 토큰 고르기
// tokens: [{ id, uid, cellLat, cellLng, region, region2 }]
// - 보호자 본인・이미 받은 토큰은 뺀다
// - 내 동네（cellLat/cellLng）가 있으면 거리로
// - 내 동네가 없는 예전 토큰은 마지막 단계에서만 같은 지역（도도부현 또는 전국）이면 보낸다
export function pickTokens(tokens, { at, radiusKm, sent = [], ownerUid, region, last = false, nightOnly = false }) {
  const done = new Set(sent);
  const seen = new Set();
  const codes = region ? [region, region.slice(0, 2)] : [];
  return tokens.filter((tk) => {
    if (!tk?.id || done.has(tk.id) || seen.has(tk.id) || (ownerUid && tk.uid === ownerUid)) return false;
    if (nightOnly && tk.night !== true) return false; // 밤：「밤에도 받기」를 켠 사람만
    let ok = false;
    if (typeof tk.cellLat === 'number' && typeof tk.cellLng === 'number') ok = km(at, { lat: tk.cellLat, lng: tk.cellLng }) <= radiusKm;
    else ok = last && codes.length > 0 && (codes.includes(tk.region) || codes.includes(tk.region2));
    if (ok) seen.add(tk.id);
    return ok;
  });
}

// 다음 단계를 보낼 시각（ms）. 마지막까지 보냈으면 null
// alert：{ startMs（켠 시각）, firstMs（첫 알림을 실제로 보낸 시각）}. sentStage = 마지막으로 보낸 단계（-1 = 아직）
export function nextAt({ startMs, firstMs }, sentStage) {
  const n = STAGES[sentStage + 1];
  if (!n) return null;
  return sentStage < 0 ? startMs + n.afterMin * MIN : (firstMs || startMs) + n.afterMin * MIN;
}

// 지금 보내야 할 단계（없으면 -1）. alert.stage = 마지막으로 보낸 단계
export function dueStage(alert, nowMs) {
  const at = nextAt(alert, alert.stage);
  return at !== null && nowMs >= at ? alert.stage + 1 : -1;
}

// 알림 글에 넣을 '언제부터'（lostDate: 'YYYY-MM-DD'）. 오늘이면 빈 글
export function sinceText(lostDate, todayStr, i) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(lostDate || '') || lostDate >= todayStr) return '';
  const [, m, d] = lostDate.split('-').map(Number);
  return [`（${m}/${d}から）`, ` (${m}/${d}부터)`, ` (since ${m}/${d})`][i] || '';
}

// 알림을 시작할 수 있는 신고인가：공개 동의 + 사진 1장 이상 + 지도 핀 + 잃어버린 날
export const eligible = (p) => !!(p?.lost && p.lostPublic && (p.photos || []).length >= 1
  && typeof p.lostLat === 'number' && typeof p.lostLng === 'number' && /^\d{4}-\d{2}-\d{2}$/.test(p.lostDate || ''));

// 밤（도쿄 22시~7시）인가
export function isQuiet(nowMs) {
  const h = new Date(nowMs + 9 * 3600e3).getUTCHours();
  return h >= LIMITS.quietFrom || h < LIMITS.quietTo;
}

// 최근 7일 기록만 남기기
export const lastWeek = (times = [], nowMs) => times.filter((x) => typeof x === 'number' && x > nowMs - 7 * DAY);
export const canStart = (times, nowMs) => lastWeek(times, nowMs).length < LIMITS.ownerStartsPerWeek;
export const canReceive = (times, nowMs) => lastWeek(times, nowMs).length < LIMITS.recvPerWeek;
