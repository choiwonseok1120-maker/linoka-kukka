// 迷子札の登録：/register?t={タグ番号}
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import {
  db, el, $, param, requireLogin, accountBar, showMessage, normalizeCode,
} from '../app.js';

const main = $('#main');

async function start() {
  const user = await requireLogin(main, { title: '登録の前にログインしてください' });
  accountBar(user);

  const tagInput = el('input', { name: 'tag', required: true, autocapitalize: 'characters', value: param('t') || '' });
  const codeInput = el('input', { name: 'code', required: true, autocapitalize: 'characters', placeholder: 'XXXXX-XXXXX', autocomplete: 'off' });
  const msg = el('div');
  const submit = el('button', { type: 'submit', class: 'primary' }, '登録する');
  const form = el('form', { class: 'card' },
    el('h1', {}, '迷子札を登録する'),
    el('p', {}, '迷子札に同封されたカードの「タグ番号」と「登録コード」を入力してください。'),
    el('label', {}, 'タグ番号', tagInput),
    el('label', {}, '登録コード', codeInput),
    submit, msg);

  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const tagId = normalizeCode(tagInput.value);
    const code = normalizeCode(codeInput.value);
    submit.disabled = true;
    showMessage(msg, '');
    try {
      const owner = await getDoc(doc(db, 'owners', tagId)).catch(() => null);
      if (owner?.exists() && owner.data().uid === user.uid) {
        location.href = `/edit?t=${tagId}`;
        return;
      }
      const claim = await getDoc(doc(db, 'claims', code));
      if (!claim.exists() || claim.data().tagId !== tagId) {
        showMessage(msg, 'タグ番号または登録コードが違います。カードをもう一度ご確認ください。');
        submit.disabled = false;
        return;
      }
      await setDoc(doc(db, 'owners', tagId), { uid: user.uid, claimCode: code, claimedAt: serverTimestamp() });
      location.href = `/edit?t=${tagId}&new=1`;
    } catch (e) {
      console.error(e);
      showMessage(msg, e?.code === 'permission-denied'
        ? 'この迷子札はすでに別の方が登録しています。心当たりがない場合はお問い合わせください。'
        : '登録できませんでした。通信状況を確認して、もう一度お試しください。');
      submit.disabled = false;
    }
  });
  main.replaceChildren(form);
}

start();
