// /lost：迷子・発見（いま探している子たち・再会できた子たち・見つけた/なくした時にすること）
import '../i18n.js';
import { showLostList, showReunited } from '../lostlist.js';
import { showLostMap } from '../lostmap.js';

showLostList(document.querySelector('#lost-list'), { full: true });
showReunited(document.querySelector('#reunited-list'));
showLostMap(document.querySelector('#lost-map'));
