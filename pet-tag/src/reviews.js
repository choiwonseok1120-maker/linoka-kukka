// Mung Cat 후기・장소 신고（/map 의 핀 안내 칸과 /places 의 카드에서 같이 쓴다）
// 장소 열쇠：우리 장소 'p-{문서번호}'、오픈스트리트맵 장소 'o-{n123 / w45}'
// reviews/{열쇠}__{uid}  후기（한 사람이 한 곳에 하나）
// reviewPhotos/{id}      후기 사진（1장 150KB 까지）
// reports/{열쇠}__{uid}  신고（관리자 목록에 바로 뜬다）
// flags/{열쇠}           신고한 사람 수. 3명 이상이면 숨김
import {
  collection, query, where, getDocs, getDoc, setDoc, deleteDoc, doc, writeBatch, serverTimestamp, Bytes, limit,
} from 'firebase/firestore';
import { db, el, t, lang, currentUser, requireLogin, showMessage, randomId, photoSrc } from './app.js';

export const HIDE_AT = 3;
const PICS_FIRST = 12; // 후기 칸을 열 때 처음 불러오는 사진 수
export const keyOf = (r) => (r.cid ? `d-${r.cid}` : r.oid ? `o-${r.oid}` : r.id ? `p-${r.id}` : '');

// 오픈스트리트맵 장소 목록（파일 하나. 데이터베이스 비용 없음）
let osm = null;
// v3（장소 번호 있음）이 아직 없으면 v2 를 읽는다（v2 장소에는 후기 버튼이 없다）
const getJson = (u) => fetch(u).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); });
export const osmData = () => (osm ??= getJson('/data/osm-pets-v3.json').catch(() => getJson('/data/osm-pets-v2.json')).then((d) => d.rows.map(([k, n, la, ln, pf, f, ko, id]) => ({
  osm: true, oid: id, kind: 'biz', biz: k, ic: k, night: f === 'n', name: n, nameKo: ko, jaName: n, lat: la, lng: ln, region: pf,
}))).catch((e) => { console.warn('osm', e); return []; }));

// 운영팀이 공개 자료로 정리한 도쿄 도그런・산책 공원（/data/dogruns-tokyo-v1.json、사실 정보만. 사진・후기 없음）
// 같은 곳이 오픈스트리트맵에도 있으면（150m 안 같은 종류）오픈스트리트맵 쪽은 뺀다
let cur = null;
export const curatedData = () => (cur ??= getJson('/data/dogruns-tokyo-v1.json').then((d) => d.rows.map(([cid, type, ja, ko, en, la, ln, addr, area, hours, closed, fee, cond]) => ({
  cur: true, cid, type, kind: 'biz', biz: type === 'walk' ? 'walk' : 'park', ic: type === 'walk' ? 'walk' : 'park',
  name: lang === 'ko' ? ko || ja : lang === 'ja' ? ja : en || ja, jaName: ja, lat: la, lng: ln, region: 'JP-13', addr, area, hours, closed, fee, cond,
}))).catch((e) => { console.warn('curated', e); return []; }));
export async function mapData() {
  const [o, c] = await Promise.all([osmData(), curatedData()]);
  const near = (r) => c.some((x) => x.biz === r.biz && Math.abs(x.lat - r.lat) < 0.002 && meters(x, r) < 150);
  return [...o.filter((r) => r.biz !== 'park' || r.lat < 35.4 || r.lat > 35.95 || !near(r)), ...c];
}
// 조사한 장소의 일본어 글（영업시간・휴무일・요금）을 한국어・영어로
const JA = [
  [/(\d+)月(\d+)日/g, ['$1月$2日', '$1월 $2일', '$1/$2']], [/(\d+)〜(\d+)月/g, ['', '$1~$2월', '$1–$2 (months)']], [/(\d+)月/g, ['', '$1월', 'month $1']],
  [/年中無休/g, ['年中無休', '연중무휴', 'open every day']], [/悪天候・整備時は臨時休業あり/g, ['悪天候・整備時は臨時休業あり', '악천후・정비 때 임시 휴업', 'may close for bad weather or maintenance']],
  [/貸切・訓練の日は変更あり/g, ['貸切・訓練の日は変更あり', '대관・훈련일은 바뀔 수 있음', 'changes on private-hire or training days']],
  [/毎年/g, ['毎年', '매년 ', 'every year ']], [/は休止/g, ['は休止', ' 휴장', ' closed']], [/年末年始/g, ['年末年始', '연말연시', 'New Year holidays']],
  [/不定休/g, ['不定休', '부정기 휴무', 'irregular holidays']], [/毎日/g, ['毎日', '매일', 'daily']], [/24時間/g, ['24時間', '24시간', '24 hours']],
  [/小型犬/g, ['小型犬', '소형견', 'small dogs']], [/延長10分ごと/g, ['延長10分ごと', '연장 10분마다', 'extra 10 min']], [/1日/g, ['1日', '하루', 'per day ']],
  [/曜日/g, ['曜日', '요일', '']], [/円/g, ['円', '엔', ' yen']],
  [/月/g, ['月', '월', 'Mon']], [/火/g, ['火', '화', 'Tue']], [/水/g, ['水', '수', 'Wed']], [/木/g, ['木', '목', 'Thu']], [/金/g, ['金', '금', 'Fri']], [/土/g, ['土', '토', 'Sat']], [/日/g, ['日', '일', 'Sun']],
];
export function jaText(s) {
  const i = { ja: 0, ko: 1 }[lang] ?? 2;
  if (!i || !s) return s || '';
  return JA.reduce((v, [re, w]) => v.replace(re, w[i]), s).replace(/〜/g, '~');
}
// 핀 안내 칸의 작은 글씨 줄（영업시간・휴무일 / 요금・넓이・이용 조건）
export function curatedLines(r) {
  const hours = r.hours === '24h-day' ? t('dr24') : jaText(r.hours);
  const l1 = [hours && `🕘 ${hours}`, r.closed && `${t('drClosed')} ${jaText(r.closed)}`].filter(Boolean).join(' · ');
  const fee = { free: t('drFree'), member: t('drMember'), ask: t('drAsk') }[r.fee] ?? jaText(r.fee);
  const l2 = [fee && `💴 ${fee}`, r.area > 0 && `${r.area.toLocaleString()}㎡`, r.cond && t(`drCond_${r.cond}`)].filter(Boolean).join(' · ');
  return [l1, l2].filter(Boolean);
}

