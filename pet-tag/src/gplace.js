// 구글 장소 사진을 구글 공식 방법（Places API）으로 목록 카드에 1장 띄운다
// - 비용 절약：카드가 화면에 보일 때만, 사진 1장과 구글 지도 주소만 받는다（별점·리뷰는 안 받는다）
//   같은 방문 중에는 다시 받지 않는다（sessionStorage）
// - 누르면 구글 지도의 그 장소 페이지（사진·리뷰 전부）로 넘어간다 — 이건 무료
// - 구글 사진은 우리 서버에 저장하지 않는다（약관）. 찍은 사람 이름을 사진 위에 표시
// - 관리 화면의 구글 지도 키가 없거나 Places API 가 꺼져 있으면 아이콘 그대로
import { el } from './core.js';
import { google } from './geo.js';

const FIELDS = ['id', 'photos', 'googleMapsURI'];
const KEY = 'gph:';

async function lookup(p) {
  const k = KEY + [p.name, p.addr || ''].join('|');
  try { const c = sessionStorage.getItem(k); if (c) return JSON.parse(c); } catch {}
  const g = await google();
  if (!g?.maps?.importLibrary) return null;
  const { Place } = await g.maps.importLibrary('places');
  const req = { textQuery: [p.name, p.addr].filter(Boolean).join(' '), fields: FIELDS, language: 'ja', region: 'jp', maxResultCount: 1 };
  if (typeof p.lat === 'number') req.locationBias = { center: { lat: p.lat, lng: p.lng }, radius: 2000 };
  const { places } = await Place.searchByText(req);
  const f = places?.[0];
  if (!f) return null;
  const ph = f.photos?.[0];
  const out = {
    img: ph ? ph.getURI({ maxWidth: 400, maxHeight: 400 }) : '',
    by: ph ? (ph.authorAttributions || []).map((a) => a.displayName).filter(Boolean).join(', ') : '',
    url: f.googleMapsURI || '',
  };
  try { sessionStorage.setItem(k, JSON.stringify(out)); } catch {}
  return out;
}

const io = 'IntersectionObserver' in window ? new IntersectionObserver((es) => {
  for (const e of es) if (e.isIntersecting) { io.unobserve(e.target); e.target.__gp?.(); }
}, { rootMargin: '200px' }) : null;

// 카드가 보이면 사진 1장을 끼우고, 링크를 그 장소의 구글 지도 페이지로 바꾼다
export function decorate(p, imgBox, links) {
  imgBox.__gp = () => lookup(p).then((r) => {
    if (!r) return;
    if (r.img) {
      imgBox.replaceChildren(el('img', { src: r.img, alt: '', loading: 'lazy' }), r.by ? el('span', { class: 'gp-credit' }, `📷 ${r.by}`) : '');
      imgBox.classList.add('has-photo');
    }
    if (r.url) for (const a of links) a.href = r.url;
  }).catch((e) => console.warn('places', e));
  if (io) io.observe(imgBox); else imgBox.__gp();
}

// 구글 지도 연동：분류·지역으로 구글에서 검색한 장소（최대 20곳）를 사진·별점·리뷰 수와 함께 목록으로
// - 검색은 분류를 바꿀 때 1번（같은 방문 중엔 다시 안 함）. 사진은 화면에 보일 때만 받는다（loading=lazy）
// - 누르면 구글 지도의 그 장소 페이지（리뷰 전부）
const LIST_FIELDS = ['id', 'displayName', 'photos', 'rating', 'userRatingCount', 'formattedAddress', 'googleMapsURI'];
export async function searchList(textQuery, language) {
  const k = `gls:${language}:${textQuery}`;
  try { const c = sessionStorage.getItem(k); if (c) return JSON.parse(c); } catch {}
  const g = await google();
  if (!g?.maps?.importLibrary) return null;
  const { Place } = await g.maps.importLibrary('places');
  const { places } = await Place.searchByText({ textQuery, fields: LIST_FIELDS, language, region: 'jp', maxResultCount: 20 });
  const out = (places || []).map((f) => {
    const ph = f.photos?.[0];
    return {
      name: f.displayName || '', addr: (f.formattedAddress || '').replace(/^(日本|일본|Japan)[、,]?\s*/, '').replace(/〒?\d{3}-\d{4}\s*/, ''), rating: f.rating || 0, count: f.userRatingCount || 0,
      url: f.googleMapsURI || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(f.displayName || '')}&query_place_id=${f.id}`,
      img: ph ? ph.getURI({ maxWidth: 400, maxHeight: 400 }) : '',
      by: ph ? (ph.authorAttributions || []).map((a) => a.displayName).filter(Boolean).join(', ') : '',
    };
  });
  try { sessionStorage.setItem(k, JSON.stringify(out)); } catch {}
  return out;
}
