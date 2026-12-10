// 共通（軽量）：Firebase の初期化、写真 URL、画面部品
import { initializeApp } from 'firebase/app';
import './i18n.js';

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

// 写真はデータベースの photos/{写真ID} に JPEG のまま入っている（無料プランで使えるように）
// 読み込んだ写真データを <img> で表示できる URL にする
export function photoSrc(snap) {
  if (!snap?.exists()) return '';
  return URL.createObjectURL(new Blob([snap.data().jpeg.toUint8Array()], { type: 'image/jpeg' }));
}

// ---------- 画面部品 ----------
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
  const s = v.normalize('NFKC').replace(/[\u200b-\u200f\u2060\ufeff]/g, '').trim();
  // 「null」「nullnull」「null null」なども空として扱う
  return /^(?:[\s"'「『(（\[,、.。」』)）\]]*(?:null|undefined|none|nil|nan))+[\s"'「『(（\[,、.。」』)）\]]*$/i.test(s) ? '' : s;
};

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

