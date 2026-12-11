// 출석 코스의 강아지 놀이：누르는 방법마다 다른 반응（최대 2초 안에 반응）
// - 한 번 탭：8가지 동작 중 랜덤
// - 두 번 탭（더블탭）：공중 두 바퀴 + 하트 두 개
// - 꾹 누르기：점프 준비（웅크리고 부르르）→ 손을 떼면
//     ~1초：앞으로 폴짝 / 1~1.5초：화면 밖으로 달려 나갔다가 반대쪽에서 돌아옴 /
//     1.5~2초：아주 높이 슈퍼 점프 + 반짝 / 2초가 되면 저절로 로켓 대시
import { el } from './core.js';
import { lang } from './i18n.js';

const BARK = { ja: 'ワン!', ko: '멍!', en: 'Woof!' };

// 손그림 애니메이션（그림을 한 줄로 이어 붙인 파일）
// 0~7 달리기 · 8~11 점프 · 12~15 앉아서 꼬리 흔들기
// 32장짜리（2번째 그림이 있는 동물）：16~23 제자리 돌기（45°씩）· 24~27 뒤돌기（정면을 거쳐）· 28 돌아보기 · 29 놀자 자세 · 30 멍! · 31 배 보이고 눕기
const SETS = {
  run: { f: [0, 1, 2, 3, 4, 5, 6, 7], ms: 80 }, jump: { f: [8, 9, 10, 10, 11], ms: 110, once: true },
  sit: { f: [12, 13, 14, 15, 14, 13], ms: 150 }, wag: { f: [12, 13, 14, 15], ms: 70 },
  spin: { f: [16, 17, 18, 19, 20, 21, 22, 23], ms: 65 }, turn: { f: [24, 25, 26, 27], ms: 75, once: true },
  look: { f: [28], ms: 1000, once: true }, bow: { f: [29], ms: 1000, once: true }, bark: { f: [30], ms: 1000, once: true }, roll: { f: [31], ms: 1000, once: true },
};
// 동물（7일 완주할 때마다 다음 친구로）
export const PETS = [
  { id: 'poodle', frames: 32, icon: '🐩' },
  { id: 'cat', frames: 16, icon: '🐱' },
  { id: 'shiba', frames: 16, icon: '🐕' },
];
export function spritePlayer(node, frames = 16) {
  node.style.backgroundSize = `${frames * 100}% 100%`;
  let mode = '';
  let i = 0;
  let timer = 0;
  const show = (k) => { node.style.backgroundPosition = `${(k / (frames - 1)) * 100}% 0`; };
  const set = (m) => {
    if (m === mode && !SETS[m].once) return;
    mode = m; i = 0; clearInterval(timer);
    const s = SETS[m];
    show(s.f[0]);
    timer = setInterval(() => {
      i++;
      if (i >= s.f.length) { if (s.once) { clearInterval(timer); return; } i = 0; }
      show(s.f[i]);
    }, s.ms);
  };
  const rich = frames >= 32;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { show(12); return { set: () => {}, rich: false }; }
  set('sit');
  return { set, rich };
}
const ease = 'cubic-bezier(.3,.7,.4,1)';

