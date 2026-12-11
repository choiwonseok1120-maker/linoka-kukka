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
    el('div', { class: 'cs-head' }, c.tag ? el('span', { class: 'cs-tag' }, t(c.tag)) : null, el('b', {}, t(c.title))),
    el('div', { class: 'cs-wrap' }, strip, count, prev, next), dots);
}

// 만든 사람들 소개（커뮤니티 맨 아래）. 연락처는 비어 있으면 숨긴다
const CONTACT = { line: 'won.tt', mail: 'coi1120@naver.com' };
const IG = { won: 'wontattoos', kaneli: 'kaneli_tattoo' };
const WORKS = ['won-1', 'kaneli-1', 'kaneli-2', 'won-2', 'kaneli-3', 'kaneli-4'];
function about() {
  const links = el('div', { class: 'maker-links' },
    el('a', { href: 'https://www.instagram.com/wontattoos/', target: '_blank', rel: 'noopener' }, '📷 @wontattoos'),
    el('a', { href: 'https://www.instagram.com/kaneli_tattoo/', target: '_blank', rel: 'noopener' }, '📷 @kaneli_tattoo'));
  const contact = [];
  if (CONTACT.line) contact.push(el('a', { href: `https://line.me/ti/p/~${encodeURIComponent(CONTACT.line)}`, target: '_blank', rel: 'noopener' }, `💬 LINE: ${CONTACT.line}`));
  if (CONTACT.mail) contact.push(el('a', { href: `mailto:${CONTACT.mail}` }, `✉️ ${CONTACT.mail}`));
  return el('section', { class: 'card com-about' },
    el('h2', {}, `🐾 ${t('aboutH')}`),
    el('p', {}, t('about1')), el('p', {}, t('about2')), el('p', {}, t('about3')), el('p', {}, t('about4')),
    el('b', { class: 'com-about-sub' }, `📷 ${t('aboutWorks')}`),
    el('div', { class: 'works' }, ...WORKS.map((w) => el('a', { href: `https://www.instagram.com/${IG[w.split('-')[0]]}/`, target: '_blank', rel: 'noopener' },
      el('img', { src: `/img/works/${w}.webp`, alt: `@${IG[w.split('-')[0]]}`, loading: 'lazy', width: 360, height: 360 })))),
    links,
    contact.length ? el('b', { class: 'com-about-sub' }, t('aboutContact')) : null,
    contact.length ? el('div', { class: 'maker-links' }, ...contact) : null);
}

function start() {
  main.replaceChildren(
    el('h1', { class: 'com-h' }, t('comComic')),
    ...COMICS.map(comicStrip),
    el('section', { class: 'card com-soon' },
      el('b', {}, `💬 ${t('comSoonH')}`),
      el('p', { class: 'small' }, t('comSoon'))),
    about());
}

start();
