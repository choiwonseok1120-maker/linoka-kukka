// /lost：迷子・発見（いま探している子たち・再会できた子たち・見つけた/なくした時にすること）
import '../i18n.js';
import { showLostList, showReunited } from '../lostlist.js';
import { showLostMap } from '../lostmap.js';

showLostList(document.querySelector('#lost-list'), { full: true });
showReunited(document.querySelector('#reunited-list'));
showLostMap(document.querySelector('#lost-map'));

// 떠도는 아이를 봤어요（로그인・게시판 코드가 필요해서 나중에 불러온다）
const strayBox = document.querySelector('#stray');
if (strayBox) import('../board.js').then((m) => strayBox.replaceWith(m.straySection())).catch((e) => console.error(e));