export function dogToy(dog, move, body, puff, sprite = { set() {} }) {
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
    // 1. 빙글 점프 + 하트（2번째 그림이 있으면：제자리에서 꼬리 쫓아 진짜로 한 바퀴 반）
    () => sprite.rich ? spinInPlace(1.5, 1) : (() => { sprite.set('jump'); fx('♥', 'heart'); puff(2); return anim(body, [T(0, 0, 0, 1.08, .92), T(0, -34, -200), T(0, -14, -330), T(0, 0, -360, 1.06, .94), T()], { duration: 800, spin: true }); })(),
    // 2. 높이 점프 + 별 반짝
    () => { sprite.set('jump'); puff(3); fx('✦', 'star', { x: -18, dx: -16 }); fx('✧', 'star', { x: 14, dx: 18, delay: 120 }); fx('✦', 'star', { x: -2, dy: -44, delay: 220 });
      return anim(body, [T(0, 0, 0, 1.1, .88), T(0, -46, -8, .94, 1.08), T(0, -50, 0), T(0, 0, 4, 1.1, .9), T()], { duration: 850 }); },
    // 3. 화면 밖으로 달려 나갔다가 왼쪽에서 다시 들어옴
    async () => { sprite.set('run'); puff(4); await anim(move, [{ transform: 'translateX(0)' }, { transform: `translateX(${outR()}px)` }], { duration: 520, easing: 'cubic-bezier(.5,0,.9,.6)' });
      await anim(move, [{ transform: `translateX(${outL()}px)` }, { transform: 'translateX(0)' }], { duration: 560, easing: 'cubic-bezier(.2,.7,.3,1)' }); puff(2); },
    // 4. 데굴데굴 구르기（2번째 그림이 있으면：벌러덩 누워 배 보이고 꼼지락）
    () => sprite.rich ? (() => { sprite.set('roll'); puff(2); fx('♥', 'heart', { x: 6, dy: -26, delay: 250 });
      return anim(body, [T(), T(-4, 2, -8), T(4, 2, 8), T(-4, 2, -8), T(4, 2, 8), T(0, 0, 0)], { duration: 1000, easing: 'ease-in-out' }); })() : (() => { sprite.set('jump'); puff(2); return anim(body, [T(), T(-6, -4, -90, 1, .9), T(-10, -6, -180), T(-6, -4, -270, 1, .9), T(0, 0, -360), T()], { duration: 900, easing: 'ease-in-out', spin: true }); })(),
    // 5. 신나서 꼬리 붕붕 + ♪
    () => { sprite.set('wag'); fx('♪', 'note', { x: -24, dx: -14 }); fx('♫', 'note', { x: 12, dx: 12, delay: 250 });
      return anim(body, [T(), T(0, 0, -9), T(0, 0, 9), T(0, 0, -9), T(0, 0, 9), T(0, 0, -6), T(0, 0, 6), T()], { duration: 800, easing: 'ease-in-out' }); },
    // 6. 놀자 인사（엎드렸다 벌떡）+ 멍!
    () => { if (sprite.rich) return playBow();
      sprite.set('wag'); fx(BARK[lang] || BARK.en, 'bark', { x: 8, dy: -20, dur: 1000 });
      return anim(body, [T(), T(0, 6, 14, 1.06, .86), T(0, 6, 14, 1.06, .86), T(0, -14, -6, .96, 1.06), T()], { duration: 800 }); },
    // 7. 뒤돌아 두리번두리번
    () => { if (sprite.rich) { sprite.set('look'); fx('?', 'note', { x: -30, dx: -8, dur: 1000 });
        return anim(body, [T(), T(0, -3, -6), T(0, 0, 4), T(0, -2, -4), T()], { duration: 1100, easing: 'ease-in-out' }); }
      sprite.set('sit'); fx('?', 'note', { x: -30, dx: -8, dur: 1000 });
      return anim(body, [T(), T(0, 0, 0, 1, 1, -1), T(0, -4, 6, 1, 1, -1), T(0, 0, -4, 1, 1, -1), T(0, 0, 0, 1, 1, -1), T()], { duration: 1100, easing: 'ease-in-out' }); },
    // 8. 우다다（앞뒤로 정신없이 달리기）
    () => sprite.rich ? zoomies() : (() => { sprite.set('run'); puff(3); return anim(move, [{ transform: 'translateX(0)' }, { transform: 'translateX(34px)' }, { transform: 'translateX(-22px) scaleX(-1)' }, { transform: 'translateX(28px)' }, { transform: 'translateX(-10px) scaleX(-1)' }, { transform: 'translateX(0)' }], { duration: 1000, easing: 'ease-in-out' }); })(),
  ];
  // ---- 2번째 그림（32장）이 있는 동물만 ----
  const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
  // 제자리 돌기：몸 방향이 45°씩 바뀌는 그림을 차례로（스티커를 돌리지 않는다）
  async function spinInPlace(turns, hearts) {
    sprite.set('spin'); puff(2);
    for (let h = 0; h < hearts; h++) fx('♥', 'heart', { x: h ? 12 : -14, dx: h ? 16 : -18, delay: 200 + h * 200 });
    const ms = 8 * 65 * turns;
    anim(body, [T(), T(0, -5), T(), T(0, -5), T(), T(0, -5), T()], { duration: ms, easing: 'ease-in-out' });
    await wait(ms);
    sprite.set('sit');
  }
  // 놀자 자세（엎드려 엉덩이 들기）→ 멍!
  async function playBow() {
    sprite.set('bow');
    await anim(body, [T(), T(0, 3, 0, 1.04, .96), T(0, 3, 0, 1.04, .96), T()], { duration: 650, easing: 'ease-in-out' });
    sprite.set('bark'); fx(BARK[lang] || BARK.en, 'bark', { x: 8, dy: -20, dur: 1000 });
    await anim(body, [T(), T(0, -6, -4), T()], { duration: 380 });
    await wait(350);
  }
  // 우다다：달리다가 정면을 거쳐 진짜로 뒤돌아서 반대로 달린다
  // move 의 transform 을 한 구간씩 이어 붙인다（fill 로 위치 유지 → 끝나면 stop() 이 지운다）
  async function zoomies() {
    let x = 0; let flip = 1;
    const tf = (nx, f) => `translateX(${nx}px) scaleX(${f})`;
    const go = async (to, dur) => { sprite.set('run'); const a = move.animate([{ transform: tf(x, flip) }, { transform: tf(to, flip) }], { duration: dur, easing: 'ease-in-out', fill: 'forwards' }); a.id = 'toy'; x = to; await a.finished.catch(() => {}); };
    const turn = async () => { sprite.set('turn'); await wait(4 * 75 + 40); flip = -flip; const a = move.animate([{ transform: tf(x, flip) }], { duration: 1, fill: 'forwards' }); a.id = 'toy'; };
    puff(3);
    await go(34, 380); await turn();
    await go(-24, 520); puff(2); await turn();
    await go(0, 300);
    for (const a of move.getAnimations()) if (a.id === 'toy') a.cancel();
  }

  const randomMove = () => { let i; do i = Math.floor(Math.random() * MOVES.length); while (i === lastPick); lastPick = i; return MOVES[i](); };

  // ---- 더블탭：공중 두 바퀴 + 하트 두 개 ----
  const doubleTap = () => sprite.rich ? spinInPlace(2, 2) : (() => { sprite.set('jump'); puff(3); fx('♥', 'heart', { x: -14, dx: -18 }); fx('♥', 'heart', { x: 12, dx: 16, delay: 150 });
    return anim(body, [T(0, 0, 0, 1.1, .88), T(0, -40, -360), T(0, -44, -720), T(0, 0, -720, 1.08, .92), T(0, 0, -720)], { duration: 950, spin: true }); })();

  // ---- 꾹 누르기：떼는 순간 ----
  const release = (ms) => {
    sprite.set(ms < 1000 || (ms >= 1500 && ms < 2000) ? 'jump' : 'run');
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

  const play = (fn) => { stop(); busy = Promise.resolve(fn()).finally(() => { busy = null; if (!down) sprite.set('sit'); }); };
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
