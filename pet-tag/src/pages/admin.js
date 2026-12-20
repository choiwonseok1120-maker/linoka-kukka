// 管理画面：タグ番号と登録コードの発行、QR の書き出し、飼い主の確認
import {
  doc, getDoc, setDoc, writeBatch, serverTimestamp, collection, query, where, getDocs, deleteDoc,
  getCount, orderBy, limit, documentId, increment,
} from 'firebase/firestore';
import qrcode from 'qrcode-generator';
import { zip } from '../zip.js';
import { quizAdmin } from '../quizadmin.js';
import { placeAdmin } from '../placeadmin.js';
import { serviceCards, faq, todo, pushHelp, roadmap } from '../adminguide.js';
import { gaStats } from '../gastats.js';
import {
  db, el, $, requireLogin, accountBar, showMessage, randomId, formatCode, normalizeCode, t,
} from '../app.js';
import { sendEmailVerification } from 'firebase/auth';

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
  meUid = user.uid;
  const me = await getDoc(doc(db, 'admins', user.uid));
  if (!me.exists() && await acceptInvite(user).catch(() => false)) return;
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
  // 테스트 포인트 목록에 ID 대신 이메일・이름이 보이도록, 들어올 때 내 이메일・이름을 적어 둔다
  const mine = me.data() || {};
  const name = (user.displayName || '').slice(0, 60);
  if ((user.email && mine.email !== user.email) || (name && mine.name !== name)) {
    setDoc(doc(db, 'admins', user.uid), { ...(user.email ? { email: user.email } : {}), ...(name ? { name } : {}) }, { merge: true }).catch(() => {});
  }
  main.replaceChildren(el('h1', {}, t('adminH1')), adminTabs());
}

