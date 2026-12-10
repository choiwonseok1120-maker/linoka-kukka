// 찾고 있는 아이 지도（/lost）：迷子が最後に見られた場所を写真のピンで
import { el, t } from './core.js';
import { regionName } from './regions.js';
import { JP, KR } from './regiondata.js';
import { lostProfiles, firstPhoto } from './lostlist.js';
import { baseMap, pinIcon, hasGeo, gmapUrl, searchPlace } from './geo.js';

const nameIn = (code) => {
  const i = code.startsWith('JP') ? 0 : code.startsWith('KR') ? 1 : 2;
  return ([...JP, ...KR].find((r) => r[0] === code) || [])[i + 1] || '';
};

export async function showLostMap(box) {
  const all = await lostProfiles(100).catch(() => []);
  if (!all.length) return;
  const big = el('div', { class: 'geo-big' });
  const openLink = el('a', { class: 'small', target: '_blank', rel: 'noopener' }, t('mapOpen'));
  box.replaceChildren(el('h2', {}, `🗺 ${t('lostMapH')}`), el('p', { class: 'small' }, t('mapPinHint')), big, openLink);
  box.hidden = false;
  const L = (await import('leaflet')).default;
  const lmap = await baseMap(big, { zoom: 11 });
  const layer = L.layerGroup().addTo(lmap);
  const textOf = (p) => [p.lostPlace, p.lostRegion ? nameIn(p.lostRegion) : ''].filter(Boolean).join(' ');
  // 正確なピンがない子は、書いてある場所の名前で大まかに
  const pinFor = async (d) => {
    const p = d.data();
    let at = hasGeo(p) ? [p.lostLat, p.lostLng] : null;
    if (!at && textOf(p)) at = await searchPlace(textOf(p)).then((r) => r[0] && [r[0].lat, r[0].lng]).catch(() => null);
    if (!at) return null;
    const img = el('img', { alt: '' });
    firstPhoto(p, img);
    const m = L.marker(at, { icon: pinIcon(L, el('div', { class: hasGeo(p) ? 'gp' : 'gp rough' }, img)) }).addTo(layer);
    m.bindPopup(el('div', { class: 'geo-pop' }, el('b', {}, p.name),
      el('span', { class: 'small' }, `📍 ${[regionName(p.lostRegion), p.lostPlace].filter(Boolean).join(' · ') || t('mapNoPlace')}`),
      el('a', { href: `/t/${d.id}` }, `${t('mapProfile')} →`)));
    return m;
  };
  const ms = (await Promise.all(all.map(pinFor))).filter(Boolean);
  if (ms.length > 1) lmap.fitBounds(L.featureGroup(ms).getBounds().pad(0.2), { maxZoom: 15 });
  else if (ms.length) lmap.setView(ms[0].getLatLng(), 15);
  const g = ms[0]?.getLatLng();
  const first = all[0].data();
  openLink.href = g ? gmapUrl(g.lat, g.lng) : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(textOf(first) || t('mapHome'))}`;
}
