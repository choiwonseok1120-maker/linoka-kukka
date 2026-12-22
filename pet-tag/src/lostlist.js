// トップページ：「いま探している子たち」（迷子中で、掲載に同意した子だけ）
import {
  getFirestore, connectFirestoreEmulator, collection, query, where, limit, getDocs, getDoc, doc,
} from 'firebase/firestore/lite';
import { app, LOCAL, el, photoSrc, t, txt, lostSince } from './core.js';
import { regionSelect, regionName, inRegion } from './regions.js';
import { photoById, cachedList, cachedDocData } from './cache.js';
import { buzzLine, shareWithCount } from './buzz.js';

let db;
function init() {
  if (db) return;
  db = getFirestore(app);
  if (LOCAL) try { connectFirestoreEmulator(db, '127.0.0.1', 8080); } catch { /* 이미 연결됨 */ }
}

// プッシュ通知の準備ができていれば、説明に「近所へ自動でお知らせ」を出す
export async function showPushInfo() {
  init();
  if ((await cachedDocData(db, 'config/push'))?.vapidKey) document.querySelectorAll('.push-only').forEach((n) => { n.hidden = false; });
}

// 再会できた子たち（30日以内）
export async function showReunited(box) {
  init();
  if (!box) return;
  const snap = await cachedList('reunited', () => getDocs(query(collection(db, 'profiles'), where('reunited', '==', true), where('lostPublic', '==', true), limit(30))));
  const docs = snap.docs.filter((d) => Date.now() - (d.data().foundAt?.toMillis?.() || 0) < 30 * 864e5)
    .sort((a, b) => b.data().foundAt.toMillis() - a.data().foundAt.toMillis());
  if (!docs.length) return;
  box.replaceChildren(
    el('h2', {}, `🎉 ${t('reunitedListH')}`),
    el('p', { class: 'small' }, t('reunitedListHelp')),
    el('div', { class: 'lost-cards' }, docs.map((d) => {
      const p = d.data();
      const img = el('img', { alt: '', loading: 'lazy' });
      if (p.photos?.[0]) photoById(db, p.photos[0]).then((u) => { img.src = u; }).catch(() => {});
      return el('a', { class: 'lost-card found', href: `/t/${d.id}` }, el('div', { class: 'lc-img' }, img),
        el('div', { class: 'lc-body' }, el('b', {}, `${p.name} 🏠`), el('p', {}, t('reunitedCard'))));
    })));
  box.hidden = false;
}

export async function lostProfiles(n = 30) {
  init();
  const snap = await cachedList(`lost${n}`, () => getDocs(query(collection(db, 'profiles'), where('lost', '==', true), where('lostPublic', '==', true), limit(n))));
  return snap.docs.sort((a, b) => (b.data().updatedAt?.toMillis?.() || 0) - (a.data().updatedAt?.toMillis?.() || 0));
}

export function firstPhoto(p, img) {
  init();
  if (p.photos?.[0]) photoById(db, p.photos[0]).then((u) => { img.src = u; }).catch(() => {});
}

export async function showLostList(box, { full = false } = {}) {
  init();
  const snap = await cachedList(`lost${full ? 100 : 30}`, () => getDocs(query(collection(db, 'profiles'), where('lost', '==', true), where('lostPublic', '==', true), limit(full ? 100 : 30))));
  if (snap.empty && !full) return;
  const docs = snap.docs.sort((a, b) => (b.data().updatedAt?.toMillis?.() || 0) - (a.data().updatedAt?.toMillis?.() || 0));
  const cards = docs.map((d) => {
    const p = d.data();
    const img = el('img', { alt: '', loading: 'lazy' });
    if (p.photos?.[0]) photoById(db, p.photos[0]).then((u) => { img.src = u; }).catch(() => {});
    // 카드 아래：💬 댓글 수 · 📤 공유 수 · ✨NEW✨, 그 밑에 「📤 나도 공유하기」
    return el('div', { class: 'lost-item', 'data-region': p.lostRegion || '' },
      el('a', { class: 'lost-card', href: `/t/${d.id}` },
        el('div', { class: 'lc-img' }, img),
        el('div', { class: 'lc-body' },
          el('b', {}, p.name),
          p.lostRegion || p.area ? el('span', { class: 'small' }, `📍 ${[regionName(p.lostRegion) || p.area, p.lostPlace].filter(Boolean).join(' · ')}`) : null,
          lostSince(p) ? el('span', { class: 'small lc-since' }, `📅 ${lostSince(p)}`) : null,
          txt(p.lostMessage) ? el('p', {}, txt(p.lostMessage)) : null,
          buzzLine(d.id))),
      shareWithCount(d.id, { url: `${location.origin}/t/${d.id}`, title: t('posterTitle'), text: t('shareText', { name: p.name }) }, { withCount: false }));
  });
  const filter = regionSelect(localStorage.getItem('region') || '', { emptyLabel: t('regionAll'), wide: true });
  const empty = el('p', { class: 'small', hidden: '' }, cards.length ? t('regionEmpty') : t('lostNone'));
  const apply = () => {
    let n = 0;
    for (const c of cards) { c.hidden = !inRegion(c.dataset.region, filter.value); n += c.hidden ? 0 : 1; }
    empty.hidden = n > 0;
    localStorage.setItem('region', filter.value);
  };
  filter.addEventListener('change', apply);
  box.replaceChildren(
    el(full ? 'h1' : 'h2', {}, `🚨 ${t('lostListH')}`),
    el('p', { class: 'small' }, t('lostListHelp')),
    filter, empty,
    el('div', { class: 'lost-cards' }, cards));
  apply();
  box.hidden = false;
}
