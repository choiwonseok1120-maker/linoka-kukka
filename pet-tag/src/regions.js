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
