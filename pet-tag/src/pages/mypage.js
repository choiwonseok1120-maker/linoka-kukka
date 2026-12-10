// マイページ：自分が登録した迷子札の一覧
import { collection, query, where, getDocs, doc, getDoc } from 'firebase/firestore';
import { db, el, $, requireLogin, accountBar, photoSrc } from '../app.js';

const main = $('#main');

async function start() {
  const user = await requireLogin(main, { title: 'マイページにログイン' });
  accountBar(user);
  const owned = await getDocs(query(collection(db, 'owners'), where('uid', '==', user.uid)));
  const items = await Promise.all(owned.docs.map(async (o) => {
    const p = await getDoc(doc(db, 'profiles', o.id));
    const d = p.exists() ? p.data() : null;
    const first = d?.photos?.[0] ? photoSrc(await getDoc(doc(db, 'photos', d.photos[0])).catch(() => null)) : '';
    return el('li', { class: 'tag-item' },
      first ? el('img', { src: first, alt: '' }) : el('span', { class: 'noimg' }, '写真なし'),
      el('div', {},
        el('strong', {}, d?.name || '（未入力）'),
        d?.lost ? el('span', { class: 'badge' }, '迷子モード') : null,
        el('div', { class: 'small' }, `タグ番号：${o.id}`),
        el('div', { class: 'row' },
          el('a', { class: 'btn', href: `/edit?t=${o.id}` }, '編集'),
          el('a', { class: 'btn', href: `/t/${o.id}`, target: '_blank' }, '公開ページ'))));
  }));
  main.replaceChildren(
    el('h1', {}, 'マイページ'),
    items.length ? el('ul', { class: 'tag-list' }, items) : el('p', {}, 'まだ登録した迷子札はありません。'),
    el('a', { class: 'btn primary', href: '/register' }, '迷子札を登録する'));
}

start();
