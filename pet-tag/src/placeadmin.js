// 관리자 「장소」 탭：신고 접수（1명만 신고해도 여기 뜬다）・숨겨진 장소・최근 후기
// 승인 단계는 없다. 신고 3명이면 자동으로 숨겨지고, 관리자는 가끔 여기서 확인만 한다
import {
  collection, query, where, getDocs, getDoc, deleteDoc, doc, setDoc, serverTimestamp, orderBy, limit,
} from 'firebase/firestore';
import { db, el, t, showMessage } from './app.js';
import { HIDE_AT } from './reviews.js';

const mapLink = (r) => (typeof r.lat === 'number' ? `https://www.google.com/maps/search/?api=1&query=${r.lat},${r.lng}` : '');
const kindOf = (key) => (key.startsWith('o-') ? 'OpenStreetMap' : 'Mung Cat');
const when = (ts) => ts?.toDate?.().toLocaleString() || '';

async function clearReports(key) {
  const s = await getDocs(query(collection(db, 'reports'), where('place', '==', key)));
  await Promise.all(s.docs.map((d) => deleteDoc(d.ref)));
}

export function placeAdmin() {
  const repBox = el('div', {}, el('p', { class: 'small' }, t('usageLoading')));
  const hidBox = el('div');
  const revBox = el('div', {}, el('p', { class: 'small' }, t('usageLoading')));
  const msg = el('div');

  async function load() {
    const [reps, flags] = await Promise.all([
      getDocs(query(collection(db, 'reports'), limit(300))),
      getDocs(query(collection(db, 'flags'), where('n', '>=', HIDE_AT))),
    ]);
    const hidden = new Map(flags.docs.map((d) => [d.id, d.data()]));
    // 장소별로 묶기
    const by = new Map();
    for (const d of reps.docs) {
      const r = d.data();
      if (!by.has(r.place)) by.set(r.place, []);
      by.get(r.place).push(r);
    }
    const groups = [...by.entries()].sort((a, b) => Math.max(...b[1].map((r) => r.at?.toMillis?.() || 0)) - Math.max(...a[1].map((r) => r.at?.toMillis?.() || 0)));
    repBox.replaceChildren(...(groups.length ? groups.map(([key, list]) => {
      const r0 = list[0];
      const count = {};
      for (const r of list) count[r.reason] = (count[r.reason] || 0) + 1;
      const ok = el('button', { type: 'button' }, `✅ ${t('apOk')}`);
      ok.addEventListener('click', () => act(async () => { await clearReports(key); await deleteDoc(doc(db, 'flags', key)).catch(() => {}); }));
      const hide = el('button', { type: 'button', class: 'danger' }, `🙈 ${t('apHide')}`);
      hide.addEventListener('click', () => act(async () => {
        await setDoc(doc(db, 'flags', key), { n: 99, name: r0.name || '', at: serverTimestamp() });
        await clearReports(key);
      }));
      const link = mapLink(r0);
      return el('article', { class: 'pl-card ap-card' },
        el('div', { class: 'ap-top' }, el('b', {}, r0.name || key), el('span', { class: `ap-n${hidden.has(key) ? ' on' : ''}` },
          hidden.has(key) ? t('apAutoHidden', { n: list.length }) : t('apCount', { n: list.length }))),
        el('p', { class: 'small' }, `${kindOf(key)} · ${Object.entries(count).map(([k, n]) => `${t(`rp_${k}`)} ${n}`).join(' · ')}`),
        ...list.filter((r) => r.note).map((r) => el('p', { class: 'ap-note' }, `“${r.note}”`)),
        el('p', { class: 'small' }, when(list[list.length - 1].at)),
        el('div', { class: 'row pl-acts' }, link ? el('a', { class: 'btn', href: link, target: '_blank', rel: 'noopener' }, `🗺 ${t('apMap')}`) : null, ok, hide));
    }) : [el('p', { class: 'small' }, t('apRepNone'))]));

    // 숨겨진 장소（신고가 정리된 뒤에도 숨겨 둔 곳）：다시 보이게 할 수 있다
    const onlyHidden = [...hidden.entries()].filter(([k]) => !by.has(k));
    hidBox.replaceChildren(...(onlyHidden.length ? [el('h3', {}, t('apHiddenH', { n: onlyHidden.length })), ...onlyHidden.map(([key, f]) => {
      const show = el('button', { type: 'button' }, `👀 ${t('apShow')}`);
      show.addEventListener('click', () => act(async () => { await clearReports(key); await deleteDoc(doc(db, 'flags', key)); }));
      return el('div', { class: 'row ap-hidden' }, el('span', {}, `${f.name || key} · ${kindOf(key)}`), show);
    })] : []));
  }

  async function loadReviews() {
    const s = await getDocs(query(collection(db, 'reviews'), orderBy('at', 'desc'), limit(30)));
    revBox.replaceChildren(...(s.docs.length ? s.docs.map((d) => {
      const r = d.data();
      const del = el('button', { type: 'button', class: 'danger' }, t('apRevDel'));
      del.addEventListener('click', () => {
        if (!confirm(t('rvDeleteConfirm'))) return;
        act(async () => {
          await Promise.all((r.photos || []).map((id) => deleteDoc(doc(db, 'reviewPhotos', id)).catch(() => {})));
          await deleteDoc(d.ref);
        }, loadReviews);
      });
      return el('article', { class: 'pl-card ap-card' },
        el('div', { class: 'ap-top' }, el('b', {}, r.name || r.place), el('span', { class: 'rv-stars' }, '★'.repeat(r.stars) + '☆'.repeat(5 - r.stars))),
        r.text ? el('p', { class: 'rv-text' }, r.text) : null,
        el('p', { class: 'small' }, `${kindOf(r.place)} · ${when(r.at)}${(r.photos || []).length ? ` · 📷 ${r.photos.length}` : ''}`),
        el('div', { class: 'row pl-acts' }, del));
    }) : [el('p', { class: 'small' }, t('apRevNone'))]));
  }

  async function act(fn, after = load) {
    try { await fn(); await after(); } catch (e) { console.error(e); showMessage(msg, `${t('saveFailed')} (${e?.code || e})`); }
  }

  load().catch((e) => repBox.replaceChildren(el('p', { class: 'msg' }, `${t('usageFail')} (${e?.code || e})`)));
  loadReviews().catch((e) => revBox.replaceChildren(el('p', { class: 'msg' }, `${t('usageFail')} (${e?.code || e})`)));
  return [
    el('section', { class: 'card ap' }, el('h2', {}, `🚩 ${t('apRepH')}`), el('p', { class: 'small' }, t('apHelp')), msg, repBox, hidBox),
    el('section', { class: 'card ap' }, el('h2', {}, `💬 ${t('apRevH')}`), el('p', { class: 'small' }, t('apRevHelp')), revBox),
  ];
}
