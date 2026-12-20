// 共通（軽量）：Firebase の初期化、写真 URL、画面部品
import { initializeApp } from 'firebase/app';
import { lang, t } from './i18n.js';

// 종류 칸（자유 입력）이 고양이인지
export const isCat = (v) => /猫|ねこ|ネコ|にゃん|고양이|냥|\bcats?\b|kitten/i.test(v || '');

export * from './i18n.js';

export const LOCAL = ['localhost', '127.0.0.1'].includes(location.hostname);

async function loadConfig() {
  if (LOCAL) {
    return { projectId: 'demo-pettag', apiKey: 'demo-key', authDomain: 'localhost' };
  }
  // Firebase Hosting が自動で用意する設定ファイル
  const res = await fetch('/__/firebase/init.json');
  return res.json();
}

const config = await loadConfig();
export const app = initializeApp(config);

// 방문 통계는 화면을 늦추지 않도록 따로 불러온다
import('./analytics.js').then((m) => m.startAnalytics(app));

// 写真はデータベースの photos/{写真ID} に JPEG のまま入っている（無料プランで使えるように）
// 読み込んだ写真データを <img> で表示できる URL にする
export function photoSrc(snap) {
  if (!snap?.exists()) return '';
  return URL.createObjectURL(new Blob([snap.data().jpeg.toUint8Array()], { type: 'image/jpeg' }));
}

// ---------- 画面部品 ----------
// append / prepend / replaceChildren に null が渡ると「null」という文字が出てしまう（DOM の仕様）。
// 条件つきで部品を並べる書き方（cond ? el(...) : null）が多いので、null・undefined・false は無視する
if (typeof Element !== 'undefined') for (const name of ['append', 'prepend', 'replaceChildren']) {
  for (const proto of [Element.prototype, DocumentFragment.prototype, Document.prototype]) {
    const orig = proto[name];
    if (!orig || orig.__skipsNull) continue;
    const wrapped = function (...nodes) { return orig.apply(this, nodes.filter((n) => n !== null && n !== undefined && n !== false)); };
    wrapped.__skipsNull = true;
    proto[name] = wrapped;
  }
}

export const $ = (sel, root = document) => root.querySelector(sel);

// el('div', {class: 'x'}, 'text', child) — 文字は textContent で入れるので安全
export function el(tag, attrs = {}, ...children) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat()) {
    if (c === undefined || c === null || c === false) continue;
    e.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return e;
}

// 保存された文が「null」などの文字だけのときは空として扱う
export const txt = (v) => {
  if (typeof v !== 'string') return '';
  const s = v.normalize('NFKC').replace(/[\p{Cf}\p{Cc}\u034f\u115f\u1160\u3164\uffa0]/gu, (c) => (c === '\n' ? c : '')).trim();
  // 글자·숫자만 남겨서「null」「nullnull」「"null"」などなら空（見えない文字がついていても）
  // 見た目が同じ文字（I・1・| → l、全角など）もそろえてから比べる
  const core = s.replace(/[^\p{L}\p{N}|]/gu, '').toLowerCase().replace(/[i1|ıіӏ]/g, 'l').replace(/[υս]/g, 'u').replace(/[ո]/g, 'n');
  return core && /^(null|undefined|none|nil|nan)+$/.test(core) ? '' : s;
};

// 잃어버린 날과 며칠째인지（lostDate が無い古いデータは更新日で）
export const todayStr = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
export function lostSince(p) {
  let d = /^\d{4}-\d{2}-\d{2}$/.test(p?.lostDate || '') ? p.lostDate : '';
  if (!d && p?.updatedAt?.toDate) { const u = p.updatedAt.toDate(); d = new Date(u - u.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); }
  if (!d) return '';
  const [y, m, dd] = d.split('-').map(Number);
  const day = new Date(y, m - 1, dd);
  const n = Math.max(1, Math.floor((new Date(new Date().toDateString()) - day) / 864e5) + 1);
  const date = new Intl.DateTimeFormat(lang === 'ja' ? 'ja-JP' : lang === 'ko' ? 'ko-KR' : 'en-US', { month: 'long', day: 'numeric', ...(y !== new Date().getFullYear() ? { year: 'numeric' } : {}) }).format(day);
  return t('lostSince', { date, n });
}

export function param(name) {
  return new URLSearchParams(location.search).get(name);
}

export function showMessage(target, text, kind = 'error') {
  target.replaceChildren(text ? el('p', { class: `msg ${kind}`, role: kind === 'error' ? 'alert' : 'status' }, text) : '');
}

// ---------- ID ----------
const ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; // 0/O・1/I を除く
export function randomId(len) {
  const bytes = crypto.getRandomValues(new Uint8Array(len));
  return Array.from(bytes, (b) => ALPHABET[b % 32]).join('');
}
export function normalizeCode(s) {
  return (s || '').toUpperCase().replace(/[^0-9A-Z]/g, '');
}
export function formatCode(code) {
  return code.length === 10 ? `${code.slice(0, 5)}-${code.slice(5)}` : code;
}


// 전화번호 바로잡기（2026-12-20）：국가번호 뒤에 남은 0 을 뺀다（+82 010… → +82 10…, +81 090… → +81 90…）.
// 이탈리아（+39）처럼 0 을 그대로 쓰는 나라는 건드리지 않는다. 저장할 때와 화면・전화 걸기 링크에서 같이 쓴다
const DROP0 = ['1', '7', '20', '27', '30', '31', '32', '33', '34', '36', '40', '41', '43', '44', '45', '46', '47', '48', '49', '51', '52', '54', '55', '56', '57', '60', '61', '62', '63', '64', '65', '66', '81', '82', '84', '86', '90', '91', '351', '353', '358', '852', '853', '886', '971'];
export function fixPhone(v) {
  const s = String(v || '').trim();
  const m = s.match(/^\+\s*(\d{1,3})[\s\-.()]*0(?=\d)/);
  if (!m) return s;
  for (let n = 3; n >= 1; n--) {
    const cc = m[1].slice(0, n);
    if (m[1].length === n && DROP0.includes(cc)) return s.replace(/^\+\s*(\d{1,3})[\s\-.()]*0/, `+${cc} `).replace(/\s{2,}/g, ' ');
  }
  // 「+820…」처럼 붙여 쓴 경우：앞에서부터 아는 국가번호를 찾는다
  const d = s.replace(/^\+\s*/, '');
  for (const cc of DROP0.slice().sort((a, b) => b.length - a.length)) {
    if (d.startsWith(`${cc}0`)) return `+${cc} ${d.slice(cc.length + 1)}`;
  }
  return s;
}
export const telHref = (v) => fixPhone(v).replace(/[^0-9+]/g, '');
