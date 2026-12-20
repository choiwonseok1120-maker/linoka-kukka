// 미아 모드를 켠 뒤 주변 알림까지 남은 시간（5분）카운트다운 + 큰 취소 버튼
// - 마지막 1분은 빨간 화면으로 강조（진짜 알림이 가니까）
// - 밤 10시~아침 7시（도쿄）에 보낼 차례가 되면：「밤에도 받기」회원에게는 5분 뒤, 나머지는 아침 7시라고 안내
// - 창을 닫아도 알림은 서버가 보낸다. 다시 열면 남은 시간이 그대로 보인다（lostAt）
// 서버（functions/alertlogic.js 의 STAGES[0].afterMin・LIMITS.quiet*）와 같은 숫자를 쓴다
import { el, t } from './core.js';

export const DELAY_MIN = 5;
const QUIET_FROM = 22;
const QUIET_TO = 7;
const tokyoHour = (ms) => new Date(ms + 9 * 3600e3).getUTCHours();
const isQuiet = (ms) => { const h = tokyoHour(ms); return h >= QUIET_FROM || h < QUIET_TO; };
// 첫 알림 시각：켠 지 5분 뒤（밤이면 「밤에도 받기」회원에게만 이때 가고, 나머지는 아침 7시）
const sendTime = (startMs) => startMs + DELAY_MIN * 60e3;

const key = (tagId) => `lostAt:${tagId}`;
export const markLostStart = (tagId) => localStorage.setItem(key(tagId), String(Date.now()));
export const clearLostStart = (tagId) => localStorage.removeItem(key(tagId));
// 켠 시각：프로필의 lostAt（다른 기기・창을 닫았다 열어도 같음）, 없으면 이 기기에 남긴 시각
export function lostStart(tagId, d) {
  const srv = d?.lostAt?.toMillis?.();
  if (srv) return srv;
  const v = Number(localStorage.getItem(key(tagId)));
  return Number.isFinite(v) && v > 0 ? v : 0;
}
// 아직 첫 알림 전（카운트다운을 보여 줄 때）인가
export const beforeSend = (tagId, d) => { const s = lostStart(tagId, d); return !!s && Date.now() < sendTime(s); };

export function alertCountdown(tagId, d, onCancel) {
  const start = lostStart(tagId, d);
  const at = sendTime(start);
  const night = isQuiet(at);
  const big = el('b', { class: 'cd-time' });
  const line = el('p', { class: 'cd-line' });
  const cancel = el('button', { type: 'button', class: 'cd-cancel' }, t('cdCancel'));
  cancel.addEventListener('click', async () => { cancel.disabled = true; try { await onCancel(); } finally { cancel.disabled = false; } });
  const box = el('div', { class: 'cd-box' }, big, line, cancel, el('p', { class: 'small cd-night' }, night ? t('cdNightLine') : t('cdNightNote')));
  let timer;
  const tick = () => {
    if (!box.isConnected && timer) { clearInterval(timer); return; }
    const left = at - Date.now();
    if (left <= 0) {
      clearInterval(timer);
      box.className = 'cd-box sent';
      box.replaceChildren(el('p', { class: 'cd-line' }, `🔔 ${night ? t('cdSentNight') : t('cdSent')}`));
      return;
    }
    const s = Math.ceil(left / 1000);
    big.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    const lastMin = s <= 60;
    line.textContent = lastMin ? t('cdLastMin', { s }) : t('cdLine');
    box.className = `cd-box${lastMin ? ' urgent' : ''}`;
  };
  tick();
  timer = setInterval(tick, 1000);
  return box;
}
