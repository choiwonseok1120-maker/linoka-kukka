// 地域（日本の都道府県・韓国の市道）。迷子の場所と「住んでいる地域」をこのコードで合わせる
import { el, t, LANG_IDX } from './core.js';

import { JP, KR } from './regiondata.js';

// 国ぜんたい（JP・KR）も選べる：絞り込み・住んでいる地域で使う。コードの頭2文字が国
export const WIDE = [['JP', '日本全国', '일본 전역', 'All of Japan'], ['KR', '韓国全域', '한국 전역', 'All of Korea']];
const ALL = new Map([...WIDE, ...JP, ...KR].map(([c, ...n]) => [c, n]));
// code が sel の地域に入るか（sel が空ならすべて、sel が国なら国内すべて）
export const inRegion = (code, sel) => !sel || code === sel || (sel.length === 2 && String(code || '').startsWith(`${sel}-`));

export const regionName = (code) => (ALL.get(code) || [])[LANG_IDX] || '';

// 地域を選ぶ小さな画面（上に ✕ 閉じるボタン）。スマホ標準の選択画面は閉じるボタンがなく大きいので、自前で出す。
// max = 1：押すとすぐ決まる（いちばん上に emptyLabel の行）。max ≥ 2：チェックで max 個まで、閉じると決まる
// 戻り値 Promise<string[] | null>（null = 何も変えずに閉じた）
function openRegionSheet({ selected = [], max = 1, title, emptyLabel, wide = false }) {
  return new Promise((resolve) => {
    // 「〇〇全域」は他の地域を含むので、選んだらそれ1つだけ
    const isWide = (c) => c.length === 2;
    const only = (arr) => { const w = arr.find(isWide); return w ? [w] : arr; };
    let sel = only(selected.filter(Boolean).slice(0, max));
    let result = null;
    const multi = max > 1;
    const count = el('p', { class: 'rs-count' });
    const boxes = [];
    const row = ([c, ...n]) => {
      const cb = el('input', { type: multi ? 'checkbox' : 'radio', name: 'rs', value: c });
      boxes.push(cb);
      return el('label', { class: `rs-row${c.length === 2 ? ' wide' : ''}`, 'data-code': c }, cb, el('span', {}, n[LANG_IDX]));
    };
    const refresh = () => {
      if (multi) count.textContent = sel.some(isWide) ? t('regionsWideOnly') : t('regionsMax', { n: max, k: sel.length });
      for (const cb of boxes) {
        cb.checked = cb.value ? sel.includes(cb.value) : !sel.length;
        cb.disabled = multi && !cb.checked && (sel.length >= max || sel.some(isWide));
        cb.closest('.rs-row').classList.toggle('on', cb.checked);
      }
    };
    const dlg = el('dialog', { class: 'region-sheet' });
    const close = () => dlg.close();
    const list = el('div', { class: 'rs-list' },
      !multi && emptyLabel ? row(['', emptyLabel, emptyLabel, emptyLabel]) : null,
      el('p', { class: 'rs-group' }, t('countryJP')), wide ? row(WIDE[0]) : null, JP.map(row),
      el('p', { class: 'rs-group' }, t('countryKR')), wide ? row(WIDE[1]) : null, KR.map(row));
    list.addEventListener('change', (e) => {
      const cb = e.target;
      if (!multi) { result = cb.value ? [cb.value] : []; close(); return; }
      sel = cb.checked ? (isWide(cb.value) ? [cb.value] : [...sel, cb.value].slice(0, max)) : sel.filter((c) => c !== cb.value);
      result = sel;
      refresh();
    });
    dlg.append(
      el('div', { class: 'rs-head' },
        el('div', {}, el('b', {}, title || t('regionsH')), multi ? count : null),
        el('button', { type: 'button', class: 'rs-close', 'aria-label': t('close'), onclick: close }, '✕')),
      list,
      multi ? el('div', { class: 'rs-foot' },
        el('button', { type: 'button', class: 'link', onclick: () => { sel = []; result = sel; refresh(); } }, t('regionsClear')),
        el('button', { type: 'button', class: 'primary rs-done', onclick: close }, t('regionsDone'))) : null);
    dlg.addEventListener('click', (e) => { if (e.target === dlg) close(); }); // 外側を押しても閉じる
    dlg.addEventListener('close', () => { dlg.remove(); resolve(result); });
    refresh();
    document.body.append(dlg);
    dlg.showModal();
    list.querySelector('.rs-row.on')?.scrollIntoView({ block: 'center' });
  });
}

// 地域を1つ選ぶボタン（<select> の代わり）。.value で読み書き、選ぶと 'change' イベント
export function regionSelect(value = '', { emptyLabel, wide = false } = {}) {
  const label = emptyLabel || t('regionNone');
  let v = value || '';
  const name = el('span', { class: 'rb-name' });
  const btn = el('button', { type: 'button', class: 'region region-btn one' }, name, el('span', { class: 'rb-arrow', 'aria-hidden': 'true' }, '▾'));
  const paint = () => { name.textContent = v ? regionName(v) : label; btn.classList.toggle('empty', !v); btn.dataset.value = v; };
  Object.defineProperty(btn, 'value', { get: () => v, set: (x) => { v = x || ''; paint(); } });
  paint();
  btn.addEventListener('click', async () => {
    const r = await openRegionSheet({ selected: [v], max: 1, title: t('regionsH'), emptyLabel: label, wide });
    if (!r || (r[0] || '') === v) return;
    v = r[0] || ''; paint();
    btn.dispatchEvent(new Event('change'));
  });
  return btn;
}

// 地域を最大 max 個まで選ぶボタン。選んだ順に並ぶ（1つ目 = 住んでいる所）。変わったら onChange(codes)
export function regionMulti(values = [], { max = 2, onChange, wide = false } = {}) {
  let picked = values.filter(Boolean).slice(0, max);
  const btn = el('button', { type: 'button', class: 'region-btn' });
  const paint = () => btn.replaceChildren(
    picked.length ? el('span', { class: 'rb-chips' }, picked.map((c) => el('span', { class: 'rb-chip' }, regionName(c))))
      : el('span', { class: 'rb-empty' }, t('regionsPick', { n: max })),
    el('span', { class: 'rb-edit' }, t('regionsChange')));
  paint();
  btn.addEventListener('click', async () => {
    const r = await openRegionSheet({ selected: picked, max, wide });
    if (!r || r.join() === picked.join()) return;
    picked = r; paint();
    onChange?.(picked);
  });
  return btn;
}
