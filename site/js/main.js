// メニューの開閉
const btn = document.querySelector('.menu-btn');
const nav = document.getElementById('nav');
const labels = {
  ja: ['メニューを開く', 'メニューを閉じる'],
  ko: ['메뉴 열기', '메뉴 닫기'],
  en: ['Open menu', 'Close menu'],
}[document.documentElement.lang] || ['Menu', 'Close'];
const toggle = (open) => {
  btn.setAttribute('aria-expanded', open);
  btn.setAttribute('aria-label', labels[open ? 1 : 0]);
  nav.classList.toggle('is-open', open);
  document.body.style.overflow = open ? 'hidden' : '';
};
btn.addEventListener('click', () => toggle(btn.getAttribute('aria-expanded') !== 'true'));
nav.querySelectorAll('a').forEach(a => a.addEventListener('click', () => toggle(false)));

// スクロールでヘッダーの線と下部ボタンを表示
const header = document.querySelector('.header');
const cta = document.querySelector('.cta-bar');
const contact = document.getElementById('contact');
const onScroll = () => {
  const y = window.scrollY;
  header.classList.toggle('is-scrolled', y > 10);
  const nearContact = contact.getBoundingClientRect().top < window.innerHeight;
  cta.classList.toggle('is-visible', y > 500 && !nearContact);
};
window.addEventListener('scroll', onScroll, { passive: true });
onScroll();

// 画面に入ったらふわっと表示
const io = new IntersectionObserver((entries) => {
  entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } });
}, { rootMargin: '0px 0px -10% 0px' });
document.querySelectorAll('.reveal').forEach(el => io.observe(el));

// Instagram 最新3件（insta/insta.json があれば差し替え、無ければ仮の写真のまま）
const insta = document.querySelector('.insta[data-feed]');
if (insta) {
  fetch(insta.dataset.feed, { cache: 'no-cache' })
    .then(r => r.ok ? r.json() : Promise.reject())
    .then(data => {
      const posts = (data.posts || []).slice(0, 3);
      if (posts.length < 3) return;
      const grid = insta.querySelector('.insta__grid');
      const base = insta.dataset.feed.replace(/insta\.json$/, '');
      grid.replaceChildren(...posts.map(p => {
        const a = document.createElement('a');
        a.href = p.permalink; a.target = '_blank'; a.rel = 'noopener';
        if (p.video) a.className = 'is-video';
        const img = document.createElement('img');
        img.src = base + p.image; img.loading = 'lazy';
        img.alt = (p.caption || grid.dataset.alt).slice(0, 80);
        a.append(img);
        return a;
      }));
    })
    .catch(() => {});
}

// ギャラリー：アルバムのタブ切り替え
const tabs = document.querySelectorAll('.albums [role="tab"]');
tabs.forEach(tab => tab.addEventListener('click', () => {
  tabs.forEach(t => {
    const on = t === tab;
    t.setAttribute('aria-selected', on);
    document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
  });
  const panel = document.getElementById(tab.getAttribute('aria-controls'));
  panel.querySelector('.gallery__scroll').scrollLeft = 0;
}));

// ギャラリー：タップで拡大（左右で前後の写真）
const zooms = document.querySelectorAll('.gallery .zoom, .styles .zoom');
if (zooms.length && window.HTMLDialogElement) {
  const t = { ja: ['閉じる', '前の写真', '次の写真'], ko: ['닫기', '이전 사진', '다음 사진'], en: ['Close', 'Previous photo', 'Next photo'] }[document.documentElement.lang] || ['Close', 'Prev', 'Next'];
  const lb = document.createElement('dialog');
  lb.className = 'lightbox';
  lb.innerHTML = `<img alt=""><p></p><button class="lb-close" aria-label="${t[0]}">×</button><button class="lb-prev" aria-label="${t[1]}">‹</button><button class="lb-next" aria-label="${t[2]}">›</button>`;
  document.body.append(lb);
  const img = lb.querySelector('img'), cap = lb.querySelector('p');
  let list = [], idx = 0;
  const show = i => {
    idx = (i + list.length) % list.length;
    const fig = list[idx].closest('figure');
    const src = list[idx].querySelector('img');
    img.src = src.currentSrc || src.src; img.alt = src.alt;
    cap.innerHTML = fig.querySelector('figcaption').innerHTML + `<small>${idx + 1} / ${list.length}</small>`;
  };
  zooms.forEach(z => z.addEventListener('click', () => {
    list = [...z.closest('.gallery__scroll, .styles__grid').querySelectorAll('.zoom')];
    show(list.indexOf(z)); lb.showModal();
  }));
  lb.querySelector('.lb-close').onclick = () => lb.close();
  lb.querySelector('.lb-prev').onclick = () => show(idx - 1);
  lb.querySelector('.lb-next').onclick = () => show(idx + 1);
  lb.addEventListener('click', e => { if (e.target === lb) lb.close(); });
  lb.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') show(idx - 1); if (e.key === 'ArrowRight') show(idx + 1); });
  let x0 = null;
  lb.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, { passive: true });
  lb.addEventListener('touchend', e => { if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 50) show(idx + (dx < 0 ? 1 : -1)); x0 = null; });
}
