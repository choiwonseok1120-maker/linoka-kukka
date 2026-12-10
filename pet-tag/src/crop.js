// 写真の切り抜き：枠の中で指でずらす・2本指（またはスライダー）で拡大して、必要な部分だけ残す
// cropImage(file) → Blob（切り抜いた JPEG）／ file（そのまま使う）／ null（やめる）
import { el, t } from './core.js';

const RATIOS = [['4:3', 4 / 3], ['1:1', 1]];

export async function cropImage(file) {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const iw = bmp.width;
  const ih = bmp.height;
  return new Promise((done) => {
    const cv = el('canvas', { class: 'crop-cv' });
    const frame = el('div', { class: 'crop-frame' }, cv);
    const zoom = el('input', { type: 'range', min: 1, max: 4, step: 0.01, value: 1, 'aria-label': t('cropZoom') });
    const ratioBtns = RATIOS.map(([label, r]) => {
      const b = el('button', { type: 'button', class: 'crop-ratio' }, label);
      b.addEventListener('click', () => setRatio(r));
      return b;
    });
    const ok = el('button', { type: 'button', class: 'primary' }, `✂️ ${t('cropDone')}`);
    const asis = el('button', { type: 'button' }, t('cropAsIs'));
    const cancel = el('button', { type: 'button', class: 'linkish' }, t('cancel'));
    const box = el('div', { class: 'crop-pop', role: 'dialog' },
      el('div', { class: 'crop-card' },
        el('b', {}, t('cropH')),
        el('p', { class: 'small' }, t('cropHelp')),
        frame,
        el('div', { class: 'crop-tools' }, '🔍', zoom, ...ratioBtns),
        ok, asis, cancel));
    document.body.append(box);
    document.body.classList.add('no-scroll');

    let ratio = 4 / 3;
    let W = 0; let H = 0; let s = 1; let minS = 1; let x = 0; let y = 0;
    const clamp = () => {
      s = Math.max(minS, Math.min(minS * 4, s));
      x = Math.min(0, Math.max(W - iw * s, x));
      y = Math.min(0, Math.max(H - ih * s, y));
      zoom.value = String(s / minS);
    };
    const draw = () => {
      const dpr = window.devicePixelRatio || 1;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      const g = cv.getContext('2d');
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.drawImage(bmp, x, y, iw * s, ih * s);
    };
    const zoomAt = (ns, px, py) => {
      const k = Math.max(minS, Math.min(minS * 4, ns)) / s;
      x = px - (px - x) * k; y = py - (py - y) * k; s *= k;
      clamp(); draw();
    };
    function setRatio(r) {
      ratio = r;
      ratioBtns.forEach((b, i) => b.classList.toggle('on', RATIOS[i][1] === r));
      frame.style.aspectRatio = String(r);
      requestAnimationFrame(() => {
        W = frame.clientWidth; H = W / ratio;
        minS = Math.max(W / iw, H / ih);
        s = minS; x = (W - iw * s) / 2; y = (H - ih * s) / 2;
        clamp(); draw();
      });
    }
    setRatio(ratio);

    // 1本指でずらす・2本指で拡大
    const pts = new Map();
    let pinch = null;
    frame.addEventListener('pointerdown', (e) => { frame.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); pinch = null; });
    frame.addEventListener('pointermove', (e) => {
      if (!pts.has(e.pointerId)) return;
      const prev = pts.get(e.pointerId);
      pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size === 1) { x += e.clientX - prev[0]; y += e.clientY - prev[1]; clamp(); draw(); return; }
      const [a, b] = [...pts.values()];
      const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      const r = frame.getBoundingClientRect();
      const mx = (a[0] + b[0]) / 2 - r.left; const my = (a[1] + b[1]) / 2 - r.top;
      if (pinch) zoomAt(s * (d / pinch), mx, my);
      pinch = d;
    });
    const up = (e) => { pts.delete(e.pointerId); pinch = null; };
    frame.addEventListener('pointerup', up);
    frame.addEventListener('pointercancel', up);
    frame.addEventListener('wheel', (e) => {
      e.preventDefault();
      const r = frame.getBoundingClientRect();
      zoomAt(s * (e.deltaY < 0 ? 1.1 : 1 / 1.1), e.clientX - r.left, e.clientY - r.top);
    }, { passive: false });
    zoom.addEventListener('input', () => zoomAt(minS * Number(zoom.value), W / 2, H / 2));

    const finish = (v) => { box.remove(); document.body.classList.remove('no-scroll'); done(v); };
    cancel.addEventListener('click', () => finish(null));
    asis.addEventListener('click', () => finish(file));
    ok.addEventListener('click', () => {
      const sw = W / s; const sh = H / s;
      const out = Math.min(1, 1600 / Math.max(sw, sh));
      const c = document.createElement('canvas');
      c.width = Math.round(sw * out); c.height = Math.round(sh * out);
      c.getContext('2d').drawImage(bmp, -x / s, -y / s, sw, sh, 0, 0, c.width, c.height);
      c.toBlob((b) => finish(b || file), 'image/jpeg', 0.92);
    });
  });
}
