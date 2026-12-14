// 커뮤니티 만화. 글자는 그림에 넣지 않고 말풍선으로 얹는다（언어 바꾸기・수정이 쉬움）
// at：말풍선 위치（얼굴・중요한 곳을 피해서）
export const COMICS = [{
  id: 'catwin', dir: '/img/comic/catwin', title: 'cwT', tag: 'rule_cat', ratio: '4/5', v: '-v3',
  panels: [
    { bubbles: [{ key: 'cw1b', at: 'left:3%;top:3%' }], cap: 'cw1c' },
    { bubbles: [{ key: 'cw2b', at: 'left:3%;top:3%' }], cap: 'cw2c' },
    { bubbles: [{ key: 'cw3a', cls: 'th', at: 'left:3%;top:3%' }], cap: 'cw3c' },
    { bubbles: [{ key: 'cw4b', at: 'right:4%;top:12%' }], cap: 'cw4c' },
    { bubbles: [{ key: 'cw5b', cls: 'shout', at: 'left:3%;top:3%' }], cap: 'cw5c' },
    { bubbles: [{ key: 'cw6b', cls: 'th', at: 'left:3%;top:3%' }], cap: 'cw6c' },
    { bubbles: [{ key: 'cwS7', cls: 'sfx', at: 'right:4%;top:12%' }], cap: 'cw7c' },
    { bubbles: [{ key: 'cw8b', at: 'left:3%;top:3%' }], cap: 'cw8c' },
    { bubbles: [{ key: 'cw9b', cls: 'th', at: 'left:3%;top:3%' }], cap: 'cw9c' },
  ],
  story: 'cwStory', tipH: 'cwTipH', tips: ['cwTip1', 'cwTip2', 'cwTip3', 'cwTip4', 'cwTip5'],
}, {
  // 실화：니가타, 강풍에 열린 현관문（まいどなニュース 2025）
  id: 'hime', dir: '/img/comic/hime', title: 'hmT', tag: 'rule_cat', ratio: '4/5', v: '-v5',
  panels: [
    { bubbles: [{ key: 'hm1b', at: 'left:3%;top:3%' }], cap: 'hm1c' },
    { bubbles: [{ key: 'hmS2', cls: 'sfx', at: 'left:6%;top:10%' }], cap: 'hm2c' },
    { bubbles: [], cap: 'hm3c' },
    { bubbles: [{ key: 'hm4b', cls: 'th', at: 'left:3%;top:3%' }], cap: 'hm4c' },
    { bubbles: [{ key: 'hm5b', at: 'left:3%;top:3%' }], cap: 'hm5c' },
    { bubbles: [{ key: 'hm6b', cls: 'th', at: 'left:3%;top:3%' }], cap: 'hm6c' },
    { bubbles: [{ key: 'hm7b', at: 'left:3%;top:3%' }, { key: 'hmS7', cls: 'sfx joy', at: 'left:17%;top:41%' }], cap: 'hm7c' },
    { bubbles: [{ key: 'hm8a', cls: 'th', at: 'left:2%;top:3%' }, { key: 'hm8b', cls: 'th', at: 'right:2%;top:12%' }], cap: 'hm8c' },
    { bubbles: [{ key: 'hm9b', at: 'left:3%;top:3%' }, { key: 'hmS9', cls: 'sfx joy', at: 'left:44%;top:21%' }], cap: 'hm9c' },
  ],
  story: 'hmStory', tipH: 'hmTipH', tips: ['hmTip1', 'hmTip2', 'hmTip3', 'hmTip4'],
  src: { name: 'まいどなニュース（2025年9月）', url: 'https://maidonanews.jp/article/16013352' },
}, {
  // 실화：구마모토 지진, 목걸이 전화번호（Hint-Pot 2026）
  id: 'koharu', dir: '/img/comic/koharu', title: 'khT', tag: 'rule_dog', ratio: '4/5', v: '-v5',
  panels: [
    { bubbles: [{ key: 'kh1b', at: 'left:3%;top:3%' }], cap: 'kh1c' },
    { bubbles: [{ key: 'kh2b', cls: 'shout', at: 'left:3%;top:3%' }, { key: 'khS2', cls: 'sfx', at: 'left:8%;top:55%' }], cap: 'kh2c' },
    { bubbles: [{ key: 'kh3b', cls: 'shout', at: 'right:4%;top:12%' }], cap: 'kh3c' },
    { bubbles: [{ key: 'kh4b', cls: 'th', at: 'right:4%;top:12%' }], cap: 'kh4c' },
    { bubbles: [{ key: 'kh5b', cls: 'th', at: 'right:4%;top:12%' }], cap: 'kh5c' },
    { bubbles: [{ key: 'kh6b', at: 'left:3%;top:3%' }], cap: 'kh6c' },
    { bubbles: [{ key: 'kh7a', at: 'left:3%;top:3%' }, { key: 'khS7', cls: 'sfx joy', at: 'left:32%;top:52%' }], cap: 'kh7c' },
    { bubbles: [{ key: 'kh8b', cls: 'th', at: 'left:3%;top:3%' }], cap: 'kh8c' },
    { bubbles: [{ key: 'kh9b', at: 'left:3%;top:3%' }, { key: 'khS9', cls: 'sfx joy', at: 'left:44%;top:30%' }], cap: 'kh9c' },
  ],
  story: 'khStory', tipH: 'khTipH', tips: ['khTip1', 'khTip2', 'khTip3', 'khTip4'],
  src: { name: 'Hint-Pot（2026年）', url: 'https://hint-pot.jp/archives/336042/2' },
}, {
  // 실화：노토반도 지진, 맡겨 둔 집에서（まいどなニュース 2024）
  id: 'zun', dir: '/img/comic/zun', title: 'znT', tag: 'rule_cat', ratio: '4/5', v: '-v4',
  panels: [
    { bubbles: [{ key: 'zn1b', at: 'left:3%;top:3%' }], cap: 'zn1c' },
    { bubbles: [{ key: 'znS2', cls: 'sfx', at: 'left:5%;top:6%' }], cap: 'zn2c' },
    { bubbles: [{ key: 'zn3b', at: 'right:4%;top:12%' }], cap: 'zn3c' },
    { bubbles: [], cap: 'zn4c' },
    { bubbles: [{ key: 'zn5b', cls: 'th', at: 'left:3%;top:3%' }], cap: 'zn5c' },
    { bubbles: [{ key: 'zn6b', at: 'right:4%;top:12%' }], cap: 'zn6c' },
    { bubbles: [{ key: 'znS7', cls: 'sfx', at: 'left:5%;top:6%' }, { key: 'zn7b', at: 'left:3%;top:53%' }], cap: 'zn7c' },
    { bubbles: [{ key: 'zn8b', cls: 'shout', at: 'left:3%;top:3%' }], cap: 'zn8c' },
    { bubbles: [{ key: 'znS9', cls: 'sfx', at: 'left:62%;top:28%' }], cap: 'zn9c' },
  ],
  story: 'znStory', tipH: 'znTipH', tips: ['znTip1', 'znTip2', 'znTip3', 'znTip4'],
  src: { name: 'まいどなニュース（2024年）', url: 'https://maidonanews.jp/article/15163977' },
}, {
  // 실화：효고현 단바시, 3km 떨어진 제재소의 남성이 1년 반 돌봄（神戸新聞NEXT 2022.5.18）
  id: 'chako', dir: '/img/comic/chako', title: 'chT', tag: 'rule_cat', ratio: '4/5', v: '-v5',
  panels: [
    { bubbles: [{ key: 'ch1b', at: 'left:46%;top:33%' }], cap: 'ch1c' },
    { bubbles: [{ key: 'ch2b', cls: 'th', at: 'left:3%;top:3%' }], cap: 'ch2c' },
    { bubbles: [{ key: 'ch3b', cls: 'shout', at: 'left:3%;top:3%' }], cap: 'ch3c' },
    { bubbles: [], cap: 'ch4c' },
    { bubbles: [{ key: 'ch5b', cls: 'th', at: 'right:4%;top:12%' }], cap: 'ch5c' },
    { bubbles: [{ key: 'ch6b', cls: 'th', at: 'left:3%;top:3%' }], cap: 'ch6c' },
    { bubbles: [], cap: 'ch7c' },
    { bubbles: [{ key: 'ch8b', at: 'left:3%;top:3%' }], cap: 'ch8c' },
    { bubbles: [{ key: 'ch9b', at: 'left:36%;top:3%' }, { key: 'ch9a', cls: 'th', at: 'left:2%;top:22%' }, { key: 'chS9', cls: 'sfx joy', at: 'left:58%;top:62%' }], cap: 'ch9c' },
  ],
  story: 'chStory', tipH: 'chTipH', tips: ['chTip1', 'chTip2', 'chTip3'],
  src: { name: '神戸新聞NEXT（2022年5月18日）', url: 'https://www.kobe-np.co.jp/news/tanba/202205/0015309195.shtml' },
}, {
  // 실화：네리마에서 이사 직후 탈출, 반년 뒤 20km 떨어진 스미다에서 보호（まいどなニュース 2019）
  id: 'kei', dir: '/img/comic/kei', title: 'keT', tag: 'rule_cat', ratio: '4/5', v: '-v3',
  panels: [
    { bubbles: [], cap: 'ke1c' },
    { bubbles: [{ key: 'ke2b', at: 'right:4%;top:12%' }], cap: 'ke2c' },
    { bubbles: [{ key: 'ke3b', cls: 'th', at: 'left:3%;top:3%' }], cap: 'ke3c' },
    { bubbles: [{ key: 'ke4b', cls: 'th', at: 'left:2%;top:3%' }], cap: 'ke4c' },
    { bubbles: [{ key: 'ke5b', at: 'right:22%;top:3%' }, { key: 'keS5', cls: 'sfx', at: 'left:4%;top:34%' }], cap: 'ke5c' },
    { bubbles: [{ key: 'ke6b', at: 'right:4%;top:12%' }], cap: 'ke6c' },
    { bubbles: [{ key: 'keS7', cls: 'sfx joy', at: 'right:4%;top:60%' }], cap: 'ke7c' },
    { bubbles: [{ key: 'ke8b', cls: 'th', at: 'left:3%;top:3%' }], cap: 'ke8c' },
    { bubbles: [{ key: 'ke9b', at: 'left:3%;top:3%' }], cap: 'ke9c' },
  ],
  story: 'keStory', tipH: 'keTipH', tips: ['keTip1', 'keTip2', 'keTip3', 'keTip4'],
  src: { name: 'まいどなニュース（2019年）', url: 'https://maidonanews.jp/article/14513273' },
}, {
  // 실화：산책 중 고함에 놀라 목걸이가 빠져 도망친 시바견, 5일째 밭에서（まいどなニュース 2021.7）
  id: 'hokuto', dir: '/img/comic/hokuto', title: 'hkT', tag: 'rule_dog', ratio: '4/5', v: '-v8',
  // 만화 9장 + 10장째 실제 이야기·예방법
  panels: [
    { bubbles: [{ key: 'hk1b', cls: 'shout', at: 'left:38%;top:4%' }], cap: 'hk1c' },
    { bubbles: [], cap: 'hk2c' },
    { bubbles: [{ key: 'hk3b', cls: 'shout', at: 'right:4%;top:11%' }, { key: 'hkS3', cls: 'sfx', at: 'left:4%;top:54%' }], cap: 'hk3c' },
    { bubbles: [{ key: 'hkS4', cls: 'sfx', at: 'left:4%;top:5%' }, { key: 'hk4b', cls: 'shout', at: 'left:4%;top:53%' }], cap: 'hk4c' },
    { bubbles: [{ key: 'hk5b', cls: 'th', at: 'left:36%;top:4%' }], cap: 'hk5c' },
    { bubbles: [{ key: 'hk6b', at: 'left:38%;top:4%' }], cap: 'hk6c' },
    { bubbles: [{ key: 'hk9b', at: 'right:4%;top:11%' }], cap: 'hk9c' },
    { bubbles: [{ key: 'hk10a', cls: 'th', at: 'left:36%;top:1%' }, { key: 'hk10b', at: 'left:40%;top:21%' }, { key: 'hkS10', cls: 'sfx', at: 'left:56%;top:33%' }, { key: 'hkS10b', cls: 'sfx joy', at: 'right:6%;top:58%' }], cap: 'hk10c' },
    { bubbles: [{ key: 'hkS11', cls: 'sfx joy', at: 'left:54%;top:45%' }], cap: 'hk11c' },
  ],
  story: 'hkStory', tipH: 'hkTipH', tips: ['hkTip1', 'hkTip2', 'hkTip3', 'hkTip4'],
  src: { name: 'まいどなニュース（2021年7月）', url: 'https://maidonanews.jp/article/14388083' },
}, {
  id: 'kuro', dir: '/img/comic/kuro', title: 'krT', tag: 'rule_dog', ratio: '4/5', v: '-v1',
  panels: [
    { bubbles: [{ key: 'kr1b', at: 'right:4%;top:6%' }], cap: 'kr1c' },
    { bubbles: [{ key: 'krS2', cls: 'sfx', at: 'right:22%;top:3%' }, { key: 'kr2b', cls: 'shout', at: 'left:42%;top:55%' }], cap: 'kr2c' },
    { bubbles: [{ key: 'kr3b', at: 'left:4%;top:4%' }], cap: 'kr3c' },
    { bubbles: [{ key: 'kr4b', at: 'left:34%;top:5%' }], cap: 'kr4c' },
    { bubbles: [{ key: 'kr5b', at: 'left:4%;top:3%' }, { key: 'krS5', cls: 'sfx', at: 'right:6%;top:56%' }], cap: 'kr5c' },
    { bubbles: [{ key: 'kr6b', cls: 'th', at: 'right:4%;top:5%' }], cap: 'kr6c' },
    { bubbles: [{ key: 'kr7b', cls: 'shout', at: 'left:30%;top:3%' }, { key: 'kr7a', cls: 'th', at: 'left:4%;top:52%' }], cap: 'kr7c' },
    { bubbles: [{ key: 'kr8b', at: 'right:4%;top:5%' }, { key: 'krS8', cls: 'sfx joy', at: 'left:36%;top:30%' }], cap: 'kr8c' },
    { bubbles: [{ key: 'kr9b', at: 'left:4%;top:5%' }], cap: 'kr9c' },
  ],
  story: 'krStory', tipH: 'krTipH', tips: ['krTip1', 'krTip2', 'krTip3', 'krTip4'],
  src: { name: 'まいどなニュース（2021年1月）', url: 'https://maidonanews.jp/article/14065527' },
}, {
  id: 'ren', dir: '/img/comic/ren', title: 'rnT', tag: 'rule_cat', ratio: '4/5', v: '-v1',
  panels: [
    { bubbles: [{ key: 'rn1b', at: 'right:4%;top:6%' }], cap: 'rn1c' },
    { bubbles: [{ key: 'rn2b', cls: 'shout', at: 'left:8%;top:6%' }], cap: 'rn2c' },
    { bubbles: [{ key: 'rn3a', cls: 'th', at: 'right:4%;top:11%' }, { key: 'rn3b', at: 'right:24%;top:64%' }], cap: 'rn3c' },
    { bubbles: [{ key: 'rn4b', at: 'right:4%;top:6%' }, { key: 'rnS4', cls: 'sfx', at: 'right:8%;top:33%' }], cap: 'rn4c' },
    { bubbles: [{ key: 'rn5b', at: 'right:4%;top:11%' }], cap: 'rn5c' },
    { bubbles: [{ key: 'rn6b', cls: 'th', at: 'left:4%;top:4%' }], cap: 'rn6c' },
    { bubbles: [{ key: 'rn7b', at: 'right:6%;top:52%' }], cap: 'rn7c' },
    { bubbles: [{ key: 'rn8b', at: 'right:4%;top:6%' }, { key: 'rnS8', cls: 'sfx joy', at: 'left:30%;top:36%' }], cap: 'rn8c' },
    { bubbles: [{ key: 'rn9b', at: 'right:4%;top:6%' }], cap: 'rn9c' },
  ],
  story: 'rnStory', tipH: 'rnTipH', tips: ['rnTip1', 'rnTip2', 'rnTip3', 'rnTip4'],
  src: { name: 'ねとらぼ（2019年3月）', url: 'https://nlab.itmedia.co.jp/cont/articles/3288693/' },
}];
