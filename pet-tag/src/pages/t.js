// 公開プロフィール：/t/{タグ番号}（QR を読み取ると開く画面）
// 見つけた人が開く画面なので、軽量版のデータベース読み込み（firestore/lite）を使う
import { getFirestore, connectFirestoreEmulator, doc, getDoc } from 'firebase/firestore/lite';
import { app, LOCAL, el, $, photoSrc } from '../core.js';

const db = getFirestore(app);
if (LOCAL) connectFirestoreEmulator(db, '127.0.0.1', 8080);

const main = $('#main');
const tagId = decodeURIComponent(location.pathname.split('/')[2] || '').toUpperCase();

function lineUrl(v) {
  if (/^https?:\/\//.test(v)) return v;
  return `https://line.me/ti/p/~${encodeURIComponent(v.replace(/^@/, ''))}`;
}

function row(label, value) {
  return value ? el('div', { class: 'row-item' }, el('dt', {}, label), el('dd', {}, value)) : null;
}

function render(p) {
  document.title = `${p.name}｜迷子札`;
  const photos = (p.photos || []).map((id, i) => {
    const img = el('img', { alt: `${p.name}の写真${i + 1}` });
    getDoc(doc(db, 'photos', id)).then((s) => { img.src = photoSrc(s); }).catch(() => img.remove());
    return img;
  });

  const contacts = [
    p.phone && el('a', { class: 'btn call', href: `tel:${p.phone.replace(/[^0-9+]/g, '')}` }, `電話する（${p.phone}）`),
    p.line && el('a', { class: 'btn line', href: lineUrl(p.line), target: '_blank', rel: 'noopener' }, 'LINE で連絡する'),
    p.email && el('a', { class: 'btn mail', href: `mailto:${p.email}?subject=${encodeURIComponent(`${p.name}を見つけました`)}` }, 'メールで連絡する'),
  ].filter(Boolean);

  main.replaceChildren(
    p.lost ? el('div', { class: 'lost' },
      el('strong', {}, '迷子になっています'),
      el('p', {}, p.lostMessage || '見つけてくださった方は、下のボタンから飼い主に連絡をお願いします。')) : null,
    photos.length ? el('div', { class: 'photos' }, photos) : null,
    el('h1', { class: 'pet-name' }, p.name),
    el('dl', { class: 'info' },
      row('種類', [p.species, p.breed].filter(Boolean).join('・')),
      row('性別', p.sex),
      row('誕生日', p.birthday),
      row('住んでいるところ', p.area),
      row('飼い主', p.ownerName),
      row('好きなもの', p.likes),
      row('性格', p.personality),
      row('持病・アレルギー', p.medical),
      row('かかりつけの動物病院', p.vet),
      row('マイクロチップ番号', p.microchip)),
    p.letter ? el('section', { class: 'letter' }, el('h2', {}, '見つけてくださった方へ'), el('p', {}, p.letter)) : null,
    contacts.length ? el('section', { class: 'contact' }, el('h2', {}, '飼い主に連絡する'), contacts) : null,
    el('p', { class: 'owner-link' }, el('a', { href: `/edit?t=${tagId}` }, '飼い主の方：内容を編集する')),
  );
}

async function show() {
  if (!/^[0-9A-Z]{4,20}$/.test(tagId)) {
    main.replaceChildren(el('h1', {}, '迷子札が見つかりません'), el('p', {}, 'QR コードをもう一度読み取ってください。'));
    return;
  }
  try {
    const prof = await getDoc(doc(db, 'profiles', tagId));
    if (prof.exists()) return render(prof.data());
    const tag = await getDoc(doc(db, 'tags', tagId));
    if (tag.exists()) {
      main.replaceChildren(
        el('h1', {}, 'この迷子札はまだ登録されていません'),
        el('p', {}, '飼い主の方は、同封のカードにある登録コードで登録してください。'),
        el('a', { class: 'btn primary', href: `/register?t=${tagId}` }, '登録する'),
        el('p', { class: 'small' }, `タグ番号：${tagId}`));
    } else {
      main.replaceChildren(el('h1', {}, '迷子札が見つかりません'), el('p', {}, `タグ番号「${tagId}」は登録されていません。`));
    }
  } catch (e) {
    main.replaceChildren(el('h1', {}, '読み込めませんでした'), el('p', {}, '通信状況を確認して、もう一度お試しください。'));
    console.error(e);
  }
}

show();
