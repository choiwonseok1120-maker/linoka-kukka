// /map：地図（迷子が最後に見られた場所・近くの動物病院・避難所・公園）と災害への備え
import '../i18n.js';
import { el, t, lang } from '../core.js';
import { regionSelect, regionName } from '../regions.js';
import { JP, KR } from '../regiondata.js';
import { lostProfiles, firstPhoto } from '../lostlist.js';
import { baseMap, pinIcon, hasGeo, gmapUrl, searchPlace, round } from '../geo.js';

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
// 迷子は OpenStreetMap にピン（写真）で。病院などは Google マップの検索
const big = el('div', { class: 'geo-big' });
let lmap, L, layer;
const pins = new Map();
const show = (q) => {
  frame.hidden = false; big.hidden = true;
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
  hint.textContent = t('mapPinHint');
  frame.hidden = true; big.hidden = false;
  if (!lmap) return;
  lmap.invalidateSize();
  layer.clearLayers(); pins.clear();
  const textOf = (p) => [p.lostPlace, placeOf(p)].filter(Boolean).join(' ');
  // ピンのない子は、書いてある場所の名前で大まかに（押したときだけ探す）
  const pinFor = async (d) => {
    if (pins.has(d.id)) return pins.get(d.id);
    const p = d.data();
    let at = hasGeo(p) ? [p.lostLat, p.lostLng] : null;
    if (!at && textOf(p)) at = await searchPlace(textOf(p)).then((r) => r[0] && [r[0].lat, r[0].lng]).catch(() => null);
    if (!at) return null;
    const img = el('img', { alt: '' });
    firstPhoto(p, img);
    const m = L.marker(at, { icon: pinIcon(L, el('div', { class: hasGeo(p) ? 'gp' : 'gp rough' }, img)) }).addTo(layer);
    m.bindPopup(el('div', { class: 'geo-pop' }, el('b', {}, p.name), el('span', { class: 'small' }, `📍 ${[regionName(p.lostRegion), p.lostPlace].filter(Boolean).join(' · ') || t('mapNoPlace')}`),
      el('a', { href: `/t/${d.id}` }, `${t('mapProfile')} →`)));
    pins.set(d.id, m);
    return m;
  };
  const pick = async (d, scroll = true) => {
    if (scroll) big.scrollIntoView({ behavior: 'smooth', block: 'center' });
    const m = await pinFor(d);
    const p = d.data();
    if (m) { lmap.setView(m.getLatLng(), hasGeo(p) ? 16 : 14); m.openPopup(); }
    openLink.href = hasGeo(p) ? gmapUrl(p.lostLat, p.lostLng) : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(textOf(p) || place || t('mapHome'))}`;
  };
  const exact = here.filter((d) => hasGeo(d.data()));
  Promise.all(exact.map(pinFor)).then((ms) => {
    const ok = ms.filter(Boolean);
    if (ok.length > 1) lmap.fitBounds(L.featureGroup(ok).getBounds().pad(0.2), { maxZoom: 15 });
    else if (ok.length) lmap.setView(ok[0].getLatLng(), 15);
    if (ok.length) { const g = ok[0].getLatLng(); openLink.href = gmapUrl(round(g.lat), round(g.lng)); }
    else pick(here[0], false);
  });
  for (const d of here) {
    const p = d.data();
    const img = el('img', { alt: '', loading: 'lazy' });
    firstPhoto(p, img);
    const btn = el('button', { type: 'button' }, `📍 ${t('mapShow')}`);
    btn.addEventListener('click', () => pick(d));
    lostBox.append(el('div', { class: 'lost-card' }, el('div', { class: 'lc-img' }, img),
      el('div', { class: 'lc-body' }, el('b', {}, p.name),
        el('span', { class: 'small' }, `📍 ${[regionName(p.lostRegion), p.lostPlace].filter(Boolean).join(' · ') || t('mapNoPlace')}`),
        el('div', { class: 'row' }, btn, el('a', { class: 'btn', href: `/t/${d.id}` }, t('mapProfile'))))));
  }
}

for (const [k, icon] of [['lost', '🐾'], ['hospital', '🏥'], ['night', '🌙'], ['shelter', '🏫'], ['park', '🌳']]) {
  const c = el('button', { type: 'button', class: 'chip', 'data-k': k }, `${icon} ${t(`map_${k}`)}`);
  c.addEventListener('click', () => { mode = k; draw(); });
  chips.append(c);
}
region.addEventListener('change', draw);
box.replaceChildren(el('label', {}, t('mapRegion'), region), chips, hint, frame, big, openLink, lostBox);
L = (await import('leaflet')).default;
lmap = await baseMap(big, { center: lang === 'ko' ? [37.55, 126.99] : [35.68, 139.76], zoom: 11 });
layer = L.layerGroup().addTo(lmap);
draw();
