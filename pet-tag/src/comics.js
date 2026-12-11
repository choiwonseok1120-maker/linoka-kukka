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
}];
