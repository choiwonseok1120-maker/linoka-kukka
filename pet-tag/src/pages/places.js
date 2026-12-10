// /places：함께 가요（いっしょに行ける場所）
// イベント・同伴カフェ・散歩コース・ノーリードOKエリア・ドッグラン・ペット業者（葬儀・トリミング…）をみんなで共有する
import '../i18n.js';
import {
  collection, query, where, getDocs, getDoc, addDoc, updateDoc, deleteDoc, doc, serverTimestamp, limit, deleteField,
} from 'firebase/firestore';
import { db, el, t, lang, currentUser, requireLogin, showMessage, txt } from '../app.js';
import { regionSelect, regionName } from '../regions.js';
import { baseMap, pinIcon, placePicker, gmapUrl, round } from '../geo.js';

const box = document.querySelector('#places-app');
const KINDS = [['event', '🎉'], ['cafe', '☕'], ['walk', '🚶'], ['offleash', '🐕'], ['park', '🛝'], ['biz', '🏢']];
const BIZ = [['funeral', '🕊'], ['grooming', '✂️'], ['hotel', '🏨'], ['vet', '🏥'], ['shop', '🛍'], ['training', '🎓'], ['cafe', '☕'], ['other', '✨']];
const icon = (p) => (p.kind === 'biz' ? (BIZ.find((b) => b[0] === p.biz) || BIZ[7])[1] : (KINDS.find((k) => k[0] === p.kind) || KINDS[0])[1]);
const kindLabel = (p) => (p.kind === 'biz' ? `${t('pl_biz')} · ${t(`biz_${p.biz || 'other'}`)}` : t(`pl_${p.kind}`));
const today = new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
const dist = (a, b) => {
  const r = Math.PI / 180;
  const x = (b.lng - a.lng) * r * Math.cos(((a.lat + b.lat) / 2) * r);
  const y = (b.lat - a.lat) * r;
  return Math.sqrt(x * x + y * y) * 6371;
};

let user = await currentUser();
const admin = user ? await getDoc(doc(db, 'admins', user.uid)).then((s) => s.exists()).catch(() => false) : false;
let all = [];
let mine = [];
let pending = [];
let kind = '';
let me = null; // いまいる場所（「近い順」）
const msg = el('div');

async function load() {
  const live = await getDocs(query(collection(db, 'places'), where('status', '==', 'live'), limit(500))).catch((e) => { console.error(e); return { docs: [] }; });
  all = live.docs.filter((d) => { const p = d.data(); return p.kind !== 'event' || (p.end || p.start || today) >= today; });
  mine = user ? (await getDocs(query(collection(db, 'places'), where('uid', '==', user.uid))).catch(() => ({ docs: [] }))).docs : [];
  pending = admin ? (await getDocs(query(collection(db, 'places'), where('status', '==', 'pending'))).catch(() => ({ docs: [] }))).docs : [];
}

// ---------- 地図とリスト ----------
const chips = el('div', { class: 'chips' });
const region = regionSelect('', { emptyLabel: t('mapAll') });
const near = el('button', { type: 'button', class: 'chip' }, `🎯 ${t('plNear')}`);
const big = el('div', { class: 'geo-big' });
const list = el('div', { class: 'pl-list' });
const hint = el('p', { class: 'small' });
const top = el('div');
let lmap; let L; let layer;
const markers = new Map();

