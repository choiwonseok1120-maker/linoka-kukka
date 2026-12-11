// 커뮤니티 만화. 글자는 그림에 넣지 않고 말풍선으로 얹는다（언어 바꾸기・수정이 쉬움）
// at：말풍선 위치（얼굴・중요한 곳을 피해서）
export const COMICS = [{
  id: 'catwin', dir: '/img/comic/catwin', title: 'cwT', tag: 'rule_cat',
  panels: [
    { bubbles: [{ key: 'cw1b', at: 'left:12%;top:13%' }], cap: 'cw1c' },
    { bubbles: [{ key: 'cw2b', at: 'right:3%;top:3%' }] },
    { bubbles: [{ key: 'cw3a', cls: 'th', at: 'right:3%;top:58%' }, { key: 'cw3b', cls: 'th', at: 'right:3%;top:73%' }] },
    { bubbles: [{ key: 'cw4b', at: 'right:3%;top:3%' }], cap: 'cw4c' },
    { bubbles: [{ key: 'cw5b', cls: 'shout', at: 'right:4%;top:40%' }], cap: 'cw5c' },
    { bubbles: [{ key: 'cw6b', at: 'right:3%;top:3%' }] },
  ],
  tipH: 'cwTipH', tips: ['cwTip1', 'cwTip2', 'cwTip3', 'cwTip4', 'cwTip5'],
}, {
  // 실화：니가타, 강풍에 열린 현관문（まいどなニュース 2025）
  id: 'hime', dir: '/img/comic/hime', title: 'hmT', tag: 'rule_cat', ratio: '1/1',
  panels: [
    { bubbles: [], cap: 'hm1c' },
    { bubbles: [], cap: 'hm2c' },
    { bubbles: [{ key: 'hm3b', cls: 'th', at: 'right:4%;top:12%' }] },
    { bubbles: [{ key: 'hm4b', at: 'right:3%;top:12%' }], cap: 'hm4c' },
    { bubbles: [{ key: 'hm5b', at: 'left:3%;top:70%' }] },
    { bubbles: [{ key: 'hm6b', at: 'left:3%;top:3%' }], cap: 'hm6c' },
  ],
  tipH: 'hmTipH', tips: ['hmTip1', 'hmTip2', 'hmTip3', 'hmTip4'],
  src: { name: 'まいどなニュース（2025年9月）', url: 'https://maidonanews.jp/article/16013352' },
}, {
  // 실화：구마모토 지진, 목걸이 전화번호（Hint-Pot 2026）
  id: 'koharu', dir: '/img/comic/koharu', title: 'khT', tag: 'rule_dog', ratio: '1/1',
  panels: [
    { bubbles: [], cap: 'kh1c' },
    { bubbles: [{ key: 'kh2b', cls: 'shout', at: 'right:3%;top:12%' }] },
    { bubbles: [{ key: 'kh3b', cls: 'shout', at: 'left:3%;top:4%' }] },
    { bubbles: [{ key: 'kh4b', at: 'left:3%;top:3%' }] },
    { bubbles: [{ key: 'kh5b', at: 'left:3%;top:3%' }], cap: 'kh5c' },
    { bubbles: [{ key: 'kh6b', at: 'left:30%;top:3%' }], cap: 'kh6c' },
  ],
  tipH: 'khTipH', tips: ['khTip1', 'khTip2', 'khTip3', 'khTip4'],
  src: { name: 'Hint-Pot（2026年）', url: 'https://hint-pot.jp/archives/336042/2' },
}, {
  // 실화：노토반도 지진, 맡겨 둔 집에서（まいどなニュース 2024）
  id: 'zun', dir: '/img/comic/zun', title: 'znT', tag: 'rule_cat', ratio: '1/1',
  panels: [
    { bubbles: [], cap: 'zn1c' },
    { bubbles: [], cap: 'zn2c' },
    { bubbles: [{ key: 'zn3b', at: 'right:3%;top:12%' }], cap: 'zn3c' },
    { bubbles: [{ key: 'zn4b', cls: 'th', at: 'left:3%;top:3%' }] },
    { bubbles: [{ key: 'zn5b', cls: 'shout', at: 'left:3%;top:3%' }], cap: 'zn5c' },
    { bubbles: [], cap: 'zn6c' },
  ],
  tipH: 'znTipH', tips: ['znTip1', 'znTip2', 'znTip3', 'znTip4'],
  src: { name: 'まいどなニュース（2024年）', url: 'https://maidonanews.jp/article/15163977' },
}];
