// 옆이 살짝 보이고, 끝없이 이어서 돌아가는 슬라이드（scroll-snap ＋ 앞뒤 복제）
// make(i) で i 番目のスライド要素を作る（複製にも使うので、毎回新しく作る）
import { el } from './core.js';

export function carousel(n, make, { auto = 4000 } = {}) {
  const loop = n > 1;
  const C = loop ? Math.min(2, n) : 0;
  const order = loop ? [...Array(C).keys()].map((k) => n - C + k).concat([...Array(n).keys()], [...Array(C).keys()]) : [...Array(n).keys()];
  const els = order.map((i) => make(i));
  const strip = el('div', { class: `sh-strip${loop ? ' loop' : ''}` }, els);
  const dots = loop ? el('div', { class: 'sh-dots' }, [...Array(n).keys()].map((i) => el('i', { class: i ? '' : 'on' }))) : null;
  if (!loop) return el('div', {}, strip);
  const step = () => els[1].offsetLeft - els[0].offsetLeft;
  const pad = () => (strip.clientWidth - els[0].offsetWidth) / 2;
  const idx = () => Math.round((strip.scrollLeft + pad() - els[0].offsetLeft) / step());
  const go = (i, smooth) => strip.scrollTo({ left: els[0].offsetLeft + i * step() - pad(), behavior: smooth ? 'smooth' : 'instant' });
  const paint = () => {
    const mid = strip.scrollLeft + strip.clientWidth / 2;
    for (const e of els) {
      const k = Math.min(1, Math.abs(e.offsetLeft + e.offsetWidth / 2 - mid) / (e.offsetWidth || 1));
      e.style.transform = `scale(${(1 - k * 0.08).toFixed(3)})`;
      e.style.opacity = (1 - k * 0.35).toFixed(2);
    }
    const r = (((idx() - C) % n) + n) % n;
    dots.querySelectorAll('i').forEach((x, j) => x.classList.toggle('on', r === j));
  };
  let settle;
  strip.addEventListener('scroll', () => {
    paint();
    clearTimeout(settle);
    settle = setTimeout(() => {
      const i = idx();
      if (i < C) go(i + n);
      else if (i >= C + n) go(i - n);
    }, 160);
  }, { passive: true });
  // 처음 보일 때 살짝 옆으로 밀었다 돌아오기：글씨 없이도 넘길 수 있다는 걸 알 수 있게
  const nudge = () => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const io = new IntersectionObserver((es) => {
      if (!es[0].isIntersecting) return;
      io.disconnect();
      setTimeout(() => { strip.scrollBy({ left: step() * 0.28, behavior: 'smooth' }); setTimeout(() => go(idx(), true), 420); }, 500);
    }, { threshold: 0.6 });
    io.observe(strip);
  };
  const start = () => { if (strip.isConnected && strip.clientWidth) { go(C); paint(); nudge(); } else requestAnimationFrame(start); };
  requestAnimationFrame(start);
  // 손가락이 닿아 있는 동안은 멈추고, 뗀 뒤 몇 초 지나면 다시 넘긴다
  let hold = 0, touching = false;
  for (const ev of ['pointerdown', 'touchstart', 'wheel']) strip.addEventListener(ev, () => { hold = Date.now(); if (ev !== 'wheel') touching = true; }, { passive: true });
  for (const ev of ['pointerup', 'touchend', 'touchcancel']) strip.addEventListener(ev, () => { hold = Date.now(); touching = false; }, { passive: true });
  if (auto && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const timer = setInterval(() => {
      if (!document.contains(strip) && strip.dataset.started) return clearInterval(timer);
      if (strip.isConnected) strip.dataset.started = '1';
      if (!strip.isConnected || document.hidden || touching || Date.now() - hold < 4000) return;
      go(idx() + 1, true);
    }, auto);
  }
  return el('div', {}, strip, dots);
}
