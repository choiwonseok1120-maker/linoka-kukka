// トップページ：「いま探している子たち」（迷子中で、掲載に同意した子だけ）
import {
  getFirestore, connectFirestoreEmulator, collection, query, where, limit, getDocs, getDoc, doc,
} from 'firebase/firestore/lite';
import { app, LOCAL, el, photoSrc, t } from './core.js';
import { regionSelect, regionName } from './regions.js';

export async function showLostList(box) {
  const db = getFirestore(app);
  if (LOCAL) connectFirestoreEmulator(db, '127.0.0.1', 8080);
  const snap = await getDocs(query(collection(db, 'profiles'), where('lost', '==', true), where('lostPublic', '==', true), limit(30)));
  if (snap.empty) return;
  const docs = snap.docs.sort((a, b) => (b.data().updatedAt?.toMillis?.() || 0) - (a.data().updatedAt?.toMillis?.() || 0));
  const cards = docs.map((d) => {
    const p = d.data();
    const img = el('img', { alt: '', loading: 'lazy' });
    if (p.photos?.[0]) getDoc(doc(db, 'photos', p.photos[0])).then((s) => { img.src = photoSrc(s); }).catch(() => {});
    return el('a', { class: 'lost-card', href: `/t/${d.id}`, 'data-region': p.lostRegion || '' },
      el('div', { class: 'lc-img' }, img),
      el('div', { class: 'lc-body' },
        el('b', {}, p.name),
        p.lostRegion || p.area ? el('span', { class: 'small' }, `📍 ${regionName(p.lostRegion) || p.area}`) : null,
        p.lostMessage ? el('p', {}, p.lostMessage) : null));
  });
  const filter = regionSelect(localStorage.getItem('region') || '', { emptyLabel: t('regionAll') });
  const empty = el('p', { class: 'small', hidden: '' }, t('regionEmpty'));
  const apply = () => {
    let n = 0;
    for (const c of cards) { c.hidden = !!filter.value && c.dataset.region !== filter.value; n += c.hidden ? 0 : 1; }
    empty.hidden = n > 0;
    localStorage.setItem('region', filter.value);
  };
  filter.addEventListener('change', apply);
  box.replaceChildren(
    el('h2', {}, `🚨 ${t('lostListH')}`),
    el('p', { class: 'small' }, t('lostListHelp')),
    filter, empty,
    el('div', { class: 'lost-cards' }, cards));
  apply();
  box.hidden = false;
}
