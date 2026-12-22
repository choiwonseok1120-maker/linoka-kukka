// 地図（MapLibre ＋ OpenFreeMap）：迷子の場所をピンで決める・見せる、近くの場所の地図
// 지도 그림은 OpenFreeMap（무료・횟수 제한 없음・열쇠 없음・상업 이용 가능）. 안 되면 VersaTiles（무료）로.
// 유료 지도로는 절대 자동으로 넘어가지 않는다. 지도 주소는 아래 STYLES 만 바꾸면 된다
import { el, t, lang } from './core.js';

export const STYLES = [
  'https://tiles.openfreemap.org/styles/liberty',
  'https://tiles.versatiles.org/assets/styles/colorful/style.json',
];

let ml;
export async function maplibre() {
  if (!document.querySelector('link[href="/css/maplibre-gl.css"]')) document.head.append(el('link', { rel: 'stylesheet', href: '/css/maplibre-gl.css' }));
  ml ??= import('maplibre-gl').then((m) => m.default || m);
  return ml;
}

// 지도 글자를 고른 언어로（일본어는 원래 이름、한국어·영어는 그 언어 이름이 있으면 그것）
const nameExpr = () => (lang === 'ja' ? ['coalesce', ['get', 'name:ja'], ['get', 'name']]
  : lang === 'ko' ? ['coalesce', ['get', 'name:ko'], ['get', 'name']]
    : ['coalesce', ['get', 'name:en'], ['get', 'name_en'], ['get', 'name']]);
function localize(map) {
  for (const l of map.getStyle().layers || []) {
    const tf = l.layout?.['text-field'];
    if (tf && /name/.test(JSON.stringify(tf))) map.setLayoutProperty(l.id, 'text-field', nameExpr());
  }
}

async function pickStyle() {
  for (const s of STYLES) {
    try {
      const r = await fetch(s, { cache: 'force-cache' });
      if (r.ok) return s;
    } catch { /* 다음 지도로 */ }
  }
  return STYLES[0];
}
let styleUrl;

// 小数5桁 ≒ 1m。それ以上は意味がないので丸める
export const round = (v) => Math.round(v * 1e5) / 1e5;
export const hasGeo = (p) => typeof p?.lostLat === 'number' && typeof p?.lostLng === 'number';
export const gmapUrl = (lat, lng) => `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;

// center は [lat, lng]（前と同じ）。地図ができて絵が読みこまれたら返す
export async function baseMap(node, { center = [35.681, 139.767], zoom = 12, still = false } = {}) {
  const M = await maplibre();
  styleUrl ??= pickStyle();
  const map = new M.Map({
    container: node, style: await styleUrl, center: [center[1], center[0]], zoom,
    // 한 손가락은 화면 스크롤、지도는 두 손가락으로（스크롤하다 지도가 끌려가지 않게）
    interactive: !still, attributionControl: { compact: true }, cooperativeGestures: !still,
    locale: { 'CooperativeGesturesHandler.MobileHelpText': t('mapTwoFinger'), 'CooperativeGesturesHandler.WindowsHelpText': t('mapCtrlWheel'), 'CooperativeGesturesHandler.MacHelpText': t('mapCmdWheel') },
    dragRotate: false, pitchWithRotate: false, touchPitch: false,
  });
  map.touchZoomRotate?.disableRotation();
  if (!still) map.addControl(new M.NavigationControl({ showCompass: false }), 'top-right');
  node.classList.add('ml-map');
  await new Promise((ok) => { if (map.loaded()) ok(); else map.once('load', ok); setTimeout(ok, 8000); });
  try { localize(map); } catch (e) { console.warn('labels', e); }
  // 출처 표시는 작은 ⓘ 로 접어 둔다（누르면 펼쳐짐）. 처음부터 펼쳐져 지도 아래를 가리지 않게
  node.querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show');
  node.dataset.ready = '1';
  return map;
}

// ピンの見た目（img があれば写真の丸、なければ 📍）
export const pinEl = (img) => {
  const n = el('div', { class: `geo-pin${img ? ' big' : ''}` });
  if (img) n.append(img); else n.append(el('span', {}, '📍'));
  return n;
};
export async function marker(map, at, node, opt = {}) {
  const M = await maplibre();
  return new M.Marker({ element: node, anchor: 'bottom', ...opt }).setLngLat([at[1], at[0]]).addTo(map);
}
export async function popup(map, at, content) {
  const M = await maplibre();
  return new M.Popup({ offset: 40, maxWidth: '260px' }).setLngLat([at[1], at[0]]).setDOMContent(content).addTo(map);
}
// 여러 점이 다 보이게
export async function fit(map, pts, maxZoom = 15) {
  if (!pts.length) return;
  if (pts.length === 1) return map.jumpTo({ center: [pts[0][1], pts[0][0]], zoom: maxZoom });
  const M = await maplibre();
  const b = new M.LngLatBounds();
  for (const [la, ln] of pts) b.extend([ln, la]);
  map.fitBounds(b, { padding: 50, maxZoom, duration: 0 });
}

// 場所の名前で探す（OpenStreetMap の Nominatim、無料）。押したときだけ1回
export async function searchPlace(q) {
  const u = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&accept-language=${lang}&q=${encodeURIComponent(q)}`;
  const r = await fetch(u, { headers: { Accept: 'application/json' } });
  if (!r.ok) throw new Error(r.status);
  return (await r.json()).map((x) => ({ lat: +x.lat, lng: +x.lon, name: x.name || x.display_name.split(',')[0], full: x.display_name }));
}

