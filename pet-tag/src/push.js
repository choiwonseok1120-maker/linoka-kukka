// 近所の迷子のお知らせ（プッシュ通知）を受け取る設定
import { getMessaging, getToken, deleteToken, isSupported } from 'firebase/messaging';
import { doc, getDoc, setDoc, deleteDoc, serverTimestamp } from 'firebase/firestore';
import { app, db, el, t, lang, showMessage } from './app.js';

const KEY = 'pushToken';

async function vapidKey() {
  return (await getDoc(doc(db, 'config', 'push')).catch(() => null))?.data()?.vapidKey || '';
}

// 地域を変えたら、登録してある端末の地域も変える
export async function updatePushRegion(user, region) {
  const token = localStorage.getItem(KEY);
  if (!token) return;
  if (!region) { await deleteDoc(doc(db, 'pushTokens', token)).catch(() => {}); return; }
  await setDoc(doc(db, 'pushTokens', token), { uid: user.uid, region, lang, updatedAt: serverTimestamp() }).catch(() => {});
}

export async function pushBox(user, getRegion) {
  const key = await vapidKey();
  if (!key) return null; // まだ準備中（管理画面で鍵が設定されていない）
  const box = el('div', { class: 'push-box' });
  const msg = el('div');
  const ok = await isSupported().catch(() => false);
  const ios = /iPhone|iPad/.test(navigator.userAgent);
  if (!ok || !('Notification' in window)) {
    box.append(el('p', { class: 'small' }, ios ? t('pushIos') : t('pushUnsupported')));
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
      box.replaceChildren(el('p', { class: 'push-on' }, `🔔 ${t('pushOnNow')}`), off, msg);
    } else {
      const btn = el('button', { type: 'button', class: 'primary' }, `🔔 ${t('pushOn')}`);
      btn.addEventListener('click', async () => {
        const region = getRegion();
        if (!region) { showMessage(msg, t('pushNeedRegion')); return; }
        btn.disabled = true;
        try {
          if (await Notification.requestPermission() !== 'granted') { showMessage(msg, t('pushDenied')); btn.disabled = false; return; }
          const reg = await navigator.serviceWorker.register('/sw.js');
          const token = await getToken(getMessaging(app), { vapidKey: key, serviceWorkerRegistration: reg });
          await setDoc(doc(db, 'pushTokens', token), { uid: user.uid, region, lang, updatedAt: serverTimestamp() });
          localStorage.setItem(KEY, token);
          draw();
        } catch (e) {
          console.error(e);
          showMessage(msg, `${t('saveFailed')} (${e?.code || e?.message || e})`);
          btn.disabled = false;
        }
      });
      box.replaceChildren(btn, el('p', { class: 'small' }, t('pushHelp')), msg);
    }
  };
  draw();
  return box;
}
