// 管理画面：クイズの問題を見る・直す・追加する（問題・選択肢・解説は 日本語/한국어/English）
import {
  doc, getDoc, setDoc, collection, query, orderBy, startAt, limit, getDocs, documentId,
  runTransaction, serverTimestamp, Bytes,
} from 'firebase/firestore';
import { el, t, showMessage, photoSrc } from './core.js';
import { L, qid } from './quizdb.js';

const LANGS = ['ja', 'ko', 'en'];
const LV = { 1: '⭐', 2: '⭐⭐', 3: '🔥' };

async function shrink(file) {
  const img = await createImageBitmap(file, { imageOrientation: 'from-image' });
  for (const side of [900, 700, 500]) {
    const s = Math.min(1, side / Math.max(img.width, img.height));
    const c = Object.assign(document.createElement('canvas'), { width: Math.round(img.width * s), height: Math.round(img.height * s) });
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    for (const q of [0.8, 0.65]) {
      const b = await new Promise((r) => c.toBlob(r, 'image/jpeg', q));
      if (b.size <= 250 * 1024) return b;
    }
  }
  throw new Error('too large');
}

const tri = (v = {}, tag = 'input') => LANGS.map((k) => el('label', { class: 'qa-l' }, el('span', {}, k.toUpperCase()),
  el(tag, { 'data-lang': k, ...(tag === 'input' ? {} : { rows: 2 }) })))
  .map((lb) => { lb.lastChild.value = v[k(lb)] || ''; return lb; });
function k(lb) { return lb.lastChild.dataset.lang; }
const read = (labels) => Object.fromEntries(labels.map((lb) => [k(lb), lb.lastChild.value.trim()]).filter(([, v]) => v));

