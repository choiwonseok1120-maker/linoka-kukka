// /map：주변 장소 지도（MapLibre ＋ OpenFreeMap、무료）
// 핀 = 우리 장소 목록（아래 places.js 가 고른 것 그대로） + 동물병원은 오픈스트리트맵 지도 안에 들어 있는 병원
// 누르면 아래에 작은 카드：이름・종류・길찾기・구글 지도에서 리뷰 보기（링크라 무료）
import '../i18n.js';
import { el, t, lang } from '../app.js';
import { regionSelect, regionName } from '../regions.js';
import { icon, placeKey } from '../placekinds.js';
import { baseMap, fit, searchPlace, clusterPins } from '../geo.js';

const box = document.querySelector('#map-app');
const ICONS = { all: 'all', hospital: 'vet', night: 'moon', grooming: 'grooming', hotel: 'hotel', cafe: 'cafe', park: 'park', walk: 'walk', shelter: 'home' };
// 구글 지도에서 같은 분류를 찾는 말（지도 아래「구글 지도에서 더 찾기」 링크용）
const WORDS = {
  all: ['ペット', '반려동물', 'pet'], grooming: ['トリミング', '애견 미용', 'pet grooming'], hotel: ['ペットホテル', '애견 호텔', 'pet hotel'],
  cafe: ['ドッグカフェ', '애견 카페', 'dog cafe'], hospital: ['動物病院', '동물병원', 'animal hospital'], night: ['夜間 動物病院', '24시 동물병원', '24 hour animal hospital'],
  shelter: ['避難所', '대피소', 'evacuation shelter'], park: ['ドッグラン', '애견 공원', 'dog park'], walk: ['犬 散歩コース', '강아지 산책 코스', 'dog walking trail'],
};
// 오픈스트리트맵 지도 안에 들어 있는 장소를 바로 핀으로（데이터를 따로 모을 필요 없음）
const OSM = { hospital: ['veterinary'], night: ['veterinary'] };
const gSearch = (q) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;

const region = regionSelect('', { emptyLabel: t('mapAll'), wide: true });
let mode = 'all';
const chips = el('div', { class: 'chip-grid five' });
const hint = el('p', { class: 'small' }, t('mapPinTap'));
const node = el('div', { class: 'geo-big near-map' });
const peek = el('div', { class: 'g-peek', hidden: '' });
const wrap = el('div', { class: 'near-wrap' }, node, peek);
const more = el('a', { class: 'small', target: '_blank', rel: 'noopener' });

let map = null;
let pins = null;
let rows = window.__mcRows || []; // places.js 가 지금 보여 주는 장소（좌표 있는 것）
let fitted = '';

function showPeek({ name, kindLabel, ic, sub, q, id, osm }) {
  const go = el('a', { class: 'btn', href: q, target: '_blank', rel: 'noopener' }, `🧭 ${t('plRoute')}`);
  const acts = el('div', { class: 'row' }, go);
  if (id) {
    const b = el('button', { type: 'button' }, `📋 ${t('mapSeeCard')}`);
    b.addEventListener('click', () => {
      const c = document.querySelector(`.pl-card[data-id="${CSS.escape(id)}"]`);
      if (c) { c.scrollIntoView({ behavior: 'smooth', block: 'center' }); c.classList.remove('flash'); void c.offsetWidth; c.classList.add('flash'); }
    });
    acts.append(b);
  }
  acts.append(el('a', { class: 'btn', href: q, target: '_blank', rel: 'noopener' }, `⭐ ${t('mapReviews')}`));
  const x = el('button', { type: 'button', class: 'peek-x', 'aria-label': t('close') }, '✕');
  x.addEventListener('click', () => { peek.hidden = true; });
  peek.replaceChildren(el('div', { class: 'near-peek' }, x,
    el('div', { class: 'near-peek-h' }, el('span', { class: 'pl-ic' }, icon(ic)),
      el('div', {}, el('span', { class: 'pl-kind' }, kindLabel), el('b', {}, name), sub ? el('p', { class: 'small' }, sub) : null)),
    acts, osm ? el('p', { class: 'gp-from' }, '© OpenStreetMap') : null));
  peek.hidden = false;
}

