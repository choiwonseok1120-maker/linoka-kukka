// 管理画面：タグ番号と登録コードの発行、QR の書き出し、飼い主の確認
import {
  doc, getDoc, writeBatch, serverTimestamp, collection, query, where, getDocs, deleteDoc,
} from 'firebase/firestore';
import qrcode from 'qrcode-generator';
import {
  db, el, $, requireLogin, accountBar, showMessage, randomId, formatCode, normalizeCode,
} from '../app.js';

const main = $('#main');

function qrSvg(text) {
  const q = qrcode(0, 'M');
  q.addData(text);
  q.make();
  return q.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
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

// 印刷用シート（登録カード用：QR・タグ番号・登録コード）
function printSheet(list) {
  const w = window.open('', '_blank');
  if (!w) return alert('ポップアップを許可してください。');
  w.document.write(`<!doctype html><meta charset="utf-8"><title>登録カード</title>
<style>body{font-family:sans-serif;margin:10mm}.g{display:grid;grid-template-columns:repeat(4,1fr);gap:6mm}
.c{border:1px dashed #999;padding:3mm;text-align:center;font-size:10pt;break-inside:avoid}.c svg{width:28mm;height:28mm}
.code{font-family:monospace;font-size:11pt;font-weight:bold}</style><div class="g"></div>`);
  const g = w.document.querySelector('.g');
  for (const t of list) {
    const c = w.document.createElement('div');
    c.className = 'c';
    c.innerHTML = qrSvg(t.url);
    for (const [label, val, cls] of [['タグ番号', t.tagId, ''], ['登録コード', formatCode(t.code), 'code']]) {
      const d = w.document.createElement('div');
      d.textContent = `${label}：${val}`;
      if (cls) d.className = cls;
      c.append(d);
    }
    g.append(c);
  }
  w.document.close();
}

async function exportBatch(batchName, baseUrl) {
  const snap = await getDocs(query(collection(db, 'claims'), where('batch', '==', batchName)));
  return snap.docs.map((d) => ({ tagId: d.data().tagId, code: d.id, url: `${baseUrl}/t/${d.data().tagId}` }))
    .sort((a, b) => a.tagId.localeCompare(b.tagId));
}

function exportButtons(list, batchName) {
  const csvBtn = el('button', { type: 'button' }, `CSV をダウンロード（${list.length}件）`);
  csvBtn.addEventListener('click', () => download(`tags-${batchName}.csv`,
    csv([['タグ番号', 'QR の URL', '登録コード'], ...list.map((t) => [t.tagId, t.url, formatCode(t.code)])]), 'text/csv'));
  const printBtn = el('button', { type: 'button' }, '登録カードを印刷');
  printBtn.addEventListener('click', () => printSheet(list));
  return el('div', { class: 'row' }, csvBtn, printBtn);
}

function generator() {
  const count = el('input', { type: 'number', min: 1, max: 500, value: 10, name: 'count' });
  const batchName = el('input', { name: 'batch', value: new Date().toISOString().slice(0, 10), maxlength: 40 });
  const baseUrl = el('input', { name: 'base', value: location.origin, type: 'url' });
  const out = el('div');
  const msg = el('div');
  const go = el('button', { type: 'submit', class: 'primary' }, '発行する');
  const form = el('form', { class: 'card' },
    el('h2', {}, 'タグを発行する'),
    el('p', { class: 'small' }, 'タグ番号と登録コードを作り、データベースに登録します。QR には「QR の基本 URL/t/タグ番号」が入ります。独自ドメインを使う場合は、そのドメインにしてください。'),
    el('label', {}, '発行する数（1〜500）', count),
    el('label', {}, 'まとまりの名前（工場への発注ごとなど）', batchName),
    el('label', {}, 'QR の基本 URL', baseUrl),
    go, msg, out);
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const n = Math.max(1, Math.min(500, Number(count.value) || 0));
    const name = batchName.value.trim() || 'batch';
    const base = baseUrl.value.replace(/\/+$/, '');
    go.disabled = true;
    showMessage(msg, `${n}件を発行しています…`, 'ok');
    try {
      const list = [];
      for (let i = 0; i < n; i++) {
        const tagId = randomId(8);
        const code = randomId(10);
        list.push({ tagId, code, url: `${base}/t/${tagId}` });
      }
      for (let i = 0; i < list.length; i += 200) {
        const b = writeBatch(db);
        for (const t of list.slice(i, i + 200)) {
          b.set(doc(db, 'tags', t.tagId), { batch: name, createdAt: serverTimestamp() });
          b.set(doc(db, 'claims', t.code), { tagId: t.tagId, batch: name, createdAt: serverTimestamp() });
        }
        await b.commit();
      }
      showMessage(msg, `${n}件を発行しました。CSV を工場への入稿に、登録カードを同封用に使ってください。`, 'ok');
      out.replaceChildren(exportButtons(list, name));
    } catch (e) {
      console.error(e);
      showMessage(msg, '発行できませんでした。');
    }
    go.disabled = false;
  });
  return form;
}

