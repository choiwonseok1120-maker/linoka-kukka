// 管理画面：タグ番号と登録コードの発行、QR の書き出し、飼い主の確認
import {
  doc, getDoc, setDoc, writeBatch, serverTimestamp, collection, query, where, getDocs, deleteDoc,
} from 'firebase/firestore';
import qrcode from 'qrcode-generator';
import { zip } from '../zip.js';
import { quizAdmin } from '../quizadmin.js';
import {
  db, el, $, requireLogin, accountBar, showMessage, randomId, formatCode, normalizeCode, t,
} from '../app.js';

const main = $('#main');

// メダルの QR に入れる URL。すべて大文字にすると QR の「英数字モード」が使えて、
// 模様が粗く（小さく刻んでも読み取りやすく）なる。/T/ は /t/ と同じページ。
export function tagUrl(base, tagId) {
  const up = `${base}/T/${tagId}`.toUpperCase();
  return /^[0-9A-Z $%*+\-./:]+$/.test(up) ? up : `${base}/t/${tagId}`;
}

// 刻印用の QR（SVG・まわりに4マスの余白・誤り訂正 M）
function qrSvg(text) {
  const q = qrcode(0, 'M');
  q.addData(text, /^[0-9A-Z $%*+\-./:]+$/.test(text) ? 'Alphanumeric' : 'Byte');
  q.make();
  return q.createSvgTag({ cellSize: 10, margin: 40, scalable: true });
}

// 写真アプリで開ける PNG（スマホのギャラリーは SVG を開けない）。ドットはくっきり描く
function qrCanvas(text, px = 1200) {
  const q = qrcode(0, 'M');
  q.addData(text, /^[0-9A-Z $%*+\-./:]+$/.test(text) ? 'Alphanumeric' : 'Byte');
  q.make();
  const n = q.getModuleCount();
  const cell = Math.floor(px / (n + 8));
  const size = cell * (n + 8);
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, size, size);
  g.fillStyle = '#000';
  for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) g.fillRect((k + 4) * cell, (r + 4) * cell, cell, cell);
  return c;
}
const pngBlob = (text) => new Promise((ok) => qrCanvas(text).toBlob(ok, 'image/png'));
async function qrPng(text) { return new Uint8Array(await (await pngBlob(text)).arrayBuffer()); }

function saveBlob(name, blob) {
  const a = el('a', { href: URL.createObjectURL(blob), download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

// QR を画面に大きく出す（長押しで保存・PNG/SVG 保存・共有）
function showQr(tagId, url) {
  const img = el('img', { src: qrCanvas(url, 600).toDataURL('image/png'), alt: `QR ${tagId}` });
  const close = el('button', { type: 'button', class: 'qr-x', 'aria-label': t('close') }, '✕');
  const png = el('button', { type: 'button', class: 'primary' }, t('qrSavePng'));
  const svg = el('button', { type: 'button' }, t('qrSaveSvg'));
  const box = el('div', { class: 'qr-pop', role: 'dialog' },
    el('div', { class: 'qr-card' }, close, el('b', {}, tagId), img,
      el('p', { class: 'small' }, url), el('p', { class: 'small' }, t('qrHold')), png, svg));
  const done = () => box.remove();
  close.addEventListener('click', done);
  box.addEventListener('click', (e) => { if (e.target === box) done(); });
  png.addEventListener('click', async () => {
    const blob = await pngBlob(url);
    const file = new File([blob], `${tagId}.png`, { type: 'image/png' });
    if (/iPhone|iPad/.test(navigator.userAgent) && navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file] }); return; } catch (e) { if (e?.name === 'AbortError') return; }
    }
    saveBlob(`${tagId}.png`, blob);
  });
  svg.addEventListener('click', () => saveBlob(`${tagId}.svg`, new Blob([qrSvg(url)], { type: 'image/svg+xml' })));
  document.body.append(box);
}

function download(name, text, type) {
  const a = el('a', { href: URL.createObjectURL(new Blob([text], { type })), download: name });
  document.body.append(a);
  a.click();
  a.remove();
}

function csv(rows) {
  const esc = (v) => `"${String(v).replace(/"/g, '""')}"`;
  return `﻿${rows.map((r) => r.map(esc).join(',')).join('\r\n')}\r\n`;
}

