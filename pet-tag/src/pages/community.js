// /community：커뮤니티. 만화（옆으로 넘기는 컷 뉴스）＋ 동네 이야기 게시판（board.js, 나중에 불러온다）
import '../i18n.js';
import { $, t, el } from '../core.js';
import { COMICS } from '../comics.js';
import { shareButton } from '../share.js';

const main = $('#main');

// 한 컷씩 옆으로 넘기기（인스타 카드 뉴스처럼）. 마지막 장은 예방 안내
function comicStrip(c) {
  const ar = c.ratio ? { style: `aspect-ratio:${c.ratio}` } : {};
  const slides = c.panels.map((p, i) => el('div', { class: 'cs-slide', ...ar },
    el('img', { src: `${c.dir}/${i + 1}${c.v || ''}.webp`, alt: '', width: 480, height: 360, loading: i < 2 ? 'eager' : 'lazy', decoding: 'async' }),
    ...p.bubbles.map((b) => el('span', { class: `cb${b.cls ? ` ${b.cls}` : ''}`, style: b.at }, t(b.key))),
    p.cap ? el('span', { class: 'cc' }, t(p.cap)) : null));
  slides.push(el('div', { class: `cs-slide cs-info${c.ratio === '4/3' ? ' wide' : ''}`, ...ar },
    // 10장째：실제 이야기（기사 요약）→ 예방법 → 출처
    c.story ? el('b', { class: 'cs-h' }, t(c.src ? 'comStoryH' : 'comStoryH2')) : null,
    c.story ? el('p', { class: 'cs-story' }, t(c.story), c.src ? null : el('small', {}, ` ${t('comMadeUp')}`)) : null,
    el('b', { class: 'cs-h' }, t(c.tipH)),
    el('ul', {}, c.tips.map((k) => el('li', {}, t(k)))),
    c.src ? el('p', { class: 'cs-src' }, t('comSrc'), el('a', { href: c.src.url, target: '_blank', rel: 'noopener' }, c.src.name)) : null,));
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

// 만화는 한 편씩. 아래 얇은 화살표로 다른 사례로.
// 마지막 장（예방 안내）까지 보면 "본 편"으로 이 기기에 기억 → 다음 접속 때 다음 편부터
// 최근에 만든 편이 맨 앞（comics.js 는 만든 순서대로 뒤에 붙인다）
const LIST = [...COMICS].reverse();
const SEEN = 'comicSeen';
const seen = () => { try { return JSON.parse(localStorage.getItem(SEEN)) || []; } catch { return []; } };
function markSeen(id) {
  const s = seen();
  if (!s.includes(id)) { s.push(id); try { localStorage.setItem(SEEN, JSON.stringify(s)); } catch {} }
}
function episodes() {
  const box = el('div', { class: 'com-eps' });
  const show = (i, scroll) => {
    const n = LIST.length;
    const c = LIST[i];
    const prev = el('button', { type: 'button', class: 'ep-btn', disabled: i === 0 }, `‹ ${t('comPrev')}`);
    const next = el('button', { type: 'button', class: 'ep-btn', disabled: i === n - 1 }, `${t('comNext')} ›`);
    prev.addEventListener('click', () => show(i - 1, true));
    next.addEventListener('click', () => show(i + 1, true));
    const card = comicStrip(c);
    const strip = card.querySelector('.cs-strip');
    strip.addEventListener('scroll', () => {
      if (strip.scrollLeft + strip.clientWidth >= strip.scrollWidth - 4) markSeen(c.id);
    }, { passive: true });
    // 이 이야기를 친구에게：링크를 열면 이 편이 바로 나온다（?c=id）
    const share = shareButton(() => ({ url: `${location.origin}/community?c=${c.id}`, title: t(c.title), text: `📖 ${t(c.title)}` }), 'com-share', `📤 ${t('comShare')}`);
    box.replaceChildren(card,
      el('div', { class: 'ep-nav' }, prev, el('span', { class: 'ep-n' }, t('comEp', { n: i + 1, m: n })), next), share);
    if (scroll) box.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  // 아직 안 본 편 중 가장 최근 편부터. 다 봤으면 맨 앞（가장 최근 편）
  // 친구가 보낸 링크（?c=id）면 그 편부터
  const want = LIST.findIndex((c) => c.id === new URLSearchParams(location.search).get('c'));
  const s = seen();
  const first = want >= 0 ? want : LIST.findIndex((c) => !s.includes(c.id));
  show(first < 0 ? 0 : first);
  return box;
}

// 만든 사람들 소개（커뮤니티 맨 아래）. 연락처는 비어 있으면 숨긴다
const CONTACT = { line: 'won.tt', mail: 'coi1120@naver.com' };
const IG = { won: 'wontattoos', kaneli: 'kaneli_tattoo' };
const WORKS = ['won-1', 'won-2', 'kaneli-1', 'kaneli-2'];
// 인스타그램・LINE 로고（공식 모양을 그대로 단순하게）
const IG_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><defs><radialGradient id="igg" cx="30%" cy="107%" r="150%"><stop offset="0" stop-color="#fdf497"/><stop offset=".05" stop-color="#fdf497"/><stop offset=".45" stop-color="#fd5949"/><stop offset=".6" stop-color="#d6249f"/><stop offset=".9" stop-color="#285AEB"/></radialGradient></defs><rect width="24" height="24" rx="6" fill="url(#igg)"/><rect x="5" y="5" width="14" height="14" rx="4.2" fill="none" stroke="#fff" stroke-width="1.9"/><circle cx="12" cy="12" r="3.3" fill="none" stroke="#fff" stroke-width="1.9"/><circle cx="16.4" cy="7.6" r="1.1" fill="#fff"/></svg>';
const LINE_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect width="24" height="24" rx="6" fill="#06C755"/><path fill="#fff" d="M12 5.2c-4.1 0-7.4 2.7-7.4 6 0 3 2.6 5.5 6.2 5.9.2 0 .6.2.7.4.1.2 0 .6 0 .8l-.1.6c0 .2-.2.7.6.4.8-.3 4.3-2.5 5.8-4.3 1-1.1 1.5-2.3 1.5-3.6 0-3.3-3.3-6.2-7.3-6.2z"/></svg>';
const logo = (svg) => { const s = el('span', { class: 'brand-ico' }); s.innerHTML = svg; return s; };

function about() {
  const links = el('div', { class: 'maker-links' },
    el('a', { href: 'https://www.instagram.com/wontattoos/', target: '_blank', rel: 'noopener' }, logo(IG_SVG), 'wontattoos'),
    el('a', { href: 'https://www.instagram.com/kaneli_tattoo/', target: '_blank', rel: 'noopener' }, logo(IG_SVG), 'kaneli_tattoo'));
  const contact = [];
  if (CONTACT.line) contact.push(el('a', { href: `https://line.me/ti/p/~${encodeURIComponent(CONTACT.line)}`, target: '_blank', rel: 'noopener' }, logo(LINE_SVG), CONTACT.line));
  if (CONTACT.mail) contact.push(el('a', { href: `mailto:${CONTACT.mail}` }, `✉️ ${CONTACT.mail}`));
  return el('section', { class: 'card com-about' },
    el('h2', {}, `🐾 ${t('aboutH')}`),
    el('p', {}, t('about1')), el('p', {}, t('about2')), el('p', {}, t('about3')), el('p', {}, t('about4')),
    el('div', { class: 'works' }, ...WORKS.map((w) => el('a', { href: `https://www.instagram.com/${IG[w.split('-')[0]]}/`, target: '_blank', rel: 'noopener' },
      el('img', { src: `/img/works/${w}.webp`, alt: `@${IG[w.split('-')[0]]}`, loading: 'lazy', width: 360, height: 360 })))),
    links,
    contact.length ? el('b', { class: 'com-about-sub' }, t('aboutContact')) : null,
    contact.length ? el('div', { class: 'maker-links' }, ...contact) : null);
}

function start() {
  main.replaceChildren(
    el('h1', { class: 'com-h' }, t('comComic')),
    el('p', { class: 'com-sub' }, t('comComicSub')),
    episodes(),
    boardHolder(),
    about());
}

// 게시판은 로그인・데이터베이스 코드가 필요해서 만화가 먼저 뜬 뒤에 불러온다
function boardHolder() {
  const box = el('div', { class: 'bd-holder' }, el('p', { class: 'loading' }, t('loading')));
  import('../board.js').then((m) => box.replaceWith(m.boardSection()))
    .catch((e) => { console.error(e); box.replaceChildren(el('p', { class: 'small' }, t('bdLoadFail'))); });
  return box;
}

start();
