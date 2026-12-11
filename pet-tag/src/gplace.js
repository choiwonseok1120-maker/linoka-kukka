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

// 구글 지도 연동：분류·지역（또는 지금 보이는 지도 범위）으로 구글에서 찾은 장소（최대 20곳）
// - 검색 1번에 사진 주소·별점·리뷰 수·영업 여부·웹사이트·전화까지 한꺼번에 받는다（장소마다 따로 부르지 않음）
// - 사진은 화면에 보일 때만 실제로 받는다. 같은 방문 중엔 같은 검색을 다시 하지 않는다（sessionStorage）
const LIST_FIELDS = ['id', 'displayName', 'location', 'photos', 'rating', 'userRatingCount', 'formattedAddress', 'googleMapsURI',
  'regularOpeningHours', 'utcOffsetMinutes', 'websiteURI', 'nationalPhoneNumber'];
const cleanAddr = (a) => (a || '').replace(/^(日本|일본|Japan)[、,]?\s*/, '').replace(/〒?\d{3}-\d{4}\s*/, '');
export async function searchList(textQuery, language, bounds) {
  const k = `gls2:${language}:${textQuery}:${bounds ? Object.values(bounds).map((v) => v.toFixed(3)).join(',') : ''}`;
  try { const c = sessionStorage.getItem(k); if (c) return JSON.parse(c); } catch {}
  const g = await google();
  if (!g?.maps?.importLibrary) return null;
  const { Place } = await g.maps.importLibrary('places');
  const req = { textQuery, fields: LIST_FIELDS, language, region: 'jp', maxResultCount: 20 };
  if (bounds) req.locationRestriction = bounds;
  const { places } = await Place.searchByText(req);
  const out = await Promise.all((places || []).map(async (f) => {
    let open = null;
    try { open = f.regularOpeningHours ? await f.isOpen() : null; } catch { open = null; }
    const photos = (f.photos || []).slice(0, 8).map((ph) => ({
      img: ph.getURI({ maxWidth: 800, maxHeight: 800 }),
      by: (ph.authorAttributions || []).map((a) => a.displayName).filter(Boolean).join(', '),
    }));
    return {
      id: f.id, name: f.displayName || '', addr: cleanAddr(f.formattedAddress), rating: f.rating || 0, count: f.userRatingCount || 0,
      lat: f.location?.lat(), lng: f.location?.lng(), open, web: f.websiteURI || '', tel: f.nationalPhoneNumber || '',
      url: f.googleMapsURI || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(f.displayName || '')}&query_place_id=${f.id}`,
      img: photos[0]?.img || '', by: photos[0]?.by || '', photos,
    };
  }));
  try { sessionStorage.setItem(k, JSON.stringify(out)); } catch {}
  return out;
}
