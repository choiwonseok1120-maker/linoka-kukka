// 地図（Leaflet）：迷子の場所をピンで決める・見せる
// 管理画面で Google マップの鍵（ブラウザ用 API キー）が設定されていれば Google マップの地図、なければ OpenStreetMap
import { getFirestore, doc, getDoc } from 'firebase/firestore';
import { app, el, t, lang } from './core.js';

// Google Maps JavaScript API を1回だけ読みこむ（鍵がなければ null）
let gm;
export function google() {
  const read = getDoc(doc(getFirestore(app), 'config', 'maps')).then((s) => s.data()?.key || '').catch((e) => { console.warn('maps key', e); return ''; });
  gm ??= Promise.race([read, new Promise((ok) => { setTimeout(() => { console.warn('maps key timeout'); ok(''); }, 3000); })]).then((key) => {
    if (!key) return null;
    if (window.google?.maps?.Map) return window.google;
    return new Promise((ok) => {
      window.__gmReady = () => ok(window.google);
      const sc = el('script', { async: '', src: `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&language=${lang}&region=JP&loading=async&callback=__gmReady` });
      sc.addEventListener('error', () => ok(null));
      document.head.append(sc);
      setTimeout(() => ok(window.google?.maps?.Map ? window.google : null), 12000);
    });
  });
  return gm;
}

let L;
async function leaflet() {
  if (L) return L;
  if (!document.querySelector('link[href="/css/leaflet.css"]')) document.head.append(el('link', { rel: 'stylesheet', href: '/css/leaflet.css' }));
  L = (await import('leaflet')).default;
  return L;
}

// 小数5桁 ≒ 1m。それ以上は意味がないので丸める
export const round = (v) => Math.round(v * 1e5) / 1e5;
export const hasGeo = (p) => typeof p?.lostLat === 'number' && typeof p?.lostLng === 'number';
export const gmapUrl = (lat, lng) => `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;

export async function baseMap(node, { center = [35.681, 139.767], zoom = 12, still = false } = {}) {
  const L = await leaflet();
  const map = L.map(node, { center, zoom, zoomControl: !still, dragging: !still, scrollWheelZoom: false, tap: !still, doubleClickZoom: !still, touchZoom: !still, attributionControl: true });
  const g = await google();
  if (g) {
    const { default: GoogleMutant } = await import('leaflet.gridlayer.googlemutant');
    new GoogleMutant({ type: 'roadmap', maxZoom: 20 }).addTo(map);
    node.classList.add('is-google');
  } else {
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
    }).addTo(map);
  }
  setTimeout(() => map.invalidateSize(), 50);
  return map;
}

export const pinIcon = (L, img) => L.divIcon({
  className: 'geo-pin', html: img || '<span>📍</span>', iconSize: img ? [46, 56] : [34, 34], iconAnchor: img ? [23, 56] : [17, 32], popupAnchor: img ? [0, -50] : [0, -28],
});

// 場所の名前で探す（Google の鍵があれば Google、なければ OpenStreetMap の Nominatim）。押したときだけ1回
export async function searchPlace(q) {
  const g = await google();
  if (g) {
    const { results } = await new g.maps.Geocoder().geocode({ address: q, language: lang, region: 'jp' }).catch(() => ({ results: [] }));
    if (results?.length) {
      return results.slice(0, 6).map((x) => ({
        lat: x.geometry.location.lat(), lng: x.geometry.location.lng(),
        name: x.address_components?.[0]?.long_name || x.formatted_address, full: x.formatted_address,
      }));
    }
  }
  const u = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&accept-language=${lang}&q=${encodeURIComponent(q)}`;
  const r = await fetch(u, { headers: { Accept: 'application/json' } });
  if (!r.ok) throw new Error(r.status);
  return (await r.json()).map((x) => ({ lat: +x.lat, lng: +x.lon, name: x.name || x.display_name.split(',')[0], full: x.display_name }));
}