export function quizAdmin(db) {
  const box = el('section', { class: 'card quiz-admin' });
  const list = el('div', { class: 'qa-list' });
  const msg = el('div');
  const info = el('p', { class: 'small' });
  const pages = el('nav', { class: 'qa-pages', 'aria-label': 'pages' });
  const add = el('button', { type: 'button', class: 'primary' }, `＋ ${t('qaAdd')}`);
  const PER = 20; // 한 페이지 20문제
  let page = 1;
  let count = 0;

  const load = async () => {
    count = (await getDoc(doc(db, 'config', 'quiz')))?.data()?.count || 0;
    const st = (await getDoc(doc(db, 'stats', 'quiz')).catch(() => null))?.data();
    info.textContent = t('qaCount', { n: count }) + (st?.n ? ` / ${t('qaStats', { u: st.users || 0, p: Math.round((100 * (st.ok || 0)) / st.n) })}` : '');
    drawPages();
    const snap = await getDocs(query(collection(db, 'quiz'), orderBy(documentId()), startAt(qid((page - 1) * PER + 1)), limit(PER)));
    list.replaceChildren(...snap.docs.map((d) => {
      const q = d.data();
      const row = el('button', { type: 'button', class: `qa-row${q.on === false ? ' off' : ''}` },
        el('span', { class: 'qa-no' }, d.id.replace(/^q0*/, '')), el('span', {}, LV[q.lv] || ''), el('span', {}, q.img || q.art ? '🖼' : q.emoji || ''),
        el('span', { class: 'qa-text' }, L(q.q)));
      row.addEventListener('click', () => edit(d.id, q));
      return row;
    }));
  };
  // 〈 이전 · 1 2 3 … 10 · 다음 〉. 지금 페이지는 진하게
  function drawPages() {
    const last = Math.max(1, Math.ceil(count / PER));
    page = Math.min(page, last);
    // 페이지 번호는 넓은 화면 10개, 휴대폰 5개씩（네이버 카페처럼）
    const GROUP = matchMedia('(min-width: 480px)').matches ? 10 : 5;
    const g0 = Math.floor((page - 1) / GROUP) * GROUP + 1;
    const btn = (label, n, cls = '') => {
      const b = el('button', { type: 'button', class: `qa-pg ${cls}`.trim() }, label);
      if (n === page && !cls) { b.setAttribute('aria-current', 'page'); b.disabled = true; }
      b.addEventListener('click', () => goto(n));
      return b;
    };
    const nums = [];
    for (let n = g0; n <= Math.min(last, g0 + GROUP - 1); n += 1) nums.push(btn(String(n), n));
    pages.replaceChildren(
      g0 > 1 ? btn(`‹ ${t('qaPrevPages')}`, g0 - 1, 'qa-pg-step') : '',
      ...nums,
      g0 + GROUP <= last ? btn(`${t('qaNextPages')} ›`, g0 + GROUP, 'qa-pg-step') : '',
      el('span', { class: 'qa-pg-info' }, t('qaPageOf', { n: page, m: last })));
  }
  const goto = (n) => { page = Math.max(1, n); load().catch((e) => showMessage(msg, String(e?.code || e))); };
  add.addEventListener('click', () => edit(null, { lv: 1, o: [{}, {}, {}], a: [0] }));

  // 1問の編集フォーム
  function edit(id, q) {
    const fm = el('form', { class: 'qa-edit' });
    const lv = el('select', {}, [1, 2, 3].map((v) => el('option', { value: v }, `${LV[v]} ${t(`qaLv${v}`)}`)));
    lv.value = q.lv || 1;
    const emoji = el('input', { maxlength: 20, value: q.emoji || '' });
    const on = el('input', { type: 'checkbox' });
    on.checked = q.on !== false;
    let img = q.img || '';
    const imgPrev = el('img', { class: 'qa-img', alt: '' });
    const showImg = async () => { imgPrev.src = img ? photoSrc(await getDoc(doc(db, 'quizImages', img)).catch(() => null)) : ''; imgPrev.hidden = !img; };
    showImg();
    const file = el('input', { type: 'file', accept: 'image/*' });
    const rmImg = el('button', { type: 'button' }, t('qaImgDel'));
    rmImg.addEventListener('click', () => { img = ''; showImg(); });
    file.addEventListener('change', async () => {
      if (!file.files[0]) return;
      try {
        const blob = await shrink(file.files[0]);
        const iid = `i${Date.now().toString(36)}`;
        await setDoc(doc(db, 'quizImages', iid), { jpeg: Bytes.fromUint8Array(new Uint8Array(await blob.arrayBuffer())), createdAt: serverTimestamp() });
        img = iid; showImg();
      } catch (e) { showMessage(fmMsg, `${t('saveFailed')} (${e?.code || e?.message || e})`); }
    });
    const qq = tri(q.q, 'textarea');
    const ww = tri(q.w, 'textarea');
    const opts = el('div', { class: 'qa-opts' });
    const optRow = (o = {}, right = false) => {
      const ok = el('input', { type: 'checkbox', 'aria-label': t('qaRight') });
      ok.checked = right;
      const del = el('button', { type: 'button', class: 'link' }, '✕');
      const row = el('div', { class: 'qa-opt' }, el('label', { class: 'check' }, ok, t('qaRight')), ...tri(o), del);
      del.addEventListener('click', () => { if (opts.children.length > 2) row.remove(); });
      return row;
    };
    (q.o || []).forEach((o, i) => opts.append(optRow(o, (q.a || []).includes(i))));
    const addOpt = el('button', { type: 'button' }, `＋ ${t('qaOpt')}`);
    addOpt.addEventListener('click', () => { if (opts.children.length < 6) opts.append(optRow()); });
    const fmMsg = el('div');
    const save = el('button', { type: 'submit', class: 'primary' }, t('save'));
    const cancel = el('button', { type: 'button' }, t('qaClose'));
    cancel.addEventListener('click', () => fm.remove());
    fm.append(
      el('h3', {}, id ? `No.${id.replace(/^q0*/, '')}` : t('qaAdd')),
      el('div', { class: 'row' }, el('label', {}, t('qaLv'), lv), el('label', {}, t('qaEmoji'), emoji),
        el('label', { class: 'check' }, on, t('qaOn'))),
      el('label', {}, t('qaImg'), file), imgPrev, rmImg,
      el('fieldset', {}, el('legend', {}, t('qaQ')), ...qq),
      el('fieldset', {}, el('legend', {}, t('qaOpts')), el('p', { class: 'small' }, t('qaOptsHelp')), opts, addOpt),
      el('fieldset', {}, el('legend', {}, t('qaW')), ...ww),
      save, cancel, fmMsg);
    fm.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const rows = [...opts.children];
      const o = rows.map((r) => read([...r.querySelectorAll('.qa-l')]));
      const a = rows.map((r, i) => (r.querySelector('input[type=checkbox]').checked ? i : -1)).filter((i) => i >= 0);
      const data = { lv: +lv.value, q: read(qq), o, a, w: read(ww), on: on.checked, updatedAt: serverTimestamp() };
      if (emoji.value.trim()) data.emoji = emoji.value.trim();
      if (img) data.img = img;
      if (q.art && !img) data.art = q.art; // 用意された挿絵はそのまま残す（写真を載せたら写真が優先）
      if (!Object.keys(data.q).length || o.some((x) => !Object.keys(x).length)) return showMessage(fmMsg, t('qaNeedText'));
      if (!a.length || a.length >= o.length) return showMessage(fmMsg, t('qaNeedRight'));
      save.disabled = true;
      try {
        if (id) {
          await setDoc(doc(db, 'quiz', id), data);
        } else {
          id = await runTransaction(db, async (tx) => {
            const c = await tx.get(doc(db, 'config', 'quiz'));
            const n = (c.data()?.count || 0) + 1;
            tx.set(doc(db, 'config', 'quiz'), { ...(c.data() || {}), count: n });
            tx.set(doc(db, 'quiz', qid(n)), data);
            return qid(n);
          });
        }
        showMessage(fmMsg, t('saved'), 'ok');
        await load();
      } catch (e) { showMessage(fmMsg, `${t('saveFailed')} (${e?.code || e})`); }
      save.disabled = false;
    });
    box.querySelector('.qa-edit')?.remove();
    list.after(fm);
    fm.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  box.append(el('h2', {}, `🧠 ${t('qaH')}`), el('p', { class: 'small' }, t('qaHelp')), info,
    el('div', { class: 'row' }, add), list, pages, msg);
  load().catch((e) => showMessage(msg, String(e?.code || e)));
  return box;
}
