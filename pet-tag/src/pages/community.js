// /community：커뮤니티. 지금은 만화（옆으로 넘기는 컷 뉴스）＋ 동네 이야기 준비 중
import '../i18n.js';
import { $, t, el } from '../core.js';
import { COMICS } from '../comics.js';

const main = $('#main');

// 한 컷씩 옆으로 넘기기（인스타 카드 뉴스처럼）. 마지막 장은 예방 안내
function comicStrip(c) {
  const slides = c.panels.map((p, i) => el('div', { class: 'cs-slide' },
    el('img', { src: `${c.dir}/${i + 1}.webp`, alt: '', width: 455, height: 516, loading: i < 2 ? 'eager' : 'lazy', decoding: 'async' }),
    ...p.bubbles.map((b) => el('span', { class: `cb${b.cls ? ` ${b.cls}` : ''}`, style: b.at }, t(b.key))),
    p.cap ? el('span', { class: 'cc' }, t(p.cap)) : null));
  slides.push(el('div', { class: 'cs-slide cs-info' },
    el('b', {}, t(c.tipH)),
    el('ul', {}, c.tips.map((k) => el('li', {}, t(k))))));
  const n = slides.length;
  const strip = el('div', { class: 'cs-strip' }, slides);
  const count = el('span', { class: 'cs-count' }, `1 / ${n}`);
  const dots = el('div', { class: 'cs-dots' }, slides.map((_, i) => el('i', { class: i ? '' : 'on' })));
  const prev = el('button', { type: 'button', class: 'cs-nav prev', 'aria-label': '←' }, '‹');
  const next = el('button', { type: 'button', class: 'cs-nav next', 'aria-label': '→' }, '›');
  const at = () => Math.round(strip.scrollLeft / strip.clientWidth);
  const go = (i) => strip.scrollTo({ left: Math.max(0, Math.min(n - 1, i)) * strip.clientWidth, behavior: 'smooth' });
  prev.addEventListener('click', () => go(at() - 1));
  next.addEventListener('click', () => go(at() + 1));
  strip.addEventListener('scroll', () => {
    const i = at();
    count.textContent = `${i + 1} / ${n}`;
    dots.querySelectorAll('i').forEach((d, k) => d.classList.toggle('on', k === i));
    prev.hidden = i === 0; next.hidden = i === n - 1;
  }, { passive: true });
  prev.hidden = true;
  return el('article', { class: 'card comic-card' },
    el('div', { class: 'cs-head' }, el('b', {}, t(c.title)), el('span', { class: 'small' }, t('comSwipe'))),
    el('div', { class: 'cs-wrap' }, strip, count, prev, next), dots);
}

function start() {
  main.replaceChildren(
    el('h1', {}, t('comH')),
    el('h2', { class: 'com-sub' }, `📖 ${t('comComic')}`),
    ...COMICS.map(comicStrip),
    el('section', { class: 'card com-soon' },
      el('b', {}, `💬 ${t('comSoonH')}`),
      el('p', { class: 'small' }, t('comSoon'))));
}

start();
