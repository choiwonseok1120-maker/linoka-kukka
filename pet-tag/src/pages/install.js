// /install：このリンクを開くだけでアプリ（ホーム画面のアイコン）を入れられるページ
import '../i18n.js';
import { t } from '../i18n.js';

const box = document.querySelector('#inst');
const ua = navigator.userAgent;
const ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const android = /Android/.test(ua);
const inApp = /KAKAOTALK|Instagram|FBAN|FBAV|Line\/|NAVER|DaumApps/i.test(ua);
const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
const url = `${location.origin}/install`;

const h = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  e.append(...kids.filter(Boolean));
  return e;
};
const steps = (...items) => h('ol', { class: 'inst-steps' }, ...items.map((s) => h('li', {}, s)));
const show = (...nodes) => box.replaceChildren(...nodes.filter(Boolean));

if (standalone) {
  show(h('p', { class: 'msg ok' }, t('instDone')), h('a', { class: 'btn primary', href: '/mypage' }, t('instOpen')));
} else if (inApp) {
  // カカオトーク・インスタなどのアプリ内ブラウザではインストールできないので、ふつうのブラウザで開き直す
  const ext = /KAKAOTALK/i.test(ua)
    ? `kakaotalk://web/openExternal?url=${encodeURIComponent(url)}`
    : android ? `intent://${location.host}/install#Intent;scheme=https;package=com.android.chrome;end` : null;
  show(
    h('p', { class: 'msg error' }, t(ios ? 'instInAppIos' : 'instInApp')),
    ext ? h('a', { class: 'btn primary', href: ext }, t(ios ? 'instOpenSafari' : 'instOpenChrome')) : null,
    !ext ? steps(t('instInAppStep1'), t('instInAppStep2')) : null,
  );
  if (ext) setTimeout(() => { location.href = ext; }, 400);
} else if (ios) {
  show(
    h('p', {}, t('instIosLead')),
    steps(t('instIos1'), t('instIos2'), t('instIos3')),
    h('p', { class: 'small' }, t('instIosNote')),
  );
} else {
  const btn = h('button', { type: 'button', class: 'primary inst-btn', hidden: '' }, `📲 ${t('instBtn')}`);
  const manual = h('div', { hidden: '' }, h('p', {}, t('instManual')), steps(t('instAnd1'), t('instAnd2')));
  show(btn, manual);
  let ev = null;
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); ev = e; btn.hidden = false; manual.hidden = true; });
  btn.addEventListener('click', async () => {
    if (!ev) return;
    ev.prompt();
    const r = await ev.userChoice.catch(() => null);
    if (r?.outcome === 'accepted') show(h('p', { class: 'msg ok' }, t('instThanks')));
  });
  addEventListener('appinstalled', () => show(h('p', { class: 'msg ok' }, t('instThanks'))));
  setTimeout(() => { if (!ev) manual.hidden = false; }, 2500);
}

// 방문 통계（이 화면은 core.js 를 쓰지 않으므로 따로 켠다）
import('../analytics.js').then((m) => m.startAnalytics());
