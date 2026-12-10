// 迷子チラシ（1080×1350 の画像）をスマホの中だけで作る。SNS に載せたり印刷したりできる
import qrcode from 'qrcode-generator';
import { el, t } from './core.js';
import { toast } from './share.js';

const W = 1080;
const H = 1350;
const FONT = '"Noto Sans JP","Noto Sans KR","Hiragino Sans","Apple SD Gothic Neo","Malgun Gothic",sans-serif';

function wrap(ctx, text, maxW, maxLines) {
  const lines = [];
  for (const para of String(text || '').split('\n')) {
    let cur = '';
    for (const ch of para) {
      if (ctx.measureText(cur + ch).width > maxW && cur) { lines.push(cur); cur = ch.trimStart(); } else cur += ch;
    }
    lines.push(cur);
  }
  if (lines.length > maxLines) { lines.length = maxLines; lines[maxLines - 1] = `${lines[maxLines - 1].slice(0, -1)}…`; }
  return lines;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function loadImage(src) {
  return new Promise((res) => {
    if (!src) { res(null); return; }
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = () => res(null);
    img.src = src;
  });
}

export async function drawPoster({ name, info, message, phone, photo, url }) {
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fffaf3'; ctx.fillRect(0, 0, W, H);

  // 上の赤い帯
  ctx.fillStyle = '#d93a2b'; ctx.fillRect(0, 0, W, 200);
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `900 92px ${FONT}`;
  ctx.fillText(t('posterTitle'), W / 2, 104, W - 80);

  // 写真
  const img = await loadImage(photo);
  const px = 60; const py = 240; const pw = W - 120; const ph = 600;
  ctx.save(); roundRect(ctx, px, py, pw, ph, 36); ctx.clip();
  ctx.fillStyle = '#eee6da'; ctx.fillRect(px, py, pw, ph);
  if (img) {
    const s = Math.max(pw / img.width, ph / img.height);
    const w = img.width * s; const h = img.height * s;
    ctx.drawImage(img, px + (pw - w) / 2, py + (ph - h) / 2, w, h);
  }
  ctx.restore();

  // 名前・情報・状況
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = '#2b2620';
  ctx.font = `800 84px ${FONT}`; ctx.fillText(name || '', 60, 940, 700);
  ctx.font = `500 36px ${FONT}`; ctx.fillStyle = '#6b6257';
  if (info) ctx.fillText(info, 60, 995, 700);
  ctx.font = `500 34px ${FONT}`; ctx.fillStyle = '#3d362e';
  wrap(ctx, message, 680, 4).forEach((line, i) => ctx.fillText(line, 60, 1055 + i * 46));

  // 電話
  if (phone) {
    ctx.fillStyle = '#2f6b4f'; roundRect(ctx, 60, 1220, 680, 90, 45); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = `800 46px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(`☎ ${phone}`, 400, 1266, 640);
  }

  // QR（読み取ると公開ページ）
  const q = qrcode(0, 'M');
  q.addData(url); q.make();
  const n = q.getModuleCount(); const size = 250; const cell = size / (n + 8);
  const qx = W - 60 - size; const qy = 930;
  ctx.fillStyle = '#fff'; roundRect(ctx, qx, qy, size, size, 18); ctx.fill();
  ctx.fillStyle = '#000';
  for (let r = 0; r < n; r++) for (let col = 0; col < n; col++) {
    if (q.isDark(r, col)) ctx.fillRect(qx + (col + 4) * cell, qy + (r + 4) * cell, Math.ceil(cell), Math.ceil(cell));
  }
  ctx.fillStyle = '#6b6257'; ctx.font = `600 24px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  wrap(ctx, t('posterScan'), size + 20, 2).forEach((line, i) => ctx.fillText(line, qx + size / 2, qy + size + 36 + i * 30));
  return c;
}

// 作った画像を全画面で見せて、保存・共有できるようにする
export async function openPoster(data) {
  const canvas = await drawPoster(data);
  const blob = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', 0.9));
  const url = URL.createObjectURL(blob);
  const file = new File([blob], `${data.name || 'poster'}.jpg`, { type: 'image/jpeg' });
  const close = el('button', { type: 'button', class: 'v-close', 'aria-label': 'close' }, '×');
  const save = el('a', { class: 'btn primary', href: url, download: file.name }, `⬇ ${t('posterSave')}`);
  const btns = [save];
  if (navigator.canShare?.({ files: [file] })) {
    const sh = el('button', { type: 'button', class: 'btn' }, `📤 ${t('shareBtn')}`);
    sh.addEventListener('click', () => navigator.share({ files: [file], title: t('posterTitle') }).catch(() => {}));
    btns.push(sh);
  }
  const pop = el('div', { class: 'poster-pop' }, el('img', { src: url, alt: t('posterTitle') }), el('div', { class: 'row' }, ...btns), close);
  const done = () => { pop.remove(); document.body.classList.remove('no-scroll'); URL.revokeObjectURL(url); };
  close.addEventListener('click', done);
  save.addEventListener('click', () => setTimeout(() => toast(t('posterSaved')), 300));
  document.body.classList.add('no-scroll');
  document.body.append(pop);
}
