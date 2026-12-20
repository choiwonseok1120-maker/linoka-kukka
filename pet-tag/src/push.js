// 近所の迷子のお知らせ（プッシュ通知）を受け取る設定
import { getMessaging, getToken, deleteToken, isSupported } from 'firebase/messaging';
import { doc, getDoc, setDoc, deleteDoc, serverTimestamp } from 'firebase/firestore';
import { app, db, el, t, lang, showMessage } from './app.js';
import { cachedDocData } from './cache.js';

const KEY = 'pushToken';
const CELL = 'pushCell';
const NIGHT = 'pushNight';

// 「내 동네」：정확한 집이 아니라 약 500m 칸의 가운데 좌표만 저장한다（0.005도 칸. 남북 약 550m, 도쿄에서 동서 약 450m）
// 서버는 이 칸과 잃어버린 곳 사이 거리로 1.6km → 5km → 10km 알림을 보낸다
const STEP = 0.005;
export const cellOf = (p) => ({
  lat: Math.round((Math.floor(p.lat / STEP) * STEP + STEP / 2) * 1e4) / 1e4,
  lng: Math.round((Math.floor(p.lng / STEP) * STEP + STEP / 2) * 1e4) / 1e4,
});
const savedCell = () => { try { const c = JSON.parse(localStorage.getItem(CELL) || 'null'); return typeof c?.lat === 'number' ? c : null; } catch { return null; } };

// 한 페이지에서 한 번만 받는다（여러 곳에서 불러도 같은 결과를 함께 기다린다）
let keyReady = null;
export function vapidKey() {
  keyReady ??= cachedDocData(db, 'config/push').then((v) => v?.vapidKey || '');
  return keyReady;
}

// 地域を変えたら、登録してある端末の地域も変える
const tokenDoc = (user, [region, region2]) => {
  const c = savedCell();
  const night = localStorage.getItem(NIGHT) === '1';
  return { uid: user.uid, region, ...(region2 ? { region2 } : {}), ...(c ? { cellLat: c.lat, cellLng: c.lng } : {}), ...(night ? { night: true } : {}), lang, updatedAt: serverTimestamp() };
};

// 地域（最大2つ）を変えたら、登録してある端末の地域も変える
export async function updatePushRegion(user, regions) {
  const token = localStorage.getItem(KEY);
  if (!token) return;
  if (!regions.length) { await deleteDoc(doc(db, 'pushTokens', token)).catch(() => {}); return; }
  await setDoc(doc(db, 'pushTokens', token), tokenDoc(user, regions)).catch(() => {});
}

export async function pushBox(user, getRegions) {
  const key = await vapidKey();
  const box = el('div', { class: 'push-box' });
  const head = el('p', { class: 'push-head' }, el('b', {}, `🔔 ${t('pushH')}`), el('span', {}, t('pushHelp')));
  // まだ準備中（管理画面で鍵が設定されていない）：できることだけ伝える
  if (!key) { box.append(head, el('p', { class: 'small push-soon' }, t('pushSoon'))); return box; }
  const msg = el('div');
  const ok = await isSupported().catch(() => false);
  const ios = /iPhone|iPad/.test(navigator.userAgent);
  if (!ok || !('Notification' in window)) {
    box.append(head, el('p', { class: 'small' }, ios ? t('pushIos') : t('pushUnsupported')));
    return box;
  }
  // 「내 동네」정하기（지도에서 대충 찍기 → 약 500m 칸으로 뭉개서 저장）
  const dong = el('div', { class: 'push-dong' });
  const drawDong = () => {
    const c = savedCell();
    const btn = el('button', { type: 'button' }, c ? `📍 ${t('dongChange')}` : `📍 ${t('dongPick')}`);
    btn.addEventListener('click', async () => {
      btn.disabled = true;
      const { placePicker } = await import('./geo.js');
      const pick = placePicker({ lat: c?.lat, lng: c?.lng, help: 'dongHelp' });
      const save = el('button', { type: 'button', class: 'primary' }, t('dongSave'));
      const cancel = el('button', { type: 'button', class: 'linkish' }, t('close'));
      save.addEventListener('click', async () => {
        const p = pick.value();
        if (!p) { showMessage(msg, t('dongNeed')); return; }
        localStorage.setItem(CELL, JSON.stringify(cellOf(p)));
        const token = localStorage.getItem(KEY);
        if (token) await setDoc(doc(db, 'pushTokens', token), tokenDoc(user, getRegions())).catch((e) => console.error(e));
        showMessage(msg, t('dongSaved'), 'ok');
        drawDong();
      });
      cancel.addEventListener('click', drawDong);
      dong.replaceChildren(el('b', {}, `📍 ${t('dongH')}`), pick.box, el('div', { class: 'row' }, save, cancel));
    });
    dong.replaceChildren(c ? el('p', { class: 'small push-on' }, `✓ ${t('dongSet')}`) : el('p', { class: 'small' }, t('dongWhy')), btn);
  };
  drawDong();
  const draw = () => {
    const on = !!localStorage.getItem(KEY) && Notification.permission === 'granted';
    if (on) {
      const off = el('button', { type: 'button' }, t('pushOff'));
      off.addEventListener('click', async () => {
        const token = localStorage.getItem(KEY);
        await deleteDoc(doc(db, 'pushTokens', token)).catch(() => {});
        await deleteToken(getMessaging(app)).catch(() => {});
        localStorage.removeItem(KEY);
        draw();
      });
      // 「밤에도 받기」（고른 사람만 밤 10시~아침 7시에도 받음）
      const nightCb = el('input', { type: 'checkbox' });
      nightCb.checked = localStorage.getItem(NIGHT) === '1';
      nightCb.addEventListener('change', async () => {
        if (nightCb.checked) localStorage.setItem(NIGHT, '1'); else localStorage.removeItem(NIGHT);
        const token = localStorage.getItem(KEY);
        if (token) await setDoc(doc(db, 'pushTokens', token), tokenDoc(user, getRegions())).catch((e) => console.error(e));
      });
      const nightRow = el('label', { class: 'check push-night' }, nightCb, el('span', {}, t('pushNight'), el('small', { class: 'hint' }, t('pushNightHelp'))));
      box.replaceChildren(head, el('p', { class: 'push-on' }, `✓ ${t('pushOnNow')}`), dong, nightRow, off, msg);
    } else {
      const btn = el('button', { type: 'button', class: 'primary' }, `🔔 ${t('pushOn')}`);
      btn.addEventListener('click', async () => {
        const regions = getRegions();
        if (!regions.length) { showMessage(msg, t('pushNeedRegion')); return; }
        if (!savedCell()) { showMessage(msg, t('dongNeed')); return; }
        btn.disabled = true;
        try {
          if (await Notification.requestPermission() !== 'granted') { showMessage(msg, t('pushDenied')); btn.disabled = false; return; }
          const reg = await navigator.serviceWorker.register('/sw.js');
          const token = await getToken(getMessaging(app), { vapidKey: key, serviceWorkerRegistration: reg });
          await setDoc(doc(db, 'pushTokens', token), tokenDoc(user, regions));
          localStorage.setItem(KEY, token);
          draw();
        } catch (e) {
          console.error(e);
          showMessage(msg, `${t('saveFailed')} (${e?.code || e?.message || e})`);
          btn.disabled = false;
        }
      });
      box.replaceChildren(head, dong, btn, msg);
    }
  };
  draw();
  return box;
}
