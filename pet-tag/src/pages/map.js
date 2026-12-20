// /map：주변 장소 지도（MapLibre ＋ OpenFreeMap、무료）
// 핀 = 우리 장소 목록（아래 places.js 가 고른 것 그대로） + 오픈스트리트맵에서 뽑아 둔 동물병원・반려동물 가게
// 누르면 아래에 작은 카드：이름・종류・길찾기・구글 지도에서 리뷰 보기（링크라 무료）
import '../i18n.js';
import { el, t, lang } from '../app.js';
import { regionSelect, regionName, inRegion } from '../regions.js';
import { icon, placeKey } from '../placekinds.js';
import { baseMap, fit, searchPlace, clusterPins, maplibre } from '../geo.js';
import { mapData, hiddenKeys, keyOf, reviewPanel, loadReviews, summary, osmDetail, hoursText, firstPhoto, curatedLines } from '../reviews.js';

const box = document.querySelector('#map-app');
const ICONS = { all: 'all', hospital: 'vet', night: 'moon', grooming: 'grooming', hotel: 'hotel', cafe: 'cafe', park: 'park', walk: 'walk', shelter: 'home' };
// 구글 지도에서 같은 분류를 찾는 말（지도 아래「구글 지도에서 더 찾기」 링크용）
const WORDS = {
  all: ['ペット', '반려동물', 'pet'], grooming: ['トリミング', '애견 미용', 'pet grooming'], hotel: ['ペットホテル', '애견 호텔', 'pet hotel'],
  cafe: ['ドッグカフェ', '애견 카페', 'dog cafe'], hospital: ['動物病院', '동물병원', 'animal hospital'], night: ['夜間 動物病院', '24시 동물병원', '24 hour animal hospital'],
  shelter: ['避難所', '대피소', 'evacuation shelter'], park: ['ドッグラン', '애견 공원', 'dog park'], walk: ['犬 散歩コース', '강아지 산책 코스', 'dog walking trail'],
};
// 오픈스트리트맵에서 뽑아 둔 동물병원・반려동물 가게・도그런（/data/osm-pets-v3.json、일본 전국、파일이라 데이터베이스 비용 없음）
// 분류마다 어떤 것을 보여 줄지. 신고 3명 이상（flags）인 곳은 뺀다
// ＋ 운영팀이 조사한 도쿄 도그런・산책 공원（/data/dogruns-tokyo-v1.json）
const OSM = { all: ['vet', 'shop', 'park', 'walk'], hospital: ['vet'], night: ['vet-n'], park: ['park'], walk: ['walk'] };
const osmFor = (all, hide) => {
  const want = OSM[mode] || [];
  return all.filter((r) => (want.includes(r.biz) || (want.includes('vet-n') && r.biz === 'vet' && r.night)) && inRegion(r.region, region.value) && !hide.has(keyOf(r)))
    .map((r) => (r.cur
      ? { ...r, kindLabel: t(r.biz === 'walk' ? 'drWalk' : r.type === 'private' ? 'drPrivate' : 'drPublic'), sub: r.addr.replace(/^東京都/, '').replace(/[（(].*$/, ''), q: gSearch(r.addr.replace(/[（(].*$/, '') ? `${r.jaName} ${r.addr.replace(/[（(].*$/, '')}` : r.jaName) }
      : { ...r, kindLabel: t(r.biz === 'park' ? 'pl_park' : `biz_${r.biz}`), name: (lang === 'ko' && r.nameKo) || r.name || t('pl_park'), sub: regionName(r.region), q: gSearch(`${r.jaName} ${regionName(r.region)}`) }));
};
let osmRows = [];
const gSearch = (q) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;

const region = regionSelect('', { emptyLabel: t('mapAll'), wide: true });
let mode = 'all';
const chips = el('div', { class: 'chip-grid five' });
const hint = el('p', { class: 'small' }, t('mapPinTap'));
const node = el('div', { class: 'geo-big near-map' });
const peek = el('div', { class: 'g-peek', hidden: '' });
const wrap = el('div', { class: 'near-wrap' }, node, peek);
const rvArea = el('section', { class: 'near-rv' });
const more = el('a', { class: 'small', target: '_blank', rel: 'noopener' });

let map = null;
let pins = null;
let rows = window.__mcRows || []; // places.js 가 지금 보여 주는 장소（좌표 있는 것）
let fitted = '';

function showPeek(r) {
  const { name, kindLabel, ic, sub, q, id, osm } = r;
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
  // Mung Cat 후기：요약（★ 4.5（3개））을 먼저、누르면 후기 칸（목록・쓰기・신고）
  const key = keyOf(r);
  rvArea.replaceChildren();
  const pic = el('span', { class: 'pl-ic' }, icon(ic));
  const scene = r.cur ? el('div', { class: 'peek-scene' }, el('img', { src: sceneOf(r), alt: '', decoding: 'async' }), el('span', {}, t('drImage'))) : null;
  // 작은 글씨 두 줄：영업시간 / 전화・홈페이지（오픈스트리트맵에 적혀 있는 곳만）
  const info = el('div', { class: 'peek-info' });
  if (r.cur) info.append(...curatedLines(r).map((l) => el('p', {}, l)));
  if (osm && r.oid) {
    osmDetail().then((d) => {
      const [hours, phone, web, desc] = d[r.oid] || [];
      const l1 = hours ? `🕘 ${hoursText(hours)}` : desc ? desc : '';
      const l2 = [phone ? el('a', { href: `tel:${phone.replace(/[^0-9+]/g, '')}` }, `📞 ${phone}`) : null,
        web && /^https?:\/\//.test(web) ? el('a', { href: web, target: '_blank', rel: 'noopener nofollow' }, `🌐 ${t('plSite')}`) : null].filter(Boolean);
      info.replaceChildren(l1 ? el('p', {}, l1) : null, l2.length ? el('p', {}, ...l2.flatMap((a, i) => (i ? [' · ', a] : [a]))) : null);
    });
  }
  if (key) {
    const rv = el('button', { type: 'button', class: 'rv-open' }, `💬 ${t('rvBtn')}`);
    // 후기 사진이 있으면 첫 장을 아이콘 자리에（사진 1장 = 읽기 1번）
    loadReviews(key).then(async (l) => {
      if (l.length) rv.textContent = `💬 ${t('rvBtn')} ${summary(l)}`;
      const src = await firstPhoto(l);
      if (src && scene) scene.replaceChildren(el('img', { src, alt: '' }));
      else if (src) pic.replaceChildren(el('img', { class: 'peek-pic', src, alt: '' }));
    });
    // 후기 칸은 지도 아래에 펼친다（지도 위 작은 칸이 길어져 화면을 가리지 않게）
    rv.addEventListener('click', () => {
      if (rvArea.childElementCount) return rvArea.replaceChildren();
      rvArea.replaceChildren(el('div', { class: 'near-rv-h' }, el('b', {}, name), el('span', { class: 'small' }, kindLabel)),
        reviewPanel({ key, name: r.jaName || name, lat: r.lat, lng: r.lng, osm }));
      rvArea.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    acts.append(rv);
  }
  acts.append(el('a', { class: 'btn', href: q, target: '_blank', rel: 'noopener' }, `⭐ ${t('mapReviews')}`));
  const x = el('button', { type: 'button', class: 'peek-x', 'aria-label': t('close') }, '✕');
  x.addEventListener('click', () => { peek.hidden = true; });
  peek.replaceChildren(el('div', { class: 'near-peek' }, x, scene,
    el('div', { class: 'near-peek-h' }, pic,
      el('div', {}, el('span', { class: 'pl-kind' }, kindLabel), el('b', {}, name), sub ? el('p', { class: 'small' }, sub) : null, info)),
    acts, osm ? el('p', { class: 'gp-from' }, '© OpenStreetMap') : r.cur ? el('p', { class: 'gp-from' }, t('drSrc')) : null));
  peek.hidden = false;
}

// 조사한 장소에는 분위기 그림（새로 그린 일반 그림. 실제 장소 사진이 아님 →「イメージ」표시）. 후기 사진이 생기면 그 사진으로
const SEA = /海浜|臨海|海上|お台場|若洲|葛西|夢の島|豊洲|晴海|潮風|城南島|東京港/;
const sceneOf = (r) => `/img/dr/${r.biz === 'walk' ? 'walk' : SEA.test(r.jaName) ? 'sea' : r.type === 'private' ? 'private' : 'public'}.webp`;

let pinSeq = 0;
async function drawPins() {
  if (!map) return;
  const seq = ++pinSeq;
  pins?.remove();
  pins = null;
  // 가까운 핀은 묶어서「+N」（누르면 확대）
  const all = [...rows, ...osmRows];
  pins = await clusterPins(map, all.map((r) => ({ ...r, at: [r.lat, r.lng], solo: !r.osm && !r.cur,
    node: () => el('div', { class: `ep ${r.kind}${r.osm || r.cur ? ' osm' : ''}` }, icon(r.ic)),
    pop: () => {
      const b = el('button', { type: 'button', class: 'geo-pop linkish' }, el('b', {}, r.name), el('span', { class: 'small' }, r.kindLabel));
      b.addEventListener('click', () => showPeek(r));
      return b;
    } })),
  { px: 64, onPick: showPeek, cls: 'geo-pin near', bubble: true }).then((p) => { if (seq !== pinSeq) { p.remove(); return pins; } return p; });
  if (seq !== pinSeq) return;
  // 지역이나 분류가 바뀌었을 때만 화면을 맞춘다（핀을 눌러 움직인 화면은 그대로）
  const key = `${region.value}|${mode}`;
  if (key === fitted) return;
  fitted = key;
  // 지역을 고르지 않았으면（전체）일본 전체 대신 도쿄 시내에서 시작
  if (!region.value) return map.jumpTo({ center: [139.72, 35.68], zoom: 11 });
  if (all.length) return fit(map, all.map((r) => [r.lat, r.lng]), 14);
  if (region.value) {
    const r = await searchPlace(regionName(region.value)).catch(() => []);
    if (r[0]) map.jumpTo({ center: [r[0].lng, r[0].lat], zoom: 10 });
  }
}

// 지도 아래 목록：병원・가게를 가까운 순으로 10곳. 기준은 「지도 가운데」 또는 「내 위치」（고를 수 있음）
const N = 10;
let by = 'map'; // 'map' | 'me'
let me = null;
const byMap = el('button', { type: 'button', class: 'chip' }, `🗺 ${t('mapByMap')}`);
const byMe = el('button', { type: 'button', class: 'chip' }, `🎯 ${t('mapByMe')}`);
const inView = el('section', { class: 'g-list in-view', hidden: '' });
const listBox = el('div', { class: 'g-list' });
inView.append(el('div', { class: 'row in-view-by' }, byMap, byMe), listBox);
byMap.addEventListener('click', () => { by = 'map'; listInView(); });
byMe.addEventListener('click', () => {
  if (!navigator.geolocation) return;
  byMe.disabled = true;
  navigator.geolocation.getCurrentPosition((g) => {
    byMe.disabled = false;
    me = { lat: g.coords.latitude, lng: g.coords.longitude };
    by = 'me';
    map?.jumpTo({ center: [me.lng, me.lat], zoom: Math.max(map.getZoom(), 14) });
    listInView();
  }, () => { byMe.disabled = false; listBox.prepend(el('p', { class: 'small' }, t('geoDenied'))); }, { enableHighAccuracy: true, timeout: 15000 });
});
function listInView() {
  if (!map || !osmRows.length) { inView.hidden = true; return; }
  byMap.setAttribute('aria-pressed', String(by === 'map'));
  byMe.setAttribute('aria-pressed', String(by === 'me'));
  const c = by === 'me' && me ? me : map.getCenter();
  const km = (r) => Math.hypot((r.lng - c.lng) * Math.cos(c.lat * Math.PI / 180), r.lat - c.lat) * 111;
  // 지도 가운데 기준은 지금 화면에 보이는 곳만、내 위치 기준은 화면과 상관없이 나에게서 가까운 곳
  const b = map.getBounds();
  const pool = by === 'me' && me ? osmRows : osmRows.filter((r) => b.contains([r.lng, r.lat]));
  const near = pool.map((r) => [km(r), r]).sort((x, y) => x[0] - y[0]).slice(0, N);
  const cards = near.map(([d, r]) => {
    const head = el('button', { type: 'button', class: 'pl-head linkish' }, el('span', { class: 'pl-ic' }, icon(r.ic)),
      el('div', {}, el('span', { class: 'pl-kind' }, r.kindLabel), el('b', {}, r.name),
        el('span', { class: 'pl-meta' }, `📍 ${r.sub} · ${t(by === 'me' && me ? 'mapFromMe' : 'mapFromCenter', { km: d.toFixed(1) })}`)));
    // 누르면 지도에서 그 곳으로 가서 안내 카드를 띄운다
    head.addEventListener('click', () => {
      map.jumpTo({ center: [r.lng, r.lat], zoom: Math.max(map.getZoom(), 15) });
      showPeek(r);
      document.dispatchEvent(new CustomEvent('mc-open-map'));
    });
    const info = el('div', { class: 'peek-info' });
    if (r.oid) osmDetail().then((dt) => { const x = dt[r.oid]; if (x?.[0]) info.append(el('p', {}, `🕘 ${hoursText(x[0])}`)); });
    if (r.cur) { const l = curatedLines(r)[0]; if (l) info.append(el('p', {}, l)); }
    head.querySelector('div').append(info);
    return el('article', { class: 'pl-card' }, head,
      el('div', { class: 'row pl-acts' }, el('a', { class: 'btn', href: r.q, target: '_blank', rel: 'noopener' }, `🧭 ${t('plRoute')}`),
        el('a', { class: 'btn', href: r.q, target: '_blank', rel: 'noopener' }, `⭐ ${t('mapReviews')}`), el('span', { class: 'pl-src' }, r.cur ? t('drSrc') : '© OpenStreetMap')));
  });
  inView.hidden = false;
  listBox.replaceChildren(el('h2', {}, `🗺 ${t(by === 'me' && me ? 'mapNearMeH' : 'mapInViewH', { n: near.length })}`),
    ...(cards.length ? cards : [el('p', { class: 'pl-empty' }, t('mapInViewNone'))]));
}
let viewT = 0;
const onMove = () => { clearTimeout(viewT); viewT = setTimeout(listInView, 250); };

async function loadOsm() {
  osmRows = OSM[mode] ? osmFor(await mapData(), await hiddenKeys()) : [];
  await drawPins();
  listInView();
}

function draw() {
  for (const c of chips.children) c.setAttribute('aria-pressed', String(c.dataset.k === mode));
  const code = region.value;
  const i = code ? (code.startsWith('JP') ? 0 : code.startsWith('KR') ? 1 : 2) : 0;
  const q = `${WORDS[mode][i]} ${code ? regionName(code) : '東京都'}`;
  more.href = gSearch(q);
  more.textContent = `🔎 ${t('mapMoreGoogle', { k: t(`map_${mode}`) })}`;
  hint.textContent = `${mode === 'night' ? t('mapNightHint') : mode === 'hospital' ? t('mapOsmHint') : t('mapPinTap')} ${t('mapFullHint')}`;
  peek.hidden = true;
  loadOsm();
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

// 지도 바로 아래：장소・업체 등록（아래 목록의 등록 양식을 연다 → places.js）
const addRow = el('div', { class: 'map-add' });
for (const [biz, label] of [[false, `＋ ${t('mapAddPlace')}`], [true, `🏢 ${t('mapAddBiz')}`]]) {
  const b = el('button', { type: 'button', class: biz ? '' : 'primary' }, label);
  b.addEventListener('click', () => document.dispatchEvent(new CustomEvent('mc-add', { detail: { biz } })));
  addRow.append(b);
}
box.replaceChildren(el('label', {}, t('mapRegion'), region), chips, hint, wrap, rvArea, addRow, el('div', { class: 'map-foot' }, more), inView);
draw();
map = await baseMap(node, { center: [35.681, 139.767], zoom: 11 });
map.on('click', () => { peek.hidden = true; });

// 2026-12-20：페이지 안의 작은 지도는 움직이지 않게 두고（페이지 스크롤이 지도에 걸리지 않게）、
// 누르면 화면 가득 크게 열어 한 손가락으로 움직인다. 닫기 버튼이나 안드로이드 뒤로 가기로 원래 자리로
const HANDLERS = ['dragPan', 'scrollZoom', 'touchZoomRotate', 'doubleClickZoom', 'boxZoom', 'keyboard'];
const still = (on) => {
  for (const h of HANDLERS) map[h]?.[on ? 'disable' : 'enable']();
  map.touchZoomRotate?.disableRotation();
  map.cooperativeGestures?.disable();
};
still(true);
const tap = el('button', { type: 'button', class: 'map-tap', 'aria-label': t('mapFullOpen') }, el('span', {}, `⤢ ${t('mapFullOpen')}`));
wrap.append(tap);
const closeBtn = el('button', { type: 'button', class: 'map-full-x' }, `✕ ${t('close')}`);
const fullBar = el('div', { class: 'map-full-bar' }, closeBtn);
let full = false, chipsHome = null, wrapHome = null, scrollY = 0;
const shell = el('div', { class: 'map-full', hidden: '' });
document.body.append(shell);
function openFull() {
  if (full) return;
  full = true;
  scrollY = window.scrollY;
  chipsHome = document.createComment('chips'); chips.before(chipsHome);
  wrapHome = document.createComment('map'); wrap.before(wrapHome);
  fullBar.append(chips);
  shell.replaceChildren(fullBar, wrap);
  shell.hidden = false;
  wrap.classList.add('full');
  document.documentElement.classList.add('map-open');
  still(false);
  map.resize();
  history.pushState({ mcMapFull: 1 }, '');
}
function closeFull() {
  if (!full) return;
  full = false;
  chipsHome.replaceWith(chips);
  wrapHome.replaceWith(wrap);
  shell.hidden = true;
  wrap.classList.remove('full');
  document.documentElement.classList.remove('map-open');
  still(true);
  map.resize();
  window.scrollTo(0, scrollY);
}
tap.addEventListener('click', openFull);
// 닫기 = 뒤로 가기（열 때 넣어 둔 기록을 지운다）→ popstate 에서 닫힌다
closeBtn.addEventListener('click', () => { if (history.state?.mcMapFull) history.back(); else closeFull(); });
window.addEventListener('popstate', () => { if (full) closeFull(); });
// 아래 목록에서 장소를 누르면 큰 지도로 그 곳을 보여 준다
document.addEventListener('mc-open-map', openFull);
map.on('moveend', onMove);
// 내 위치 버튼（지도 오른쪽 위）
const M = await maplibre();
map.addControl(new M.GeolocateControl({ positionOptions: { enableHighAccuracy: true }, fitBoundsOptions: { maxZoom: 14 } }), 'top-right');
loadOsm();
