// プロフィールの編集：/edit?t={タグ番号}
import {
  doc, getDoc, setDoc, deleteDoc, serverTimestamp, Bytes, collection, query, where, getDocs,
} from 'firebase/firestore';
import {
  db, el, $, param, fixPhone, requireLogin, accountBar, showMessage, photoSrc, randomId, normalizeCode, t, has,
} from '../app.js';
import { cropImage } from '../crop.js';
import { photoById } from '../cache.js';
import { isNoTag } from '../lostreport.js';

const MAX_PHOTOS = 5;
const main = $('#main');
const tagId = normalizeCode(param('t'));

const MAX_BYTES = 280 * 1024; // 1枚の上限（データベースのルールでも 300KB まで）

// 写真を縮小して JPEG にする（長い辺 1280px、280KB 以下）
async function shrink(file) {
  const img = await createImageBitmap(file, { imageOrientation: 'from-image' });
  for (const side of [1280, 1024, 800]) {
    const scale = Math.min(1, side / Math.max(img.width, img.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
    for (const q of [0.8, 0.68, 0.55]) {
      const blob = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', q));
      if (blob.size <= MAX_BYTES) return blob;
    }
  }
  throw new Error('too large');
}

const FIELDS = [
  ['name', 40, 'input'],
  ['species', 20, 'input'],
  ['breed', 60, 'input'],
  ['sex', 20, 'input'],
  ['birthday', 40, 'input'],
  ['area', 80, 'input'],
  ['ownerName', 60, 'input'],
  ['likes', 300, 'textarea'],
  ['personality', 300, 'textarea'],
  ['medical', 300, 'textarea'],
  ['vet', 200, 'input'],
  ['microchip', 30, 'input'],
  ['letter', 2000, 'textarea'],
];
const CONTACT = [
  ['phone', 30, 'tel'],
  ['line', 200, 'text'],
  ['email', 120, 'email'],
];

async function start() {
  const user = await requireLogin(main, { title: t('editLogin') });
  accountBar(user);
  if (!tagId) { main.replaceChildren(el('p', {}, t('editNoTag'))); return; }

  const owner = await getDoc(doc(db, 'owners', tagId)).catch(() => null);
  if (!owner?.exists() || owner.data().uid !== user.uid) {
    main.replaceChildren(el('div', { class: 'card' },
      el('h1', {}, t('editDenied')),
      el('p', {}, t('editDeniedText')),
      el('a', { class: 'btn primary', href: `/register?t=${tagId}` }, t('registerBtn'))));
    return;
  }

  const snap = await getDoc(doc(db, 'profiles', tagId));
  const p = snap.exists() ? snap.data() : { photos: [] };

  const inputs = {};
  const field = ([k, max, kind]) => {
    const attrs = { name: k, maxlength: max };
    const input = kind === 'textarea' ? el('textarea', attrs) : el('input', { ...attrs, type: kind === 'input' ? 'text' : kind });
    input.value = p[k] || '';
    if (k === 'name') input.required = true;
    if (has(`ph_${k}`)) input.placeholder = t(`ph_${k}`);
    inputs[k] = input;
    if (k === 'letter') {
      // 書き方の見本：押すとそのまま入る（入っている文は上書き前に確認）
      const pick = (n) => {
        const b = el('button', { type: 'button', class: 'letter-ex' }, `✍️ ${t('letterExBtn', { n })}`);
        b.addEventListener('click', () => {
          if (input.value.trim() && !confirm(t('letterExConfirm'))) return;
          input.value = t(`letterEx${n}`);
          input.focus();
        });
        return b;
      };
      return el('label', {}, t(`e_${k}`), input,
        el('div', { class: 'letter-exs' }, el('span', { class: 'small' }, t('letterExHint')), pick(1), pick(2)));
    }
    return el('label', {}, t(`e_${k}`), input);
  };

  // 写真
  let photos = await Promise.all((p.photos || []).map(async (id) => ({
    id, src: await photoById(db, id),
  })));
  const removed = [];
  const grid = el('div', { class: 'photo-grid' });
  const fileInput = el('input', { type: 'file', accept: 'image/*', multiple: true, class: 'hidden' });
  const addBtn = el('button', { type: 'button' });
  addBtn.addEventListener('click', () => fileInput.click());
  const photoMsg = el('div');
  function drawPhotos() {
    grid.replaceChildren(...photos.map((ph, i) => {
      ph.src ||= URL.createObjectURL(ph.blob);
      const { src } = ph;
      const del = el('button', { type: 'button', class: 'del', 'aria-label': t('photoDel', { n: i + 1 }) }, '×');
      del.addEventListener('click', () => { if (ph.id) removed.push(ph.id); photos.splice(i, 1); drawPhotos(); });
      const first = i > 0 ? el('button', { type: 'button', class: 'first' }, t('toFirst')) : null;
      first?.addEventListener('click', () => { photos.unshift(...photos.splice(i, 1)); drawPhotos(); });
      // 載せた写真も、あとから切り抜き直せる
      const cut = el('button', { type: 'button', class: 'cut', 'aria-label': t('cropAgain') }, '✂️');
      cut.addEventListener('click', async () => {
        try {
          const c = await cropImage(ph.blob || await (await fetch(src)).blob());
          if (!c || c === ph.blob) return;
          const blob = await shrink(c);
          if (ph.id) removed.push(ph.id);
          photos[i] = { blob };
          drawPhotos();
        } catch { showMessage(photoMsg, t('photoBad', { file: `${i + 1}` })); }
      });
      return el('figure', {}, el('img', { src, alt: `${i + 1}` }), del, first, cut);
    }));
    addBtn.disabled = photos.length >= MAX_PHOTOS;
    addBtn.textContent = t('addPhoto', { n: photos.length, max: MAX_PHOTOS });
  }
  fileInput.addEventListener('change', async () => {
    const files = [...fileInput.files].slice(0, MAX_PHOTOS - photos.length);
    showMessage(photoMsg, t('preparing'), 'ok');
    for (const f of files) {
      try {
        const c = await cropImage(f);
        if (c) photos.push({ blob: await shrink(c) });
      }
      catch { showMessage(photoMsg, t('photoBad', { file: f.name })); }
    }
    if (photoMsg.textContent === t('preparing')) showMessage(photoMsg, '');
    fileInput.value = '';
    drawPhotos();
  });
  drawPhotos();

  const msg = el('div');
  const save = el('button', { type: 'submit', class: 'primary' }, t('save'));
  const form = el('form', { class: 'card' },
    el('h1', {}, t('editH1')),
    param('new') ? el('p', { class: 'msg ok' }, param('new') === 'lost' ? t('noTagNew') : t('editNew')) : null,
    el('p', { class: 'small' }, `${isNoTag(tagId) ? t('reportNo') : t('tagNo')}: ${tagId} · `, el('a', { href: `/t/${tagId}`, target: '_blank' }, t('viewPublic'))),
    el('p', { class: 'notice' }, t('editNotice')),
    isNoTag(tagId) ? null : el('p', { class: 'small' }, t('lostMovedHint')),
    el('h2', {}, t('photosH', { max: MAX_PHOTOS })),
    grid, addBtn, fileInput, photoMsg,
    el('h2', {}, t('profileH')),
    FIELDS.map(field),
    el('h2', {}, t('contactH')),
    CONTACT.map(field),
    save, msg);

  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    save.disabled = true;
    showMessage(msg, t('saving'), 'ok');
    try {
      const ids = [];
      for (const ph of photos) {
        if (!ph.id) {
          const id = randomId(20);
          const jpeg = Bytes.fromUint8Array(new Uint8Array(await ph.blob.arrayBuffer()));
          await setDoc(doc(db, 'photos', id), { tagId, jpeg, createdAt: serverTimestamp() });
          ph.id = id;
          delete ph.blob;
        }
        ids.push(ph.id);
      }
      // 迷子モードはマイページで切り替える。いまの状態をそのまま残す
      const cur = (await getDoc(doc(db, 'profiles', tagId)).catch(() => null))?.data() || {};
      const data = { photos: ids, lost: !!cur.lost, updatedAt: serverTimestamp() };
      for (const k of ['lostMessage', 'lostPublic', 'lostRegion', 'lostPlace', 'lostLat', 'lostLng', 'lostDate', 'lostAt', 'reunited', 'foundAt']) if (k in cur) data[k] = cur[k];
      for (const k of Object.keys(inputs)) {
        const v = k === 'phone' ? fixPhone(inputs[k].value) : inputs[k].value.trim();
        if (v) data[k] = v;
      }
      await setDoc(doc(db, 'profiles', tagId), data);
      for (const id of removed.splice(0)) await deleteDoc(doc(db, 'photos', id)).catch(() => {});
      showMessage(msg, t('saved'), 'ok');
      // 이름표 없이 등록한 아이가 아직 미아 모드가 아니면, 마이페이지에서 미아 모드 입력 칸을 바로 연다
      const open = isNoTag(tagId) && !data.lost ? `&open=${tagId}` : '';
      location.href = `/mypage?saved=${encodeURIComponent(data.name || tagId)}${open}`;
      return;
    } catch (e) {
      console.error(e);
      showMessage(msg, `${t('saveFailed')} (${e?.code || e?.message || e})`);
    }
    save.disabled = false;
  });
  main.replaceChildren(await sightingsBox(), form);
}

