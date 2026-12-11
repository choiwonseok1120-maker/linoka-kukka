// 地域（日本の都道府県・韓国の市道）。迷子の場所と「住んでいる地域」をこのコードで合わせる
import { el, t, LANG_IDX } from './core.js';

import { JP, KR } from './regiondata.js';

const ALL = new Map([...JP, ...KR].map(([c, ...n]) => [c, n]));

export const regionName = (code) => (ALL.get(code) || [])[LANG_IDX] || '';

// <select>：国ごとにまとめる。value は地域コード（空 = 選ばない）
export function regionSelect(value = '', { emptyLabel } = {}) {
  const opt = ([c, ...n]) => el('option', { value: c }, n[LANG_IDX]);
  const s = el('select', { class: 'region' },
    el('option', { value: '' }, emptyLabel || t('regionNone')),
    el('optgroup', { label: t('countryJP') }, JP.map(opt)),
    el('optgroup', { label: t('countryKR') }, KR.map(opt)));
  s.value = value || '';
  return s;
}

// 地域を最大 max 個まで選ぶボタン。押すと小さな選択画面（上に閉じるボタン）が開く。
// 選んだ順に並ぶ（1つ目 = 住んでいる所）。閉じると onChange(codes) が呼ばれる（変わったときだけ）
export function regionMulti(values = [], { max = 2, onChange } = {}) {
  let picked = values.filter(Boolean).slice(0, max);
  const btn = el('button', { type: 'button', class: 'region-btn' });
  const paint = () => btn.replaceChildren(
    picked.length ? el('span', { class: 'rb-chips' }, picked.map((c) => el('span', { class: 'rb-chip' }, regionName(c))))
      : el('span', { class: 'rb-empty' }, t('regionsPick', { n: max })),
    el('span', { class: 'rb-edit' }, t('regionsChange')));
  paint();
  btn.value = picked;

  btn.addEventListener('click', () => {
    let sel = [...picked];
    const count = el('p', { class: 'rs-count' });
    const boxes = [];
    const row = ([c, ...n]) => {
      const cb = el('input', { type: 'checkbox', value: c });
      cb.checked = sel.includes(c);
      boxes.push(cb);
      return el('label', { class: 'rs-row' }, cb, el('span', {}, n[LANG_IDX]));
    };
    const refresh = () => {
      count.textContent = t('regionsMax', { n: max, k: sel.length });
      for (const cb of boxes) {
        cb.checked = sel.includes(cb.value);
        cb.disabled = !cb.checked && sel.length >= max;
        cb.closest('.rs-row').classList.toggle('on', cb.checked);
      }
    };
    const list = el('div', { class: 'rs-list' },
      el('p', { class: 'rs-group' }, t('countryJP')), JP.map(row),
      el('p', { class: 'rs-group' }, t('countryKR')), KR.map(row));
    list.addEventListener('change', (e) => {
      const cb = e.target;
      sel = cb.checked ? [...sel, cb.value].slice(0, max) : sel.filter((c) => c !== cb.value);
      refresh();
    });
    const dlg = el('dialog', { class: 'region-sheet' });
    const close = () => dlg.close();
    dlg.append(
      el('div', { class: 'rs-head' },
        el('div', {}, el('b', {}, t('regionsH')), count),
        el('button', { type: 'button', class: 'rs-close', 'aria-label': t('close'), onclick: close }, '✕')),
      list,
      el('div', { class: 'rs-foot' },
        el('button', { type: 'button', class: 'link', onclick: () => { sel = []; refresh(); } }, t('regionsClear')),
        el('button', { type: 'button', class: 'primary rs-done', onclick: close }, t('regionsDone'))));
    dlg.addEventListener('click', (e) => { if (e.target === dlg) close(); }); // 外側を押しても閉じる
    dlg.addEventListener('close', () => {
      dlg.remove();
      if (sel.join() === picked.join()) return;
      picked = sel; btn.value = picked; paint();
      onChange?.(picked);
    });
    refresh();
    document.body.append(dlg);
    dlg.showModal();
    list.querySelector('.rs-row.on')?.scrollIntoView({ block: 'center' });
  });
  return btn;
}
