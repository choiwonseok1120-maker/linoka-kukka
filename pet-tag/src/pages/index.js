// トップページ・404：言語の切り替えと、見本の写真ギャラリー（データベースは使わない）
import '../i18n.js';
import { gallery } from '../gallery.js';

const strip = document.querySelector('.mini-photos');
if (strip) strip.replaceWith(gallery([...strip.querySelectorAll('img')], { className: 'mini' }));

function el(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  e.append(...kids);
  return e;
}

// 見本の画面：押すと実際の公開ページ（/t/DEMO）をスマホの枠で開く
function openDemo() {
  const close = el('button', { type: 'button', class: 'v-close', 'aria-label': 'close' }, '×');
  const pop = el('div', { class: 'demo-pop' },
    el('div', { class: 'frame' }, el('iframe', { src: '/t/DEMO', title: 'demo' })), close);
  const done = () => { pop.remove(); document.body.classList.remove('no-scroll'); removeEventListener('keydown', esc); };
  const esc = (e) => e.key === 'Escape' && done();
  close.addEventListener('click', done);
  pop.addEventListener('click', (e) => e.target === pop && done());
  addEventListener('keydown', esc);
  document.body.classList.add('no-scroll');
  document.body.append(pop);
}
const phoneEl = document.querySelector('.phone');
phoneEl?.addEventListener('click', (e) => { if (!e.target.closest('.gallery')) openDemo(); });
phoneEl?.addEventListener('keydown', (e) => e.key === 'Enter' && openDemo());
document.querySelector('.preview-tap')?.addEventListener('click', openDemo);

// いま探している子たち（あれば表示）
const lostBox = document.querySelector('#lost-list');
if (lostBox) {
  import('../lostlist.js').then((m) => Promise.all([
    m.showLostList(lostBox),
    m.showReunited(document.querySelector('#reunited-list')),
    m.showPushInfo(),
  ])).catch((e) => console.error(e));
}

// ログイン中なら、登録中の子を表示（ログインしていなければ何もしない）
const heroBtns = document.querySelector('.hero-btns');
if (heroBtns) {
  import('../myhero.js').then((m) => m.showMyPets(heroBtns)).catch((e) => console.error(e));
}
