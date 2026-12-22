// 公開プロフィール：/t/{タグ番号}（QR を読み取ると開く画面）
// 見つけた人が開く画面なので、軽量版のデータベース読み込み（firestore/lite）を使う
import { hasGeo, showPin, gmapUrl } from '../geo.js';
import {
  getFirestore, connectFirestoreEmulator, doc, getDoc, addDoc, collection, serverTimestamp,
} from 'firebase/firestore/lite';
import { app, LOCAL, el, $, photoSrc, t, txt, lostSince, isCat, fixPhone, telHref } from '../core.js';
import { gallery } from '../gallery.js';
import { shareWithCount } from '../buzz.js';
import { toast } from '../share.js';
import { photoById } from '../cache.js';

const db = getFirestore(app);
if (LOCAL) connectFirestoreEmulator(db, '127.0.0.1', 8080);

const main = $('#main');
const tagId = decodeURIComponent(location.pathname.split('/')[2] || '').toUpperCase();
// /t/DEMO：トップページから開く見本の画面（データベースは使わない・何も送らない）
const DEMO = tagId === 'DEMO';

function lineUrl(v) {
  if (/^https?:\/\//.test(v)) return v;
  return `https://line.me/ti/p/~${encodeURIComponent(v.replace(/^@/, ''))}`;
}

// 라인은 받는 사람을 정해서 글을 미리 넣어 보낼 수 없다 → 위치 메시지를 복사하고 보호자의 라인을 연다（붙여넣기만 하면 된다）
function lineSend(id, text) {
  const a = el('a', { class: 'btn line block', href: lineUrl(id), target: '_blank', rel: 'noopener' }, t('locByLine'));
  a.addEventListener('click', () => {
    navigator.clipboard?.writeText(text).then(() => toast(t('locLineCopied'))).catch(() => {});
  });
  return a;
}

const mapUrl = (lat, lng) => `https://www.google.com/maps?q=${lat.toFixed(6)},${lng.toFixed(6)}`;

// 見つけた人が「いまの場所」を飼い主に送る
// 保護者がピンを立てた「いなくなった場所」
function seenMap(p) {
  const node = el('div', { class: 'geo-seen' });
  setTimeout(() => showPin(node, p.lostLat, p.lostLng).catch(console.error), 0);
  return el('div', { class: 'geo-seen-box' }, el('b', {}, `🗺 ${t('geoSeen')}`), node,
    el('a', { class: 'btn block', href: gmapUrl(p.lostLat, p.lostLng), target: '_blank', rel: 'noopener' }, `🧭 ${t('geoOpen')}`));
}

// 「迷子の子の多くは家の近くで見つかる」を図で
function nearFig() {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 320 220');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', t('spreadFigAlt'));
  // 家を中心にした同心円。足あと＝見つかった場所（ほとんど円の中）
  const paw = (x, y, c, r = 0) => `<g transform="translate(${x} ${y}) rotate(${r})" fill="${c}"><ellipse cx="0" cy="3" rx="5.2" ry="4.4"/><circle cx="-5" cy="-3.2" r="2"/><circle cx="-1.8" cy="-6" r="2"/><circle cx="1.8" cy="-6" r="2"/><circle cx="5" cy="-3.2" r="2"/></g>`;
  const inside = [[118, 70, -20], [196, 64, 15], [214, 112, 25], [132, 150, -10], [176, 160, 5], [100, 112, -30], [150, 44, 0], [236, 150, 30], [88, 66, -15]].map(([x, y, r]) => paw(x, y, '#3f8f5f', r)).join('');
  const outside = [[30, 40, -20], [292, 196, 20], [296, 30, 10]].map(([x, y, r]) => paw(x, y, '#c3c9cf', r)).join('');
  svg.innerHTML = '<defs><radialGradient id="nf-g" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#3f8f5f" stop-opacity=".28"/><stop offset="1" stop-color="#3f8f5f" stop-opacity=".08"/></radialGradient></defs>'
    + '<rect width="320" height="220" rx="18" fill="#fbfaf7"/>'
    + '<path d="M-10 180C60 150 90 190 160 168S260 120 330 140" fill="none" stroke="#efe9df" stroke-width="10" stroke-linecap="round"/>'
    + '<path d="M70 -10C80 60 50 120 90 230" fill="none" stroke="#efe9df" stroke-width="8" stroke-linecap="round"/>'
    + '<circle cx="160" cy="108" r="96" fill="url(#nf-g)" stroke="#3f8f5f" stroke-width="2" stroke-dasharray="6 6"/>'
    + '<circle cx="160" cy="108" r="62" fill="none" stroke="#3f8f5f" stroke-opacity=".25" stroke-width="1.5"/>'
    + '<circle cx="160" cy="108" r="30" fill="none" stroke="#3f8f5f" stroke-opacity=".25" stroke-width="1.5"/>'
    + inside + outside
    + '<circle cx="160" cy="108" r="19" fill="#3f8f5f" stroke="#fff" stroke-width="4"/><path d="M150.5 110l9.5-8.5 9.5 8.5v8.5h-6.5v-5.5h-6v5.5h-6.5z" fill="#fff"/>'
    + '<g transform="translate(160 12)"><rect x="-30" y="-1" width="60" height="20" rx="10" fill="#3f8f5f"/><text x="0" y="13.5" font-size="12" text-anchor="middle" fill="#fff" font-weight="700">1.6 km</text></g>';
  const fig = el('figure', { class: 'near-fig' },
    el('div', { class: 'near-big' }, el('b', {}, t('spreadFigB')), el('span', {}, t('spreadFigCap'))));
  fig.append(svg);
  return fig;
}