function card(d, { manage = false } = {}) {
  const p = d.data();
  const lines = [];
  if (p.kind === 'event' && p.start) lines.push(el('p', { class: 'pl-date' }, `📅 ${p.start}${p.end && p.end !== p.start ? ` 〜 ${p.end}` : ''}`));
  lines.push(el('p', { class: 'small' }, `📍 ${[regionName(p.region), p.addr].filter(Boolean).join(' · ')}`));
  if (me && typeof p.lat === 'number') lines.push(el('p', { class: 'small' }, `🚶 ${t('plKm', { km: dist(me, p).toFixed(1) })}`));
  if (txt(p.desc)) lines.push(el('p', { class: 'pl-desc' }, p.desc));
  const acts = el('div', { class: 'row pl-acts' });
  if (typeof p.lat === 'number' && lmap) {
    const b = el('button', { type: 'button' }, `🗺 ${t('mapShow')}`);
    b.addEventListener('click', () => { const m = markers.get(d.id); big.scrollIntoView({ behavior: 'smooth', block: 'center' }); if (m) { lmap.setView(m.getLatLng(), 16); m.openPopup(); } });
    acts.append(b);
  }
  const q = typeof p.lat === 'number' ? gmapUrl(p.lat, p.lng) : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([p.name, p.addr, regionName(p.region)].filter(Boolean).join(' '))}`;
  acts.append(el('a', { class: 'btn', href: q, target: '_blank', rel: 'noopener' }, `🧭 ${t('plRoute')}`));
  if (p.url) acts.append(el('a', { class: 'btn', href: p.url, target: '_blank', rel: 'noopener nofollow ugc' }, `🔗 ${t('plSite')}`));
  if (p.phone) acts.append(el('a', { class: 'btn', href: `tel:${p.phone.replace(/[^0-9+]/g, '')}` }, `📞 ${p.phone}`));
  if (manage || admin) acts.append(...manageButtons(d));
  const st = p.status !== 'live' ? el('span', { class: `pl-st ${p.status}` }, t(`plSt_${p.status}`)) : null;
  return el('article', { class: `pl-card${p.kind === 'biz' ? ' biz' : ''}`, 'data-id': d.id },
    el('div', { class: 'pl-head' }, el('span', { class: 'pl-ic' }, icon(p)),
      el('div', {}, el('span', { class: 'pl-kind' }, kindLabel(p)), el('b', {}, p.name)), st),
    ...lines, acts);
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
  for (const c of chips.children) c.setAttribute('aria-pressed', String((c.dataset.k ?? null) === kind));
  near.setAttribute('aria-pressed', String(!!me));
  let rows = all.filter((d) => { const p = d.data(); return (!kind || p.kind === kind) && (!region.value || p.region === region.value); });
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
  hint.textContent = kind === 'offleash' ? t('plOffleashNote') : kind === 'biz' ? t('plBizNote') : '';
  list.replaceChildren(...(rows.length ? rows.map((d) => card(d)) : [el('p', { class: 'pl-empty' }, region.value || kind ? t('plNoneHere') : t('plNone'))]));
  if (!lmap) return;
  layer.clearLayers(); markers.clear();
  const ms = [];
  for (const d of rows) {
    const p = d.data();
    if (typeof p.lat !== 'number') continue;
    const m = L.marker([p.lat, p.lng], { icon: pinIcon(L, el('div', { class: `ep ${p.kind}` }, el('span', { style: 'transform:rotate(45deg)' }, icon(p)))) }).addTo(layer);
    m.bindPopup(el('div', { class: 'geo-pop' }, el('span', { class: 'small' }, kindLabel(p)), el('b', {}, p.name),
      p.kind === 'event' && p.start ? el('span', { class: 'small' }, `📅 ${p.start}`) : null,
      el('a', { href: `#`, onclick: (e) => { e.preventDefault(); document.querySelector(`[data-id="${d.id}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }); } }, `${t('plDetail')} ↓`)));
    markers.set(d.id, m);
    ms.push(m);
  }
  if (me) lmap.setView([me.lat, me.lng], 13);
  else if (ms.length > 1) lmap.fitBounds(L.featureGroup(ms).getBounds().pad(0.2), { maxZoom: 14 });
  else if (ms.length) lmap.setView(ms[0].getLatLng(), 14);
}

