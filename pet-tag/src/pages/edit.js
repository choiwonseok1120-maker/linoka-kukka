// プロフィールの編集：/edit?t={タグ番号}
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { ref, uploadBytes, deleteObject } from 'firebase/storage';
import {
  db, storage, el, $, param, requireLogin, accountBar, showMessage, photoUrl, randomId, normalizeCode,
} from '../app.js';

const MAX_PHOTOS = 5;
const main = $('#main');
const tagId = normalizeCode(param('t'));

// 写真を縮小して JPEG にする（長い辺 1280px）
async function shrink(file) {
  const img = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const scale = Math.min(1, 1280 / Math.max(img.width, img.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
  for (const q of [0.82, 0.7, 0.55]) {
    const blob = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', q));
    if (blob.size < 600 * 1024) return blob;
  }
  return new Promise((r) => canvas.toBlob(r, 'image/jpeg', 0.45));
}

const FIELDS = [
  ['name', 'なまえ（必須）', 40, 'input'],
  ['species', '種類（犬・猫など）', 20, 'input'],
  ['breed', '品種', 60, 'input'],
  ['sex', '性別', 20, 'input'],
  ['birthday', '誕生日', 40, 'input'],
  ['area', '住んでいるところ（例：東京都世田谷区）', 80, 'input'],
  ['ownerName', '飼い主のお名前', 60, 'input'],
  ['likes', '好きなもの', 300, 'textarea'],
  ['personality', '性格', 300, 'textarea'],
  ['medical', '持病・アレルギー', 300, 'textarea'],
  ['vet', 'かかりつけの動物病院', 200, 'input'],
  ['microchip', 'マイクロチップ番号', 30, 'input'],
  ['letter', '見つけてくださった方への手紙', 2000, 'textarea'],
];
const CONTACT = [
  ['phone', '電話番号', 30, 'tel'],
  ['line', 'LINE ID または友だち追加 URL', 200, 'text'],
  ['email', 'メールアドレス', 120, 'email'],
];

async function start() {
  const user = await requireLogin(main, { title: '編集するにはログインしてください' });
  accountBar(user);
  if (!tagId) { main.replaceChildren(el('p', {}, 'タグ番号がありません。マイページから選んでください。')); return; }

  const owner = await getDoc(doc(db, 'owners', tagId)).catch(() => null);
  if (!owner?.exists() || owner.data().uid !== user.uid) {
    main.replaceChildren(el('div', { class: 'card' },
      el('h1', {}, 'この迷子札を編集する権限がありません'),
      el('p', {}, 'まだ登録していない場合は、登録コードで登録してください。'),
      el('a', { class: 'btn primary', href: `/register?t=${tagId}` }, '登録する')));
    return;
  }

  const snap = await getDoc(doc(db, 'profiles', tagId));
  const p = snap.exists() ? snap.data() : { photos: [] };

  const inputs = {};
  const field = ([k, label, max, kind]) => {
    const attrs = { name: k, maxlength: max };
    const input = kind === 'textarea' ? el('textarea', attrs) : el('input', { ...attrs, type: kind === 'input' ? 'text' : kind });
    input.value = p[k] || '';
    if (k === 'name') input.required = true;
    inputs[k] = input;
    return el('label', {}, label, input);
  };

  // 写真
  let photos = (p.photos || []).map((path) => ({ path }));
  const removed = [];
  const grid = el('div', { class: 'photo-grid' });
  const fileInput = el('input', { type: 'file', accept: 'image/*', multiple: true, class: 'hidden' });
  const addBtn = el('button', { type: 'button' }, '写真を追加');
  addBtn.addEventListener('click', () => fileInput.click());
  const photoMsg = el('div');
  function drawPhotos() {
    grid.replaceChildren(...photos.map((ph, i) => {
      const src = ph.blob ? URL.createObjectURL(ph.blob) : photoUrl(ph.path);
      const del = el('button', { type: 'button', class: 'del', 'aria-label': `写真${i + 1}を削除` }, '×');
      del.addEventListener('click', () => { if (ph.path) removed.push(ph.path); photos.splice(i, 1); drawPhotos(); });
      const first = i > 0 ? el('button', { type: 'button', class: 'first' }, '先頭へ') : null;
      first?.addEventListener('click', () => { photos.unshift(...photos.splice(i, 1)); drawPhotos(); });
      return el('figure', {}, el('img', { src, alt: `写真${i + 1}` }), del, first);
    }));
    addBtn.disabled = photos.length >= MAX_PHOTOS;
    addBtn.textContent = `写真を追加（${photos.length}/${MAX_PHOTOS}）`;
  }
  fileInput.addEventListener('change', async () => {
    const files = [...fileInput.files].slice(0, MAX_PHOTOS - photos.length);
    showMessage(photoMsg, '写真を準備しています…', 'ok');
    for (const f of files) {
      try { photos.push({ blob: await shrink(f) }); }
      catch { showMessage(photoMsg, `「${f.name}」は読み込めませんでした。`); }
    }
    if (photoMsg.textContent.startsWith('写真を準備')) showMessage(photoMsg, '');
    fileInput.value = '';
    drawPhotos();
  });
  drawPhotos();

  const lost = el('input', { type: 'checkbox', name: 'lost' });
  lost.checked = !!p.lost;
  const lostMessage = el('textarea', { name: 'lostMessage', maxlength: 500, placeholder: '例：12月10日 夕方に〇〇公園付近ではぐれました。' });
  lostMessage.value = p.lostMessage || '';

  const msg = el('div');
  const save = el('button', { type: 'submit', class: 'primary' }, '保存する');
  const form = el('form', { class: 'card' },
    el('h1', {}, '迷子札の内容を編集'),
    param('new') ? el('p', { class: 'msg ok' }, '登録が完了しました。内容を入力して保存してください。') : null,
    el('p', { class: 'small' }, `タグ番号：${tagId}　・　`, el('a', { href: `/t/${tagId}`, target: '_blank' }, '公開ページを見る')),
    el('p', { class: 'notice' }, 'ここに入力した内容と写真は、QR コードを読み取った人に公開されます。'),
    el('fieldset', { class: 'lost-box' },
      el('legend', {}, '迷子モード'),
      el('label', { class: 'check' }, lost, '迷子になっている（公開ページの一番上に大きく表示します）'),
      el('label', {}, '迷子になった状況', lostMessage)),
    el('h2', {}, `写真（最大${MAX_PHOTOS}枚・1枚目が一番上に表示されます）`),
    grid, addBtn, fileInput, photoMsg,
    el('h2', {}, 'プロフィール'),
    FIELDS.map(field),
    el('h2', {}, '連絡先（入力したものだけ公開されます）'),
    CONTACT.map(field),
    save, msg);

  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    save.disabled = true;
    showMessage(msg, '保存しています…', 'ok');
    try {
      const paths = [];
      for (const ph of photos) {
        if (ph.path) { paths.push(ph.path); continue; }
        const path = `pets/${tagId}/${randomId(12)}.jpg`;
        await uploadBytes(ref(storage, path), ph.blob, { contentType: 'image/jpeg', cacheControl: 'public, max-age=86400' });
        ph.path = path;
        delete ph.blob;
        paths.push(path);
      }
      const data = { photos: paths, lost: lost.checked, updatedAt: serverTimestamp() };
      for (const k of Object.keys(inputs)) {
        const v = inputs[k].value.trim();
        if (v) data[k] = v;
      }
      if (lostMessage.value.trim()) data.lostMessage = lostMessage.value.trim();
      await setDoc(doc(db, 'profiles', tagId), data);
      for (const path of removed.splice(0)) await deleteObject(ref(storage, path)).catch(() => {});
      showMessage(msg, '保存しました。', 'ok');
      drawPhotos();
    } catch (e) {
      console.error(e);
      showMessage(msg, '保存できませんでした。入力内容と通信状況を確認してください。');
    }
    save.disabled = false;
  });
  main.replaceChildren(form);
}

start();