// ピンを決める部品。value() → {lat,lng} か null。onName(name) は検索で選んだ場所の名前
export function placePicker({ lat, lng, hint = '', onName, help = 'geoHelp', none = 'geoNone' } = {}) {
  let pos = typeof lat === 'number' ? { lat, lng } : null;
  let map, mk;
  const node = el('div', { class: 'geo-map' });
  const status = el('p', { class: 'small geo-status' }, pos ? `✓ ${t('geoSet')}` : t(none));
  const q = el('input', { type: 'search', maxlength: 100, placeholder: t('geoSearchPh'), enterkeyhint: 'search' });
  const go = el('button', { type: 'button' }, `🔍 ${t('geoSearch')}`);
  const here = el('button', { type: 'button' }, `🎯 ${t('geoHere')}`);
  const clear = el('button', { type: 'button', class: 'linkish' }, t('geoClear'));
  const list = el('div', { class: 'geo-results' });

  const set = async (p, zoom) => {
    pos = { lat: round(p.lat), lng: round(p.lng) };
    if (!map) return;
    if (!mk) {
      mk = await marker(map, [pos.lat, pos.lng], pinEl(), { draggable: true });
      mk.on('dragend', () => { const g = mk.getLngLat(); pos = { lat: round(g.lat), lng: round(g.lng) }; });
    } else mk.setLngLat([pos.lng, pos.lat]);
    if (zoom) map.jumpTo({ center: [pos.lng, pos.lat], zoom: Math.max(map.getZoom(), zoom) });
    status.textContent = `✓ ${t('geoSet')}`;
    clear.hidden = false;
  };
  const find = async () => {
    const s = q.value.trim() || hint;
    if (!s) return q.focus();
    go.disabled = true;
    list.replaceChildren(el('p', { class: 'small' }, '…'));
    try {
      const rs = await searchPlace(s);
      list.replaceChildren(...(rs.length ? rs.map((r) => {
        const b = el('button', { type: 'button', class: 'geo-r' }, el('b', {}, r.name), el('span', { class: 'small' }, r.full));
        b.addEventListener('click', () => { set(r, 17); list.replaceChildren(); onName?.(r.name); });
        return b;
      }) : [el('p', { class: 'small' }, t('geoNoResult'))]));
    } catch { list.replaceChildren(el('p', { class: 'small' }, t('geoFail'))); }
    go.disabled = false;
  };
  go.addEventListener('click', find);
  q.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); find(); } });
  here.addEventListener('click', () => {
    if (!navigator.geolocation) return;
    here.disabled = true;
    navigator.geolocation.getCurrentPosition((g) => { set({ lat: g.coords.latitude, lng: g.coords.longitude }, 17); here.disabled = false; },
      () => { status.textContent = t('geoDenied'); here.disabled = false; }, { enableHighAccuracy: true, timeout: 15000 });
  });
  clear.hidden = !pos;
  clear.addEventListener('click', () => { pos = null; mk?.remove(); mk = null; clear.hidden = true; status.textContent = t(none); });

  (async () => {
    let center = pos ? [pos.lat, pos.lng] : null;
    if (!center && hint) center = await searchPlace(hint).then((r) => r[0] && [r[0].lat, r[0].lng]).catch(() => null);
    map = await baseMap(node, { center: center || undefined, zoom: pos ? 16 : center ? 12 : 11 });
    if (pos) set(pos);
    map.on('click', (e) => set({ lat: e.lngLat.lat, lng: e.lngLat.lng }));
  })();

  const box = el('div', { class: 'geo-pick' },
    el('div', { class: 'geo-bar' }, q, go), list,
    el('div', { class: 'row' }, here, clear),
    node, el('p', { class: 'small' }, t(help)), status);
  return { box, value: () => pos };
}

