// /map：地図（迷子が最後に見られた場所・近くの動物病院・避難所・公園）と災害への備え
import '../i18n.js';
import { el, t, lang } from '../core.js';
import { regionSelect, regionName } from '../regions.js';
import { JP, KR } from '../regiondata.js';
import { lostProfiles, firstPhoto } from '../lostlist.js';

const box = document.querySelector('#map-app');
// 探す言葉は、その地域の国の言葉にする（日本の地域なら日本語、韓国なら韓国語）
const WORDS = {
  hospital: ['動物病院', '동물병원', 'animal hospital'],
  night: ['夜間 動物病院', '24시 동물병원', '24 hour animal hospital'],
  shelter: ['避難所', '대피소', 'evacuation shelter'],
  park: ['ドッグラン', '애견 공원', 'dog park'],
};
const nameIn = (code, i) => ([...JP, ...KR].find((r) => r[0] === code) || [])[i + 1] || '';
const idxFor = (code) => (code.startsWith('JP') ? 0 : code.startsWith('KR') ? 1 : 2);

const frame = el('iframe', { class: 'map-frame', title: 'Google Maps', loading: 'lazy', referrerpolicy: 'no-referrer-when-downgrade' });
const openLink = el('a', { class: 'small', target: '_blank', rel: 'noopener' }, t('mapOpen'));
const show = (q) => {
  frame.src = `https://www.google.com/maps?q=${encodeURIComponent(q)}&hl=${lang}&z=13&output=embed`;
  openLink.href = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
};

// 처음에는 항상 「전체 보기」：찾고 있는 아이가 모두 보이게
const region = regionSelect('', { emptyLabel: t('mapAll') });
let mode = 'lost';
const chips = el('div', { class: 'chips' });
const lostBox = el('div', { class: 'lost-cards map-lost' });
const hint = el('p', { class: 'small' });
const all = await lostProfiles(100).catch(() => []);

function draw() {
  const code = region.value;
  for (const c of chips.children) c.setAttribute('aria-pressed', String(c.dataset.k === mode));
  lostBox.replaceChildren();
  hint.textContent = '';
  // 地域を選んでいなければ「全体」：迷子は全部、病院などは今いる場所のまわり（Google が大まかな場所で探す）
  const i = code ? idxFor(code) : ['ja', 'ko', 'en'].indexOf(lang);
  const place = code ? nameIn(code, i) : '';
  const placeOf = (p) => (p.lostRegion ? nameIn(p.lostRegion, idxFor(p.lostRegion)) : '');
  if (mode !== 'lost') return show(`${WORDS[mode][Math.max(0, i)]} ${place}`.trim());
  const here = code ? all.filter((d) => d.data().lostRegion === code) : all;
  if (!here.length) {
    hint.textContent = code ? t('mapNoLost', { region: regionName(code) }) : t('lostNone');
    return show(place || t('mapHome'));
  }
  hint.textContent = t('mapLostHint');
  const pick = (p) => show([p.lostPlace, placeOf(p) || place].filter(Boolean).join(' ') || t('mapHome'));
  for (const d of here) {
    const p = d.data();
    const img = el('img', { alt: '', loading: 'lazy' });
    firstPhoto(p, img);
    const btn = el('button', { type: 'button' }, `📍 ${t('mapShow')}`);
    btn.addEventListener('click', () => { pick(p); frame.scrollIntoView({ behavior: 'smooth', block: 'center' }); });
    lostBox.append(el('div', { class: 'lost-card' }, el('div', { class: 'lc-img' }, img),
      el('div', { class: 'lc-body' }, el('b', {}, p.name),
        el('span', { class: 'small' }, `📍 ${[regionName(p.lostRegion), p.lostPlace].filter(Boolean).join(' · ') || t('mapNoPlace')}`),
        el('div', { class: 'row' }, btn, el('a', { class: 'btn', href: `/t/${d.id}` }, t('mapProfile'))))));
  }
  pick(here[0].data());
}

for (const [k, icon] of [['lost', '🐾'], ['hospital', '🏥'], ['night', '🌙'], ['shelter', '🏫'], ['park', '🌳']]) {
  const c = el('button', { type: 'button', class: 'chip', 'data-k': k }, `${icon} ${t(`map_${k}`)}`);
  c.addEventListener('click', () => { mode = k; draw(); });
  chips.append(c);
}
region.addEventListener('change', draw);
box.replaceChildren(el('label', {}, t('mapRegion'), region), chips, hint, frame, openLink, lostBox);
draw();
