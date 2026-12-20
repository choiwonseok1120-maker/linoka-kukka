// 迷子札の登録：/register?t={タグ番号}
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import {
  db, el, $, param, requireLogin, accountBar, showMessage, normalizeCode, t,
} from '../app.js';
import { noTagBox } from '../lostreport.js';

const main = $('#main');

async function start() {
  const user = await requireLogin(main, { title: t('registerLogin') });
  accountBar(user);

  const tagInput = el('input', { name: 'tag', required: true, autocapitalize: 'characters', value: param('t') || '' });
  const codeInput = el('input', { name: 'code', required: true, autocapitalize: 'characters', placeholder: 'XXXXX-XXXXX', autocomplete: 'off', value: param('c') || '' });
  const msg = el('div');
  const submit = el('button', { type: 'submit', class: 'primary' }, t('registerBtn'));
  const form = el('form', { class: 'card' },
    el('h1', {}, t('registerH1')),
    el('p', {}, t('registerLead')),
    el('label', {}, t('tagNo'), tagInput),
    el('label', {}, t('claimCode'), codeInput),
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
        showMessage(msg, t('registerWrong'));
        submit.disabled = false;
        return;
      }
      await setDoc(doc(db, 'owners', tagId), { uid: user.uid, claimCode: code, claimedAt: serverTimestamp() });
      location.href = `/edit?t=${tagId}&new=1`;
    } catch (e) {
      console.error(e);
      showMessage(msg, e?.code === 'permission-denied'
        ? t('registerTaken')
        : t('registerFailed'));
      submit.disabled = false;
    }
  });
  // 이름표가 없는 보호자：잃어버린 아이를 찾기 위해 등록（/register?lost=1 이면 위에）
  const noTag = noTagBox(user);
  if (param('lost')) main.replaceChildren(noTag, form);
  else main.replaceChildren(form, noTag);
  // 登録カードの QR から来たとき（番号とコードが両方ある）は、そのまま登録する
  if (param('t') && param('c')) form.requestSubmit();
}

start();