function locationBox(p, contacts = []) {
  const note = el('textarea', { name: 'note', maxlength: 300, rows: 2, placeholder: t('locNotePh') });
  const send = el('button', { type: 'button', class: 'primary loc-btn' }, `📍 ${t('locSend')}`);
  const out = el('div');
  send.addEventListener('click', () => {
    if (!navigator.geolocation) { out.replaceChildren(el('p', { class: 'msg error' }, t('locNoGps'))); return; }
    send.disabled = true;
    out.replaceChildren(el('p', { class: 'msg ok' }, t('locFinding')));
    navigator.geolocation.getCurrentPosition(async (pos) => {
      const { latitude: lat, longitude: lng, accuracy } = pos.coords;
      const data = { tagId, lat, lng, acc: Math.round(accuracy || 0), at: serverTimestamp() };
      if (note.value.trim()) data.note = note.value.trim();
      try {
        if (!DEMO) await addDoc(collection(db, 'sightings'), data);
        const text = t('locSms', { name: p.name, url: mapUrl(lat, lng) }) + (data.note ? `\n${data.note}` : '');
        const direct = !!(p.phone || p.email || p.line);
        out.replaceChildren(...[
          el('p', { class: 'msg ok' }, t(direct ? 'locSent' : 'locSentOnly')),
          p.phone ? el('a', { class: 'btn primary block', href: `sms:${telHref(p.phone)}?&body=${encodeURIComponent(text)}` }, t('locBySms')) : null,
          p.line ? lineSend(p.line, text) : null,
          p.email ? el('a', { class: 'btn block', href: `mailto:${p.email}?subject=${encodeURIComponent(t('mailSubject', { name: p.name }))}&body=${encodeURIComponent(text)}` }, t('locByMail')) : null,
          el('a', { class: 'small', href: mapUrl(lat, lng), target: '_blank', rel: 'noopener' }, t('locMap'))].filter(Boolean));
      } catch (e) {
        console.error(e);
        out.replaceChildren(el('p', { class: 'msg error' }, t('checkNetwork')));
        send.disabled = false;
      }
    }, (err) => {
      out.replaceChildren(el('p', { class: 'msg error' }, err.code === 1 ? t('locDenied') : t('locFail')));
      send.disabled = false;
    }, { enableHighAccuracy: true, timeout: 20000, maximumAge: 60000 });
  });
  return el('section', { class: 'card loc' },
    el('h2', {}, t('locH')),
    el('p', { class: 'small' }, t('locHelp')),
    note, send, out,
    contacts.length ? el('div', { class: 'loc-contact' }, el('b', {}, `☎️ ${t('contactDirect')}`), ...contacts.map((c) => c.cloneNode(true))) : null);
}