// 관리 메뉴를 탭으로 나눈다. 탭은 처음 열 때 만든다（안 여는 탭은 읽기 0）. 주소 #tags 처럼 바로 열 수 있다
const TABS = [
  ['dash', '📊', 'admTabDash', () => [dashboard()]],
  ['usage', '🔋', 'admTabUsage', () => usage()],
  ['visits', '📈', 'admTabVisits', () => gaStats()],
  ['tags', '🏷', 'admTabTags', () => [generator(), history(), lookup()]],
  ['places', '📍', 'admTabPlaces', () => placeAdmin()],
  ['quiz', '🧠', 'admTabQuiz', () => [quizAdmin(db)]],
  ['settings', '⚙️', 'admTabSet', () => [pushSetting(), addAdmin(), testPoints()]],
];
function adminTabs() {
  const bar = el('nav', { class: 'adm-tabs', role: 'tablist' });
  const body = el('div', { class: 'adm-body' });
  const panes = {};
  const show = (id) => {
    if (!TABS.some(([k]) => k === id)) id = 'dash';
    if (!panes[id]) { panes[id] = el('div', { class: 'adm-pane', role: 'tabpanel' }, ...TABS.find(([k]) => k === id)[3]()); body.append(panes[id]); }
    Object.entries(panes).forEach(([k, p]) => { p.hidden = k !== id; });
    bar.querySelectorAll('button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === id)));
  };
  TABS.forEach(([id, ic, key]) => {
    const b = el('button', { type: 'button', role: 'tab', 'data-tab': id }, `${ic}\n${t(key)}`);
    b.addEventListener('click', () => { window.history.replaceState(null, '', `#${id}`); show(id); });
    bar.append(b);
  });
  show(location.hash.slice(1));
  // 주소의 #탭 이름만 바뀌어도（뒤로 가기・링크） 그 탭으로
  window.addEventListener('hashchange', () => show(location.hash.slice(1)));
  return el('div', {}, bar, body, roadmap(t('roadH'), t('roadHelp')));
}

// 使用量：開くたびに数を数えて usage/{日本の日付} に保存し、無料枠に対する「電池」で見せる。
// 数えるのは件数だけ（count は 1000 件ごとに 1 回の読み取り）。個人情報は保存しない。
const FREE = { mb: 1024 };
const MAX_PHOTOS = 5; // 아이 1마리당 사진 최대 5장
const PHOTO_MB = 0.22; // 写真 1 枚の平均（長い辺 1280px・280KB 以下に縮小している）
const RV_PHOTO_MB = 0.1; // 후기 사진 1장 평균
const DOC_MB = 0.004; // 写真以外の文書 1 件のおおよその大きさ
const jstDay = (ms = Date.now()) => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
const nf = (n) => Number(n).toLocaleString();

function battery(label, used, max, text, show) {
  const left = Math.max(0, Math.min(100, Math.round((1 - used / max) * 100)));
  const lvl = left > 50 ? 'ok' : left > 20 ? 'mid' : 'low';
  return el('div', { class: 'batt-row' },
    el('div', { class: 'batt-top' }, el('b', {}, label), el('span', { class: 'small' }, show)),
    el('div', { class: `batt ${lvl}`, role: 'meter', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(left) },
      el('div', { class: 'batt-fill', style: `width:${left}%` }),
      el('span', { class: 'batt-pct' }, t('usageLeft', { p: left }))),
    el('p', { class: 'small batt-help' }, text));
}

// 저장 공간 크기 표시：1MB 미만은 KB, 그 이상은 MB（소수 둘째 자리）
const size = (mb) => (mb < 1 ? `${nf(Math.round(mb * 1024))}KB` : `${mb.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}MB`);

function tile(icon, label, value, sub) {
  return el('div', { class: 'u-tile' },
    el('span', { class: 'u-ic', 'aria-hidden': 'true' }, icon),
    el('span', { class: 'u-lb' }, label),
    el('b', { class: 'u-v' }, value),
    sub ? el('span', { class: 'u-sub' }, sub) : null);
}

// 저장 공간：무엇이 얼마나 차지하는지 색깔별로 나눈 긴 막대（1,024MB 기준, 256MB마다 눈금）
function storageBar(parts) {
  const used = parts.reduce((s, p) => s + p.mb, 0);
  const pct = (used / FREE.mb) * 100;
  const left = FREE.mb - used;
  const lvl = pct < 50 ? 'ok' : pct < 80 ? 'mid' : 'low';
  return el('div', { class: `u-store ${lvl}` },
    el('div', { class: 'batt-top' }, el('b', {}, `💾 ${t('usageStore')}`),
      el('span', { class: 'u-store-n' }, el('b', {}, size(used)), ` / ${nf(FREE.mb)}MB`)),
    el('div', { class: 'u-bar-wrap', role: 'meter', 'aria-valuemin': '0', 'aria-valuemax': String(FREE.mb), 'aria-valuenow': String(used), 'aria-label': t('usageStore') },
      el('div', { class: 'u-bar-track' },
        parts.filter((p) => p.mb > 0).map((p) => el('i', { class: 'u-seg', style: `width:max(3px,${(p.mb / FREE.mb) * 100}%);background:${p.color}`, title: `${p.label} ${size(p.mb)}` }))),
      el('div', { class: 'u-ticks' }, [0, 256, 512, 768, 1024].map((v) => el('span', { style: `left:${(v / 1024) * 100}%` }, `${nf(v)}MB`)))),
    el('p', { class: 'u-store-sum' }, t('usageStoreSum', { p: pct < 0.01 ? '0.01' : pct.toFixed(2), left: size(left) })),
    el('table', { class: 'u-legend' }, el('tbody', {}, parts.map((p) => el('tr', {},
      el('td', {}, el('i', { class: 'u-dot', style: `background:${p.color}` }), p.label),
      el('td', { class: 'num' }, p.n),
      el('td', { class: 'num' }, size(p.mb)),
      el('td', { class: 'num u-share' }, used ? `${Math.round((p.mb / used) * 100)}%` : '0%'))))));
}

// 숫자 세기는 한 번만（현황・사용량 탭이 같이 쓴다）. 열 때마다 usage/{날짜} 에 저장
let statsP;
function loadStats() {
  statsP ||= (async () => {
    const n = async (q) => (await getCount(typeof q === 'string' ? collection(db, q) : q)).data().count;
    const today = jstDay();
    const users = collection(db, 'users');
    const profs = collection(db, 'profiles');
    const [pets, members, photos, places, sightings, tags, userN, usersToday, users7, lost, reunited, qImgs, rvPics, rvN] = await Promise.all([
      'owners', 'members', 'photos', 'places', 'sightings', 'tags', users,
      query(users, where('day', '==', today)), query(users, where('day', '>=', jstDay(Date.now() - 6 * 864e5))),
      query(profs, where('lost', '==', true)), query(profs, where('reunited', '==', true)), 'quizImages', 'reviewPhotos', 'reviews',
    ].map((c) => n(c).catch(() => 0)));
    const quizN = await getDoc(doc(db, 'config', 'quiz')).then((d) => d.data()?.count || 0).catch(() => 0);
    // 회원 수는 「로그인 기록」을 오늘부터 세기 시작했으므로, 태그를 등록한 사람（서로 다른 계정）보다 적을 수 없다
    const owners = pets ? await getDocs(collection(db, 'owners')).then((q) => new Set(q.docs.map((d) => d.data().uid)).size).catch(() => 0) : 0;
    const etc = userN + members + places + sightings + rvN;
    const parts = [
      { label: t('usPhotos'), n: nf(photos), mb: photos * PHOTO_MB, color: '#4a6b24' },
      { label: t('usQuizImg'), n: nf(qImgs), mb: qImgs * 0.2, color: '#f2a65a' },
      { label: t('usPetInfo'), n: nf(tags + pets), mb: (tags * 2 + pets * 2) * DOC_MB, color: '#7bb3e0' },
      { label: t('usQuiz'), n: nf(quizN), mb: quizN * DOC_MB, color: '#b48ad6' },
      { label: t('usEtc'), n: nf(etc), mb: etc * DOC_MB, color: '#c9c2b3' },
      // 후기 사진（긴 변 1024px・150KB 이하로 줄여서 평균 약 0.1MB）
      { label: t('usRvPics'), n: nf(rvPics), mb: rvPics * RV_PHOTO_MB, color: '#e07a8a' },
    ];
    const mb = Math.round(parts.reduce((s, p) => s + p.mb, 0) * 100) / 100;
    await setDoc(doc(db, 'usage', today), { pets, members, photos, places, sightings, mb, users: userN, tags, at: serverTimestamp() }).catch(() => {});
    const hist = await getDocs(query(collection(db, 'usage'), orderBy(documentId(), 'desc'), limit(14)))
      .then((s) => s.docs.map((d) => ({ day: d.id, ...d.data() })).reverse()).catch(() => []);
    return { pets, photos, places, sightings, tags, members: Math.max(userN, owners), owners, usersToday, users7, lost, reunited, parts, mb, hist };
  })();
  return statsP;
}

function asyncCard(cls, title, draw) {
  const box = el('div', {}, el('p', { class: 'small' }, t('usageLoading')));
  loadStats().then((st) => box.replaceChildren(...draw(st)))
    .catch((e) => box.replaceChildren(el('p', { class: 'msg' }, `${t('usageFail')} (${e?.code || e})`)));
  return el('section', { class: `card usage ${cls}` }, el('h2', {}, title), box);
}

// 등록 아이 한도：사진을 5장 꽉 채운다고 보고 계산（퀴즈・회원 등 아이와 상관없는 몫은 빼고）
function petBattery(st) {
  const fixed = st.parts.slice(1).reduce((a, p) => a + p.mb, 0) - st.parts[2].mb; // 퀴즈 사진・퀴즈 문제・회원 등
  const per = (photos) => photos * PHOTO_MB + 4 * DOC_MB; // 아이 1마리：사진 + 태그・코드・주인・프로필 문서
  const room = FREE.mb - fixed;
  const max5 = Math.floor(room / per(MAX_PHOTOS));
  const avg = st.pets ? st.photos / st.pets : MAX_PHOTOS;
  const maxAvg = Math.floor(room / per(Math.max(1, avg)));
  return battery(t('usagePets'), st.pets, max5,
    t('usagePetsHelp', { max: nf(max5), avg: avg.toFixed(1), maxAvg: nf(maxAvg), warn: nf(Math.round(max5 * 0.7)) }),
    t('usagePetsShow', { n: nf(st.pets), max: nf(max5) }));
}

// 📊 현황：회원・태그・미아 숫자와 날마다 기록
function dashboard() {
  return asyncCard('dash', `📊 ${t('usGlance')}`, (st) => {
    const rate = st.tags ? Math.round((st.pets / st.tags) * 100) : 0;
    const top = Math.max(1, ...st.hist.map((h) => h.pets));
    return [
      el('div', { class: 'u-tiles' },
        tile('👤', t('usUsers'), t('usPeople', { n: nf(st.members) }), t('usUsersSub', { d: nf(st.usersToday), w: nf(st.users7) })),
        tile('🏷', t('usTags'), t('usPcs', { n: nf(st.tags) }), t('usTagsSub', { n: nf(Math.max(0, st.tags - st.pets)) })),
        tile('✅', t('usRegs'), t('usPcs', { n: nf(st.pets) }), `${t('usRate', { p: rate })} · ${t('usOwners', { n: nf(st.owners) })}`),
        tile('🚨', t('usLost'), t('usPets', { n: nf(st.lost) }), t('usReunited', { n: nf(st.reunited) })),
        tile('📷', t('usPhotos'), t('usPics', { n: nf(st.photos) })),
        tile('📍', t('usPlaces'), t('usSpots', { n: nf(st.places) }), t('usSightings', { n: nf(st.sightings) }))),
      el('p', { class: 'small' }, t('usUsersHelp')),
      st.hist.length > 1 ? el('div', {},
        el('h3', {}, t('usageHist')),
        el('div', { class: 'u-hist' }, st.hist.map((h) => el('div', { class: 'u-col', title: `${h.day}: ${h.pets} / ${h.mb}MB` },
          el('span', { class: 'u-n' }, String(h.pets)),
          el('div', { class: 'u-bar', style: `height:${Math.max(4, Math.round((h.pets / top) * 60))}px` }),
          el('span', { class: 'u-d' }, h.day.slice(5).replace('-', '/'))))),
        el('p', { class: 'small' }, t('usageHistHelp'))) : el('p', { class: 'small' }, t('usageFirst')),
      el('h3', {}, `✅ ${t('usTodo')}`), todo(),
    ];
  });
}

// 🔋 사용량：서버 4가지와 무료 한도, 초보자 설명
function usage() {
  const pid = db.app.options.projectId;
  const con = (path, label) => el('a', { href: `https://console.firebase.google.com/project/${pid}/${path}`, target: '_blank', rel: 'noopener' }, label);
  return [
    asyncCard('', `🔋 ${t('usageH')}`, (st) => {
      const photoLeft = Math.max(0, Math.floor((FREE.mb - st.mb) / PHOTO_MB));
      return [
        el('p', { class: 'small' }, t('usIntro')),
        storageBar(st.parts),
        el('p', { class: 'small batt-help' }, t('usageStoreHelp', { left: nf(photoLeft) })),
        petBattery(st),
        el('div', { class: 'batt-row' },
          el('div', { class: 'batt-top' }, el('b', {}, t('usageRW')), el('span', { class: 'small' }, t('usageRWShow'))),
          el('p', { class: 'small batt-help' }, t('usageRWHelp'), ' ', con('firestore/usage', t('usageConsole')))),
      ];
    }),
    el('section', { class: 'card usage' }, el('h2', {}, `🧩 ${t('usSvcH')}`),
      el('p', { class: 'small' }, t('usSvcHelp')),
      serviceCards({
        0: el('p', { class: 'small' }, con('hosting/sites', t('usageConsole'))),
        2: el('p', { class: 'small' }, con('authentication/users', t('usageConsole'))),
      })),
    el('section', { class: 'card usage' }, el('h2', {}, `📘 ${t('usFaqH')}`), faq()),
  ];
}

// プッシュ通知の公開鍵（Firebase コンソール → プロジェクトの設定 → Cloud Messaging → ウェブプッシュ証明書）
function pushSetting() {
  const key = el('input', { name: 'vapid', autocomplete: 'off', placeholder: 'B...' });
  const msg = el('div');
  getDoc(doc(db, 'config', 'push')).then((s) => { key.value = s.data()?.vapidKey || ''; }).catch(() => {});
  const form = el('form', { class: 'card' },
    el('h2', {}, `🔔 ${t('pushSetH')}`),
    pushHelp(),
    el('p', { class: 'small' }, t('pushSetHelp')),
    el('label', {}, t('pushSetKey'), key), el('button', { type: 'submit' }, t('save')), msg);
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    try { await setDoc(doc(db, 'config', 'push'), { vapidKey: key.value.trim() }); showMessage(msg, t('saved'), 'ok'); }
    catch (e) { showMessage(msg, `${t('saveFailed')} (${e?.code || e})`); }
  });
  return form;
}


