// 함께 가요の種類とアイコン（/places と /map で共通）。アイコンは線で描いた SVG（色は文字色に合わせる）
const P = {
  all: '<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/>',
  event: '<rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/><path d="M12 12.4l1.1 2.1 2.3.4-1.7 1.6.4 2.3-2.1-1.1-2.1 1.1.4-2.3-1.7-1.6 2.3-.4z"/>',
  cafe: '<path d="M4 9.5h12v4.5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M16 11h1.5a2.5 2.5 0 0 1 0 5H16"/><path d="M8 3.5c-.9 1 .9 2 0 3M12 3.5c-.9 1 .9 2 0 3"/>',
  walk: '<path d="M4.5 19.5c3.5-.5 4.5-4 7.5-5.5s5-3 6-7" stroke-dasharray="1.5 3"/><circle cx="4.5" cy="19.5" r="1.5"/><path d="M18 3c1.7 0 2.8 1.3 2.8 2.8 0 2-2.8 4.7-2.8 4.7s-2.8-2.7-2.8-4.7C15.2 4.3 16.3 3 18 3z"/>',
  offleash: '<ellipse cx="13" cy="15.5" rx="4" ry="3.4"/><circle cx="8.3" cy="10.2" r="1.6"/><circle cx="11.3" cy="7.2" r="1.6"/><circle cx="15" cy="7.2" r="1.6"/><circle cx="18" cy="10.2" r="1.6"/><path d="M2.5 14h2.5M2 17.5h3.5"/>',
  park: '<path d="M3 20h18"/><path d="M4.5 20v-6.5M9 20v-6.5M4.5 15.5H9"/><circle cx="16" cy="9" r="4.5"/><path d="M16 13.5V20"/>',
  biz: '<path d="M4.5 11v9h15v-9"/><path d="M3 10.5L5 4h14l2 6.5"/><path d="M3 10.5a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0"/><path d="M10 20v-4.5h4V20"/>',
  funeral: '<path d="M3 19a9 9 0 0 1 18 0"/><path d="M6.5 19a5.5 5.5 0 0 1 11 0"/><path d="M12 11.6c-1.4-1.1-2.3-1.9-2.3-2.9a1.15 1.15 0 0 1 2.3-.4 1.15 1.15 0 0 1 2.3.4c0 1-.9 1.8-2.3 2.9z"/>',
  grooming: '<circle cx="6" cy="7" r="2.6"/><circle cx="6" cy="17" r="2.6"/><path d="M8.2 8.5L20 17M8.2 15.5L20 7"/>',
  hotel: '<path d="M3 19V6.5M3 15h18v4M21 15v-2.5a3 3 0 0 0-3-3h-7V15"/><circle cx="7" cy="11.7" r="2"/>',
  vet: '<path d="M12 20.5s-7.5-4.5-7.5-10.4A4.3 4.3 0 0 1 12 7.4a4.3 4.3 0 0 1 7.5 2.7c0 5.9-7.5 10.4-7.5 10.4z"/><path d="M12 10.5v5.5M9.25 13.25h5.5"/>',
  shop: '<path d="M5 8h14l-1.2 12H6.2z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/>',
  training: '<path d="M2 9.5L12 4.5l10 5-10 5z"/><path d="M6 11.5v4.3c3.5 2.6 8.5 2.6 12 0v-4.3"/><path d="M22 9.5V15"/>',
  moon: '<path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z"/><path d="M17 4.5v3M15.5 6h3"/>',
  home: '<path d="M3.5 11L12 4l8.5 7"/><path d="M5.5 9.5V20h13V9.5"/><path d="M12 17.2c-1.6-1.2-2.6-2.1-2.6-3.2a1.3 1.3 0 0 1 2.6-.5 1.3 1.3 0 0 1 2.6.5c0 1.1-1 2-2.6 3.2z"/>',
  paw: '<ellipse cx="12" cy="15.5" rx="4" ry="3.4"/><circle cx="7.3" cy="10.2" r="1.6"/><circle cx="10.3" cy="7.2" r="1.6"/><circle cx="14" cy="7.2" r="1.6"/><circle cx="17" cy="10.2" r="1.6"/>',
  other: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M18.5 15.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z"/>',
};
export const KINDS = ['event', 'cafe', 'walk', 'offleash', 'park', 'biz'];
export const BIZ = ['funeral', 'grooming', 'hotel', 'vet', 'shop', 'training', 'cafe', 'other'];

// 그림 아이콘（/img/pl2/*.webp、ChatGPT 로 그린 간단한 16개）. 그림이 없는 이름은 선 아이콘
const PIC = new Set(['all', 'event', 'cafe', 'walk', 'offleash', 'park', 'biz', 'funeral', 'grooming', 'hotel', 'vet', 'shop', 'training', 'moon', 'home', 'other']);
export function icon(key) {
  const s = document.createElement('span');
  s.className = 'ico';
  s.setAttribute('aria-hidden', 'true');
  const k = key === 'paw' ? 'other' : key;
  if (PIC.has(k) || !P[k]) {
    s.classList.add('pic');
    s.innerHTML = `<img src="/img/pl2/${PIC.has(k) ? k : 'other'}.webp" alt="" loading="lazy" decoding="async">`;
    return s;
  }
  s.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${P[k]}</svg>`;
  return s;
}
export const placeKey = (p) => (p.kind === 'biz' ? (BIZ.includes(p.biz) ? p.biz : 'other') : KINDS.includes(p.kind) ? p.kind : 'event');
export const placeIcon = (p) => icon(placeKey(p));

// アイコンで選ぶ（ラジオボタン）。.value で読み書き・change イベント
export function iconPicker(name, keys, label, value) {
  const box = document.createElement('div');
  box.className = 'icon-pick';
  box.setAttribute('role', 'radiogroup');
  for (const k of keys) {
    const r = document.createElement('input');
    Object.assign(r, { type: 'radio', name, value: k, checked: k === value });
    const l = document.createElement('label');
    l.append(r, icon(k), Object.assign(document.createElement('span'), { textContent: label(k) }));
    box.append(l);
  }
  Object.defineProperty(box, 'value', {
    get: () => box.querySelector('input:checked')?.value || keys[0],
    set: (v) => { for (const r of box.querySelectorAll('input')) r.checked = r.value === v; },
  });
  return box;
}