function reExport() {
  const batchName = el('input', { name: 'batch', maxlength: 40 });
  const out = el('div');
  const form = el('form', { class: 'card' },
    el('h2', {}, '発行済みのタグを書き出す'),
    el('label', {}, 'まとまりの名前', batchName),
    el('button', { type: 'submit' }, '読み込む'), out);
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const list = await exportBatch(batchName.value.trim(), location.origin);
    out.replaceChildren(list.length ? exportButtons(list, batchName.value.trim()) : el('p', {}, '見つかりませんでした。'));
  });
  return form;
}

function lookup() {
  const tag = el('input', { name: 'tag', autocapitalize: 'characters' });
  const out = el('div');
  const form = el('form', { class: 'card' },
    el('h2', {}, 'タグを調べる（問い合わせ対応）'),
    el('label', {}, 'タグ番号', tag),
    el('button', { type: 'submit' }, '調べる'), out);
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const id = normalizeCode(tag.value);
    const [t, o, p] = await Promise.all(['tags', 'owners', 'profiles'].map((c) => getDoc(doc(db, c, id))));
    if (!t.exists()) { out.replaceChildren(el('p', {}, 'このタグ番号は発行されていません。')); return; }
    const release = el('button', { type: 'button', class: 'danger' }, '飼い主の登録を解除する');
    release.addEventListener('click', async () => {
      if (!confirm('登録を解除すると、同じ登録コードで別の方が登録できるようになります。公開ページも削除します。よろしいですか？')) return;
      for (const ph of (p.exists() && p.data().photos) || []) await deleteDoc(doc(db, 'photos', ph)).catch(() => {});
      await deleteDoc(doc(db, 'profiles', id));
      await deleteDoc(doc(db, 'owners', id));
      out.replaceChildren(el('p', { class: 'msg ok' }, '解除しました。'));
    });
    out.replaceChildren(el('dl', { class: 'info' },
      el('dt', {}, 'まとまり'), el('dd', {}, t.data().batch || ''),
      el('dt', {}, '登録状況'), el('dd', {}, o.exists() ? `登録済み（ユーザーID：${o.data().uid}）` : '未登録'),
      el('dt', {}, '登録コード'), el('dd', {}, o.exists() ? formatCode(o.data().claimCode) : '（未登録のため表示しません）'),
      el('dt', {}, 'なまえ'), el('dd', {}, p.exists() ? p.data().name : '—')),
    el('p', {}, el('a', { href: `/t/${id}`, target: '_blank' }, '公開ページを開く')),
    o.exists() ? release : null);
  });
  return form;
}

async function start() {
  const user = await requireLogin(main, { title: '管理者ログイン' });
  accountBar(user);
  const me = await getDoc(doc(db, 'admins', user.uid));
  if (!me.exists()) {
    const boot = await getDoc(doc(db, 'config', 'bootstrap'));
    if (boot.exists()) {
      main.replaceChildren(el('div', { class: 'card' }, el('h1', {}, '管理者ではありません'),
        el('p', {}, '管理者に追加してもらう必要があります。'), el('p', { class: 'small' }, `あなたのユーザーID：${user.uid}`)));
      return;
    }
    const btn = el('button', { type: 'button', class: 'primary' }, '最初の管理者として登録する');
    btn.addEventListener('click', async () => {
      const b = writeBatch(db);
      b.set(doc(db, 'admins', user.uid), { email: user.email || '', createdAt: serverTimestamp() });
      b.set(doc(db, 'config', 'bootstrap'), { by: user.uid, at: serverTimestamp() });
      await b.commit();
      location.reload();
    });
    main.replaceChildren(el('div', { class: 'card' }, el('h1', {}, '管理者の初期設定'),
      el('p', {}, 'まだ管理者がいません。このアカウントを最初の管理者にします（一度だけ可能）。'), btn));
    return;
  }
  main.replaceChildren(el('h1', {}, '管理画面'), generator(), reExport(), lookup(), addAdmin());
}

function addAdmin() {
  const uid = el('input', { name: 'uid' });
  const msg = el('div');
  const form = el('form', { class: 'card' },
    el('h2', {}, '管理者を追加する'),
    el('p', { class: 'small' }, '追加したい人にこの管理画面へログインしてもらい、表示された「ユーザーID」を入力してください。'),
    el('label', {}, 'ユーザーID', uid), el('button', { type: 'submit' }, '追加する'), msg);
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const b = writeBatch(db);
    b.set(doc(db, 'admins', uid.value.trim()), { createdAt: serverTimestamp() });
    try { await b.commit(); showMessage(msg, '追加しました。', 'ok'); } catch { showMessage(msg, '追加できませんでした。'); }
  });
  return form;
}

start();
