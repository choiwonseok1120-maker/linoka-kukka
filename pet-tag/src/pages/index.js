// トップページ・404：言語の切り替えと、見本の写真ギャラリー（データベースは使わない）
import '../i18n.js';
import { gallery } from '../gallery.js';

const strip = document.querySelector('.mini-photos');
if (strip) strip.replaceWith(gallery([...strip.querySelectorAll('img')], { className: 'mini' }));
