// トップページ・404：言語の切り替えと、見本の写真の「何枚目か」の表示（データベースは使わない）
import '../i18n.js';

const strip = document.querySelector('.mini-photos');
const hint = document.querySelector('.mini-hint');
if (strip && hint) {
  const n = strip.children.length;
  strip.addEventListener('scroll', () => {
    const i = Math.round(strip.scrollLeft / strip.clientWidth) + 1;
    hint.textContent = `← ${Math.min(n, Math.max(1, i))} / ${n} →`;
  }, { passive: true });
}
