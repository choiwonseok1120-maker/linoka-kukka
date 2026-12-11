// ChatGPT 지도처럼：지도 위 ★별점 핀 → 누르면 아래 사진 카드 → 카드를 누르면 사진을 넘겨 보는 상세 화면（길찾기·웹사이트·통화）
// 지도를 움직이면 「여기서 검색」. 정보는 모두 구글（gplace.js searchList）
import { el, t, lang } from './core.js';
import { baseMap } from './geo.js';
import { searchList } from './gplace.js';

const stars = (r) => (r.rating ? `★ ${r.rating.toFixed(1)}` : '★ —');
const openTxt = (r) => (r.open === true ? el('span', { class: 'g-open' }, t('gOpen')) : r.open === false ? el('span', { class: 'g-closed' }, t('gClosed')) : null);
const routeOf = (r) => `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(r.name)}&destination_place_id=${r.id}`;

// 사진 넘겨 보는 상세 화면
export function placeSheet(r, kindLabel) {
  const close = el('button', { type: 'button', class: 'gs-x', 'aria-label': t('close') }, '✕');
  const photos = r.photos?.length ? el('div', { class: 'gs-photos' }, ...r.photos.map((p) => el('figure', {},
    el('img', { src: p.img, alt: '', loading: 'lazy' }), p.by ? el('figcaption', {}, `📷 ${p.by}`) : ''))) : null;
  const btns = el('div', { class: 'gs-btns' },
    el('a', { class: 'btn primary', href: routeOf(r), target: '_blank', rel: 'noopener' }, t('plRoute')),
    r.web ? el('a', { class: 'btn', href: r.web, target: '_blank', rel: 'noopener nofollow' }, t('gWeb')) : null,
    r.tel ? el('a', { class: 'btn', href: `tel:${r.tel.replace(/[^0-9+]/g, '')}` }, t('gCall')) : null);
  const sheet = el('div', { class: 'gs-sheet', role: 'dialog', 'aria-modal': 'true' }, close, photos,
    el('div', { class: 'gs-in' },
      el('h2', {}, r.name),
      el('p', { class: 'gs-meta' }, el('b', {}, stars(r)), r.count ? ` (${r.count.toLocaleString()})` : '', kindLabel ? ` · ${kindLabel}` : ''),
      btns,
      r.open !== null || r.addr ? el('div', { class: 'gs-info' },
        r.open !== null ? el('p', {}, '🕒 ', openTxt(r)) : null,
        r.addr ? el('p', {}, `📍 ${r.addr}`) : null) : null,
      el('a', { class: 'gs-all', href: r.url, target: '_blank', rel: 'noopener' }, `${t('gAllReviews')} ›`),
      el('p', { class: 'gp-from' }, 'Powered by Google')));
  const wrap = el('div', { class: 'gs-wrap' }, sheet);
  const done = () => { wrap.remove(); document.body.classList.remove('gs-open'); removeEventListener('keydown', esc); };
  const esc = (e) => { if (e.key === 'Escape') done(); };
  close.addEventListener('click', done);
  wrap.addEventListener('click', (e) => { if (e.target === wrap) done(); });
  addEventListener('keydown', esc);
  document.body.append(wrap);
  document.body.classList.add('gs-open');
  requestAnimationFrame(() => wrap.classList.add('in'));
}

// 지도 + 핀 + 아래 카드. 구글 키가 없으면 null
export async function mapView(node, { onRows } = {}) {
  const map = await baseMap(node, { zoom: 12 });
  if (!node.classList.contains('is-google')) return null;
  const L = (await import('leaflet')).default;
  const layer = L.layerGroup().addTo(map);
  const peek = el('div', { class: 'g-peek', hidden: '' });
  const here = el('button', { type: 'button', class: 'g-here', hidden: '' }, `🔄 ${t('gHere')}`);
  node.append(peek, here);
  L.DomEvent.disableClickPropagation(peek); L.DomEvent.disableClickPropagation(here);
  let word = ''; let label = ''; let moving = false; let rows = []; let sel = null; const pins = new Map();

  function pick(r) {
    sel = r;
    for (const [id, m] of pins) m.getElement()?.classList.toggle('on', id === r.id);
    peek.hidden = false;
    peek.replaceChildren(el('button', { type: 'button', class: 'g-peek-in' },
      el('div', { class: `dr-img${r.img ? ' has-photo' : ''}` }, r.img ? el('img', { src: r.photos?.[0]?.img.replace(/maxWidthPx=\d+/, 'maxWidthPx=300') || r.img, alt: '' }) : ''),
      el('div', {}, el('b', {}, r.name), el('span', { class: 'g-rate' }, stars(r), r.count ? el('span', {}, ` (${r.count.toLocaleString()}) · ${label}`) : ''),
        r.open !== null ? el('span', { class: 'small' }, openTxt(r)) : null,
        r.addr ? el('span', { class: 'small g-addr' }, r.addr) : null)));
    peek.firstChild.addEventListener('click', () => placeSheet(r, label));
  }

  function paint(list, fit) {
    rows = list; layer.clearLayers(); pins.clear(); peek.hidden = true;
    const pts = [];
    for (const r of list) {
      if (typeof r.lat !== 'number') continue;
      const m = L.marker([r.lat, r.lng], { icon: L.divIcon({ className: 'g-pin', html: `<span>${stars(r)}</span>`, iconSize: null }) })
        .on('click', () => { pick(r); map.panTo([r.lat, r.lng]); }).addTo(layer);
      pins.set(r.id, m); pts.push([r.lat, r.lng]);
    }
    if (fit && pts.length) { moving = true; map.fitBounds(L.latLngBounds(pts).pad(0.15), { maxZoom: 15 }); setTimeout(() => { moving = false; }, 900); }
    onRows?.(list);
  }

  map.on('movestart', () => { if (!moving && word) here.hidden = false; });
  map.on('click', () => { peek.hidden = true; for (const m of pins.values()) m.getElement()?.classList.remove('on'); });
  here.addEventListener('click', async () => {
    here.hidden = true;
    const b = map.getBounds();
    const r = await searchList(word, lang, { north: b.getNorth(), south: b.getSouth(), east: b.getEast(), west: b.getWest() }).catch(() => null);
    if (r) paint(r, false);
  });

  return {
    async search(q, w, kindLabel) {
      word = w; label = kindLabel; here.hidden = true;
      node.hidden = false; map.invalidateSize();
      const r = await searchList(q, lang).catch((e) => { console.warn('places', e); return null; });
      if (!r) return false;
      paint(r, true);
      return true;
    },
    open(r) { placeSheet(r, label); },
  };
}