// 登録用 URL（番号とコードが入っている。メダルの QR とは別。印刷はしない）
const regUrl = (base, tagId, code) => `${base}/register?t=${tagId}&c=${code}`;

// 印刷用シート（同封カード：QR は入れず、タグ番号・登録コード・手順だけ）
function printSheet(list) {
  const w = window.open('', '_blank');
  if (!w) return alert(t('popupBlocked'));
  w.document.write(`<!doctype html><meta charset="utf-8"><title>${t('printTitle')}</title>
<style>body{font-family:sans-serif;margin:10mm}.g{display:grid;grid-template-columns:repeat(4,1fr);gap:6mm}
.c{border:1px dashed #999;padding:4mm 3mm;text-align:center;font-size:10pt;break-inside:avoid}
.code{font-family:monospace;font-size:11pt;font-weight:bold}.how{font-size:7pt;color:#555;margin-top:2mm;line-height:1.4;text-align:left}</style><div class="g"></div>`);
  const g = w.document.querySelector('.g');
  for (const tag of list) {
    const c = w.document.createElement('div');
    c.className = 'c';
    for (const [label, val, cls] of [[t('tagNo'), tag.tagId, ''], [t('claimCode'), formatCode(tag.code), 'code']]) {
      const d = w.document.createElement('div');
      d.textContent = `${label}: ${val}`;
      if (cls) d.className = cls;
      c.append(d);
    }
    const how = w.document.createElement('div');
    how.className = 'how';
    how.innerText = 'メダルの QR を読み取り →「登録する」→ このコードを入力\n메달 QR 스캔 → 「등록하기」 → 이 코드 입력\nScan the medal QR → Register → enter this code';
    c.append(how);
    g.append(c);
  }
  w.document.close();
}

async function exportBatch(batchName, baseUrl) {
  const snap = await getDocs(query(collection(db, 'claims'), where('batch', '==', batchName)));
  return snap.docs.map((d) => ({ tagId: d.data().tagId, code: d.id, url: tagUrl(baseUrl, d.data().tagId), reg: regUrl(baseUrl, d.data().tagId, d.id) }))
    .sort((a, b) => a.tagId.localeCompare(b.tagId));
}

function exportButtons(list, batchName) {
  const csvBtn = el('button', { type: 'button' }, t('csvBtn', { n: list.length }));
  csvBtn.addEventListener('click', () => download(`tags-${batchName}.csv`,
    csv([[t('tagNo'), t('csvUrl'), t('claimCode')], ...list.map((x) => [x.tagId, x.url, formatCode(x.code)])]), 'text/csv'));
  const zipBtn = el('button', { type: 'button' }, t('zipBtn', { n: list.length }));
  zipBtn.addEventListener('click', async () => {
    zipBtn.disabled = true;
    const rows = csv([[t('tagNo'), t('csvUrl')], ...list.map((x) => [x.tagId, x.url])]);
    const pngs = [];
    for (const x of list) pngs.push({ name: `${x.tagId}.png`, data: await qrPng(x.url) });
    download(`qr-${batchName}.zip`, zip([
      { name: 'list.csv', data: rows },
      ...pngs,
      ...list.map((x) => ({ name: `svg/${x.tagId}.svg`, data: qrSvg(x.url) })),
    ]), 'application/zip');
    zipBtn.disabled = false;
  });
  const printBtn = el('button', { type: 'button' }, t('printBtn'));
  printBtn.addEventListener('click', () => printSheet(list));
  return el('div', { class: 'row' }, zipBtn, csvBtn, printBtn);
}