async function drawPins() {
  if (!map) return;
  pins?.remove();
  // 가까운 핀은 묶어서「+N」（누르면 확대）
  pins = await clusterPins(map, rows.map((r) => ({ ...r, at: [r.lat, r.lng],
    node: () => el('div', { class: `ep ${r.kind}` }, icon(r.ic)),
    pop: () => {
      const b = el('button', { type: 'button', class: 'geo-pop linkish' }, el('b', {}, r.name), el('span', { class: 'small' }, r.kindLabel));
      b.addEventListener('click', () => showPeek(r));
      return b;
    } })),
  { px: 40, onPick: showPeek, cls: 'geo-pin near' });
  // 지역이나 분류가 바뀌었을 때만 화면을 맞춘다（핀을 눌러 움직인 화면은 그대로）
  const key = `${region.value}|${mode}`;
  if (key === fitted) return;
  fitted = key;
  if (rows.length) return fit(map, rows.map((r) => [r.lat, r.lng]), 14);
  if (region.value) {
    const r = await searchPlace(regionName(region.value)).catch(() => []);
    if (r[0]) map.jumpTo({ center: [r[0].lng, r[0].lat], zoom: 10 });
  }
}

// 오픈스트리트맵 장소（지도 그림 안의 정보）를 동그라미 핀으로
function osmLayer() {
  if (!map?.getSource('openmaptiles')) return;
  const subs = OSM[mode] || [];
  if (!map.getLayer('mc-osm')) {
    map.addLayer({ id: 'mc-osm', type: 'circle', source: 'openmaptiles', 'source-layer': 'poi', minzoom: 12,
      filter: ['in', ['get', 'subclass'], ['literal', subs]],
      paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 11, 4, 16, 9], 'circle-color': '#d9534f', 'circle-stroke-color': '#fff', 'circle-stroke-width': 2 } });
    map.on('click', 'mc-osm', (e) => {
      const p = e.features?.[0]?.properties;
      if (!p) return;
      const nm = (lang === 'ko' && p['name:ko']) || (lang === 'en' && (p['name:en'] || p.name_en)) || p.name || t('map_hospital');
      showPeek({ name: nm, kindLabel: t('map_hospital'), ic: 'vet', q: gSearch(`${p.name || nm} ${regionName(region.value) || ''}`.trim()), osm: true });
    });
    map.on('mouseenter', 'mc-osm', () => { map.getCanvas().style.cursor = 'pointer'; });
    map.on('mouseleave', 'mc-osm', () => { map.getCanvas().style.cursor = ''; });
  } else map.setFilter('mc-osm', ['in', ['get', 'subclass'], ['literal', subs]]);
  map.setLayoutProperty('mc-osm', 'visibility', subs.length ? 'visible' : 'none');
}

function draw() {
  for (const c of chips.children) c.setAttribute('aria-pressed', String(c.dataset.k === mode));
  const code = region.value;
  const i = code ? (code.startsWith('JP') ? 0 : code.startsWith('KR') ? 1 : 2) : 0;
  const q = `${WORDS[mode][i]} ${code ? regionName(code) : '東京都'}`;
  more.href = gSearch(q);
  more.textContent = `🔎 ${t('mapMoreGoogle', { k: t(`map_${mode}`) })}`;
  hint.textContent = OSM[mode] ? t('mapOsmHint') : t('mapPinTap');
  peek.hidden = true;
  osmLayer();
  // 병원 동그라미는 가까이 봐야 다 나온다
  if (OSM[mode] && map && map.getZoom() < 14) map.easeTo({ zoom: 14 });
}

for (const [k, ic] of Object.entries(ICONS)) {
  const c = el('button', { type: 'button', class: 'gchip', 'data-k': k }, icon(ic), el('span', {}, t(`map_${k}`)));
  c.addEventListener('click', () => { mode = k; draw(); document.dispatchEvent(new CustomEvent('mc-kind', { detail: k })); });
  chips.append(c);
}
region.addEventListener('change', () => { draw(); document.dispatchEvent(new CustomEvent('mc-region', { detail: region.value })); });
// 아래 목록（places.js）이 거른 장소를 그대로 핀으로
document.addEventListener('mc-rows', (e) => {
  rows = e.detail.filter((r) => typeof r.lat === 'number').map((r) => ({ ...r, ic: placeKey(r) }));
  drawPins();
});
rows = rows.filter((r) => typeof r.lat === 'number').map((r) => ({ ...r, ic: placeKey(r) }));

box.replaceChildren(el('label', {}, t('mapRegion'), region), chips, hint, wrap, el('div', { class: 'map-foot' }, more));
draw();
map = await baseMap(node, { center: [35.681, 139.767], zoom: 11 });
map.on('click', (e) => {
  if (map.getLayer('mc-osm') && map.queryRenderedFeatures(e.point, { layers: ['mc-osm'] }).length) return;
  peek.hidden = true;
});
osmLayer();
drawPins();
