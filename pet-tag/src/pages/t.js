// 公開プロフィール：/t/{タグ番号}（QR を読み取ると開く画面）
// 見つけた人が開く画面なので、軽量版のデータベース読み込み（firestore/lite）を使う
import { hasGeo, showPin, gmapUrl } from '../geo.js';
import {
  getFirestore, connectFirestoreEmulator, doc, getDoc, addDoc, collection, serverTimestamp,
} from 'firebase/firestore/lite';
import { app, LOCAL, el, $, photoSrc, t, txt } from '../core.js';
import { gallery } from '../gallery.js';
import { shareButton } from '../share.js';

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

const mapUrl = (lat, lng) => `https://www.google.com/maps?q=${lat.toFixed(6)},${lng.toFixed(6)}`;

// 見つけた人が「いまの場所」を飼い主に送る
// 保護者がピンを立てた「いなくなった場所」
function seenMap(p) {
  const node = el('div', { class: 'geo-seen' });
  setTimeout(() => showPin(node, p.lostLat, p.lostLng).catch(console.error), 0);
  return el('div', { class: 'geo-seen-box' }, el('b', {}, `🗺 ${t('geoSeen')}`), node,
    el('a', { class: 'btn block', href: gmapUrl(p.lostLat, p.lostLng), target: '_blank', rel: 'noopener' }, `🧭 ${t('geoOpen')}`));
}

// 「70% は家から 1.6km 以内で見つかる」を図で
function nearFig() {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 320 220');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', t('spreadFigAlt'));
  const grid = [40, 100, 160, 220, 280].map((x) => `<path d="M${x} 0V220"/>`).join('') + [30, 85, 140, 195].map((y) => `<path d="M0 ${y}H320"/>`).join('');
  const dot = (x, y, c) => `<circle cx="${x}" cy="${y}" r="8" fill="${c}"/><circle cx="${x}" cy="${y}" r="3" fill="#fff"/>`;
  const inside = [[118, 62], [176, 72], [200, 52], [96, 112], [110, 152], [160, 172], [212, 148], [190, 118]].map(([x, y]) => dot(x, y, '#3f8f5f')).join('');
  const outside = [[34, 34], [292, 44], [282, 178]].map(([x, y]) => dot(x, y, '#9aa3ad')).join('');
  svg.innerHTML = `<rect width="320" height="220" rx="16" fill="#f4f2ee"/><g stroke="#e2ddd4" stroke-width="5">${grid}</g>`
    + `<circle cx="160" cy="110" r="92" fill="#3f8f5f" fill-opacity=".14" stroke="#3f8f5f" stroke-dasharray="5 5" stroke-width="2"/>`
    + `<circle cx="160" cy="110" r="52" fill="none" stroke="#3f8f5f" stroke-opacity=".35"/>`
    + `<path d="M160 110H252" stroke="#3f8f5f" stroke-dasharray="4 4" stroke-width="2"/>`
    + `<rect x="198" y="92" width="52" height="16" rx="8" fill="#fff"/><text x="224" y="104" font-size="11" text-anchor="middle" fill="#2f6b47" font-weight="700">1.6 km</text>`
    + inside + outside
    + `<circle cx="160" cy="110" r="17" fill="#3f8f5f"/><path d="M151 112l9-8 9 8v8h-6v-5h-6v5h-6z" fill="#fff"/>`;
  const fig = el('figure', { class: 'near-fig' },
    el('div', { class: 'near-big' }, el('b', {}, '70%'), el('span', {}, t('spreadFigCap'))));
  fig.append(svg, el('figcaption', { class: 'small' },
    t('spreadSrc'), ' ',
    el('a', { href: 'https://www.frontiersin.org/journals/veterinary-science/articles/10.3389/fvets.2021.669428/full', target: '_blank', rel: 'noopener' }, 'Frontiers in Vet. Sci. 2021'), ' · ',
    el('a', { href: 'https://doaj.org/article/83fbd64861b448e39bd9dd35443686c0', target: '_blank', rel: 'noopener' }, 'Animals 2012 (ASPCA)')));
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
          p.phone ? el('a', { class: 'btn primary block', href: `sms:${p.phone.replace(/[^0-9+]/g, '')}?&body=${encodeURIComponent(text)}` }, t('locBySms')) : null,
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

function render(p) {
  document.title = t('petTitle', { name: p.name });
  const photos = (p.photos || []).map((id, i) => {
    const img = el('img', { alt: t('photoAlt', { name: p.name, n: i + 1 }) });
    if (DEMO) img.src = id;
    else getDoc(doc(db, 'photos', id)).then((s) => { img.src = photoSrc(s); }).catch(() => img.remove());
    return img;
  });

  const contacts = [
    p.phone && el('a', { class: 'btn call', href: `tel:${p.phone.replace(/[^0-9+]/g, '')}` }, t('call', { phone: p.phone })),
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
    !p.lost && p.reunited && Date.now() - (p.foundAt?.toMillis?.() || 0) < 30 * 864e5
      ? el('div', { class: 'reunited' }, el('strong', {}, `🎉 ${t('reunitedBanner', { name: p.name })}`), el('p', {}, t('reunitedThanks'))) : null,
    p.lost ? el('div', { class: 'lost' },
      el('strong', {}, t('lostTitle')),
      el('p', {}, txt(p.lostMessage) || t('lostDefault')),
      p.lostPlace ? el('p', { class: 'small' }, `📍 ${t('lostPlace')}: ${p.lostPlace}`) : null,
      hasGeo(p) ? seenMap(p) : null,
      contacts.length ? el('p', { class: 'small' }, `👇 ${t('contactBelow')}`) : el('p', { class: 'small' }, t('noContactHint'))) : null,
    photos.length ? gallery(photos) : null,
    el('h1', { class: 'pet-name' }, p.name),
    p.medical ? el('div', { class: 'care' }, el('strong', {}, '⚠️ ' + t('f_medical')), el('p', {}, p.medical)) : null,
    p.lost ? locationBox(p, contacts) : null,
    p.lost ? el('section', { class: 'card spread' },
      el('h2', {}, `📢 ${t('spreadH')}`),
      el('p', { class: 'small' }, t('spreadHelp')),
      nearFig(),
      el('p', { class: 'spread-why' }, t('spreadWhy1')),
      el('p', { class: 'spread-why' }, t('spreadWhy2')),
      el('p', { class: 'spread-tip' }, `💡 ${t('spreadTip')}`),
      shareButton({ url: location.href.split('?')[0], title: t('posterTitle'), text: t('shareText', { name: p.name }) }, 'spread-btn', t('spreadBtn'))) : null,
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