function generator() {
  const count = el('input', { type: 'number', min: 1, max: 500, value: 10, name: 'count' });
  const batchName = el('input', { name: 'batch', value: new Date().toISOString().slice(0, 10), maxlength: 40 });
  const baseUrl = el('input', { name: 'base', value: location.origin, type: 'url' });
  const out = el('div');
  const msg = el('div');
  const go = el('button', { type: 'submit', class: 'primary' }, t('genGo'));
  const form = el('form', { class: 'card' },
    el('h2', {}, t('genH')),
    el('p', { class: 'small' }, t('genHelp')),
    el('label', {}, t('genCount'), count),
    el('label', {}, t('genBatch'), batchName),
    el('label', {}, t('genBase'), baseUrl),
    go, msg, out);
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const n = Math.max(1, Math.min(500, Number(count.value) || 0));
    const name = batchName.value.trim() || 'batch';
    const base = baseUrl.value.replace(/\/+$/, '');
    go.disabled = true;
    showMessage(msg, t('genWorking', { n }), 'ok');
    try {
      const list = [];
      for (let i = 0; i < n; i++) {
        const tagId = randomId(8);
        const code = randomId(10);
        list.push({ tagId, code, url: tagUrl(base, tagId), reg: regUrl(base, tagId, code) });
      }
      for (let i = 0; i < list.length; i += 200) {
        const b = writeBatch(db);
        for (const x of list.slice(i, i + 200)) {
          b.set(doc(db, 'tags', x.tagId), { batch: name, createdAt: serverTimestamp() });
          b.set(doc(db, 'claims', x.code), { tagId: x.tagId, batch: name, createdAt: serverTimestamp() });
        }
        await b.commit();
      }
      showMessage(msg, t('genDone', { n }), 'ok');
      out.replaceChildren(exportButtons(list, name));
    } catch (e) {
      console.error(e);
      showMessage(msg, t('genFailed'));
    }
    go.disabled = false;
  });
  return form;
}

// 登録コード：ふだんは隠し、クリック（またはマウスを乗せる）と表示
function codeReveal(code) {
  const b = el('button', { type: 'button', class: 'code-reveal' }, t('showCode'));
  b.addEventListener('click', () => { b.textContent = formatCode(code); b.classList.add('shown'); });
  b.addEventListener('mouseenter', () => { b.textContent = formatCode(code); });
  b.addEventListener('mouseleave', () => { if (!b.classList.contains('shown')) b.textContent = t('showCode'); });
  return b;
}

// 発行の履歴：まとまりごとの数・発行日・登録済みの数、開くとタグの一覧と書き出し
// 登録の解除（初期化）：写真・プロフィール・発見位置・飼い主を消して、同じコードで登録し直せるようにする
async function releaseTag(id) {
  const p = await getDoc(doc(db, 'profiles', id)).catch(() => null);
  for (const ph of (p?.exists() && p.data().photos) || []) await deleteDoc(doc(db, 'photos', ph)).catch(() => {});
  const seen = await getDocs(query(collection(db, 'sightings'), where('tagId', '==', id))).catch(() => null);
  for (const d of seen?.docs || []) await deleteDoc(d.ref).catch(() => {});
  await deleteDoc(doc(db, 'profiles', id));
  await deleteDoc(doc(db, 'owners', id));
}