// 영업시간・전화・홈페이지・설명（{번호: [시간, 전화, 홈페이지, 설명]}）. 핀을 처음 눌렀을 때 한 번만 받는다
let detail = null;
export const osmDetail = () => (detail ??= getJson('/data/osm-detail-v1.json').then((d) => d.detail || {}).catch(() => ({})));
// 오픈스트리트맵 영업시간（Mo-Fr 09:00-19:00; Sa 09:00-12:00）을 읽기 쉽게
const DAYS = { Mo: ['月', '월', 'Mon'], Tu: ['火', '화', 'Tue'], We: ['水', '수', 'Wed'], Th: ['木', '목', 'Thu'], Fr: ['金', '금', 'Fri'], Sa: ['土', '토', 'Sat'], Su: ['日', '일', 'Sun'], PH: ['祝', '공휴일', 'Holidays'] };
export function hoursText(s) {
  const i = { ja: 0, ko: 1 }[lang] ?? 2;
  if (/^\s*24\/7\s*$/.test(s)) return [ '24時間', '24시간', '24 hours'][i];
  return s.replace(/\b(Mo|Tu|We|Th|Fr|Sa|Su|PH)\b/g, (m) => DAYS[m][i])
    .replace(/\b(off|closed)\b/gi, ['休み', '휴무', 'closed'][i])
    .replace(/\s*;\s*/g, ' / ').replace(/,\s*/g, ',');
}
// 후기 중 첫 사진（없으면 ''）
export async function firstPhoto(list) {
  const id = list.find((r) => r.photos?.length)?.photos[0];
  if (!id) return '';
  return getDoc(doc(db, 'reviewPhotos', id)).then((s) => photoSrc(s)).catch(() => '');
}

// 신고 3명 이상으로 숨겨진 곳（보통 몇 개뿐이라 읽기 부담이 작다）
let hidden = null;
export const hiddenKeys = () => (hidden ??= getDocs(query(collection(db, 'flags'), where('n', '>=', HIDE_AT)))
  .then((s) => new Set(s.docs.map((d) => d.id))).catch(() => new Set()));

