// マイページ：自分が登録した迷子札の一覧
import {
  collection, query, where, getDocs, doc, getDoc, updateDoc, deleteField, serverTimestamp,
} from 'firebase/firestore';
import { db, el, $, requireLogin, accountBar, photoSrc, showMessage, t } from '../app.js';
import { shareButton } from '../share.js';
import { openPoster } from '../poster.js';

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
          el('a', { class: 'btn', href: `/t/${o.id}`, target: '_blank' }, t('publicPage'))),
        lostSwitch(o.id, d, first)));
  }));
  main.replaceChildren(
    el('h1', {}, t('mypage')),
    el('p', { class: 'small who' }, t('loggedInAs', {
      who: user.email || '',
      how: user.providerData.some((x) => x.providerId === 'google.com') ? 'Google' : t('emailLogin'),
    })),
    items.length ? el('ul', { class: 'tag-list' }, items) : el('p', {}, t('noTags')),
    el('a', { class: 'btn primary', href: '/register' }, t('registerH1')));
}

// 迷子モード：登録・プロフィール保存のあとで、ここから切り替える
function lostSwitch(tagId, d, photo) {
  const box = el('div', { class: 'lost-switch' });
  if (!d) { box.append(el('p', { class: 'small' }, t('lostNeedProfile'))); return box; }
  const msg = el('div');
  const ref = doc(db, 'profiles', tagId);
  const draw = () => {
    if (d.lost) {
      const off = el('button', { type: 'button' }, t('lostOff'));
      off.addEventListener('click', async () => {
        off.disabled = true;
        try { await updateDoc(ref, { lost: false, lostPublic: false, updatedAt: serverTimestamp() }); d.lost = false; d.lostPublic = false; draw(); }
        catch (e) { console.error(e); showMessage(msg, `${t('saveFailed')} (${e?.code || e})`); off.disabled = false; }
      });
      box.className = 'lost-switch on';
      const url = `${location.origin}/t/${tagId}`;
      const poster = el('button', { type: 'button' }, `🖼 ${t('posterBtn')}`);
      poster.addEventListener('click', () => openPoster({
        name: d.name, info: [d.breed || d.species, d.area].filter(Boolean).join(' · '),
        message: d.lostMessage, phone: d.phone, photo, url,
      }));
      box.replaceChildren(
        el('strong', {}, `🚨 ${t('lostOnNow')}`),
        d.lostMessage ? el('p', {}, d.lostMessage) : null,
        d.lostPublic ? el('p', { class: 'small' }, `✓ ${t('lostPublicNow')}`) : null,
        el('div', { class: 'row' }, shareButton({ url, title: t('posterTitle'), text: t('shareText', { name: d.name }) }), poster),
        off, msg);
    } else {
      const open = el('button', { type: 'button', class: 'danger' }, `🚨 ${t('lostOn')}`);
      open.addEventListener('click', () => {
        const text = el('textarea', { maxlength: 500, placeholder: t('lostPlaceholder') });
        text.value = d.lostMessage || '';
        const pub = el('input', { type: 'checkbox' });
        pub.checked = true;
        const go = el('button', { type: 'button', class: 'danger' }, t('lostOnGo'));
        go.addEventListener('click', async () => {
          go.disabled = true;
          const v = text.value.trim();
          try {
            await updateDoc(ref, { lost: true, lostPublic: pub.checked, lostMessage: v || deleteField(), updatedAt: serverTimestamp() });
            d.lost = true; d.lostPublic = pub.checked; d.lostMessage = v; draw();
          } catch (e) { console.error(e); showMessage(msg, `${t('saveFailed')} (${e?.code || e})`); go.disabled = false; }
        });
        box.replaceChildren(el('label', {}, t('lostWhat'), text), el('label', { class: 'check' }, pub, t('lostPublicCheck')), go, msg);
      });
      box.className = 'lost-switch';
      box.replaceChildren(open, msg);
    }
  };
  draw();
  return box;
}

start();
