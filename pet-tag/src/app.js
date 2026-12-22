// 共通：ログイン・データベース・写真保存（ログインが必要な画面用）
import {
  initializeAuth, indexedDBLocalPersistence, browserLocalPersistence, browserSessionPersistence, browserPopupRedirectResolver, connectAuthEmulator, onAuthStateChanged, signInWithEmailAndPassword,
  createUserWithEmailAndPassword, sendPasswordResetEmail, GoogleAuthProvider,
  signInWithPopup, signOut,
} from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator, doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { app, LOCAL, el, $, showMessage, t, has, lang } from './core.js';

export * from './core.js';
// getAuth() 는 페이지마다 구글 로그인용 스크립트（apis.google.com）를 미리 불러와 느려진다.
// 로그인 상태만 확인하도록 만들고, 구글 로그인 창은 버튼을 눌렀을 때만 준비한다
export const auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence, browserSessionPersistence] });
export const db = getFirestore(app);
auth.languageCode = lang; // パスワード再設定メールなどの言語

if (LOCAL) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  // 미아 목록（lostlist.js）이 먼저 연결해 두었을 수 있다
  try { connectFirestoreEmulator(db, '127.0.0.1', 8080); } catch { /* 이미 연결됨 */ }
}

// 会員数を数えるため、ログインした人の「来た日」を1日1回だけ記録する（日付だけ・個人情報なし）
onAuthStateChanged(auth, async (u) => {
  if (!u) return;
  const day = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
  const key = `seen:${u.uid}`;
  try { if (localStorage.getItem(key) === day) return; } catch { /* 저장 못 하면 매번 확인 */ }
  try {
    const ref = doc(db, 'users', u.uid);
    const old = await getDoc(ref).catch(() => null);
    await setDoc(ref, { day, at: serverTimestamp(), first: old?.exists() ? old.data().first : serverTimestamp() });
    localStorage.setItem(key, day);
  } catch { /* 기록 실패는 무시（다음에 다시） */ }
});

// ---------- ログイン ----------
export function currentUser() {
  return new Promise((resolve) => {
    const off = onAuthStateChanged(auth, (u) => { off(); resolve(u); });
  });
}

export const authError = (e) => (has(e?.code) ? t(e.code) : t('authUnknown', { code: e?.code || e?.message || e }));

// ログインフォームを描画し、ログインできたら resolve する
export function loginBox(container, { title = t('login') } = {}) {
  return new Promise((resolve) => {
    const msg = el('div');
    const email = el('input', { type: 'email', name: 'email', autocomplete: 'email', required: true });
    const pass = el('input', { type: 'password', name: 'password', autocomplete: 'current-password', minlength: 6, required: true });
    let mode = 'login';
    const submit = el('button', { type: 'submit', class: 'primary' }, t('login'));
    const toggle = el('button', { type: 'button', class: 'link' }, t('toSignup'));
    toggle.addEventListener('click', () => {
      mode = mode === 'login' ? 'signup' : 'login';
      submit.textContent = mode === 'login' ? t('login') : t('signupLogin');
      toggle.textContent = mode === 'login' ? t('toSignup') : t('toLogin');
      pass.setAttribute('autocomplete', mode === 'login' ? 'current-password' : 'new-password');
      showMessage(msg, '');
    });
    const reset = el('button', { type: 'button', class: 'link' }, t('forgot'));
    reset.addEventListener('click', async () => {
      if (!email.value) return showMessage(msg, t('forgotNeedEmail'));
      try { await sendPasswordResetEmail(auth, email.value); showMessage(msg, t('resetSent'), 'ok'); }
      catch (e) { showMessage(msg, authError(e)); }
    });
    const google = el('button', { type: 'button', class: 'google' }, t('google'));
    google.addEventListener('click', async () => {
      try { const r = await signInWithPopup(auth, new GoogleAuthProvider(), browserPopupRedirectResolver); resolve(r.user); }
      catch (e) { showMessage(msg, authError(e)); }
    });
    const form = el('form', { class: 'card' },
      el('h2', {}, title),
      el('label', {}, t('email'), email),
      el('label', {}, t('password'), pass),
      submit, msg,
      el('p', { class: 'row' }, toggle, reset),
      el('p', { class: 'or' }, t('or')),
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
  const out = el('button', { type: 'button', class: 'link' }, t('logout'));
  out.addEventListener('click', async () => { await signOut(auth); location.href = '/'; });
  // マイページは下のタブにあるので、上はログアウトだけ（管理画面にはタブがないのでマイページも出す）
  bar.replaceChildren(...(document.querySelector('.tabbar') ? [] : [el('a', { href: '/mypage' }, t('mypage'))]), out);
}