function row(label, value) {
  return value ? el('div', { class: 'row-item' }, el('dt', {}, label), el('dd', {}, value)) : null;
}

// 「おうちに帰りました」：30日まで。✕ を押した人には（この再会のあいだ）もう出さない
function reunitedBanner(p) {
  const key = `seenReunited:${location.pathname.toUpperCase()}:${p.foundAt?.toMillis?.() || 0}`;
  if (localStorage.getItem(key)) return null;
  const close = el('button', { type: 'button', class: 'ru-close', 'aria-label': t('close') }, '✕');
  const box = el('div', { class: 'reunited' }, close,
    el('strong', {}, `🎉 ${t('reunitedBanner', { name: p.name })}`), el('p', { class: 'thanks-msg' }, txt(p.thanksMsg) || t('reunitedThanks')));
  close.addEventListener('click', () => { try { localStorage.setItem(key, '1'); } catch { /* 저장 못 해도 닫기만 */ } box.remove(); });
  return box;
}

// 응원 댓글 칸（로그인 기능이 필요해서 따로 불러온다）
function cheerSlot() {
  const slot = el('div', { class: 'cheer-slot' });
  import('../cheers.js').then(({ cheerPanel }) => slot.replaceWith(cheerPanel(tagId, slotPet))).catch(console.error);
  return slot;
}
let slotPet = {};

function render(p) {
  slotPet = p;
  document.title = t('petTitle', { name: p.name });
  const photos = (p.photos || []).map((id, i) => {
    const img = el('img', { alt: t('photoAlt', { name: p.name, n: i + 1 }) });
    if (DEMO) img.src = id;
    else photoById(db, id).then((u) => { img.src = u; }).catch(() => img.remove());
    return img;
  });

  const contacts = [
    p.phone && el('a', { class: 'btn call', href: `tel:${telHref(p.phone)}` }, t('call', { phone: fixPhone(p.phone) })),
    p.line && el('a', { class: 'btn line', href: lineUrl(p.line), target: '_blank', rel: 'noopener' }, t('lineBtn')),
    p.email && el('a', { class: 'btn mail', href: `mailto:${p.email}?subject=${encodeURIComponent(t('mailSubject', { name: p.name }))}` }, t('mailBtn')),
  ].filter(Boolean);

  // いちばん目立つ連絡ボタンを画面の下に固定
  if (contacts[0]) {
    const bar = contacts[0].cloneNode(true);
    document.body.append(el('div', { class: 'callbar' }, bar));
    document.body.classList.add('has-callbar');
  }

  main.replaceChildren(...[
    DEMO ? el('div', { class: 'demo-banner' }, t('demoBanner')) : null,
    !p.lost && p.reunited && Date.now() - (p.foundAt?.toMillis?.() || 0) < 30 * 864e5 ? reunitedBanner(p) : null,
    p.lost ? el('div', { class: 'lost' },
      el('strong', {}, t('lostTitle')),
      el('p', {}, txt(p.lostMessage) || t('lostDefault')),
      isCat(p.species) ? el('p', { class: 'cat-find' }, `🐱 ${t('catFinderTip')}`) : null,
      // 迷子のときは：いつから → その子の写真（1〜5枚）と名前 → いなくなった場所と小さめの地図、を1枚にまとめて
      lostSince(p) ? el('p', { class: 'lost-since' }, `📅 ${lostSince(p)}`) : null,
      photos.length ? el('div', { class: 'lost-photos' }, gallery(photos)) : null,
      el('h1', { class: 'pet-name lost-name' }, p.name),
      p.lostPlace ? el('p', { class: 'lost-place' }, `📍 ${t('lostPlace')}: ${p.lostPlace}`) : null,
      hasGeo(p) ? seenMap(p) : null,
      contacts.length ? null : el('p', { class: 'small' }, t('noContactHint'))) : null,
    !p.lost && photos.length ? gallery(photos) : null,
    p.lost ? null : el('h1', { class: 'pet-name' }, p.name),
    p.medical ? el('div', { class: 'care' }, el('strong', {}, '⚠️ ' + t('f_medical')), el('p', {}, p.medical)) : null,
    p.lost ? locationBox(p, contacts) : null,
    p.lost && !DEMO ? cheerSlot() : null,
    p.lost ? el('section', { class: 'card spread' },
      el('h2', {}, `📢 ${t('spreadH')}`),
      el('p', { class: 'small' }, t('spreadHelp')),
      nearFig(),
      el('p', { class: 'spread-why' }, t('spreadWhy1')),
      el('p', { class: 'spread-tip' }, `💡 ${t('spreadTip')}`),
      shareWithCount(DEMO ? 'DEMO' : tagId, { url: location.href.split('?')[0], title: t('posterTitle'), text: t('shareText', { name: p.name }) }, { label: t('spreadBtn'), withCount: !DEMO })) : null,
    // 동네 미아 알림으로 들어온 사람：이상한 알림이면 신고（3번 쌓이면 그 알림은 자동으로 멈춤）
    p.lost && !DEMO && new URLSearchParams(location.search).get('from') === 'alert'
      ? el('p', { class: 'small report-alert' }, el('a', { href: `/mypage?report=${tagId}` }, `🚩 ${t('reportAlertBtn')}`)) : null,
    el('dl', { class: 'info' },
      row(t('f_kind'), [p.species, p.breed].filter(Boolean).join('・')),
      row(t('f_sex'), p.sex),
      row(t('f_birthday'), p.birthday),
      row(t('f_area'), p.area),
      row(t('f_owner'), p.ownerName),
      row(t('f_likes'), p.likes),
      row(t('f_personality'), p.personality),
      row(t('f_vet'), p.vet),
      row(t('f_microchip'), p.microchip)),
    p.letter ? el('section', { class: 'letter' }, el('h2', {}, t('letterTitle')), el('p', {}, p.letter)) : null,
    contacts.length ? el('section', { class: 'contact' }, el('h2', {}, t('contactTitle')), contacts) : null,
    p.lost ? null : locationBox(p),
    DEMO ? null : el('p', { class: 'owner-link' }, el('a', { href: `/edit?t=${tagId}` }, t('ownerEdit'))),
  ].filter(Boolean));
}

