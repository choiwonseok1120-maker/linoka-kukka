// 구글 장소 정보（사진·별점·리뷰·운영 시간）를 구글 공식 방법（Places API）으로 화면에 띄운다
// - 구글 사진·리뷰는 내려받아 저장하지 않는다（약관）. 볼 때마다 구글에서 받아 보여 주고, 찍은 사람 이름과 "Google 제공"을 꼭 표시
// - 관리 화면의 구글 지도 키가 없으면 아무것도 하지 않는다（null）
import { el, t, lang } from './core.js';
import { google } from './geo.js';

const LIST = ['id', 'photos', 'rating', 'userRatingCount'];
const FULL = ['id', 'displayName', 'photos', 'rating', 'userRatingCount', 'reviews', 'regularOpeningHours', 'googleMapsURI', 'formattedAddress'];
const found = new Map(); // 같은 화면에서 두 번 찾지 않게（검색 비용 절약）

async function Place() {
  const g = await google();
  if (!g?.maps?.importLibrary) return null;
  try { return (await g.maps.importLibrary('places')).Place; } catch (e) { console.warn('places', e); return null; }
}

// 이름（+주소·좌표）으로 구글 장소 1곳을 찾는다
export function findPlace(p, fields = LIST) {
  const key = `${p.name}|${p.addr || ''}|${fields.length}`;
  if (!found.has(key)) {
    found.set(key, (async () => {
      const P = await Place();
      if (!P) return null;
      const req = { textQuery: [p.name, p.addr].filter(Boolean).join(' '), fields, language: lang, region: 'jp', maxResultCount: 1 };
      if (typeof p.lat === 'number') req.locationBias = { center: { lat: p.lat, lng: p.lng }, radius: 2000 };
      const { places } = await P.searchByText(req);
      return places?.[0] || null;
    })().catch((e) => { console.warn('places search', e); return null; }));
  }
  return found.get(key);
}

const stars = (r, n) => `★ ${r.toFixed(1)}${n ? ` (${n.toLocaleString()})` : ''}`;
const credit = (ph) => (ph?.authorAttributions || []).map((a) => a.displayName).filter(Boolean).join(', ');

// 목록 카드：구글 사진 1장 + 별점（있으면 바꿔 끼운다）
export async function decorate(p, imgBox, rateBox) {
  const g = await findPlace(p);
  if (!g) return;
  const ph = g.photos?.[0];
  if (ph) {
    imgBox.replaceChildren(el('img', { src: ph.getURI({ maxWidth: 400, maxHeight: 400 }), alt: '', loading: 'lazy' }),
      el('span', { class: 'gp-credit' }, credit(ph)));
    imgBox.classList.add('has-photo');
  }
  if (g.rating) rateBox.textContent = stars(g.rating, g.userRatingCount);
}

// 카드를 누르면 뜨는 상세 화면（사진 넘기기 · 별점 · 운영 시간 · 리뷰）
export async function openSheet(p, { title, facts, route }) {
  const body = el('div', { class: 'gs-body' }, el('p', { class: 'small' }, t('gpLoading')));
  const close = el('button', { type: 'button', class: 'gs-x', 'aria-label': t('close') }, '✕');
  const sheet = el('div', { class: 'gs-sheet', role: 'dialog', 'aria-modal': 'true' },
    close, el('div', { class: 'gs-head' }, el('b', {}, title), facts ? el('p', { class: 'dr-facts' }, facts) : null), body);
  const wrap = el('div', { class: 'gs-wrap' }, sheet);
  const done = () => { wrap.remove(); document.body.classList.remove('gs-open'); removeEventListener('keydown', esc); };
  const esc = (e) => { if (e.key === 'Escape') done(); };
  close.addEventListener('click', done);
  wrap.addEventListener('click', (e) => { if (e.target === wrap) done(); });
  addEventListener('keydown', esc);
  document.body.append(wrap);
  document.body.classList.add('gs-open');

  const g = await findPlace(p, FULL);
  if (!g) {
    body.replaceChildren(el('p', { class: 'small' }, t('gpNone')), el('div', { class: 'row pl-acts' }, el('a', { class: 'btn primary', href: route, target: '_blank', rel: 'noopener' }, `🧭 ${t('plRoute')}`)));
    return;
  }
  const out = [];
  if (g.photos?.length) {
    out.push(el('div', { class: 'gs-photos' }, ...g.photos.slice(0, 10).map((ph) => el('figure', {},
      el('img', { src: ph.getURI({ maxWidth: 800, maxHeight: 800 }), alt: '', loading: 'lazy' }),
      credit(ph) ? el('figcaption', {}, `${t('gpBy')}: ${credit(ph)}`) : null))));
  }
  if (g.rating) out.push(el('p', { class: 'gs-rate' }, stars(g.rating, g.userRatingCount)));
  const maps = g.googleMapsURI || route;
  out.push(el('div', { class: 'row pl-acts' },
    el('a', { class: 'btn primary', href: route, target: '_blank', rel: 'noopener' }, `🧭 ${t('plRoute')}`),
    el('a', { class: 'btn', href: maps, target: '_blank', rel: 'noopener' }, `G ${t('gpAll')}`)));
  const hours = g.regularOpeningHours?.weekdayDescriptions;
  if (hours?.length) out.push(el('details', { class: 'gs-hours' }, el('summary', {}, `🕒 ${t('gpHours')}`), ...hours.map((h) => el('p', {}, h))));
  if (g.reviews?.length) {
    out.push(el('h3', {}, `💬 ${t('gpReviews')}`));
    for (const r of g.reviews.slice(0, 5)) {
      const a = r.authorAttribution;
      out.push(el('div', { class: 'gs-rev' },
        el('div', { class: 'gs-rev-h' },
          a?.photoURI ? el('img', { src: a.photoURI, alt: '', width: 28, height: 28 }) : null,
          a?.uri ? el('a', { href: a.uri, target: '_blank', rel: 'noopener' }, a.displayName || '') : el('b', {}, a?.displayName || ''),
          el('span', { class: 'small' }, `${r.rating ? `★${r.rating} · ` : ''}${r.relativePublishTimeDescription || ''}`)),
        r.text ? el('p', {}, typeof r.text === 'string' ? r.text : r.text.text || '') : null));
    }
  }
  out.push(el('p', { class: 'gs-from' }, t('gpFrom')));
  body.replaceChildren(...out);
}
