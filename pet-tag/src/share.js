// 共有：スマホの共有メニュー（カカオトーク・LINE・インスタなど）を開く。無いときはリンクをコピー
import { el, t } from './core.js';

export async function shareLink({ url, title, text }) {
  if (navigator.share) {
    try { await navigator.share({ url, title, text }); return true; } catch (e) { if (e?.name === 'AbortError') return false; }
  }
  try { await navigator.clipboard.writeText(`${text}\n${url}`); toast(t('shareCopied')); return true; }
  catch { prompt(t('shareCopy'), url); return true; }
}

export function shareButton(opts, cls = '', label = '') {
  const b = el('button', { type: 'button', class: `share-btn ${cls}` }, label || `📤 ${t('shareBtn')}`);
  b.addEventListener('click', () => shareLink(typeof opts === 'function' ? opts() : opts));
  return b;
}

export function toast(msg) {
  const n = el('div', { class: 'toast' }, msg);
  document.body.append(n);
  setTimeout(() => n.remove(), 2200);
}