// ---------- 중복 확인（50m 안・비슷한 업종・비슷한 이름） ----------
const GROUP = { vet: 'vet', shop: 'shop', park: 'park', offleash: 'park', cafe: 'cafe', grooming: 'grooming', hotel: 'hotel', funeral: 'funeral', training: 'training', walk: 'walk', other: 'other' };
export const groupOf = (kind, biz) => GROUP[kind === 'biz' ? biz : kind] || kind;
const COMMON = /動物病院|どうぶつ病院|アニマルクリニック|ペットクリニック|クリニック|病院|ペットショップ|ペット用品|ショップ|ドッグラン|ドッグパーク|ドッグカフェ|カフェ|トリミング|ペットホテル|ホテル|ペット|동물병원|애견|반려견|반려동물|도그런|카페|animalhospital|animalclinic|veterinary|vet|clinic|hospital|petshop|shop|dogrun|dogpark|park|cafe|pet|dog/g;
export const normName = (s) => (s || '').normalize('NFKC').toLowerCase().replace(/[\s\p{P}\p{S}]/gu, '').replace(COMMON, '');
const pairs = (s) => { const out = []; for (let i = 0; i < s.length - 1; i += 1) out.push(s.slice(i, i + 2)); return out; };
export function sameName(a, b) {
  const x = normName(a);
  const y = normName(b);
  if (!x || !y) return true; // 이름 없는 도그런 등은 위치・업종만으로
  if (x === y || x.includes(y) || y.includes(x)) return true;
  const p = pairs(x);
  const q = pairs(y);
  if (!p.length || !q.length) return false;
  const hit = p.filter((v) => q.includes(v)).length;
  return (2 * hit) / (p.length + q.length) >= 0.6;
}
export const meters = (a, b) => Math.hypot((b.lng - a.lng) * Math.cos((a.lat * Math.PI) / 180), b.lat - a.lat) * 111320;
// 후보：[{ name, lat, lng, group }]. 가장 가까운 비슷한 곳 하나
export function findDup(p, cands, max = 50) {
  let best = null;
  for (const c of cands) {
    if (typeof c.lat !== 'number' || c.group !== p.group) continue;
    const m = meters(p, c);
    if (m <= max && sameName(p.name, c.name) && (!best || m < best.m)) best = { ...c, m };
  }
  return best;
}

// ---------- 사진 줄이기（긴 변 1024px、150KB 이하） ----------
const MAX = 145 * 1024;
async function shrink(file) {
  const img = await createImageBitmap(file, { imageOrientation: 'from-image' });
  for (const side of [1024, 800, 640]) {
    const s = Math.min(1, side / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * s);
    c.height = Math.round(img.height * s);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    for (const q of [0.75, 0.62, 0.5]) {
      const b = await new Promise((r) => c.toBlob(r, 'image/jpeg', q));
      if (b.size <= MAX) return b;
    }
  }
  throw new Error('too large');
}

const TAGS = ['big', 'small', 'cat', 'park', 'kind', 'clean', 'night', 'quiet'];
const starText = (n) => '★'.repeat(n) + '☆'.repeat(5 - n);
const dateOf = (r) => r.at?.toDate?.().toLocaleDateString() || '';

// 요약 한 줄（★ 4.5（3개））만 먼저 읽을 때
export async function loadReviews(key) {
  const s = await getDocs(query(collection(db, 'reviews'), where('place', '==', key), limit(50))).catch(() => ({ docs: [] }));
  return s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (b.at?.toMillis?.() || 0) - (a.at?.toMillis?.() || 0));
}
export const summary = (list) => (list.length ? t('rvSum', { avg: (list.reduce((a, r) => a + r.stars, 0) / list.length).toFixed(1), n: list.length }) : '');