// ピンを決める部品。value() → {lat,lng} か null。onName(name) は検索で選んだ場所の名前
export function placePicker({ lat, lng, hint = '', onName, help = 'geoHelp' } = {}) {
  let pos = typeof lat === 'number' ? { lat, lng } : null;
  let map, marker;
  const node = el('div', { class: 'geo-map' });
  const status = el('p', { class: 'small geo-status' }, pos ? `✓ ${t('geoSet')}` : t('geoNone'));
  const q = el('input', { type: 'search', maxlength: 100, placeholder: t('geoSearchPh'), enterkeyhint: 'search' });
  const go = el('button', { type: 'button' }, `🔍 ${t('geoSearch')}`);
  const here = el('button', { type: 'button' }, `🎯 ${t('geoHere')}`);
  const clear = el('button', { type: 'button', class: 'linkish' }, t('geoClear'));
  const list = el('div', { class: 'geo-results' });

  const set = (p, zoom) => {
    pos = { lat: round(p.lat), lng: round(p.lng) };
    if (!map) return;
    if (!marker) {
      marker = L.marker([pos.lat, pos.lng], { draggable: true, icon: pinIcon(L) }).addTo(map);
      marker.on('dragend', () => { const g = marker.getLatLng(); pos = { lat: round(g.lat), lng: round(g.lng) }; });
    } else marker.setLatLng([pos.lat, pos.lng]);
    if (zoom) map.setView([pos.lat, pos.lng], Math.max(map.getZoom(), zoom));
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
  clear.addEventListener('click', () => { pos = null; marker?.remove(); marker = null; clear.hidden = true; status.textContent = t('geoNone'); });

  (async () => {
    let center = pos ? [pos.lat, pos.lng] : null;
    if (!center && hint) center = await searchPlace(hint).then((r) => r[0] && [r[0].lat, r[0].lng]).catch(() => null);
    map = await baseMap(node, { center: center || undefined, zoom: pos ? 16 : center ? 12 : 11 });
    if (pos) set(pos);
    map.on('click', (e) => set(e.latlng));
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
  L.marker([lat, lng], { icon: pinIcon(L, img) }).addTo(map);
  return map;
}

// 가까운 핀을 하나로 묶고「+N」을 붙인다。묶음을 누르면 확대、더 확대할 수 없으면 목록을 띄운다
// items: [{ at: [lat, lng], node: () => HTMLElement, pop: () => HTMLElement }]
export function clusterPins(L, map, items, { px = 52 } = {}) {
  const layer = L.layerGroup().addTo(map);
  let last = '';
  const draw = () => {
    const groups = [];
    for (const it of items) {
      const p = map.latLngToLayerPoint(it.at);
      const g = groups.find((x) => x.p.distanceTo(p) < px);
      if (g) g.list.push(it); else groups.push({ p, list: [it] });
    }
    // 묶음이 그대로면 다시 그리지 않는다（開いている吹き出しが閉じないように）
    const sig = groups.map((g) => g.list.map((i) => items.indexOf(i)).join(',')).join('|') + (map.getZoom() >= 18 ? '!' : '');
    if (sig === last) return;
    last = sig;
    layer.clearLayers();
    for (const { list } of groups) {
      const [head] = list;
      const n = list.length - 1;
      const icon = pinIcon(L, el('div', { class: 'gp-wrap' }, head.node(), n ? el('span', { class: 'gp-n' }, `+${n}`) : null));
      const m = L.marker(head.at, { icon }).addTo(layer);
      if (!n) { m.bindPopup(head.pop()); continue; }
      const b = L.latLngBounds(list.map((i) => i.at));
      const top = Math.min(map.getMaxZoom() || 18, 18);
      if (b.getNorthEast().equals(b.getSouthWest()) || map.getZoom() >= top) m.bindPopup(el('div', { class: 'geo-pop-list' }, ...list.map((i) => i.pop())));
      else m.on('click', () => map.setView(b.getCenter(), Math.min(top, Math.max(map.getZoom() + 2, map.getBoundsZoom(b.pad(0.4))))));
    }
  };
  map.on('zoomend', draw);
  draw();
  return { layer, redraw: draw };
}
