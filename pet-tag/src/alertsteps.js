// 미아 알림 안내（짧게）: 확산 한 줄 + 범위（1.7km → 5km → 10km）+ 찾으면 꼭 끄기
// 홈（우리 아이 등록하기）과 이름표 없는 등록 카드에서 함께 쓴다. 데이터베이스는 쓰지 않는다（홈을 가볍게）
import { t } from './i18n.js';

function el(tag, cls, ...kids) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  e.append(...kids);
  return e;
}

// 맨 위 제목：잃어버린 아이는 대부분 SNS 공유로 찾는다 → 멍캣은 주변 자동 알림으로 확산을 시작
export const spreadHead = () => el('div', 'spread-head', el('b', '', `📣 ${t('spreadLeadH')}`), el('p', '', t('spreadText')));

export function alertSteps() {
  return el('div', 'alert-steps', el('p', '', `🔔 ${t('alertRange')}`), el('p', 'small', `⚠ ${t('alertFoundNote')}`));
}