// 후기 칸 전체：요약・목록・쓰기・신고・오픈스트리트맵에 알리기
// p：{ key, name, lat, lng, osm }
export function reviewPanel(p) {
  const box = el('section', { class: 'rv' });
  const head = el('div', { class: 'rv-head' });
  const listBox = el('div', { class: 'rv-list' });
  const formBox = el('div');
  const msg = el('div');
  let list = [];
  let me = null;
  // 사진은 처음 12장만 불러온다（한 장 = 읽기 1번）. 나머지는 「사진 더 보기」를 누른 사람만
  let shown = 0;
  let later = [];
  const moreBox = el('div');
  const loadPic = (im, id) => getDoc(doc(db, 'reviewPhotos', id))
    .then((s) => { const u = photoSrc(s); if (u) im.src = u; else im.remove(); }).catch(() => im.remove());

  async function load() {
    [list, me] = await Promise.all([loadReviews(p.key), currentUser()]);
    const mine = me && list.find((r) => r.uid === me.uid);
    const write = el('button', { type: 'button', class: 'primary rv-write' }, `✍️ ${t(mine ? 'rvEdit' : 'rvWrite')}`);
    write.addEventListener('click', () => openForm(mine));
    head.replaceChildren(el('h3', {}, `💬 ${t('rvH')}`, list.length ? el('span', { class: 'rv-sum' }, ` ${summary(list)}`) : null), write);
    shown = 0;
    later = [];
    listBox.replaceChildren(...(list.length ? list.map(item) : [el('p', { class: 'small' }, t('rvNone'))]));
    moreBox.replaceChildren();
    if (later.length) {
      const more = el('button', { type: 'button', class: 'rv-more' }, `📷 ${t('rvMorePics', { n: later.length })}`);
      more.addEventListener('click', () => { for (const [im, id] of later) { im.hidden = false; loadPic(im, id); } later = []; moreBox.replaceChildren(); });
      moreBox.append(more);
    }
  }

  function item(r) {
    const pics = el('div', { class: 'rv-pics' });
    for (const id of r.photos || []) {
      const im = el('img', { alt: '', loading: 'lazy' });
      if (shown < PICS_FIRST) { shown += 1; loadPic(im, id); } else { im.hidden = true; later.push([im, id]); }
      im.addEventListener('click', () => window.open(im.src, '_blank'));
      pics.append(im);
    }
    const tags = (r.tags || []).filter((x) => TAGS.includes(x));
    const own = me && r.uid === me.uid;
    let del = null;
    if (own) {
      del = el('button', { type: 'button', class: 'linkish small' }, t('rvDelete'));
      del.addEventListener('click', async () => {
        if (!confirm(t('rvDeleteConfirm'))) return;
        await Promise.all((r.photos || []).map((id) => deleteDoc(doc(db, 'reviewPhotos', id)).catch(() => {})));
        await deleteDoc(doc(db, 'reviews', r.id)).catch((e) => showMessage(msg, `${t('saveFailed')} (${e?.code || e})`));
        await load();
      });
    }
    return el('article', { class: 'rv-item' },
      el('div', { class: 'rv-top' }, el('span', { class: 'rv-stars', 'aria-label': `${r.stars}/5` }, starText(r.stars)),
        el('span', { class: 'small' }, `${own ? `${t('rvMine')} · ` : ''}${dateOf(r)}`)),
      tags.length ? el('div', { class: 'rv-tags' }, ...tags.map((x) => el('span', { class: 'rv-tag' }, t(`rvTag_${x}`)))) : null,
      r.text ? el('p', { class: 'rv-text' }, r.text) : null,
      (r.photos || []).length ? pics : null, del);
  }

  async function openForm(old) {
    const u = await requireLogin(formBox, { title: t('rvLogin') });
    if (!u) return;
    me = u;
    let stars = old?.stars || 0;
    const starBox = el('div', { class: 'rv-pick', role: 'radiogroup', 'aria-label': t('rvStars') });
    const paint = () => [...starBox.children].forEach((b, i) => { b.textContent = i < stars ? '★' : '☆'; b.setAttribute('aria-checked', String(i + 1 === stars)); });
    for (let i = 1; i <= 5; i += 1) {
      const b = el('button', { type: 'button', role: 'radio', 'aria-label': `${i}` });
      b.addEventListener('click', () => { stars = i; paint(); });
      starBox.append(b);
    }
    paint();
    const tagBox = el('div', { class: 'rv-tagpick' }, ...TAGS.map((x) => {
      const c = el('input', { type: 'checkbox', value: x });
      c.checked = (old?.tags || []).includes(x);
      return el('label', { class: 'rv-tag' }, c, t(`rvTag_${x}`));
    }));
    const text = el('textarea', { maxlength: 300, rows: 3, placeholder: t('rvTextPh') });
    text.value = old?.text || '';
    const files = el('input', { type: 'file', accept: 'image/*', multiple: true });
    const fmsg = el('div');
    const save = el('button', { type: 'submit', class: 'primary' }, t('rvSave'));
    const cancel = el('button', { type: 'button' }, t('cancel'));
    cancel.addEventListener('click', () => formBox.replaceChildren());
    const form = el('form', { class: 'rv-form' },
      el('b', {}, t('rvStars')), starBox,
      el('b', {}, t('rvTags')), tagBox,
      el('label', {}, t('rvText'), text),
      el('label', {}, t('rvPhotos'), files), old?.photos?.length ? el('p', { class: 'small' }, t('rvPhotosKeep')) : null,
      el('div', { class: 'row' }, save, cancel), fmsg);
    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      if (!stars) return showMessage(fmsg, t('rvNeedStars'));
      const picked = [...files.files];
      if (picked.length > 3) return showMessage(fmsg, t('rvTooMany'));
      save.disabled = true;
      try {
        let photos = old?.photos || [];
        if (picked.length) {
          const ids = [];
          for (const f of picked) {
            const blob = await shrink(f);
            const id = randomId(20);
            await setDoc(doc(db, 'reviewPhotos', id), { uid: u.uid, jpeg: Bytes.fromUint8Array(new Uint8Array(await blob.arrayBuffer())), createdAt: serverTimestamp() });
            ids.push(id);
          }
          await Promise.all(photos.map((id) => deleteDoc(doc(db, 'reviewPhotos', id)).catch(() => {})));
          photos = ids;
        }
        const tags = [...tagBox.querySelectorAll('input:checked')].map((c) => c.value);
        await setDoc(doc(db, 'reviews', `${p.key}__${u.uid}`), {
          place: p.key, uid: u.uid, stars, text: text.value.trim(), tags, photos, name: (p.name || '').slice(0, 60), at: serverTimestamp(),
        });
        formBox.replaceChildren();
        showMessage(msg, t('rvSaved'), 'ok');
        await load();
      } catch (e) { console.error(e); showMessage(fmsg, `${t('saveFailed')} (${e?.code || e?.message || e})`); save.disabled = false; }
    });
    formBox.replaceChildren(form);
  }

  box.append(head, msg, formBox, listBox, moreBox, el('p', { class: 'rv-from small' }, t('rvFromUs')), reportBox(p));
  load();
  return box;
}

