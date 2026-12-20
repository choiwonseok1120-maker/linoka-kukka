// 迷子チラシ（A4 の縦長・1200×1697）をスマホの中だけで作る。印刷にも SNS にも使える
import qrcode from 'qrcode-generator';
import { el, t, fixPhone } from './core.js';
import { toast } from './share.js';
import { jpegToPdf } from './pdf.js';

const W = 1200;
const H = 1697;
const M = 60; // 左右の余白
const FONT = '"Noto Sans JP","Noto Sans KR","Hiragino Sans","Apple SD Gothic Neo","Malgun Gothic",sans-serif';

function wrap(ctx, text, maxW, maxLines) {
  const lines = [];
  for (const para of String(text || '').split('\n')) {
    let cur = '';
    for (const ch of para) {
      if (ctx.measureText(cur + ch).width > maxW && cur) { lines.push(cur); cur = ch.trimStart(); } else cur += ch;
    }
    if (cur) lines.push(cur);
  }
  if (lines.length > maxLines) { lines.length = maxLines; lines[maxLines - 1] = `${lines[maxLines - 1].slice(0, -1)}…`; }
  return lines;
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

// 写真を切らずに枠の中へ全体を入れる。すき間は同じ写真をぼかして薄く敷く
function photoBox(ctx, img, x, y, w, h, r) {
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.clip();
  ctx.fillStyle = '#eee6da'; ctx.fillRect(x, y, w, h);
  if (img) {
    const c = Math.max(w / img.width, h / img.height);
    ctx.filter = 'blur(28px)';
    ctx.drawImage(img, x + (w - img.width * c) / 2, y + (h - img.height * c) / 2, img.width * c, img.height * c);
    ctx.filter = 'none';
    ctx.fillStyle = 'rgba(255,250,243,.55)'; ctx.fillRect(x, y, w, h);
    const s = Math.min(w / img.width, h / img.height);
    ctx.drawImage(img, x + (w - img.width * s) / 2, y + (h - img.height * s) / 2, img.width * s, img.height * s);
  }
  ctx.restore();
}

// 写真の並べ方の候補（x, y, w, h）。1枚：大きく／2枚：左右か上下／3〜5枚：大きな1枚＋下か右に小さく
function layouts(n, x0, y0, w, h, gap) {
  if (n <= 1) return [[[x0, y0, w, h]]];
  if (n === 2) {
    const cw = (w - gap) / 2; const ch = (h - gap) / 2;
    return [[[x0, y0, cw, h], [x0 + cw + gap, y0, cw, h]], [[x0, y0, w, ch], [x0, y0 + ch + gap, w, ch]]];
  }
  const k = n - 1;
  const mainH = Math.round(h * 0.64); const th = h - mainH - gap; const tw = (w - gap * (k - 1)) / k;
  const below = [[x0, y0, w, mainH], ...Array.from({ length: k }, (_, i) => [x0 + i * (tw + gap), y0 + mainH + gap, tw, th])];
  const mainW = Math.round(w * 0.64); const sw = w - mainW - gap; const sh = (h - gap * (k - 1)) / k;
  const side = [[x0, y0, mainW, h], ...Array.from({ length: k }, (_, i) => [x0 + mainW + gap, y0 + i * (sh + gap), sw, sh])];
  return [below, side];
}

// 写真の形（横長・縦長）を見て、切らずにいちばん大きく見える並べ方を選ぶ（1枚目を重く数える）
export function photoLayout(imgs, x0, y0, w, h, gap) {
  const shown = (im, [, , bw, bh]) => (im ? Math.min(bw / im.width, bh / im.height) ** 2 * im.width * im.height : bw * bh * 0.5);
  let best = null; let bestScore = -1;
  for (const cand of layouts(Math.max(1, imgs.length), x0, y0, w, h, gap)) {
    const score = cand.reduce((sum, box, i) => sum + shown(imgs[i], box) * (i === 0 ? 2 : 1), 0);
    if (score > bestScore) { best = cand; bestScore = score; }
  }
  return best;
}

// data: { name, info, region, since, message, features, phone, photos: [url...], url }
export async function drawPoster(data) {
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fffaf3'; ctx.fillRect(0, 0, W, H);

  // 上の赤い帯
  ctx.fillStyle = '#d93a2b'; ctx.fillRect(0, 0, W, 180);
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `900 84px ${FONT}`;
  ctx.fillText(t('posterTitle'), W / 2, 96, W - 2 * M);

  // 写真：切らずに全体を見せる。枚数で並べ方を変える
  const imgs = (await Promise.all((data.photos || []).slice(0, 5).map(loadImage))).filter(Boolean);
  photoLayout(imgs, M, 210, W - 2 * M, 868, 18)
    .forEach(([x, y, w, h], i) => photoBox(ctx, imgs[i], x, y, w, h, i === 0 ? 32 : 22));

  // QR（右側）
  const qSize = 230; const qx = W - M - qSize; const qy = 1110;
  const q = qrcode(0, 'M');
  q.addData(data.url); q.make();
  const n = q.getModuleCount(); const cell = qSize / (n + 6);
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.roundRect(qx, qy, qSize, qSize, 18); ctx.fill();
  ctx.strokeStyle = '#e6dccd'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#000';
  for (let r = 0; r < n; r++) for (let col = 0; col < n; col++) {
    if (q.isDark(r, col)) ctx.fillRect(qx + (col + 3) * cell, qy + (r + 3) * cell, Math.ceil(cell), Math.ceil(cell));
  }
  ctx.fillStyle = '#6b6257'; ctx.font = `700 24px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.fillText(t('posterScan'), qx + qSize / 2, qy + qSize + 34, qSize + 40);

  // 文字（左側）
  const tw = qx - M - 30;
  let y = 1175;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#2b2620'; ctx.font = `800 80px ${FONT}`;
  ctx.fillText(data.name || '', M, y, tw);
  y += 54;
  ctx.fillStyle = '#6b6257'; ctx.font = `500 32px ${FONT}`;
  for (const line of wrap(ctx, data.info, tw, 2)) { ctx.fillText(line, M, y); y += 42; }
  if (data.since) { ctx.fillStyle = '#b3261e'; ctx.font = `700 30px ${FONT}`; ctx.fillText(`📅 ${data.since}`, M, y, tw); y += 42; }
  if (data.region) { ctx.fillStyle = '#b3261e'; ctx.font = `700 30px ${FONT}`; ctx.fillText(`📍 ${data.region}`, M, y, tw); y += 42; }

  const section = (label, color, text, lines) => {
    if (!text) return;
    y += 14;
    ctx.fillStyle = color; ctx.font = `800 26px ${FONT}`;
    ctx.fillText(label, M, y); y += 40;
    ctx.fillStyle = '#3d362e'; ctx.font = `500 30px ${FONT}`;
    for (const line of wrap(ctx, text, y < qy + qSize + 50 ? tw : W - 2 * M, lines)) {
      if (y > H - 135) break; // 電話の帯に重ならないように
      ctx.fillText(line, M, y); y += 40;
    }
  };
  section(t('posterLostLabel'), '#b3261e', data.message, 3);
  section(t('posterFeatLabel'), '#4a6b24', data.features, 3);

  // 電話（いちばん下）
  if (data.phone) {
    const by = H - 110;
    ctx.fillStyle = '#4a6b24'; ctx.beginPath(); ctx.roundRect(M, by, W - 2 * M, 84, 42); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = `800 46px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(`☎ ${fixPhone(data.phone)}`, W / 2, by + 44, W - 2 * M - 40);
  }
  return c;
}

