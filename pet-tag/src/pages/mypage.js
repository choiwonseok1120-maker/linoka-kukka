// マイページ：自分が登録した迷子札の一覧
import { collection, query, where, getDocs, doc, getDoc } from 'firebase/firestore';
import { db, el, $, requireLogin, accountBar, photoSrc, t } from '../app.js';

const main = $('#main');

async function start() {
  const user = await requireLogin(main, { title: t('mypageLogin') });
  accountBar(user);
  const owned = await getDocs(query(collection(db, 'owners'), where('uid', '==', user.uid)));
  const items = await Promise.all(owned.docs.map(async (o) => {
    const p = await getDoc(doc(db, 'profiles', o.id));
    const d = p.exists() ? p.data() : null;
    const seen = (await getDocs(query(collection(db, 'sightings'), where('tagId', '==', o.id))).catch(() => null))?.size || 0;
    const first = d?.photos?.[0] ? photoSrc(await getDoc(doc(db, 'photos', d.photos[0])).catch(() => null)) : '';
    return el('li', { class: 'tag-item' },
      first ? el('img', { src: first, alt: '' }) : el('span', { class: 'noimg' }, t('noPhoto')),
      el('div', {},
        el('strong', {}, d?.name || t('noName')),
        d?.lost ? el('span', { class: 'badge' }, t('lostMode')) : null,
        seen ? el('a', { class: 'badge seen', href: `/edit?t=${o.id}` }, `📍 ${t('sightBadge', { n: seen })}`) : null,
        el('div', { class: 'small' }, `${t('tagNo')}: ${o.id}`),
        el('div', { class: 'row' },
          el('a', { class: 'btn', href: `/edit?t=${o.id}` }, t('edit')),
          el('a', { class: 'btn', href: `/t/${o.id}`, target: '_blank' }, t('publicPage')))));
  }));
  main.replaceChildren(
    el('h1', {}, t('mypage')),
    items.length ? el('ul', { class: 'tag-list' }, items) : el('p', {}, t('noTags')),
    el('a', { class: 'btn primary', href: '/register' }, t('registerH1')));
}

start();