// ---------- 신고 ----------
export function reportBox(p) {
  const wrap = el('div', { class: 'rp' });
  const btn = el('button', { type: 'button', class: 'linkish small rp-btn' }, `🚩 ${t('rpBtn')}`);
  const body = el('div');
  const links = el('div', { class: 'rp-links' }, btn);
  if (p.osm && typeof p.lat === 'number') {
    links.append(el('a', { class: 'small', href: `https://www.openstreetmap.org/note/new#map=19/${p.lat}/${p.lng}`, target: '_blank', rel: 'noopener', title: t('rpOsmHelp') }, `🗺 ${t('rpOsm')}`));
  }
  btn.addEventListener('click', async () => {
    if (body.querySelector('form')) { body.replaceChildren(); return; }
    body.replaceChildren();
    const u = await requireLogin(body, { title: t('rpLogin') });
    if (!u) return;
    const id = `${p.key}__${u.uid}`;
    if ((await getDoc(doc(db, 'reports', id)).catch(() => null))?.exists()) { showMessage(body, t('rpAgain'), 'ok'); return; }
    const reasons = ['closed', 'wrong', 'dup', 'spam', 'other'];
    const pick = el('div', { class: 'rp-reasons' }, ...reasons.map((r, i) => el('label', { class: 'check' },
      el('input', { type: 'radio', name: `rp-${p.key}`, value: r, ...(i === 0 ? { checked: true } : {}) }), t(`rp_${r}`))));
    const note = el('input', { maxlength: 200, placeholder: t('rpNote') });
    const fmsg = el('div');
    const send = el('button', { type: 'submit', class: 'danger' }, t('rpSend'));
    const form = el('form', { class: 'rp-form' }, el('b', {}, t('rpH')), el('p', { class: 'small' }, t('rpHelp')), pick, note, send, fmsg);
    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      send.disabled = true;
      try {
        const f = await getDoc(doc(db, 'flags', p.key)).catch(() => null);
        const n = (f?.exists() ? f.data().n : 0) + 1;
        const b = writeBatch(db);
        const data = { place: p.key, uid: u.uid, reason: form.querySelector('input[type=radio]:checked').value, name: (p.name || '').slice(0, 60), at: serverTimestamp() };
        if (note.value.trim()) data.note = note.value.trim();
        if (typeof p.lat === 'number') Object.assign(data, { lat: p.lat, lng: p.lng });
        b.set(doc(db, 'reports', id), data);
        b.set(doc(db, 'flags', p.key), { n, at: serverTimestamp() });
        await b.commit();
        body.replaceChildren();
        showMessage(body, t('rpSent'), 'ok');
      } catch (e) { console.error(e); showMessage(fmsg, `${t('saveFailed')} (${e?.code || e})`); send.disabled = false; }
    });
    body.replaceChildren(form);
  });
  wrap.append(links, body);
  return wrap;
}
