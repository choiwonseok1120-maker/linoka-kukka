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
