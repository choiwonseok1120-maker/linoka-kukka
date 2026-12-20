// node --test functions/alertlogic.test.mjs（설치 없이 실행）
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { km, pickTokens, dueStage, nextAt, latBand, sinceText, STAGES } from './alertlogic.js';

const ueno = { lat: 35.7141, lng: 139.7774 };
const tk = (id, lat, lng, extra = {}) => ({ id, uid: `u-${id}`, cellLat: lat, cellLng: lng, region: 'JP-13', ...extra });

test('거리：우에노에서 아사쿠사는 약 2km, 신주쿠는 약 7km', () => {
  assert.ok(Math.abs(km(ueno, { lat: 35.7148, lng: 139.7967 }) - 1.75) < 0.2);
  assert.ok(Math.abs(km(ueno, { lat: 35.6896, lng: 139.7006 }) - 7.5) < 0.5);
});

test('단계：1.7km → 24시간 뒤 5km → 48시간 뒤 10km', () => {
  assert.deepEqual(STAGES.map((s) => s.km), [1.7, 5, 10]);
  const s = Date.UTC(2026, 11, 20, 0);
  assert.equal(dueStage({ startMs: s, stage: 0 }, s + 23 * 3600e3), -1);
  assert.equal(dueStage({ startMs: s, stage: 0 }, s + 24 * 3600e3), 1);
  assert.equal(dueStage({ startMs: s, stage: 1 }, s + 47 * 3600e3), -1);
  assert.equal(dueStage({ startMs: s, stage: 1 }, s + 49 * 3600e3), 2);
  assert.equal(dueStage({ startMs: s, stage: 2 }, s + 99 * 3600e3), -1);
  assert.equal(nextAt(s, 0), s + 24 * 3600e3);
  assert.equal(nextAt(s, 2), null);
});

test('고르기：반경 안만, 보호자 본인·이미 받은 사람·중복은 빼고', () => {
  const tokens = [
    tk('near', 35.7125, 139.7775), // 약 0.2km
    tk('asakusa', 35.7125, 139.7975), // 약 1.8km
    tk('shinjuku', 35.6875, 139.7025), // 약 7.4km
    tk('owner', 35.7125, 139.7775, { uid: 'boss' }),
    tk('near', 35.7125, 139.7775), // 같은 토큰 두 번
  ];
  assert.deepEqual(pickTokens(tokens, { at: ueno, radiusKm: 1.7, ownerUid: 'boss' }).map((x) => x.id), ['near']);
  assert.deepEqual(pickTokens(tokens, { at: ueno, radiusKm: 5, ownerUid: 'boss', sent: ['near'] }).map((x) => x.id), ['asakusa']);
  assert.deepEqual(pickTokens(tokens, { at: ueno, radiusKm: 10, ownerUid: 'boss', sent: ['near', 'asakusa'] }).map((x) => x.id), ['shinjuku']);
});

test('내 동네가 없는 예전 토큰은 마지막 단계에서만 같은 지역이면', () => {
  const old = [{ id: 'old', uid: 'x', region: 'JP-13' }, { id: 'osaka', uid: 'y', region: 'JP-27' }, { id: 'japan', uid: 'z', region: 'JP' }];
  assert.deepEqual(pickTokens(old, { at: ueno, radiusKm: 5, region: 'JP-13' }), []);
  assert.deepEqual(pickTokens(old, { at: ueno, radiusKm: 10, region: 'JP-13', last: true }).map((x) => x.id), ['old', 'japan']);
});

test('위도 범위와 언제부터 글', () => {
  const [a, b] = latBand(35.7, 11.1);
  assert.ok(Math.abs(a - 35.6) < 1e-9 && Math.abs(b - 35.8) < 1e-9);
  assert.equal(sinceText('2026-12-15', '2026-12-20', 1), ' (12/15부터)');
  assert.equal(sinceText('2026-12-20', '2026-12-20', 1), '');
  assert.equal(sinceText('', '2026-12-20', 0), '');
});