// 見つけた人から届いた位置（新しい順）
async function sightingsBox() {
  let docs = [];
  try {
    docs = (await getDocs(query(collection(db, 'sightings'), where('tagId', '==', tagId)))).docs;
  } catch (e) { console.error(e); }
  if (!docs.length) return el('div');
  docs.sort((a, b) => (b.data().at?.toMillis?.() || 0) - (a.data().at?.toMillis?.() || 0));
  const items = docs.map((d) => {
    const s = d.data();
    const del = el('button', { type: 'button', class: 'link' }, t('sightDel'));
    const li = el('li', {},
      el('b', {}, s.at?.toDate?.().toLocaleString() || ''),
      s.note ? el('p', {}, s.note) : null,
      el('div', { class: 'row' },
        el('a', { class: 'btn', href: `https://www.google.com/maps?q=${s.lat},${s.lng}`, target: '_blank', rel: 'noopener' }, `📍 ${t('locMap')}`),
        s.acc ? el('span', { class: 'small' }, t('sightAcc', { m: s.acc })) : null,
        del));
    del.addEventListener('click', async () => { await deleteDoc(d.ref).catch(() => {}); li.remove(); });
    return li;
  });
  return el('section', { class: 'card sightings' },
    el('h2', {}, `📍 ${t('sightH', { n: docs.length })}`),
    el('p', { class: 'small' }, t('sightHelp')),
    el('ul', {}, items));
}

start();