// ---------- 登録フォーム ----------
async function openForm(isBiz, edit = null) {
  const u = user || await requireLogin(top, { title: t('plLoginFirst') });
  if (!u) return;
  if (!user) { user = u; await refresh(); }
  const p = edit ? edit.data() : {};
  const kindSel = el('select', { name: 'kind' }, ...KINDS.filter(([k]) => k !== 'biz').map(([k, i]) => el('option', { value: k }, `${i} ${t(`pl_${k}`)}`)));
  const bizSel = el('select', { name: 'biz' }, ...BIZ.map(([k, i]) => el('option', { value: k }, `${i} ${t(`biz_${k}`)}`)));
  kindSel.value = p.kind && p.kind !== 'biz' ? p.kind : (kind && kind !== 'biz' ? kind : 'offleash');
  bizSel.value = p.biz || 'funeral';
  const name = el('input', { name: 'name', maxlength: 60, required: true, value: p.name || '' });
  const reg = regionSelect(p.region || region.value || '', { emptyLabel: t('regionPick') });
  const addr = el('input', { name: 'addr', maxlength: 120, value: p.addr || '', placeholder: t('plAddrPh') });
  const start = el('input', { type: 'date', name: 'start', value: p.start || '' });
  const end = el('input', { type: 'date', name: 'end', value: p.end || '' });
  const desc = el('textarea', { name: 'desc', maxlength: 600, rows: 4, placeholder: t(isBiz ? 'plDescBizPh' : 'plDescPh') });
  desc.value = p.desc || '';
  const url = el('input', { type: 'url', name: 'url', maxlength: 300, value: p.url || '', placeholder: 'https://' });
  const phone = el('input', { type: 'tel', name: 'phone', maxlength: 30, value: p.phone || '' });
  const pick = placePicker({ lat: p.lat, lng: p.lng, hint: [addr.value, regionName(reg.value)].filter(Boolean).join(' '), onName: (n) => { if (!name.value.trim()) name.value = n; } });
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
    isBiz ? el('label', {}, t('plBizType'), bizSel) : el('label', {}, t('plKind'), kindSel),
    el('label', {}, t('plName'), name),
    el('label', {}, t('plRegion'), reg),
    el('label', {}, t('plAddr'), addr),
    dates,
    el('div', { class: 'geo-field' }, el('b', {}, `📍 ${t('plPin')}`), pick.box),
    el('label', {}, t('plDesc'), desc),
    el('label', {}, t('plUrl'), url),
    el('label', {}, t('plPhone'), phone),
    el('label', { class: 'check' }, agree, t(isBiz ? 'plAgreeBiz' : 'plAgree')),
    save, cancel, fmsg);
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
      status: edit && p.status === 'hidden' ? 'hidden' : k !== 'biz' ? 'live' : admin && edit ? p.status : 'pending',
      updatedAt: serverTimestamp(),
    };
    for (const key of Object.keys(data)) if (data[key] === undefined) delete data[key];
    save.disabled = true;
    try {
      if (edit) await updateDoc(edit.ref, data);
      else await addDoc(collection(db, 'places'), { ...data, uid: u.uid, createdAt: serverTimestamp() });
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
  const add = el('button', { type: 'button', class: 'primary' }, `＋ ${t('plAddBtn')}`);
  const biz = el('button', { type: 'button' }, `🏢 ${t('plBizBtn')}`);
  add.addEventListener('click', () => openForm(false));
  biz.addEventListener('click', () => openForm(true));
  return el('div', { class: 'pl-top' }, add, biz);
}

const mineBox = el('section');
const pendBox = el('section');
async function refresh() {
  await load();
  draw();
  pendBox.replaceChildren(...(pending.length ? [el('h2', {}, `🛡 ${t('plPendingH', { n: pending.length })}`), ...pending.map((d) => card(d, { manage: true }))] : []));
  mineBox.replaceChildren(...(mine.length ? [el('h2', {}, t('plMineH')), ...mine.map((d) => card(d, { manage: true }))] : []));
}

chips.append(...[['', '✨'], ...KINDS].map(([k, i]) => {
  const c = el('button', { type: 'button', class: 'chip', 'data-k': k }, `${i} ${k ? t(`pl_${k}`) : t('plAll')}`);
  c.addEventListener('click', () => { kind = k; draw(); });
  return c;
}));
near.addEventListener('click', () => {
  if (me) { me = null; return draw(); }
  navigator.geolocation?.getCurrentPosition((g) => { me = { lat: g.coords.latitude, lng: g.coords.longitude }; draw(); },
    () => showMessage(msg, t('geoDenied')), { timeout: 15000 });
});
region.addEventListener('change', draw);
top.replaceChildren(actions());
box.replaceChildren(top, msg, pendBox, chips, el('div', { class: 'row pl-filter' }, region, near), hint, big, list, mineBox);
L = (await import('leaflet')).default;
lmap = await baseMap(big, { center: lang === 'ko' ? [37.55, 126.99] : [35.68, 139.76], zoom: 11 });
layer = L.layerGroup().addTo(lmap);
await refresh();