async function show() {
  if (DEMO) {
    render({
      name: t('sampleName'), species: t('demoSpecies'), breed: t('demoBreed'), sex: t('demoSex'), birthday: '2023-04-12',
      area: t('demoArea'), ownerName: t('demoOwner'), likes: t('demoLikes'), personality: t('ph_personality').replace(/^(e\.g\.|[^:：]{1,3}[:：])\s*/, ''),
      medical: t('ph_medical').replace(/^(e\.g\.|[^:：]{1,3}[:：])\s*/, ''), lost: true, lostMessage: t('demoLostMsg'),
      letter: t('demoLetter'), phone: '090-0000-0000', line: 'example', photos: [1, 2, 3, 4, 5].map((n) => `/img/sample/dog-${n}.jpg`),
    });
    return;
  }
  if (!/^[0-9A-Z]{4,20}$/.test(tagId)) {
    main.replaceChildren(el('h1', {}, t('tagNotFound')), el('p', {}, t('scanAgain')));
    return;
  }
  try {
    const prof = await getDoc(doc(db, 'profiles', tagId));
    if (prof.exists()) return render(prof.data());
    const tag = await getDoc(doc(db, 'tags', tagId));
    if (tag.exists()) {
      main.replaceChildren(
        el('h1', {}, t('unclaimedTitle')),
        el('p', {}, t('unclaimedText')),
        el('a', { class: 'btn primary', href: `/register?t=${tagId}` }, t('registerBtn')),
        el('p', { class: 'small' }, `${t('tagNo')}: ${tagId}`));
    } else {
      main.replaceChildren(el('h1', {}, t('tagNotFound')), el('p', {}, t('tagUnknown', { id: tagId })));
    }
  } catch (e) {
    main.replaceChildren(el('h1', {}, t('loadFailed')), el('p', {}, t('checkNetwork')));
    console.error(e);
  }
}

show();
