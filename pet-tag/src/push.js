// 近所の迷子のお知らせ（プッシュ通知）を受け取る設定
import { getMessaging, getToken, deleteToken, isSupported } from 'firebase/messaging';
import { doc, getDoc, setDoc, deleteDoc, serverTimestamp } from 'firebase/firestore';
import { app, db, el, t, lang, showMessage } from './app.js';
import { cachedDocData } from './cache.js';

const KEY = 'pushToken';

// 한 페이지에서 한 번만 받는다（여러 곳에서 불러도 같은 결과를 함께 기다린다）
let keyReady = null;
export function vapidKey() {
  keyReady ??= cachedDocData(db, 'config/push').then((v) => v?.vapidKey || '');
  return keyReady;
}

// 地域を変えたら、登録してある端末の地域も変える
const tokenDoc = (user, [region, region2]) => ({ uid: user.uid, region, ...(region2 ? { region2 } : {}), lang, updatedAt: serverTimestamp() });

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
      box.replaceChildren(head, el('p', { class: 'push-on' }, `✓ ${t('pushOnNow')}`), off, msg);
    } else {
      const btn = el('button', { type: 'button', class: 'primary' }, `🔔 ${t('pushOn')}`);
      btn.addEventListener('click', async () => {
        const regions = getRegions();
        if (!regions.length) { showMessage(msg, t('pushNeedRegion')); return; }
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
      box.replaceChildren(head, btn, msg);
    }
  };
  draw();
  return box;
}
