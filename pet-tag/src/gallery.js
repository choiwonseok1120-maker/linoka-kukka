// 写真ギャラリー：大きな1枚＋下に小さく並べた残り（最大4枚）。押すと全画面で左右にめくれる。
// imgs は <img> 要素の配列（src はあとから入ってもよい）
export function gallery(imgs, { className = '' } = {}) {
  const root = document.createElement('div');
  root.className = `gallery ${className}`.trim();
  if (!imgs.length) return root;

  const main = document.createElement('button');
  main.type = 'button';
  main.className = 'g-main';
  main.append(imgs[0]);
  main.addEventListener('click', () => openViewer(imgs, 0));
  root.append(main);

  if (imgs.length > 1) {
    const thumbs = document.createElement('div');
    thumbs.className = 'g-thumbs';
    imgs.slice(1, 5).forEach((img, k) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'g-thumb';
      b.append(img);
      b.addEventListener('click', () => openViewer(imgs, k + 1));
      thumbs.append(b);
    });
    root.append(thumbs);
  }
  return root;
}

function openViewer(imgs, start) {
  const n = imgs.length;
  const box = document.createElement('div');
  box.className = 'viewer';
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-modal', 'true');
  const strip = document.createElement('div');
  strip.className = 'v-strip';
  for (const img of imgs) {
    const fig = document.createElement('figure');
    const big = document.createElement('img');
    big.src = img.currentSrc || img.src;
    big.alt = img.alt || '';
    fig.append(big);
    strip.append(fig);
  }
  const count = document.createElement('div');
  count.className = 'v-count';
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'v-close';
  close.setAttribute('aria-label', 'Close');
  close.textContent = '×';
  const prev = document.createElement('button');
  prev.type = 'button';
  prev.className = 'v-prev';
  prev.setAttribute('aria-label', 'Previous');
  prev.textContent = '‹';
  const next = document.createElement('button');
  next.type = 'button';
  next.className = 'v-next';
  next.setAttribute('aria-label', 'Next');
  next.textContent = '›';
  box.append(strip, count, close, prev, next);

  const index = () => Math.round(strip.scrollLeft / strip.clientWidth);
  const show = () => { count.textContent = `${index() + 1} / ${n}`; };
  const go = (i) => strip.scrollTo({ left: Math.max(0, Math.min(n - 1, i)) * strip.clientWidth, behavior: 'smooth' });
  const onKey = (e) => {
    if (e.key === 'Escape') done();
    if (e.key === 'ArrowRight') go(index() + 1);
    if (e.key === 'ArrowLeft') go(index() - 1);
  };
  function done() {
    document.removeEventListener('keydown', onKey);
    document.body.classList.remove('no-scroll');
    box.remove();
  }
  strip.addEventListener('scroll', show, { passive: true });
  close.addEventListener('click', done);
  prev.addEventListener('click', () => go(index() - 1));
  next.addEventListener('click', () => go(index() + 1));
  box.addEventListener('click', (e) => { if (e.target === box || e.target.tagName === 'FIGURE') done(); });
  document.addEventListener('keydown', onKey);
  document.body.classList.add('no-scroll');
  document.body.append(box);
  strip.scrollLeft = start * strip.clientWidth;
  show();
  close.focus();
}
