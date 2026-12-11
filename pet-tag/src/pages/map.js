// /map：주변 장소（みんなが教えてくれた「いっしょに行ける場所」・近くの動物病院・避難所・ドッグラン）と災害への備え
// 迷子の地図は /lost（迷子・発見）にある
import '../i18n.js';
import { el, t, lang } from '../app.js';
import { regionSelect, regionName } from '../regions.js';
import { JP, KR } from '../regiondata.js';
import { icon } from '../placekinds.js';
import { mapView } from '../gmapview.js';

const box = document.querySelector('#map-app');
// 探す言葉は、その地域の国の言葉にする（日本の地域なら日本語、韓国なら韓国語）。地域を選ばなければ東京
const WORDS = {
  all: ['ペット', '반려동물', 'pet'],
  grooming: ['トリミング', '애견 미용', 'pet grooming'],
  hotel: ['ペットホテル', '애견 호텔', 'pet hotel'],
  cafe: ['ドッグカフェ', '애견 카페', 'dog cafe'],
  hospital: ['動物病院', '동물병원', 'animal hospital'],
  night: ['夜間 動物病院', '24시 동물병원', '24 hour animal hospital'],
  shelter: ['避難所', '대피소', 'evacuation shelter'],
  park: ['ドッグラン', '애견 공원', 'dog park'],
  walk: ['犬 散歩コース', '강아지 산책 코스', 'dog walking trail'],
};
const nameIn = (code, i) => ([['JP', '日本', '일본', 'Japan'], ['KR', '韓国', '한국', 'Korea'], ...JP, ...KR].find((r) => r[0] === code) || [])[i + 1] || '';
const idxFor = (code) => (code.startsWith('JP') ? 0 : code.startsWith('KR') ? 1 : 2);

const frame = el('iframe', { class: 'map-frame', title: 'Google Maps', loading: 'lazy', referrerpolicy: 'no-referrer-when-downgrade', hidden: '' });
const openLink = el('a', { class: 'small', target: '_blank', rel: 'noopener' }, t('mapOpen'));
const hint = el('p', { class: 'small' });
// 구글 지도 연동：★별점 핀 지도 + 아래 목록（같은 검색 결과）. 키·Places API 가 없으면 예전처럼 구글 지도 끼워 넣기
const gMap = el('div', { class: 'geo-big g-map', hidden: '' });
const gBox = el('section', { class: 'g-list', hidden: '' });
let view = null; // mapView 결과（null = 연동 안 됨）
let gSeq = 0;
function listCards(rows, mk) {
  const cards = rows.map((r) => {
    const c = el('button', { type: 'button', class: 'pl-card dr-card g-card' },
      el('div', { class: 'dr-tap' },
        el('div', { class: `dr-img${r.img ? ' has-photo' : ''}` }, r.img ? el('img', { src: r.img, alt: '', loading: 'lazy' }) : icon(mk), r.by ? el('span', { class: 'gp-credit' }, `📷 ${r.by}`) : ''),
        el('div', { class: 'dr-body' },
          el('b', { class: 'dr-name' }, r.name),
          r.rating ? el('span', { class: 'g-rate' }, `★ ${r.rating.toFixed(1)}`, el('span', {}, ` · ${t('gReviews', { n: r.count.toLocaleString() })}`)) : null,
          r.open === true ? el('span', { class: 'g-open' }, t('gOpen')) : r.open === false ? el('span', { class: 'g-closed' }, t('gClosed')) : null,
          r.addr ? el('p', { class: 'dr-desc' }, `📍 ${r.addr}`) : null)));
    c.addEventListener('click', () => view?.open(r));
    return c;
  });
  gBox.hidden = false;
  gBox.replaceChildren(el('h2', {}, `🔎 ${t('gListH')}`), el('p', { class: 'small' }, t('gListText')),
    ...(cards.length ? cards : [el('p', { class: 'pl-empty' }, t('plNoneHere'))]), el('p', { class: 'gp-from' }, 'Powered by Google'));
}
const viewReady = mapView(gMap, { onRows: (rows) => listCards(rows, ICONS[mode]) }).catch((e) => { console.warn('map', e); return null; });
const show = (q) => {
  frame.hidden = false;
  hint.textContent = t('mapTapHint');
  openLink.className = 'btn primary block map-open';
  openLink.textContent = `📍 ${t('mapOpenApp')}`;
  frame.src = `https://www.google.com/maps?q=${encodeURIComponent(q)}&hl=${lang}&z=13&output=embed`;
  openLink.href = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
};

const ICONS = { all: 'all', hospital: 'vet', night: 'moon', grooming: 'grooming', hotel: 'hotel', cafe: 'cafe', park: 'park', walk: 'walk', shelter: 'home' };
const region = regionSelect('', { emptyLabel: t('mapAll'), wide: true });
let mode = 'all';
const chips = el('div', { class: 'chips' });
function draw() {
  const code = region.value;
  for (const c of chips.children) c.setAttribute('aria-pressed', String(c.dataset.k === mode));
  const i = code ? idxFor(code) : 0;
  const q = `${WORDS[mode][i]} ${code ? nameIn(code, i) : '東京都'}`;
  const seq = ++gSeq;
  (async () => {
    const v = await viewReady;
    if (seq !== gSeq) return;
    view = v;
    const ok = v ? await v.search(q, WORDS[mode][i], t(`map_${mode}`)) : false;
    if (seq !== gSeq) return;
    document.dispatchEvent(new CustomEvent('mc-google', { detail: ok }));
    if (ok) {
      frame.hidden = true;
      hint.textContent = t('gTapHint');
      openLink.className = 'small'; openLink.textContent = t('mapOpen');
      openLink.href = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
    } else {
      gMap.hidden = true; gBox.hidden = true;
      show(q);
    }
  })();
}

chips.className = 'chip-grid five';
// 분류는 이 한 줄뿐：고르면 위 지도（구글）와 아래 목록（모두가 알려 준 장소）이 같이 바뀐다
for (const [k, ic] of Object.entries(ICONS)) {
  const c = el('button', { type: 'button', class: 'gchip', 'data-k': k }, icon(ic), el('span', {}, t(`map_${k}`)));
  c.addEventListener('click', () => { mode = k; draw(); document.dispatchEvent(new CustomEvent('mc-kind', { detail: k })); });
  chips.append(c);
}
region.addEventListener('change', draw);
// 같은 화면 아래 '모두가 알려 준 장소' 목록도 같은 지역으로（지역 고르기는 하나만）
region.addEventListener('change', () => document.dispatchEvent(new CustomEvent('mc-region', { detail: region.value })));
box.replaceChildren(el('label', {}, t('mapRegion'), region), chips, hint, frame, gMap, el('div', { class: 'map-foot' }, openLink), gBox);
draw();