function addAdmin() {
  const who = el('input', { name: 'who', autocomplete: 'off', placeholder: 'name@example.com' });
  const btn = el('button', { type: 'submit' }, t('add'));
  const msg = el('div');
  // 현재 관리자 목록（2026-12-20）：이메일・이름・로그인 방법・등록한 아이・어떻게 추가됐는지. 초대 중인 이메일도
  const list = el('ol', { class: 'adm-list' }, el('li', { class: 'small' }, t('loading')));
  const when = (ts) => (ts?.toDate ? ts.toDate().toLocaleDateString() : '');
  const draw = async () => {
    try {
      const [snap, inv, boot] = await Promise.all([
        getDocs(collection(db, 'admins')),
        getDocs(collection(db, 'adminInvites')).catch(() => null),
        getDoc(doc(db, 'config', 'bootstrap')).catch(() => null),
      ]);
      const rows = snap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (a.id === meUid ? -1 : b.id === meUid ? 1 : 0));
      const mail = Object.fromEntries(rows.map((a) => [a.id, a.email || `ID ${a.id.slice(0, 6)}…`]));
      const how = (p) => (p || []).map((x) => (x === 'google.com' ? 'Google' : x === 'password' ? t('admViaMail') : x)).join(' + ');
      const added = (a) => {
        if (boot?.data()?.by === a.id) return t('admAddedBoot', { d: when(boot.data().at) });
        if (a.addedVia === 'email') return t('admAddedMail', { w: a.addedWith, by: mail[a.addedBy] || '?', d: when(a.createdAt) });
        if (a.addedVia === 'uid') return t('admAddedUid', { w: a.addedWith, by: mail[a.addedBy] || '?', d: when(a.createdAt) });
        return t('admAddedNone', { d: when(a.createdAt) || '?' });
      };
      const items = rows.map((a) => {
        const pets = el('div', { class: 'small' });
        // 이 관리자가 등록한 아이 이름（누구 계정인지 알아보기 쉽게）
        getDocs(query(collection(db, 'owners'), where('uid', '==', a.id), limit(5)))
          .then((os) => Promise.all(os.docs.map((o) => getDoc(doc(db, 'profiles', o.id)).then((p) => p.data()?.name).catch(() => null))))
          .then((names) => { const ns = names.filter(Boolean); pets.textContent = ns.length ? `🐾 ${ns.join(', ')}` : t('admNoPets'); })
          .catch(() => {});
        return el('li', {},
          el('b', {}, a.email || t('tpNoMail', { id: a.id.slice(0, 6) })),
          a.id === meUid ? el('span', { class: 'small' }, ` (${t('tpMe')})`) : null,
          el('div', { class: 'small' }, [a.name, how(a.providers)].filter(Boolean).join(' · ')),
          pets,
          el('div', { class: 'small' }, `➕ ${added(a)}`),
          el('div', { class: 'small adm-uid' }, `ID ${a.id}`));
      });
      for (const d of inv?.docs || []) {
        items.push(el('li', { class: 'adm-inv' }, el('b', {}, d.id),
          el('div', { class: 'small' }, t('admInvited', { by: mail[d.data().by] || '?', d: when(d.data().at) }))));
      }
      list.replaceChildren(...items);
    } catch { list.replaceChildren(el('li', { class: 'small' }, t('loadFailed'))); }
  };
  draw();
  const form = el('form', { class: 'card' },
    el('h2', {}, t('admListH')),
    list,
    el('h2', {}, t('addAdminH')),
    el('p', { class: 'small' }, t('addAdminHelp')),
    el('label', {}, t('admWho'), who), btn, msg);
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const v = who.value.trim();
    // 2026-12-20：빈 칸이면 저장 경로가 잘못돼 try 밖에서 멈춰서, 버튼을 눌러도 아무것도 안 나왔다
    if (!v) { showMessage(msg, t('admWhoEmpty')); return; }
    btn.disabled = true;
    try {
      if (v.includes('@')) {
        const email = v.toLowerCase();
        if (!/^[^@ ]+@[^@ ]+\.[^@ ]+$/.test(email)) throw new Error('bad-email');
        await setDoc(doc(db, 'adminInvites', email), { by: meUid, at: serverTimestamp() });
        showMessage(msg, t('admInvitedOk', { w: email }), 'ok');
      } else {
        if (v.includes('/')) throw new Error('bad-id');
        await setDoc(doc(db, 'admins', v), { createdAt: serverTimestamp(), addedBy: meUid, addedVia: 'uid', addedWith: v });
        showMessage(msg, t('added'), 'ok');
      }
      who.value = '';
      await draw();
    } catch (e) { showMessage(msg, `${t('addFailed')} (${e?.code || e?.message || e})`); }
    btn.disabled = false;
  });
  return form;
}