function history() {
  const out = el('div');
  const reload = el('button', { type: 'button' }, t('histLoad'));
  const card = el('section', { class: 'card' }, el('h2', {}, t('histH')), reload, out);
  async function load() {
    reload.disabled = true;
    out.replaceChildren(el('p', { class: 'small' }, t('loading')));
    try {
      const [tagSnap, ownerSnap] = await Promise.all([getDocs(collection(db, 'tags')), getDocs(collection(db, 'owners'))]);
      const owned = new Set(ownerSnap.docs.map((d) => d.id));
      const batches = new Map();
      for (const d of tagSnap.docs) {
        const name = d.data().batch || '-';
        const at = d.data().createdAt?.toDate?.();
        const b = batches.get(name) || { name, tags: [], first: at };
        b.tags.push({ tagId: d.id, owned: owned.has(d.id) });
        if (at && (!b.first || at < b.first)) b.first = at;
        batches.set(name, b);
      }
      const list = [...batches.values()].sort((a, b) => (b.first || 0) - (a.first || 0));
      if (!list.length) { out.replaceChildren(el('p', {}, t('histEmpty'))); return; }
      const total = tagSnap.size;
      const reg = list.reduce((n, b) => n + b.tags.filter((x) => x.owned).length, 0);
      out.replaceChildren(
        el('p', { class: 'small' }, t('histTotal', { n: total, r: reg })),
        ...list.map((b) => {
          const detail = el('div');
          const sum = el('summary', {},
            el('b', {}, b.name), ' ',
            el('span', { class: 'small' }, `${b.first ? b.first.toLocaleDateString() : ''} · ${t('histCount', { n: b.tags.length, r: b.tags.filter((x) => x.owned).length })}`));
          const box = el('details', { class: 'batch' }, sum, detail);
          box.addEventListener('toggle', async () => {
            if (!box.open || detail.childElementCount) return;
            detail.append(el('p', { class: 'small' }, t('loading')));
            const exp = await exportBatch(b.name, location.origin);
            const codes = new Map(exp.map((x) => [x.tagId, x.code]));
            const urls = new Map(exp.map((x) => [x.tagId, x.url]));
            const qrBtn = (id) => {
              const btn = el('button', { type: 'button', class: 'code-reveal qr-btn' }, t('showQr'));
              btn.addEventListener('click', () => showQr(id, urls.get(id) || tagUrl(location.origin, id)));
              return btn;
            };
            const resetBtn = (x) => {
              const btn = el('button', { type: 'button', class: 'reset-btn' }, t('resetBtn'));
              btn.addEventListener('click', async () => {
                if (!confirm(`${x.tagId}\n${t('releaseConfirm')}`)) return;
                btn.disabled = true;
                try {
                  await releaseTag(x.tagId);
                  x.owned = false;
                  const pill = btn.parentElement.querySelector('.pill');
                  pill.className = 'pill'; pill.textContent = t('unclaimed');
                  btn.replaceWith(el('span', { class: 'small' }, t('released')));
                } catch (e) { console.error(e); btn.disabled = false; alert(`${t('saveFailed')} (${e?.code || e})`); }
              });
              return btn;
            };
            const rows = b.tags.sort((x, y) => x.tagId.localeCompare(y.tagId)).map((x) => el('li', {},
              el('a', { href: `/t/${x.tagId}`, target: '_blank' }, x.tagId), ' ',
              el('span', { class: x.owned ? 'pill on' : 'pill' }, x.owned ? t('histOwned') : t('unclaimed')), ' ',
              codes.get(x.tagId) ? codeReveal(codes.get(x.tagId)) : null, ' ', qrBtn(x.tagId), ' ',
              x.owned ? resetBtn(x) : null));
            detail.replaceChildren(exportButtons(exp, b.name), el('ul', { class: 'tag-rows' }, rows));
          });
          return box;
        }));
    } catch (e) {
      console.error(e);
      out.replaceChildren(el('p', { class: 'msg error' }, t('loadFailed')));
    }
    reload.disabled = false;
  }
  reload.addEventListener('click', load);
  load();
  return card;
}

function lookup() {
  const tag = el('input', { name: 'tag', autocapitalize: 'characters' });
  const out = el('div');
  const form = el('form', { class: 'card' },
    el('h2', {}, t('lookupH')),
    el('label', {}, t('tagNo'), tag),
    el('button', { type: 'submit' }, t('lookupGo')), out);
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const id = normalizeCode(tag.value);
    const [tg, o, p] = await Promise.all(['tags', 'owners', 'profiles'].map((c) => getDoc(doc(db, c, id))));
    const claim = (await getDocs(query(collection(db, 'claims'), where('tagId', '==', id)))).docs[0];
    if (!tg.exists()) { out.replaceChildren(el('p', {}, t('notIssued'))); return; }
    const release = el('button', { type: 'button', class: 'danger' }, t('release'));
    release.addEventListener('click', async () => {
      if (!confirm(t('releaseConfirm'))) return;
      await releaseTag(id);
      out.replaceChildren(el('p', { class: 'msg ok' }, t('released')));
    });
    out.replaceChildren(el('dl', { class: 'info' },
      el('dt', {}, t('batchLabel')), el('dd', {}, tg.data().batch || ''),
      el('dt', {}, t('status')), el('dd', {}, o.exists() ? t('claimedBy', { uid: o.data().uid }) : t('unclaimed')),
      el('dt', {}, t('claimCode')), el('dd', {}, claim ? codeReveal(claim.id) : '—'),
      el('dt', {}, t('petName')), el('dd', {}, p.exists() ? p.data().name : '—')),
    el('p', {}, el('a', { href: `/t/${id}`, target: '_blank' }, t('openPublic'))),
    o.exists() ? release : null);
  });
  return form;
}

