// トップページ：ログイン中で登録済みの子がいれば「登録中の子」と「追加で登録する」を出す
import { collection, query, where, getDocs, getDoc, doc } from 'firebase/firestore';
import { db, el, t, photoSrc, currentUser } from './app.js';
import { photoById } from './cache.js';
import { touchDay } from './friendlevel.js';

export async function showMyPets(btns) {
  const user = await currentUser();
  if (!user) return;
  touchDay(db, user.uid); // 홈에 들어온 날도 「친구」레벨에 센다
  const owned = await getDocs(query(collection(db, 'owners'), where('uid', '==', user.uid)));
  if (owned.empty) return;
  const pets = await Promise.all(owned.docs.map(async (o) => {
    const p = (await getDoc(doc(db, 'profiles', o.id)).catch(() => null))?.data();
    const img = el('img', { alt: '' });
    if (p?.photos?.[0]) photoById(db, p.photos[0]).then((u) => { img.src = u; }).catch(() => {});
    return el('a', { class: 'my-pet', href: `/edit?t=${o.id}` },
      p?.photos?.[0] ? img : el('span', { class: 'mp-noimg' }, '🐾'),
      el('div', {},
        el('b', {}, p?.name || t('noName')),
        el('span', { class: 'small' }, `${t('tagNo')}: ${o.id}`)),
      p?.lost ? el('span', { class: 'badge' }, t('lostMode')) : el('span', { class: 'mp-ok' }, `✓ ${t('myPetOk')}`));
  }));
  btns.replaceChildren(
    el('p', { class: 'my-pets-h' }, t('myPetsH', { n: pets.length })),
    el('div', { class: 'my-pets' }, pets),
    el('a', { class: 'btn primary', href: '/mypage' }, t('mypage')),
    el('a', { class: 'btn', href: '/register' }, `＋ ${t('addAnother')}`));
}
