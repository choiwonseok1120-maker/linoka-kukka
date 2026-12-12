// /places：함께 가요（いっしょに行ける場所）
// イベント・同伴カフェ・散歩コース・ノーリードOKエリア・ドッグラン・ペット業者（葬儀・トリミング…）をみんなで共有する
import '../i18n.js';
import {
  collection, query, where, getDocs, getDoc, updateDoc, deleteDoc, doc, serverTimestamp, limit, deleteField, writeBatch,
} from 'firebase/firestore';
import { db, el, t, currentUser, requireLogin, showMessage, txt } from '../app.js';
import { regionSelect, regionName, inRegion } from '../regions.js';
import { placePicker, gmapUrl, round } from '../geo.js';
import { KINDS, BIZ, placeIcon, icon as kindIcon, iconPicker } from '../placekinds.js';
import { dogrun } from '../dogruns.js';
import { reviewPanel, hiddenKeys, mapData, findDup, groupOf } from '../reviews.js';

const box = document.querySelector('#places-app');
const kindLabel = (p) => (p.kind === 'biz' ? `${t('pl_biz')} · ${t(`biz_${p.biz || 'other'}`)}` : t(`pl_${p.kind}`));
const today = new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
const dist = (a, b) => {
  const r = Math.PI / 180;
  const x = (b.lng - a.lng) * r * Math.cos(((a.lat + b.lat) / 2) * r);
  const y = (b.lat - a.lat) * r;
  return Math.sqrt(x * x + y * y) * 6371;
};

// 공개된 장소는 로그인 확인을 기다리지 않고 바로 받기 시작한다（한 번에 하나씩 기다리면 느리다）
const liveQ = () => getDocs(query(collection(db, 'places'), where('status', '==', 'live'), limit(500))).catch((e) => { console.error(e); return { docs: [] }; });
let liveFirst = liveQ();
let user = await currentUser();
const adminReady = user ? getDoc(doc(db, 'admins', user.uid)).then((s) => s.exists()).catch(() => false) : Promise.resolve(false);
let admin = false;
let all = [];
let mine = [];
let kind = '';
let me = null; // いまいる場所（「近い順」）
const msg = el('div');

async function load() {
  const [live, m, a, hide] = await Promise.all([liveFirst || liveQ(),
    user ? getDocs(query(collection(db, 'places'), where('uid', '==', user.uid))).catch(() => ({ docs: [] })) : { docs: [] }, adminReady, hiddenKeys()]);
  liveFirst = null;
  admin = a;
  // 신고 3명 이상（flags）인 곳은 숨긴다（관리자 메뉴 「장소」 탭에서 확인）
  all = live.docs.filter((d) => { const p = d.data(); return !hide.has(`p-${d.id}`) && (p.kind !== 'event' || (p.end || p.start || today) >= today); });
  mine = m.docs;
}

// ---------- 地図とリスト ----------
const region = regionSelect('', { emptyLabel: t('mapAll'), wide: true });
const near = el('button', { type: 'button', class: 'chip' }, `🎯 ${t('plNear')}`);
const list = el('div', { class: 'pl-list' });
const events = el('section', { class: 'pl-list pl-events' });
const hint = el('p', { class: 'small' });
const top = el('div');

// 운영팀이 정리한 도그런：당근마켓처럼 왼쪽 사진（구글） + 이름 + 넓이·요금·시간. 누르면 구글 지도（사진·리뷰 전부）
function richCard(d, r) {
  const p = d.data();
  const g = { ...p, name: r.jaName };
  const q = routeUrl(g);
  const km = me && typeof p.lat === 'number' ? ` · ${t('plKm', { km: dist(me, p).toFixed(1) })}` : '';
  const acts = el('div', { class: 'row pl-acts' }, el('a', { class: 'btn', href: q, target: '_blank', rel: 'noopener' }, `🧭 ${t('plRoute')}`));
  if (p.url) acts.append(el('a', { class: 'btn', href: p.url, target: '_blank', rel: 'noopener' }, `🔗 ${t('plSite')}`));
  if (admin) acts.append(...manageButtons(d));
  let art = null;
  acts.prepend(rvButton(d, r.jaName, () => art));
  const img = el('div', { class: 'dr-img' }, placeIcon(p));
  const tap = el('a', { class: 'dr-tap', href: q, target: '_blank', rel: 'noopener' }, img,
    el('div', { class: 'dr-body' },
      el('span', { class: 'pl-kind' }, `${kindLabel(p)} · ${regionName(p.region)}${km}`),
      el('b', { class: 'dr-name' }, r.name),
      el('p', { class: 'dr-facts' }, r.facts.join(' · ')),
      el('p', { class: 'dr-desc' }, r.desc),
      el('span', { class: 'dr-more' }, `⭐ ${t('plGoogle')} ›`)));
  art = el('article', { class: 'pl-card dr-card', 'data-id': d.id }, tap, acts);
  return art;
}

