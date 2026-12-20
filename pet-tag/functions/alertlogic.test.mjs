// node --test functions/alertlogic.test.mjs（설치 없이 실행）
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { km, pickTokens, dueStage, nextAt, latBand, sinceText, STAGES, eligible, isQuiet, canStart, canReceive, lastWeek } from './alertlogic.js';

const ueno = { lat: 35.7141, lng: 139.7774 };
const tk = (id, lat, lng, extra = {}) => ({ id, uid: `u-${id}`, cellLat: lat, cellLng: lng, region: 'JP-13', ...extra });

test('거리：우에노에서 아사쿠사는 약 2km, 신주쿠는 약 7km', () => {
  assert.ok(Math.abs(km(ueno, { lat: 35.7148, lng: 139.7967 }) - 1.75) < 0.2);
  assert.ok(Math.abs(km(ueno, { lat: 35.6896, lng: 139.7006 }) - 7.5) < 0.5);
});

test('단계：켠 지 5분 뒤 1.6km → 첫 알림 24시간 뒤 3km → 48시간 뒤 5km', () => {
  assert.deepEqual(STAGES.map((x) => x.km), [1.6, 3, 5]);
  const s = Date.UTC(2026, 11, 20, 0);
  const m = 60e3;
  const h = 3600e3;
  assert.equal(dueStage({ startMs: s, stage: -1 }, s + 4 * m), -1);
  assert.equal(dueStage({ startMs: s, stage: -1 }, s + 5 * m), 0);
  assert.equal(nextAt({ startMs: s }, -1), s + 5 * m);
  // 밤에 켜서 첫 알림이 8시간 뒤（아침 7시）에 갔다면, 둘째 단계는 그때부터 24시간
  const first = s + 8 * h;
  assert.equal(nextAt({ startMs: s, firstMs: first }, 0), first + 24 * h);
  assert.equal(dueStage({ startMs: s, firstMs: first, stage: 0 }, s + 25 * h), -1);
  assert.equal(dueStage({ startMs: s, firstMs: first, stage: 0 }, first + 24 * h), 1);
  assert.equal(dueStage({ startMs: s, firstMs: first, stage: 1 }, first + 48 * h), 2);
  assert.equal(dueStage({ startMs: s, firstMs: first, stage: 2 }, first + 99 * h), -1);
  assert.equal(nextAt({ startMs: s, firstMs: first }, 2), null);
});

test('고르기：반경 안만, 보호자 본인·이미 받은 사람·중복은 빼고', () => {
  const tokens = [
    tk('near', 35.7125, 139.7775), // 약 0.2km
    tk('asakusa', 35.7125, 139.7975), // 약 1.8km
    tk('kinshicho', 35.7125, 139.8225), // 약 4.1km
    tk('shinjuku', 35.6875, 139.7025), // 약 7.4km（5km 밖이라 안 감）
    tk('owner', 35.7125, 139.7775, { uid: 'boss' }),
    tk('near', 35.7125, 139.7775), // 같은 토큰 두 번
  ];
  assert.deepEqual(pickTokens(tokens, { at: ueno, radiusKm: 1.6, ownerUid: 'boss' }).map((x) => x.id), ['near']);
  assert.deepEqual(pickTokens(tokens, { at: ueno, radiusKm: 3, ownerUid: 'boss', sent: ['near'] }).map((x) => x.id), ['asakusa']);
  assert.deepEqual(pickTokens(tokens, { at: ueno, radiusKm: 5, ownerUid: 'boss', sent: ['near', 'asakusa'] }).map((x) => x.id), ['kinshicho']);
});

test('내 동네가 없는 예전 토큰은 마지막 단계에서만 같은 지역이면', () => {
  const old = [{ id: 'old', uid: 'x', region: 'JP-13' }, { id: 'osaka', uid: 'y', region: 'JP-27' }, { id: 'japan', uid: 'z', region: 'JP' }];
  assert.deepEqual(pickTokens(old, { at: ueno, radiusKm: 3, region: 'JP-13' }), []);
  assert.deepEqual(pickTokens(old, { at: ueno, radiusKm: 5, region: 'JP-13', last: true }).map((x) => x.id), ['old', 'japan']);
});

test('위도 범위와 언제부터 글', () => {
  const [a, b] = latBand(35.7, 11.1);
  assert.ok(Math.abs(a - 35.6) < 1e-9 && Math.abs(b - 35.8) < 1e-9);
  assert.equal(sinceText('2026-12-15', '2026-12-20', 1), ' (12/15부터)');
  assert.equal(sinceText('2026-12-20', '2026-12-20', 1), '');
  assert.equal(sinceText('', '2026-12-20', 0), '');
});

test('안전장치：사진·핀·날짜·공개가 다 있어야 시작', () => {
  const ok = { lost: true, lostPublic: true, photos: ['a'], lostLat: 35.7, lostLng: 139.7, lostDate: '2026-12-20' };
  assert.equal(eligible(ok), true);
  for (const k of ['photos', 'lostLat', 'lostDate']) assert.equal(eligible({ ...ok, [k]: undefined }), false, k);
  assert.equal(eligible({ ...ok, photos: [] }), false);
  assert.equal(eligible({ ...ok, lostPublic: false }), false);
});

test('안전장치：밤 10시~아침 7시（도쿄）는 보내지 않음', () => {
  const at = (h) => Date.UTC(2026, 11, 20, h - 9); // 도쿄 h시
  assert.equal(isQuiet(at(21)), false);
  assert.equal(isQuiet(at(22)), true);
  assert.equal(isQuiet(at(3 + 24)), true);
  assert.equal(isQuiet(at(7 + 24)), false);
});

test('안전장치：보호자는 7일에 2번 시작, 받는 사람은 7일에 3번까지', () => {
  const now = Date.UTC(2026, 11, 20);
  const d = 864e5;
  assert.equal(canStart([now - d], now), true);
  assert.equal(canStart([now - d, now - 2 * d], now), false);
  assert.equal(canStart([now - 8 * d, now - 9 * d], now), true);
  assert.equal(canReceive([now - d, now - 2 * d], now), true);
  assert.equal(canReceive([now - d, now - 2 * d, now - 3 * d], now), false);
  assert.deepEqual(lastWeek([now - 8 * d, now - d, 'x'], now), [now - d]);
});

test('밤에는 「밤에도 받기」를 켠 사람만', () => {
  const tokens = [tk('day', 35.7125, 139.7775), tk('owl', 35.7125, 139.7776, { night: true })];
  assert.deepEqual(pickTokens(tokens, { at: ueno, radiusKm: 1.6, nightOnly: true }).map((x) => x.id), ['owl']);
  assert.deepEqual(pickTokens(tokens, { at: ueno, radiusKm: 1.6, sent: ['owl'] }).map((x) => x.id), ['day']);
});