// 見るだけの小さな地図（ピン1つ）
export async function showPin(node, lat, lng, img) {
  const map = await baseMap(node, { center: [lat, lng], zoom: 16 });
  await marker(map, [lat, lng], pinEl(img));
  return map;
}

// 가까운 핀을 하나로 묶고「+N」을 붙인다。묶음을 누르면 확대、더 확대할 수 없으면 목록을 띄운다
// items: [{ at: [lat, lng], node: () => HTMLElement, pop: () => HTMLElement }]
// onPick(item) が あれば、1つだけのピンを押したとき吹き出しの代わりに呼ぶ。remove() で全部消す
// bubble：묶음은 아이콘 대신 숫자만 있는 동그라미（지도가 덜 복잡해 보인다）
export async function clusterPins(map, items, { px = 52, onPick, cls = 'geo-pin big', bubble = false } = {}) {
  const M = await maplibre();
  let marks = [];
  let last = '';
  let pop = null;
  const draw = () => {
    const groups = [];
    for (const it of items) {
      const p = map.project([it.at[1], it.at[0]]);
      // solo：묶지 않고 늘 따로 보이는 핀（우리 회원이 등록한 장소）
      const g = !it.solo && groups.find((x) => !x.solo && Math.hypot(x.p.x - p.x, x.p.y - p.y) < px);
      if (g) g.list.push(it); else groups.push({ p, list: [it], solo: !!it.solo });
    }
    const top = 18;
    const sig = groups.map((g) => g.list.map((i) => items.indexOf(i)).join(',')).join('|') + (map.getZoom() >= top ? '!' : '');
    if (sig === last) return;
    last = sig;
    for (const m of marks) m.remove();
    marks = groups.map(({ list }) => {
      const [head] = list;
      const n = list.length - 1;
      const round = bubble && n;
      // 크기는 3단계만（작은 묶음 28px、수십 개 34px、수백 개 이상 40px）. 1000 이상은「999+」
      const c = list.length;
      const s = c < 10 ? 28 : c < 100 ? 34 : 40;
      const node = round
        ? el('div', { class: `${cls} bub` }, el('span', { class: 'gp-bubble', style: `width:${s}px;height:${s}px` }, c > 999 ? '999+' : String(c)))
        : el('div', { class: cls }, el('div', { class: 'gp-wrap' }, head.node(), n ? el('span', { class: 'gp-n' }, `+${n}`) : null));
      // 묶음 동그라미는 가운데가 그 자리、핀은 끝이 그 자리
      const m = new M.Marker({ element: node, anchor: round ? 'center' : 'bottom' }).setLngLat([head.at[1], head.at[0]]).addTo(map);
      node.addEventListener('click', (e) => {
        e.stopPropagation();
        pop?.remove();
        if (!n && onPick) return onPick(head);
        const b = new M.LngLatBounds();
        for (const i of list) b.extend([i.at[1], i.at[0]]);
        const same = b.getNorthEast().distanceTo(b.getSouthWest()) < 1;
        if (!n || same || map.getZoom() >= top) {
          pop = new M.Popup({ offset: 50, maxWidth: '260px' }).setLngLat([head.at[1], head.at[0]])
            .setDOMContent(n ? el('div', { class: 'geo-pop-list' }, ...list.map((i) => i.pop())) : head.pop()).addTo(map);
        } else map.fitBounds(b, { padding: 70, maxZoom: Math.min(top, map.getZoom() + 3) });
      });
      return m;
    });
  };
  map.on('moveend', draw);
  draw();
  return { redraw: draw, remove: () => { map.off('moveend', draw); pop?.remove(); for (const m of marks) m.remove(); } };
}