async function start() {
  const user = await requireLogin(main, { title: t('adminLogin') });
  accountBar(user);
  const me = await getDoc(doc(db, 'admins', user.uid));
  if (!me.exists()) {
    const boot = await getDoc(doc(db, 'config', 'bootstrap'));
    if (boot.exists()) {
      main.replaceChildren(el('div', { class: 'card' }, el('h1', {}, t('notAdmin')),
        el('p', {}, t('notAdminText')), el('p', { class: 'small' }, t('yourUid', { uid: user.uid }))));
      return;
    }
    const btn = el('button', { type: 'button', class: 'primary' }, t('bootstrapBtn'));
    btn.addEventListener('click', async () => {
      const b = writeBatch(db);
      b.set(doc(db, 'admins', user.uid), { email: user.email || '', createdAt: serverTimestamp() });
      b.set(doc(db, 'config', 'bootstrap'), { by: user.uid, at: serverTimestamp() });
      await b.commit();
      location.reload();
    });
    main.replaceChildren(el('div', { class: 'card' }, el('h1', {}, t('bootstrapH')),
      el('p', {}, t('bootstrapText')), btn));
    return;
  }
  main.replaceChildren(el('h1', {}, t('adminH1')), generator(), history(), lookup(), quizAdmin(db), pushSetting(), mapsSetting(), addAdmin());
}

// プッシュ通知の公開鍵（Firebase コンソール → プロジェクトの設定 → Cloud Messaging → ウェブプッシュ証明書）
function pushSetting() {
  const key = el('input', { name: 'vapid', autocomplete: 'off', placeholder: 'B...' });
  const msg = el('div');
  getDoc(doc(db, 'config', 'push')).then((s) => { key.value = s.data()?.vapidKey || ''; }).catch(() => {});
  const form = el('form', { class: 'card' },
    el('h2', {}, `🔔 ${t('pushSetH')}`),
    el('p', { class: 'small' }, t('pushSetHelp')),
    el('label', {}, t('pushSetKey'), key), el('button', { type: 'submit' }, t('save')), msg);
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    try { await setDoc(doc(db, 'config', 'push'), { vapidKey: key.value.trim() }); showMessage(msg, t('saved'), 'ok'); }
    catch (e) { showMessage(msg, `${t('saveFailed')} (${e?.code || e})`); }
  });
  return form;
}

// Google マップの鍵（Google Cloud → Maps JavaScript API・Geocoding API → 認証情報 → API キー。ウェブサイト制限を mung-cat.web.app に）
function mapsSetting() {
  const key = el('input', { name: 'mapsKey', autocomplete: 'off', placeholder: 'AIza...' });
  const msg = el('div');
  getDoc(doc(db, 'config', 'maps')).then((s) => { key.value = s.data()?.key || ''; }).catch(() => {});
  const form = el('form', { class: 'card' },
    el('h2', {}, `🗺 ${t('mapsSetH')}`),
    el('p', { class: 'small' }, t('mapsSetHelp')),
    el('label', {}, t('mapsSetKey'), key), el('button', { type: 'submit' }, t('save')), msg);
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    try { await setDoc(doc(db, 'config', 'maps'), { key: key.value.trim() }); showMessage(msg, t('saved'), 'ok'); }
    catch (e) { showMessage(msg, `${t('saveFailed')} (${e?.code || e})`); }
  });
  return form;
}

function addAdmin() {
  const uid = el('input', { name: 'uid' });
  const msg = el('div');
  const form = el('form', { class: 'card' },
    el('h2', {}, t('addAdminH')),
    el('p', { class: 'small' }, t('addAdminHelp')),
    el('label', {}, t('uid'), uid), el('button', { type: 'submit' }, t('add')), msg);
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const b = writeBatch(db);
    b.set(doc(db, 'admins', uid.value.trim()), { createdAt: serverTimestamp() });
    try { await b.commit(); showMessage(msg, t('added'), 'ok'); } catch { showMessage(msg, t('addFailed')); }
  });
  return form;
}

start();