// 이메일로 초대받은 사람：인증된 이메일로 로그인해서 관리 화면을 열면 관리자가 된다
async function acceptInvite(user) {
  if (!user.email) return false;
  const email = user.email.toLowerCase();
  const inv = await getDoc(doc(db, 'adminInvites', email)).catch(() => null);
  if (!inv?.exists()) return false;
  if (!user.emailVerified) {
    const send = el('button', { type: 'button', class: 'primary' }, t('admVerifyBtn'));
    const m = el('div');
    send.addEventListener('click', async () => {
      try { await sendEmailVerification(user); showMessage(m, t('admVerifySent'), 'ok'); } catch (e) { showMessage(m, `${t('saveFailed')} (${e?.code || e})`); }
    });
    main.replaceChildren(el('div', { class: 'card' }, el('h1', {}, t('admVerifyH')), el('p', {}, t('admVerifyText')), send, m));
    return true;
  }
  const b = writeBatch(db);
  b.set(doc(db, 'admins', user.uid), {
    email: user.email, ...(user.displayName ? { name: user.displayName.slice(0, 60) } : {}),
    createdAt: serverTimestamp(), addedBy: inv.data().by, addedVia: 'email', addedWith: email,
  });
  b.delete(doc(db, 'adminInvites', email));
  await b.commit();
  location.reload();
  return true;
}