// 💬 후기 버튼：누르면 카드 아래에 후기 칸（목록・쓰기・신고）
function rvButton(d, name, card) {
  const b = el('button', { type: 'button' }, `💬 ${t('rvBtn')}`);
  let open = null;
  b.addEventListener('click', () => {
    if (open) { open.remove(); open = null; return; }
    const p = d.data();
    open = reviewPanel({ key: `p-${d.id}`, name, lat: p.lat, lng: p.lng, osm: false });
    card().append(open);
  });
  return b;
}

const routeUrl = (p) => (p.addr || typeof p.lat !== 'number'
  ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([p.name, p.addr || regionName(p.region)].filter(Boolean).join(' '))}`
  : gmapUrl(p.lat, p.lng));

function card(d, { manage = false } = {}) {
  const r = !manage && dogrun(d.id);
  if (r) return richCard(d, r);
  const p = d.data();
  const lines = [];
  // 한 줄 요약：지역 · 거리（빈 줄 없이 이름 바로 아래）
  const meta = [regionName(p.region), p.addr].filter(Boolean).join(' · ') + (me && typeof p.lat === 'number' ? ` · 🚶 ${t('plKm', { km: dist(me, p).toFixed(1) })}` : '');
  if (p.kind === 'event' && p.start) lines.push(el('p', { class: 'pl-date' }, `📅 ${p.start}${p.end && p.end !== p.start ? ` 〜 ${p.end}` : ''}`));
  if (p.kind === 'biz' && p.regNo) lines.push(el('p', { class: 'pl-reg' }, `🔖 ${t('plRegShow')}: ${p.regNo}`));
  if (txt(p.desc)) lines.push(el('p', { class: 'pl-desc' }, p.desc));
  const acts = el('div', { class: 'row pl-acts' });
  // 길찾기：이름·주소로 찾아야 구글 지도에 장소 이름이 나온다（좌표만 주면 숫자만 보인다）
  const q = routeUrl(p);
  let art = null;
  acts.append(el('a', { class: 'btn', href: q, target: '_blank', rel: 'noopener' }, `🧭 ${t('plRoute')}`));
  if (p.status === 'live') acts.append(rvButton(d, p.name, () => art));
  acts.append(el('a', { class: 'btn', href: q, target: '_blank', rel: 'noopener' }, `⭐ ${t('mapReviews')}`));
  if (p.url) acts.append(el('a', { class: 'btn', href: p.url, target: '_blank', rel: 'noopener nofollow ugc' }, `🔗 ${t('plSite')}`));
  if (p.phone) acts.append(el('a', { class: 'btn', href: `tel:${p.phone.replace(/[^0-9+]/g, '')}` }, `📞 ${p.phone}`));
  if (manage || admin) acts.append(...manageButtons(d));
  const st = p.status !== 'live' ? el('span', { class: `pl-st ${p.status}` }, t(`plSt_${p.status}`)) : null;
  const head = el('a', { class: 'pl-head', href: q, target: '_blank', rel: 'noopener' }, el('span', { class: `pl-ic k-${p.kind}` }, placeIcon(p)),
      el('div', {}, el('span', { class: 'pl-kind' }, kindLabel(p)), el('b', {}, p.name), meta ? el('span', { class: 'pl-meta' }, `📍 ${meta}`) : null), st);
  if (p.src === 'osm') acts.append(el('span', { class: 'pl-src' }, '© OpenStreetMap'));
  art = el('article', { class: `pl-card${p.kind === 'biz' ? ' biz' : ''}`, 'data-id': d.id }, head, ...lines, acts);
  return art;
}

function manageButtons(d) {
  const p = d.data();
  const out = [];
  if (user && p.uid === user.uid) {
    const e = el('button', { type: 'button' }, `✏️ ${t('plEdit')}`);
    e.addEventListener('click', () => openForm(p.kind === 'biz', d));
    out.push(e);
  }
  if (admin && p.status !== 'live') {
    const ok = el('button', { type: 'button', class: 'primary' }, `✓ ${t('plApprove')}`);
    ok.addEventListener('click', () => setStatus(d, 'live'));
    out.push(ok);
  }
  if (admin && p.status !== 'hidden') {
    const h = el('button', { type: 'button' }, `🙈 ${t('plHide')}`);
    h.addEventListener('click', () => setStatus(d, 'hidden'));
    out.push(h);
  }
  const del = el('button', { type: 'button', class: 'danger' }, t('plDelete'));
  del.addEventListener('click', async () => {
    if (!confirm(t('plDeleteConfirm'))) return;
    await deleteDoc(d.ref).catch((e) => showMessage(msg, `${t('saveFailed')} (${e?.code || e})`));
    await refresh();
  });
  out.push(del);
  return out;
}

async function setStatus(d, status) {
  try { await updateDoc(d.ref, { status, updatedAt: serverTimestamp() }); await refresh(); }
  catch (e) { showMessage(msg, `${t('saveFailed')} (${e?.code || e})`); }
}

function draw() {
  near.setAttribute('aria-pressed', String(!!me));
  // 위 지도의 분류 한 줄（mc-kind）로 목록도 같이 거른다. 이벤트는 아래 따로
  const match = (p) => {
    const b = p.kind === 'biz' ? p.biz : null;
    switch (kind) {
      case '': case 'all': return true;
      case 'hospital': case 'night': return b === 'vet';
      case 'grooming': return b === 'grooming';
      case 'hotel': return b === 'hotel';
      case 'cafe': return p.kind === 'cafe' || b === 'cafe';
      case 'park': return p.kind === 'park' || p.kind === 'offleash';
      case 'walk': return p.kind === 'walk';
      default: return false;
    }
  };
  const inR = (d) => inRegion(d.data().region, region.value);
  const evs = all.filter((d) => d.data().kind === 'event' && inR(d)).sort((a, b) => (a.data().start || '').localeCompare(b.data().start || ''));
  events.replaceChildren(el('h2', {}, t('plEventsH')), ...(evs.length ? evs.map((d) => card(d)) : [el('p', { class: 'pl-empty' }, t('plEventsNone'))]));
  let rows = all.filter((d) => { const p = d.data(); return p.kind !== 'event' && match(p) && inR(d); });
  const at = (d) => d.data();
  rows.sort((a, b) => {
    if (me) {
      const da = typeof at(a).lat === 'number' ? dist(me, at(a)) : 1e9;
      const dbb = typeof at(b).lat === 'number' ? dist(me, at(b)) : 1e9;
      if (da !== dbb) return da - dbb;
    }
    if (at(a).kind === 'event' && at(b).kind === 'event') return (at(a).start || '').localeCompare(at(b).start || '');
    return (at(b).createdAt?.toMillis?.() || 0) - (at(a).createdAt?.toMillis?.() || 0);
  });
  hint.textContent = kind === 'park' ? t('plOffleashNote') : '';
  list.replaceChildren(...(rows.length ? rows.map((d) => card(d)) : [el('p', { class: 'pl-empty' }, region.value || kind ? t('plNoneHere') : t('plNone'))]));
  // 위 지도에도 같은 장소를 핀으로（map.js）
  const pins = rows.map((d) => {
    const p = d.data();
    const r = dogrun(d.id);
    return { id: d.id, name: r ? r.name : p.name, kind: p.kind, biz: p.biz, lat: p.lat, lng: p.lng, kindLabel: kindLabel(p),
      sub: r ? r.facts.join(' · ') : p.addr || regionName(p.region), q: routeUrl(r ? { ...p, name: r.jaName } : p), osm: p.src === 'osm' };
  });
  window.__mcRows = pins;
  document.dispatchEvent(new CustomEvent('mc-rows', { detail: pins }));
}

// ---------- 登録フォーム ----------
async function openForm(isBiz, edit = null) {
  const u = user || await requireLogin(top, { title: t('plLoginFirst') });
  if (!u) return;
  if (!user) { user = u; await refresh(); }
  const p = edit ? edit.data() : {};
  const kindSel = iconPicker('kind', KINDS.filter((k) => k !== 'biz'), (k) => t(`pl_${k}`), p.kind && p.kind !== 'biz' ? p.kind : (KINDS.includes(kind) && kind !== 'biz' ? kind : kind === 'park' ? 'park' : 'offleash'));
  const bizSel = iconPicker('biz', BIZ, (k) => t(`biz_${k}`), p.biz || 'funeral');
  const name = el('input', { name: 'name', maxlength: 60, required: true, value: p.name || '' });
  const reg = regionSelect(p.region || region.value || '', { emptyLabel: t('regionPick') });
  const addr = el('input', { name: 'addr', maxlength: 120, value: p.addr || '', placeholder: t('plAddrPh') });
  const start = el('input', { type: 'date', name: 'start', value: p.start || '' });
  const end = el('input', { type: 'date', name: 'end', value: p.end || '' });
  const desc = el('textarea', { name: 'desc', maxlength: 600, rows: 4, placeholder: t(isBiz ? 'plDescBizPh' : 'plDescPh') });
  desc.value = p.desc || '';
  const url = el('input', { type: 'url', name: 'url', maxlength: 300, value: p.url || '', placeholder: 'https://' });
  const phone = el('input', { type: 'tel', name: 'phone', maxlength: 30, value: p.phone || '' });
  const pick = placePicker({ help: 'geoHelpPlace', lat: p.lat, lng: p.lng, hint: [addr.value, regionName(reg.value)].filter(Boolean).join(' '), onName: (n) => { if (!name.value.trim()) name.value = n; } });
  // 동물취급업（動物取扱業）등록번호：해당하는 업체만 적는 칸（확인・승인 표시는 없음）
  const regNo = el('input', { name: 'regNo', maxlength: 40, value: p.regNo || '', placeholder: t('plRegNoPh') });
  const regBox = isBiz ? el('div', { class: 'pl-regbox' },
    el('label', {}, t('plRegNo'), regNo),
    el('p', { class: 'small' }, t('plRegHelp'))) : null;
  const agree = el('input', { type: 'checkbox' });
  const dates = el('div', { class: 'row pl-dates' }, el('label', {}, t('plStart'), start), el('label', {}, t('plEnd'), end));
  const showDates = () => { dates.hidden = isBiz || kindSel.value !== 'event'; };
  kindSel.addEventListener('change', showDates); showDates();
  const fmsg = el('div');
  const save = el('button', { type: 'submit', class: 'primary' }, edit ? t('plSaveEdit') : isBiz ? t('plSendBiz') : t('plSend'));
  const cancel = el('button', { type: 'button' }, t('cancel'));
  cancel.addEventListener('click', () => { top.replaceChildren(actions()); });
  const form = el('form', { class: 'card pl-form' },
    el('h2', {}, isBiz ? `🏢 ${t('plBizH')}` : `＋ ${t('plAddH')}`),
    el('p', { class: 'small' }, t(isBiz ? 'plBizHelp' : 'plAddHelp')),
    el('div', { class: 'pl-pick' }, el('span', { class: 'pl-pick-l' }, isBiz ? t('plBizType') : t('plKind')), isBiz ? bizSel : kindSel),
    el('label', {}, t('plName'), name),
    el('label', {}, t('plRegion'), reg),
    el('label', {}, t('plAddr'), addr),
    dates,
    el('div', { class: 'geo-field' }, el('b', {}, `📍 ${t('plPin')}`), pick.box),
    el('label', {}, t('plDesc'), desc),
    el('label', {}, t('plUrl'), url),
    el('label', {}, t('plPhone'), phone),
    regBox,
    el('label', { class: 'check' }, agree, t(isBiz ? 'plAgreeBiz' : 'plAgree')),
    save, cancel, fmsg);
  let force = false;
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    if (!name.value.trim()) return showMessage(fmsg, t('plNeedName'));
    if (!reg.value) return showMessage(fmsg, t('plNeedRegion'));
    const k = isBiz ? 'biz' : kindSel.value;
    if (k === 'event' && !start.value) return showMessage(fmsg, t('plNeedDate'));
    if (url.value.trim() && !/^https?:\/\/.+/.test(url.value.trim())) return showMessage(fmsg, t('plBadUrl'));
    if (!agree.checked) return showMessage(fmsg, t('plNeedAgree'));
    const g = pick.value();
    const opt = (v) => v || (edit ? deleteField() : undefined);
    const data = {
      kind: k, name: name.value.trim(), region: reg.value,
      biz: k === 'biz' ? bizSel.value : opt(''),
      addr: opt(addr.value.trim()), desc: opt(desc.value.trim()), url: opt(url.value.trim()), phone: opt(phone.value.trim()),
      lat: g ? round(g.lat) : opt(null), lng: g ? round(g.lng) : opt(null),
      start: k === 'event' ? start.value : opt(''), end: k === 'event' && end.value ? end.value : opt(''),
      regNo: k === 'biz' && regNo.value.trim() ? regNo.value.trim() : opt(''),
      ...(edit && 'regNA' in p ? { regNA: deleteField() } : {}),
      status: edit && p.status === 'hidden' ? 'hidden' : 'live',
      updatedAt: serverTimestamp(),
    };
    for (const key of Object.keys(data)) if (data[key] === undefined) delete data[key];
    save.disabled = true;
    try {
      // 새로 등록할 때：50m 안에 비슷한 업종・이름이 있으면 먼저 알려 준다（오픈스트리트맵 장소 + 우리 장소）
      if (!edit && g && k !== 'event' && !force) {
        const me = { name: data.name, lat: data.lat, lng: data.lng, group: groupOf(k, data.biz) };
        const ours = all.map((d) => d.data()).map((q) => ({ name: q.name, lat: q.lat, lng: q.lng, group: groupOf(q.kind, q.biz) }));
        const theirs = (await mapData()).map((q) => ({ name: q.name, lat: q.lat, lng: q.lng, group: q.biz }));
        const dup = findDup(me, [...ours, ...theirs]);
        if (dup) {
          const go = el('button', { type: 'button' }, t('plDupForce'));
          go.addEventListener('click', () => { force = true; form.requestSubmit(); });
          fmsg.replaceChildren(el('div', { class: 'msg error pl-dup' }, el('p', {}, t('plDup', { name: dup.name || t('pl_park'), m: Math.round(dup.m) })), go));
          save.disabled = false;
          return;
        }
      }
      if (edit) await updateDoc(edit.ref, data);
      else {
        // 하루 5곳까지：횟수 기록（placeQuota）과 장소를 같은 번에 쓴다
        const b = writeBatch(db);
        if (!admin) {
          const qs = await getDoc(doc(db, 'placeQuota', u.uid)).catch(() => null);
          const last = qs?.exists() ? qs.data() : null;
          const same = last?.at?.toDate?.().toISOString().slice(0, 10) === new Date().toISOString().slice(0, 10);
          const n = same ? last.n + 1 : 1;
          if (n > 5) { save.disabled = false; return showMessage(fmsg, t('plTooMany')); }
          b.set(doc(db, 'placeQuota', u.uid), { n, at: serverTimestamp() });
        }
        b.set(doc(collection(db, 'places')), { ...data, uid: u.uid, createdAt: serverTimestamp() });
        await b.commit();
      }
      top.replaceChildren(actions());
      showMessage(msg, k === 'biz' ? t('plSentBiz') : t('plSent'), 'ok');
      await refresh();
      msg.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } catch (e) { console.error(e); showMessage(fmsg, `${t('saveFailed')} (${e?.code || e})`); save.disabled = false; }
  });
  top.replaceChildren(form);
  form.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function actions() {
  const add = el('button', { type: 'button', class: 'primary' }, el('span', {}, `＋ ${t('plAddBtn')}`));
  const biz = el('button', { type: 'button' }, kindIcon('biz'), el('span', {}, t('plBizBtn')));
  add.addEventListener('click', () => openForm(false));
  biz.addEventListener('click', () => openForm(true));
  return el('div', { class: 'pl-top' }, add, biz);
}

const mineBox = el('section');
async function refresh() {
  await load();
  draw();
  mineBox.replaceChildren(...(mine.length ? [el('h2', {}, t('plMineH')), ...mine.map((d) => card(d, { manage: true }))] : []));
}

near.addEventListener('click', () => {
  if (me) { me = null; return draw(); }
  navigator.geolocation?.getCurrentPosition((g) => { me = { lat: g.coords.latitude, lng: g.coords.longitude }; draw(); },
    () => showMessage(msg, t('geoDenied')), { timeout: 15000 });
});
region.addEventListener('change', draw);
// 주변 장소 화면（지도와 합쳐진 화면）에서는 위쪽 지도의 지역을 그대로 쓴다
// 분류도 위 지도의 한 줄을 그대로 쓴다（이 목록에는 따로 분류 버튼이 없다）
region.hidden = true;
document.addEventListener('mc-region', (e) => { region.value = e.detail; draw(); });
document.addEventListener('mc-kind', (e) => { kind = e.detail; draw(); });
// 지도 아래 「장소 알려주기 / 업체 등록」 버튼
document.addEventListener('mc-add', (e) => openForm(!!e.detail?.biz));
top.replaceChildren(actions());
box.replaceChildren(top, msg, el('div', { class: 'row pl-filter' }, region, near), hint, list, events, mineBox);
await refresh();
// /map のピンから来たら、その場所のカードへ
const want = decodeURIComponent(location.hash.slice(1));
const target = want && [...document.querySelectorAll('.pl-card[data-id]')].find((c) => c.dataset.id === want);
if (target) { target.scrollIntoView({ behavior: 'smooth', block: 'center' }); target.classList.add('flash'); }
