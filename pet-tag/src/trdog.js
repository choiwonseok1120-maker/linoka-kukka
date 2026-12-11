// 출석 코스의 강아지 놀이：누르는 방법마다 다른 반응（최대 2초 안에 반응）
// - 한 번 탭：8가지 동작 중 랜덤
// - 두 번 탭（더블탭）：공중 두 바퀴 + 하트 두 개
// - 꾹 누르기：점프 준비（웅크리고 부르르）→ 손을 떼면
//     ~1초：앞으로 폴짝 / 1~1.5초：화면 밖으로 달려 나갔다가 반대쪽에서 돌아옴 /
//     1.5~2초：아주 높이 슈퍼 점프 + 반짝 / 2초가 되면 저절로 로켓 대시
import { el } from './core.js';
import { lang } from './i18n.js';

const BARK = { ja: 'ワン!', ko: '멍!', en: 'Woof!' };
const ease = 'cubic-bezier(.3,.7,.4,1)';

export function dogToy(dog, move, body, puff) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let busy = null; // 지금 하고 있는 동작（새로 누르면 멈추고 새 동작）
  let down = 0;
  let charge = null;
  let autoT = 0;
  let tapT = 0;
  let lastTap = 0;
  let lastPick = -1;

  const stop = () => {
    for (const a of [...body.getAnimations(), ...move.getAnimations()]) if (a.id === 'toy') a.cancel();
    dog.querySelectorAll('.toy-fx').forEach((x) => x.remove());
  };
  // spin：몸 가운데를 축으로 돈다（발끝 축이면 거꾸로 설 때 땅 밑으로 꺼져 보인다）
  const anim = (node, frames, { spin, ...opts } = {}) => {
    if (spin) node.style.transformOrigin = '50% 50%';
    const a = node.animate(frames, { duration: 700, easing: ease, ...opts });
    a.id = 'toy';
    return a.finished.catch(() => {}).finally(() => { if (spin) node.style.transformOrigin = ''; });
  };
  // 하트·별·말풍선이 떠올랐다 사라진다
  const fx = (text, cls = '', { x = 0, y = 0, dx = 0, dy = -34, delay = 0, dur = 900 } = {}) => {
    const n = el('b', { class: `toy-fx ${cls}` }, text);
    n.style.left = `${40 + x}px`;
    n.style.top = `${-6 + y}px`;
    dog.append(n);
    n.animate([{ opacity: 0, transform: 'translate(0,6px) scale(.5)' }, { opacity: 1, transform: 'translate(0,0) scale(1.15)', offset: 0.25 },
      { opacity: 0, transform: `translate(${dx}px,${dy}px) scale(1)` }], { duration: dur, delay, easing: 'ease-out', fill: 'both' })
      .finished.then(() => n.remove()).catch(() => n.remove());
  };
  // 화면 밖까지 거리（코스 오른쪽 끝 너머）
  const outR = () => { const r = (dog.closest('.card') || dog.parentElement).getBoundingClientRect(); const d = dog.getBoundingClientRect(); return r.right - d.left + 30; };
  const outL = () => { const r = (dog.closest('.card') || dog.parentElement).getBoundingClientRect(); const d = dog.getBoundingClientRect(); return -(d.right - r.left + 30); };
  const T = (x = 0, y = 0, r = 0, sx = 1, sy = 1, f = 1) => ({ transform: `translate(${x}px,${y}px) rotate(${r}deg) scale(${sx * f},${sy})` });

  // ---- 한 번 탭：8가지 ----
  const MOVES = [
    // 1. 빙글 점프 + 하트
    () => { fx('♥', 'heart'); puff(2); return anim(body, [T(0, 0, 0, 1.08, .92), T(0, -34, -200), T(0, -14, -330), T(0, 0, -360, 1.06, .94), T()], { duration: 800, spin: true }); },
    // 2. 높이 점프 + 별 반짝
    () => { puff(3); fx('✦', 'star', { x: -18, dx: -16 }); fx('✧', 'star', { x: 14, dx: 18, delay: 120 }); fx('✦', 'star', { x: -2, dy: -44, delay: 220 });
      return anim(body, [T(0, 0, 0, 1.1, .88), T(0, -46, -8, .94, 1.08), T(0, -50, 0), T(0, 0, 4, 1.1, .9), T()], { duration: 850 }); },
    // 3. 화면 밖으로 달려 나갔다가 왼쪽에서 다시 들어옴
    async () => { puff(4); await anim(move, [{ transform: 'translateX(0)' }, { transform: `translateX(${outR()}px)` }], { duration: 520, easing: 'cubic-bezier(.5,0,.9,.6)' });
      await anim(move, [{ transform: `translateX(${outL()}px)` }, { transform: 'translateX(0)' }], { duration: 560, easing: 'cubic-bezier(.2,.7,.3,1)' }); puff(2); },
    // 4. 데굴데굴 구르기
    () => { puff(2); return anim(body, [T(), T(-6, -4, -90, 1, .9), T(-10, -6, -180), T(-6, -4, -270, 1, .9), T(0, 0, -360), T()], { duration: 900, easing: 'ease-in-out', spin: true }); },
    // 5. 신나서 엉덩이 흔들기 + ♪
    () => { fx('♪', 'note', { x: -24, dx: -14 }); fx('♫', 'note', { x: 12, dx: 12, delay: 250 });
      return anim(body, [T(), T(0, 0, -9), T(0, 0, 9), T(0, 0, -9), T(0, 0, 9), T(0, 0, -6), T(0, 0, 6), T()], { duration: 800, easing: 'ease-in-out' }); },
    // 6. 놀자 인사（엎드렸다 벌떡）+ 멍!
    () => { fx(BARK[lang] || BARK.en, 'bark', { x: 8, dy: -20, dur: 1000 });
      return anim(body, [T(), T(0, 6, 14, 1.06, .86), T(0, 6, 14, 1.06, .86), T(0, -14, -6, .96, 1.06), T()], { duration: 800 }); },
    // 7. 뒤돌아 두리번두리번
    () => { fx('?', 'note', { x: -30, dx: -8, dur: 1000 });
      return anim(body, [T(), T(0, 0, 0, 1, 1, -1), T(0, -4, 6, 1, 1, -1), T(0, 0, -4, 1, 1, -1), T(0, 0, 0, 1, 1, -1), T()], { duration: 1100, easing: 'ease-in-out' }); },
    // 8. 우다다（앞뒤로 정신없이 달리기）
    () => { puff(3); return anim(move, [{ transform: 'translateX(0)' }, { transform: 'translateX(34px)' }, { transform: 'translateX(-22px) scaleX(-1)' }, { transform: 'translateX(28px)' }, { transform: 'translateX(-10px) scaleX(-1)' }, { transform: 'translateX(0)' }], { duration: 1000, easing: 'ease-in-out' }); },
  ];
  const randomMove = () => { let i; do i = Math.floor(Math.random() * MOVES.length); while (i === lastPick); lastPick = i; return MOVES[i](); };

  // ---- 더블탭：공중 두 바퀴 + 하트 두 개 ----
  const doubleTap = () => { puff(3); fx('♥', 'heart', { x: -14, dx: -18 }); fx('♥', 'heart', { x: 12, dx: 16, delay: 150 });
    return anim(body, [T(0, 0, 0, 1.1, .88), T(0, -40, -360), T(0, -44, -720), T(0, 0, -720, 1.08, .92), T(0, 0, -720)], { duration: 950, spin: true }); };

  // ---- 꾹 누르기：떼는 순간 ----
  const release = (ms) => {
    if (ms < 1000) { puff(3); return anim(body, [T(0, 0, 0, 1.12, .86), T(16, -26, -8), T(26, 0, 0, 1.06, .94), T()], { duration: 650 }); }
    if (ms < 1500) return MOVES[2]();
    if (ms < 2000) { puff(4); fx('✦', 'star', { x: -20, dx: -24, dy: -60 }); fx('✧', 'star', { x: 16, dx: 22, dy: -60, delay: 80 }); fx('✦', 'star', { x: -2, dy: -76, delay: 160 });
      return anim(body, [T(0, 0, 0, 1.15, .82), T(0, -78, -14, .9, 1.12), T(0, -84, -360), T(0, 0, -360, 1.12, .86), T(0, 0, -360)], { duration: 1100, spin: true }); }
    // 2초：로켓 대시（빨리 나갔다가 미끄러지며 돌아옴）
    return (async () => { puff(5); fx('💨', 'note', { x: -40, dx: -20, dy: -6 });
      await anim(move, [{ transform: 'translateX(0)' }, { transform: `translateX(${outR()}px)` }], { duration: 300, easing: 'cubic-bezier(.6,0,1,.6)' });
      await anim(move, [{ transform: `translateX(${outL()}px)` }, { transform: 'translateX(14px)' }, { transform: 'translateX(0)' }], { duration: 620, easing: 'cubic-bezier(.2,.8,.3,1)' });
      puff(3); fx('♥', 'heart'); })();
  };

  const play = (fn) => { stop(); busy = Promise.resolve(fn()).finally(() => { busy = null; }); };
  const endCharge = () => { clearTimeout(autoT); charge?.cancel(); charge = null; dog.classList.remove('charge', 'charge2', 'charge3'); };

  dog.addEventListener('contextmenu', (e) => e.preventDefault());
  dog.addEventListener('pointerdown', (e) => {
    if (reduce || dog.classList.contains('go')) return;
    e.preventDefault();
    dog.setPointerCapture?.(e.pointerId);
    down = performance.now();
    // 0.3초 넘게 누르고 있으면 점프 준비（점점 세게 부르르）
    autoT = setTimeout(() => {
      stop();
      dog.classList.add('charge');
      charge = body.animate([T(0, 2, 0, 1.06, .9), T(-1, 3, -2, 1.08, .88), T(1, 3, 2, 1.08, .88), T(0, 2, 0, 1.06, .9)], { duration: 160, iterations: Infinity });
      setTimeout(() => dog.classList.contains('charge') && dog.classList.add('charge2'), 700);
      setTimeout(() => dog.classList.contains('charge') && dog.classList.add('charge3'), 1200);
      autoT = setTimeout(() => { endCharge(); down = 0; play(() => release(2000)); }, 1700); // 누른 지 2초가 되면 저절로
    }, 300);
  });
  const up = () => {
    if (!down) return;
    const ms = performance.now() - down;
    down = 0;
    const charging = dog.classList.contains('charge');
    endCharge();
    if (charging || ms >= 300) { play(() => release(ms)); return; }
    // 짧은 탭：더블탭인지 0.25초만 기다려 본다
    const now = performance.now();
    if (now - lastTap < 280) { clearTimeout(tapT); lastTap = 0; play(doubleTap); return; }
    lastTap = now;
    tapT = setTimeout(() => play(randomMove), 250);
  };
  dog.addEventListener('pointerup', up);
  dog.addEventListener('pointercancel', () => { down = 0; endCharge(); });
  return { busy: () => busy };
}