let meUid = '';

// 테스트 포인트（2026-12-20 원 요청）：관리자 누구나, 관리자 계정 하나를 골라 100P 를 넣는다.
// 규칙（firestore.rules adminGrant）이 관리자 계정에만・100P 씩만・기록（testPoints）과 함께만 허락한다
function testPoints() {
  const pick = el('div', { class: 'tp-pick', role: 'radiogroup' });
  const now = el('p', { class: 'small' });
  const btn = el('button', { type: 'submit', class: 'primary' }, t('tpBtn'));
  const msg = el('div');
  const log = el('ol', { class: 'tp-log small' });
  const info = {};
  let to = '';
  // 이름・이메일로 보여 준다. 아직 이메일이 없는 관리자（ID 로 추가된 뒤 관리 화면에 안 들어온 사람）는 그렇게 적는다
  const label = (uid) => {
    const a = info[uid] || {};
    const who = [a.name, a.email].filter(Boolean).join(' · ') || t('tpNoMail', { id: uid.slice(0, 6) });
    return uid === meUid ? `${t('tpMe')} · ${who}` : who;
  };
  const pointsOf = async (uid) => (await getDoc(doc(db, 'missions', uid)).catch(() => null))?.data()?.points || 0;
  const showNow = async () => { now.textContent = to ? `${label(to)} — ${t('tpNow', { n: await pointsOf(to) })}` : ''; };
  const showLog = async () => {
    const snap = await getDocs(query(collection(db, 'testPoints'), orderBy('at', 'desc'), limit(20))).catch(() => null);
    const rows = snap?.docs.map((d) => d.data()) || [];
    log.replaceChildren(...(rows.length ? rows.map((r) => el('li', {},
      `${t('tpLogRow', { by: label(r.by), to: label(r.to) })}${r.at?.toDate ? ` · ${r.at.toDate().toLocaleString()}` : ''}`))
      : [el('li', {}, t('tpNone'))]));
  };
  (async () => {
    const snap = await getDocs(collection(db, 'admins')).catch(() => null);
    const ids = (snap?.docs || []).map((d) => { info[d.id] = d.data(); return d.id; });
    ids.sort((a, b) => (a === meUid ? -1 : b === meUid ? 1 : 0));
    to = ids[0] || '';
    pick.replaceChildren(el('p', { class: 'small' }, t('tpCount', { n: ids.length })), ...ids.map((id) => {
      const r = el('input', { type: 'radio', name: 'tpTo', value: id });
      r.checked = id === to;
      r.addEventListener('change', () => { to = id; showNow(); });
      const a = info[id] || {};
      const top = id === meUid ? `${t('tpMe')}${a.name ? ` · ${a.name}` : ''}` : a.name || '';
      return el('label', { class: 'tp-opt' }, r, el('span', {},
        top ? el('b', {}, top) : null,
        a.email ? (top ? el('small', {}, a.email) : el('b', {}, a.email)) : el('small', {}, t('tpNoMail', { id: id.slice(0, 6) }))));
    }));
    await showNow();
    await showLog();
  })();
  const form = el('form', { class: 'card' },
    el('h2', {}, `🧪 ${t('tpH')}`),
    el('p', { class: 'small' }, t('tpHelp')),
    el('b', {}, t('tpTo')), pick, now, btn, msg,
    el('h3', {}, t('tpLogH')), log);
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    if (!to || !confirm(t('tpAsk', { who: label(to) }))) return;
    btn.disabled = true;
    try {
      const logRef = doc(collection(db, 'testPoints'));
      const b = writeBatch(db);
      b.set(doc(db, 'missions', to), { points: increment(100), updatedAt: serverTimestamp(), tpLog: logRef.id }, { merge: true });
      b.set(logRef, { by: meUid, to, at: serverTimestamp(), n: 100 });
      await b.commit();
      const n = await pointsOf(to);
      await showNow();
      showMessage(msg, t('tpDone', { n }), 'ok');
      await showLog();
    } catch (e) { showMessage(msg, `${t('saveFailed')} (${e?.code || e})`); }
    btn.disabled = false;
  });
  return form;
}

start();