// 作った画像を全画面で見せて、保存・共有できるようにする
// 이미지 저장（JPG）・PDF 저장（A4, 편의점 복사기 인쇄용）・이메일로 보내기・공유
const safeName = (s) => String(s || 'poster').replace(/[\\/:*?"<>|]/g, '').slice(0, 40) || 'poster';
export async function openPoster(data) {
  const canvas = await drawPoster(data);
  const blob = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', 0.92));
  const url = URL.createObjectURL(blob);
  const base = safeName(data.name);
  const file = new File([blob], `${base}.jpg`, { type: 'image/jpeg' });
  const pdfBlob = new Blob([jpegToPdf(new Uint8Array(await blob.arrayBuffer()), canvas.width, canvas.height)], { type: 'application/pdf' });
  const pdfUrl = URL.createObjectURL(pdfBlob);
  const pdfFile = new File([pdfBlob], `${base}.pdf`, { type: 'application/pdf' });
  const close = el('button', { type: 'button', class: 'v-close', 'aria-label': 'close' }, '×');
  const save = el('a', { class: 'btn primary', href: url, download: file.name }, `⬇ ${t('posterSave')}`);
  const pdf = el('a', { class: 'btn', href: pdfUrl, download: pdfFile.name }, `🖨 ${t('posterPdf')}`);
  // 이메일：파일을 붙일 수 있는 휴대폰은 공유창（메일 앱 고르기）, 안 되면 메일 앱에 글과 링크만
  const mail = el('button', { type: 'button', class: 'btn' }, `✉ ${t('posterMail')}`);
  mail.addEventListener('click', () => {
    const subject = t('posterTitle'); const body = `${t('shareText', { name: data.name || '' })}\n${data.url}`;
    if (navigator.canShare?.({ files: [pdfFile] })) navigator.share({ files: [pdfFile], title: subject, text: body }).catch(() => {});
    else { location.href = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(`${body}\n\n${t('posterMailAttach')}`)}`; }
  });
  const btns = [save, pdf, mail];
  if (navigator.canShare?.({ files: [file] })) {
    const sh = el('button', { type: 'button', class: 'btn' }, `📤 ${t('shareBtn')}`);
    sh.addEventListener('click', () => navigator.share({ files: [file], title: t('posterTitle') }).catch(() => {}));
    btns.push(sh);
  }
  const pop = el('div', { class: 'poster-pop' }, el('img', { src: url, alt: t('posterTitle') }), el('div', { class: 'row' }, ...btns), el('p', { class: 'small poster-print' }, `🏪 ${t('posterPrintHint')}`), close);
  const done = () => { pop.remove(); document.body.classList.remove('no-scroll'); URL.revokeObjectURL(url); URL.revokeObjectURL(pdfUrl); };
  close.addEventListener('click', done);
  save.addEventListener('click', () => setTimeout(() => toast(t('posterSaved')), 300));
  pdf.addEventListener('click', () => setTimeout(() => toast(t('posterPdfSaved')), 300));
  document.body.classList.add('no-scroll');
  document.body.append(pop);
}
