// /map：주변 장소（みんなが教えてくれた「いっしょに行ける場所」・近くの動物病院・避難所・ドッグラン）と災害への備え
// 迷子の地図は /lost（迷子・発見）にある
import '../i18n.js';
import { dogrun } from '../dogruns.js';
import { collection, query, where, getDocs, limit } from 'firebase/firestore';
import { db, el, t, lang } from '../app.js';
import { regionSelect, regionName, inRegion } from '../regions.js';
import { JP, KR } from '../regiondata.js';
import { baseMap, gmapUrl, clusterPins } from '../geo.js';
import { placeIcon, icon } from '../placekinds.js';

const box = document.querySelector('#map-app');
// 探す言葉は、その地域の国の言葉にする（日本の地域なら日本語、韓国なら韓国語）。地域を選ばなければ東京
const WORDS = {
  all: ['ペット', '반려동물', 'pet'],
  grooming: ['トリミング', '애견 미용', 'pet grooming'],
  hotel: ['ペットホテル', '애견 호텔', 'pet hotel'],
  cafe: ['ドッグカフェ', '애견 카페', 'dog cafe'],
  hospital: ['動物病院', '동물병원', 'animal hospital'],
  night: ['夜間 動物病院', '24시 동물병원', '24 hour animal hospital'],
  shelter: ['避難所', '대피소', 'evacuation shelter'],
  park: ['ドッグラン', '애견 공원', 'dog park'],
};
const nameIn = (code, i) => ([['JP', '日本', '일본', 'Japan'], ['KR', '韓国', '한국', 'Korea'], ...JP, ...KR].find((r) => r[0] === code) || [])[i + 1] || '';
const idxFor = (code) => (code.startsWith('JP') ? 0 : code.startsWith('KR') ? 1 : 2);
const today = new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);

const frame = el('iframe', { class: 'map-frame', title: 'Google Maps', loading: 'lazy', referrerpolicy: 'no-referrer-when-downgrade', hidden: '' });
const openLink = el('a', { class: 'small', target: '_blank', rel: 'noopener' }, t('mapOpen'));
const big = el('div', { class: 'geo-big' });
const hint = el('p', { class: 'small' });
const add = el('a', { class: 'btn primary map-add', href: '#together' }, `＋ ${t('mapAdd')}`);
let lmap; let L; let pinsNow; let loading;
const show = (q) => {
  frame.hidden = false; big.hidden = true; add.hidden = true;
  hint.textContent = t('mapTapHint');
  openLink.className = 'btn primary block map-open';
  openLink.textContent = `📍 ${t('mapOpenApp')}`;
  frame.src = `https://www.google.com/maps?q=${encodeURIComponent(q)}&hl=${lang}&z=13&output=embed`;
  openLink.href = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
};

const region = regionSelect('', { emptyLabel: t('mapAll'), wide: true });
let mode = 'all';
const chips = el('div', { class: 'chips' });
// 장소 목록은 기다리지 않고 미리 받아 둔다（「모두의 장소」 지도를 열 때만 필요）
let places = [];
const placesReady = getDocs(query(collection(db, 'places'), where('status', '==', 'live'), limit(500))).catch(() => ({ docs: [] })).then((s) => { places = s.docs
  .filter((d) => { const p = d.data(); return typeof p.lat === 'number' && (p.kind !== 'event' || (p.end || p.start || today) >= today); }); if (mode === 'places') draw(); });

function draw() {
  const code = region.value;
  for (const c of chips.children) c.setAttribute('aria-pressed', String(c.dataset.k === mode));
  if (mode !== 'places') {
    const i = code ? idxFor(code) : 0;
    return show(`${WORDS[mode][i]} ${code ? nameIn(code, i) : '東京都'}`);
  }
  frame.hidden = true; big.hidden = false; add.hidden = false;
  openLink.className = 'small';
  openLink.textContent = t('mapOpen');
  const here = places.filter((d) => inRegion(d.data().region, code));
  hint.textContent = here.length ? t('mapPlacesHint') : t('mapPlacesNone');
  openLink.href = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(code ? regionName(code) : t('mapHome'))}`;
  // 地図は見えるようになってから作る（隠れたまま作るとピンの位置がずれる）
  if (!lmap) {
    loading ??= (async () => { L = (await import('leaflet')).default; lmap = await baseMap(big, { zoom: 11 }); })().then(() => { if (mode === 'places') draw(); });
    return;
  }
  lmap.invalidateSize();
  if (pinsNow) { lmap.off('zoomend', pinsNow.redraw); pinsNow.layer.remove(); }
  const items = here.map((d) => {
    const p = d.data();
    return {
      at: [p.lat, p.lng],
      node: () => el('div', { class: `ep ${p.kind}` }, placeIcon(p)),
      pop: () => { const r = dogrun(d.id); return el('div', { class: 'geo-pop' },
        r ? el('img', { class: 'pop-img', src: r.img, alt: '' }) : null,
        el('span', { class: 'small' }, p.kind === 'biz' ? `${t('pl_biz')} · ${t(`biz_${p.biz || 'other'}`)}` : t(`pl_${p.kind}`)),
        el('b', {}, r ? r.name : p.name),
        r ? el('span', { class: 'small' }, r.facts.join(' · ')) : null,
        p.kind === 'event' && p.start ? el('span', { class: 'small' }, `📅 ${p.start}`) : null,
        el('a', { href: p.addr || r ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${r ? r.jaName : p.name} ${p.addr || ''}`.trim())}` : gmapUrl(p.lat, p.lng), target: '_blank', rel: 'noopener' }, `🧭 ${t('plRoute')}`),
        el('a', { href: `/places#${d.id}` }, `${t('plDetail')} →`)); },
    };
  });
  if (items.length > 1) lmap.fitBounds(L.latLngBounds(items.map((i) => i.at)).pad(0.2), { maxZoom: 14 });
  else if (items.length) lmap.setView(items[0].at, 14);
  pinsNow = clusterPins(L, lmap, items);
}

chips.className = 'chip-grid five';
for (const [k, ic] of [['all', 'all'], ['hospital', 'vet'], ['night', 'moon'], ['grooming', 'grooming'], ['hotel', 'hotel'], ['cafe', 'cafe'], ['park', 'park'], ['shelter', 'home'], ['places', 'paw']]) {
  const c = el('button', { type: 'button', class: 'gchip', 'data-k': k }, icon(ic), el('span', {}, t(`map_${k}`)));
  c.addEventListener('click', () => { mode = k; draw(); });
  chips.append(c);
}
region.addEventListener('change', draw);
// 같은 화면 아래 '모두가 알려 준 장소' 목록도 같은 지역으로（지역 고르기는 하나만）
region.addEventListener('change', () => document.dispatchEvent(new CustomEvent('mc-region', { detail: region.value })));
box.replaceChildren(el('label', {}, t('mapRegion'), region), chips, hint, frame, big, el('div', { class: 'map-foot' }, add, openLink));
draw();
