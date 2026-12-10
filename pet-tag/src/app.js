// 共通：ログイン・データベース・写真保存（ログインが必要な画面用）
import {
  getAuth, connectAuthEmulator, onAuthStateChanged, signInWithEmailAndPassword,
  createUserWithEmailAndPassword, sendPasswordResetEmail, GoogleAuthProvider,
  signInWithPopup, signOut,
} from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator } from 'firebase/firestore';
import { getStorage, connectStorageEmulator } from 'firebase/storage';
import { app, LOCAL, el, $, showMessage } from './core.js';

export * from './core.js';
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);

if (LOCAL) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
  connectStorageEmulator(storage, '127.0.0.1', 9199);
}

// ---------- ログイン ----------
export function currentUser() {
  return new Promise((resolve) => {
    const off = onAuthStateChanged(auth, (u) => { off(); resolve(u); });
  });
}

const AUTH_ERRORS = {
  'auth/invalid-email': 'メールアドレスの形式が正しくありません。',
  'auth/missing-password': 'パスワードを入力してください。',
  'auth/weak-password': 'パスワードは6文字以上にしてください。',
  'auth/email-already-in-use': 'このメールアドレスはすでに登録されています。「ログイン」を選んでください。',
  'auth/invalid-credential': 'メールアドレスまたはパスワードが違います。',
  'auth/wrong-password': 'メールアドレスまたはパスワードが違います。',
  'auth/user-not-found': 'このメールアドレスは登録されていません。「新規登録」を選んでください。',
  'auth/too-many-requests': '試行回数が多すぎます。しばらくしてからお試しください。',
  'auth/popup-closed-by-user': 'ログインがキャンセルされました。',
};
export const authError = (e) => AUTH_ERRORS[e?.code] || `エラーが発生しました（${e?.code || e?.message || e}）`;

// ログインフォームを描画し、ログインできたら resolve する
export function loginBox(container, { title = 'ログイン' } = {}) {
  return new Promise((resolve) => {
    const msg = el('div');
    const email = el('input', { type: 'email', name: 'email', autocomplete: 'email', required: true });
    const pass = el('input', { type: 'password', name: 'password', autocomplete: 'current-password', minlength: 6, required: true });
    let mode = 'login';
    const submit = el('button', { type: 'submit', class: 'primary' }, 'ログイン');
    const toggle = el('button', { type: 'button', class: 'link' }, 'はじめての方は新規登録');
    toggle.addEventListener('click', () => {
      mode = mode === 'login' ? 'signup' : 'login';
      submit.textContent = mode === 'login' ? 'ログイン' : '新規登録してログイン';
      toggle.textContent = mode === 'login' ? 'はじめての方は新規登録' : 'すでに登録済みの方はログイン';
      pass.setAttribute('autocomplete', mode === 'login' ? 'current-password' : 'new-password');
      showMessage(msg, '');
    });
    const reset = el('button', { type: 'button', class: 'link' }, 'パスワードを忘れた方');
    reset.addEventListener('click', async () => {
      if (!email.value) return showMessage(msg, 'メールアドレスを入力してから押してください。');
      try { await sendPasswordResetEmail(auth, email.value); showMessage(msg, '再設定のメールを送りました。', 'ok'); }
      catch (e) { showMessage(msg, authError(e)); }
    });
    const google = el('button', { type: 'button', class: 'google' }, 'Google でログイン');
    google.addEventListener('click', async () => {
      try { const r = await signInWithPopup(auth, new GoogleAuthProvider()); resolve(r.user); }
      catch (e) { showMessage(msg, authError(e)); }
    });
    const form = el('form', { class: 'card' },
      el('h2', {}, title),
      el('label', {}, 'メールアドレス', email),
      el('label', {}, 'パスワード（6文字以上）', pass),
      submit, msg,
      el('p', { class: 'row' }, toggle, reset),
      el('p', { class: 'or' }, 'または'),
      google);
    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      submit.disabled = true;
      try {
        const r = mode === 'login'
          ? await signInWithEmailAndPassword(auth, email.value, pass.value)
          : await createUserWithEmailAndPassword(auth, email.value, pass.value);
        resolve(r.user);
      } catch (e) { showMessage(msg, authError(e)); }
      submit.disabled = false;
    });
    container.replaceChildren(form);
  });
}

export async function requireLogin(container, opts) {
  return (await currentUser()) || loginBox(container, opts);
}

// 画面上部のログイン状態
export function accountBar(user) {
  const bar = $('#account');
  if (!bar) return;
  if (!user) { bar.replaceChildren(); return; }
  const out = el('button', { type: 'button', class: 'link' }, 'ログアウト');
  out.addEventListener('click', async () => { await signOut(auth); location.href = '/'; });
  bar.replaceChildren(el('a', { href: '/mypage' }, 'マイページ'), ' ', out);
}
