// プロフィール（メッセージ＋活動年表）を3言語の index.html に書き出すスクリプト
//   node tools/build-profile.js
// 内容を直すときはこのファイルの DATA を編集して実行。
// <!-- PROFILE:START --> 〜 <!-- PROFILE:END --> の間が書き換わります。
// 出典：旧サイト https://www.linoka.jp/about-us と経歴PDF（archive/profile/）
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');

const UI = {
  ja: { file: 'site/index.html', message: 'メッセージ', from: 'ヘンティネン・クミからのメッセージ', more: '続きを読む', history: '活動年表', count: n => `${n}件` },
  ko: { file: 'site/ko/index.html', message: '메시지', from: '헨티넨 쿠미의 메시지', more: '계속 읽기', history: '활동 연표', count: n => `${n}건` },
  en: { file: 'site/en/index.html', message: 'Message', from: 'A message from Kumi Henttinen', more: 'Read more', history: 'Activity record', count: n => `${n} items` },
};

const MESSAGE = {
  ja: [
    'LINOKA（リノカ）は漢字で表すと「梨乃花」、Kukka（クッカ）はフィンランド語で「花」という意味です。LINOKA Kukka は、私が2003年にフィンランドのエスポー市内で始めたドライ＆アーティフィシャルフラワーのアトリエの名前です。梨の名を冠した由来は、髙島屋大阪店に新たにオープンすることになった「10年先のモダンなフラワーショップ」というプロジェクトで、オープンの日に人生初の巨大な壺生けをした時にまで話がさかのぼります。',
    '山で選んだ梨の大木を切ってもらい生けたのですが、枯れ木のように見えた梨の大木から可憐な白い小さな花が咲き出し、初めてみる純白の梨の花があまりに美しく、心から花に感動したのを忘れることはありませんでした。このエピソードがずっとこころに残っており「初心にかえり、驚きや発見のある花を」という想いを「梨乃花 LINOKA」に込めたのです。',
    '13歳から池坊を学び、日本、イギリス、オランダ、フィンランドと、それぞれの異なった文化や風習から生まれてくるフラワーデザインを学びました。自然環境や歴史・文化・風習などに影響されて産まれた各国の花のスタイル。そのなかで私が感じたのは、植物への固定観念をなくして植物と真摯に向き合うこと。でもそれは決して「奇をてらう」ということではなく、尊敬の念をもって植物たちと接するということです。',
    '森に目を向けると、樹々の葉が風に吹かれ音を奏でていたり、大木のかたわらに妖精のような花々が咲き誇っていたり、足下にはきのこが顔を伸ばし、近くには湖が水をたたえていたりと、森の中はとてもドラマティックでまるでひとつの劇場のようです。そこでは、実にいきいきと自然の産物がそれぞれの役割を果たしているのです。',
    '花と人の生活は決して切り離すことはできません。インテリアとしての考え方も一つの要素として、建物の数だけ、部屋の数だけデザインは無限に広がっていきます。人間と自然物のコラボレーションは、私たちに無限の可能性と喜びと感動を与えてくれ、共に成長していきながら次世代へと継承していきます。',
    '私の提唱する「ノルディックフュージョン」とは北欧的融合という意味です。フラワーデザインは人と自然とのフュージョンです。森でくり広げられる劇のように、ドラマのある花、意味のある花、発見のある花を提案しています。',
  ],
  ko: [
    'LINOKA(리노카)는 한자로 「梨乃花(배꽃)」, Kukka(쿠카)는 핀란드어로 「꽃」이라는 뜻입니다. LINOKA Kukka는 제가 2003년 핀란드 에스포시에서 시작한 드라이 & 아티피셜 플라워 아틀리에의 이름입니다. 배(梨)의 이름을 붙인 사연은, 다카시마야 오사카점에 새로 문을 열게 된 「10년 앞을 내다본 모던한 플라워숍」 프로젝트에서, 오픈 당일 생애 처음으로 거대한 항아리 꽂이를 했던 때로 거슬러 올라갑니다.',
    '산에서 고른 커다란 배나무를 베어 와 꽂았는데, 마른 나무처럼 보이던 배나무에서 가련한 하얀 꽃이 피어나기 시작했습니다. 처음 본 새하얀 배꽃이 너무나 아름다워 마음 깊이 감동했던 그 순간을 잊을 수 없었습니다. 이 기억이 늘 마음에 남아 「초심으로 돌아가, 놀라움과 발견이 있는 꽃을」이라는 마음을 「梨乃花 LINOKA」에 담았습니다.',
    '13살 때부터 이케노보를 배웠고, 일본·영국·네덜란드·핀란드에서 각기 다른 문화와 풍습이 만들어 낸 플라워 디자인을 배웠습니다. 자연환경과 역사, 문화, 풍습의 영향 속에서 태어난 나라마다의 꽃 스타일. 그 속에서 제가 느낀 것은 식물에 대한 고정관념을 버리고 식물과 진지하게 마주하는 것이었습니다. 그것은 결코 「기발함을 노리는」 것이 아니라, 존경하는 마음으로 식물을 대하는 것입니다.',
    '숲을 바라보면 나뭇잎이 바람에 흔들리며 소리를 내고, 큰 나무 곁에는 요정 같은 꽃들이 피어 있고, 발밑에는 버섯이 고개를 내밀고, 가까이에는 호수가 물을 가득 머금고 있습니다. 숲속은 무척 드라마틱해서 마치 하나의 극장 같습니다. 그곳에서는 자연의 산물들이 저마다의 역할을 생생하게 해내고 있습니다.',
    '꽃과 사람의 생활은 결코 떼어 놓을 수 없습니다. 인테리어로서의 관점도 하나의 요소로, 건물의 수만큼, 방의 수만큼 디자인은 끝없이 넓어집니다. 사람과 자연의 협업은 우리에게 무한한 가능성과 기쁨과 감동을 주고, 함께 성장하며 다음 세대로 이어져 갑니다.',
    '제가 제안하는 「노르딕 퓨전」은 북유럽적인 융합이라는 뜻입니다. 플라워 디자인은 사람과 자연의 퓨전입니다. 숲에서 펼쳐지는 연극처럼, 드라마가 있는 꽃, 의미가 있는 꽃, 발견이 있는 꽃을 제안합니다.',
  ],
  en: [
    'Written in kanji, LINOKA becomes 梨乃花, “pear blossom”, and Kukka means “flower” in Finnish. LINOKA Kukka is the name of the dried and artificial flower atelier I started in Espoo, Finland, in 2003. The pear in the name goes back to a project at Takashimaya’s Osaka store, which was opening “a modern flower shop ten years ahead of its time”. On opening day, I made my first ever giant vase arrangement.',
    'I had a large pear tree chosen in the mountains cut and brought in. From what looked like dead wood, delicate little white flowers began to bloom. It was the first time I had seen pure white pear blossoms, and they moved me so deeply that I have never forgotten it. That memory stayed with me, and I put the wish to “return to the beginner’s mind and offer flowers full of wonder and discovery” into the name LINOKA.',
    'I began studying Ikenobo at 13, and went on to learn flower design in Japan, England, the Netherlands and Finland, each shaped by its own culture and customs. Every country’s style grew out of its natural environment, history and traditions. What I came to feel through all of this is the importance of letting go of fixed ideas about plants and facing them sincerely. That never means trying to be eccentric; it means treating plants with respect.',
    'Look into a forest: leaves make music in the wind, fairy-like flowers bloom beside great trees, mushrooms peek out underfoot, and a lake lies brimming nearby. The forest is dramatic, like a theatre, where every natural thing plays its part with real vitality.',
    'Flowers and human life can never be separated. With interiors as one element, design expands endlessly, as many ways as there are buildings and rooms. The collaboration between people and nature brings us endless possibility, joy and emotion, and as we grow together it is passed on to the next generation.',
    'The “Nordic Fusion” I advocate means a Nordic way of blending. Flower design is a fusion of people and nature. Like a play unfolding in the forest, I propose flowers with drama, flowers with meaning and flowers full of discovery.',
  ],
};

// [年, [日本語, 한국어, English], ...]
const ERAS = [
  { range: '2023 – 2025', years: [
    ['2025', [
      ['7月　ハウジングギャラリー江戸川にて「ハーブの寄せ植えアレンジ」ワークショップ開催', '7월 하우징 갤러리 에도가와에서 「허브 모아심기 어레인지」 워크숍 개최', 'Jul: “Herb planter arrangement” workshop at Housing Gallery Edogawa'],
      ['5月　「ハートフレームの壁掛け」ワークショップ開催', '5월 「하트 프레임 벽걸이」 워크숍 개최', 'May: “Heart-frame wall hanging” workshop'],
      ['4月　「フィンランドの夏至祭の花束」ワークショップ開催', '4월 「핀란드 하지 축제 꽃다발」 워크숍 개최', 'Apr: “Finnish Midsummer bouquet” workshop'],
      ['2月　駒沢ハウジングギャラリーにて「春のヒヤシンス寄せ植えアレンジ」ワークショップ開催', '2월 고마자와 하우징 갤러리에서 「봄 히아신스 모아심기 어레인지」 워크숍 개최', 'Feb: “Spring hyacinth planter” workshop at Komazawa Housing Gallery'],
      ['1月　第2回「北欧マーケット」開催', '1월 제2회 「북유럽 마켓」 개최', 'Jan: 2nd “Nordic Market”'],
      ['1月　岐阜県立国際園芸アカデミーにて第2回講演会', '1월 기후현립 국제원예아카데미에서 제2회 강연', 'Jan: 2nd lecture at Gifu International Academy of Horticulture'],
    ]],
    ['2024', [
      ['12月　「迎春のフラワーアレンジメント」ワークショップ開催', '12월 「새해맞이 플라워 어레인지먼트」 워크숍 개최', 'Dec: “New Year flower arrangement” workshop'],
      ['12月　「北欧の森のリース＆スワッグ」ワークショップ開催', '12월 「북유럽 숲의 리스 & 스웩」 워크숍 개최', 'Dec: “Nordic forest wreath & swag” workshop'],
      ['10月　LINOKA Kukka設立20周年記念イベント開催　ピリヨ・コッピ氏来日', '10월 LINOKA Kukka 설립 20주년 기념 이벤트 개최, 피르요 코피 씨 방일', 'Oct: LINOKA Kukka 20th anniversary event, with Pirjo Koppi visiting from Finland'],
      ['8月　大船ルミネにて「サマースワッグ」ワークショップ開催', '8월 오후나 루미네에서 「서머 스웩」 워크숍 개최', 'Aug: “Summer swag” workshop at Lumine Ofuna'],
      ['6月　第1回「北欧マーケット」開催', '6월 제1회 「북유럽 마켓」 개최', 'Jun: 1st “Nordic Market”'],
      ['6月　北欧住宅スウェーデンハウス40周年記念「北欧の森のスワッグ」ワークショップ開催', '6월 북유럽 주택 스웨덴하우스 40주년 기념 「북유럽 숲의 스웩」 워크숍 개최', 'Jun: “Nordic forest swag” workshop for Swedish House’s 40th anniversary'],
      ['1月　岐阜県立国際園芸アカデミーにて第1回講演会', '1월 기후현립 국제원예아카데미에서 제1회 강연', 'Jan: 1st lecture at Gifu International Academy of Horticulture'],
    ]],
    ['2023', [
      ['12月　「迎春のフラワーアレンジメント」ワークショップ開催', '12월 「새해맞이 플라워 어레인지먼트」 워크숍 개최', 'Dec: “New Year flower arrangement” workshop'],
      ['11〜12月　北欧住宅スウェーデンハウス40周年記念「北欧の森のクリスマススワッグ」ワークショップ開催（三鷹・八王子・所沢・新潟・熊谷・駒沢・前橋・横浜西・宇都宮・石神井）', '11~12월 스웨덴하우스 40주년 기념 「북유럽 숲의 크리스마스 스웩」 워크숍 개최 (미타카·하치오지·도코로자와·니가타·구마가야·고마자와·마에바시·요코하마니시·우쓰노미야·샤쿠지이)', 'Nov–Dec: “Nordic forest Christmas swag” workshops for Swedish House’s 40th anniversary (Mitaka, Hachioji, Tokorozawa, Niigata, Kumagaya, Komazawa, Maebashi, Yokohama-nishi, Utsunomiya, Shakujii)'],
      ['11月　WOWOW配信のスウェーデン映画「ビーチホテル」の自然の植物について解説', '11월 WOWOW에서 방송한 스웨덴 영화 「비치 호텔」 속 자연 식물 해설', 'Nov: Commentary on the plants in the Swedish film “Beach Hotel”, streamed on WOWOW'],
      ['10月　LINOKA Kukkaオリジナルフラワーカレンダー発刊', '10월 LINOKA Kukka 오리지널 플라워 캘린더 발간', 'Oct: LINOKA Kukka original flower calendar published'],
      ['10月　スウェーデンハウス40周年記念・立川北にて「北欧の森のスワッグ」ワークショップ開催', '10월 스웨덴하우스 40주년 기념, 다치카와키타에서 「북유럽 숲의 스웩」 워크숍 개최', 'Oct: “Nordic forest swag” workshop at Swedish House Tachikawa-kita'],
      ['7月　日本経済新聞の文化面に「長い冬北欧で開いた花」取材記事掲載', '7월 니혼게이자이신문 문화면에 「긴 겨울 북유럽에서 피운 꽃」 인터뷰 기사 게재', 'Jul: Featured in the Nikkei culture pages, “Flowers that bloomed in the long Nordic winter”'],
      ['5〜7月　スウェーデンハウス40周年記念「北欧の森のスワッグ」ワークショップ開催（所沢・小金井・幕張西・八王子）', '5~7월 스웨덴하우스 40주년 기념 「북유럽 숲의 스웩」 워크숍 개최 (도코로자와·고가네이·마쿠하리니시·하치오지)', 'May–Jul: “Nordic forest swag” workshops for Swedish House’s 40th anniversary (Tokorozawa, Koganei, Makuhari-nishi, Hachioji)'],
      ['5月　港区タワーマンションにて「森のサマースワッグ」ワークショップ開催', '5월 미나토구 타워 맨션에서 「숲의 서머 스웩」 워크숍 개최', 'May: “Forest summer swag” workshop at a residential tower in Minato'],
      ['4月　スウェーデンハウス40周年記念・北海道のモデルハウスとのLIVEワークショップ開催（スワッグ制作の動画）', '4월 스웨덴하우스 40주년 기념, 홋카이도 모델하우스와 라이브 워크숍 개최 (스웩 제작 영상)', 'Apr: Live online workshop with a Swedish House model home in Hokkaido (swag-making video)'],
    ]],
  ]},
  { range: '2017 – 2022', years: [
    ['2021–2022', [
      ['コロナ禍のため活動を自粛', '코로나로 활동 자제', 'Activities paused due to COVID-19'],
    ]],
    ['2020', [
      ['12月　「迎春のフラワーアレンジメント」ワークショップ開催', '12월 「새해맞이 플라워 어레인지먼트」 워크숍 개최', 'Dec: “New Year flower arrangement” workshop'],
      ['10月　LINOKA Kukkaオリジナルフラワーカレンダー発刊', '10월 LINOKA Kukka 오리지널 플라워 캘린더 발간', 'Oct: LINOKA Kukka original flower calendar published'],
      ['8月　LINOKAスタジオにて「3人の女性作家コラボワークショップ」開催', '8월 LINOKA 스튜디오에서 「여성 작가 3인 협업 워크숍」 개최', 'Aug: Collaborative workshop with three women artists at the LINOKA studio'],
      ['7月　群馬フラワーパークにて「サマーフラワーアレンジ」ワークショップ開催', '7월 군마 플라워파크에서 「서머 플라워 어레인지」 워크숍 개최', 'Jul: “Summer flower arrangement” workshop at Gunma Flower Park'],
      ['2月　竹中工務店東京本社 A-quad ギャラリー主催「アイノ・アアルト展」にてワークショップ開催', '2월 다케나카공무점 도쿄 본사 A-quad 갤러리 주최 「아이노 알토전」에서 워크숍 개최', 'Feb: Workshop at the “Aino Aalto” exhibition, A-quad Gallery, Takenaka Corporation Tokyo'],
      ['1月　品川プリンスホテルにて新春ハーバリウムワークショップ開催', '1월 시나가와 프린스호텔에서 신춘 하바리움 워크숍 개최', 'Jan: New Year herbarium workshop at Shinagawa Prince Hotel'],
    ]],
    ['2019', [
      ['12月　日本橋高島屋1F「北欧Xmasフェスティバル」にてクリスマスPOP UP SHOP開催', '12월 니혼바시 다카시마야 1층 「북유럽 크리스마스 페스티벌」 크리스마스 팝업숍', 'Dec: Christmas pop-up shop at the “Nordic Xmas Festival”, Nihombashi Takashimaya 1F'],
      ['11月　品川エキュートにて北欧フィンランドのクリスマスPOP UP SHOP開催', '11월 시나가와 에큐트에서 북유럽 핀란드 크리스마스 팝업숍', 'Nov: Finnish Christmas pop-up shop at ecute Shinagawa'],
      ['10月　「第5回北欧フラワーデザイン2020カレンダー」制作＆監修（ネコパブリッシング社より全国発売）', '10월 「제5회 북유럽 플라워 디자인 2020 캘린더」 제작·감수 (네코 퍼블리싱, 전국 발매)', 'Oct: Created and supervised the 5th “Nordic Flower Design 2020” calendar (Neko Publishing, nationwide)'],
      ['10月　和モダン梨乃花「慈しみの花」仏花の講義＆ワークショップ開催（5作品制作）', '10월 와모던 리노카 「자애의 꽃」 불화 강의 & 워크숍 개최 (5작품 제작)', 'Oct: Wa-modern LINOKA “Flowers of compassion” lecture and workshop on Buddhist altar flowers (five pieces)'],
      ['9月　「第5回フィンランドフラワースタディーツアー6泊8日の旅」企画開催', '9월 「제5회 핀란드 플라워 스터디 투어 6박 8일」 기획·개최', 'Sep: 5th Finland Flower Study Tour (8 days)'],
      ['6月　池坊東京支部清祥会副支部長 風間こずえ先生とのコラボフラワーデモ＆レッスン開催', '6월 이케노보 도쿄지부 세이쇼카이 부지부장 가자마 고즈에 선생과 협업 플라워 데모 & 레슨', 'Jun: Collaborative demonstration and lesson with Kozue Kazama, Vice Head of the Ikenobo Tokyo Seishokai branch'],
      ['6月　阪急うめだにて北欧フェア・夏至祭ポップアップショップ展開', '6월 한큐 우메다 북유럽 페어·하지 축제 팝업숍', 'Jun: Midsummer pop-up shop at the Nordic Fair, Hankyu Umeda'],
      ['5月　草土出版「最上のおもてなし3」8ページの特集掲載', '5월 소도출판 「최상의 대접 3」 8페이지 특집 게재', 'May: 8-page feature in “Saijō no Omotenashi 3” (Sōdo Shuppan)'],
      ['5月　フィンランドのフラワーアーティスト、ピリヨ・コッピ氏を招きフラワーデモ＆レッスン開催', '5월 핀란드 플라워 아티스트 피르요 코피 씨 초청 데모 & 레슨', 'May: Demonstration and lesson with Finnish flower artist Pirjo Koppi'],
      ['4月　ジュピターショップチャンネルにて北欧フィンランドスタイルのフラワーアレンジメント販売出演', '4월 주피터 숍채널에 출연, 북유럽 핀란드 스타일 플라워 어레인지먼트 판매', 'Apr: Appeared on Shop Channel selling Finnish-style flower arrangements'],
      ['4月　フィンランド大使館主催「日本-フィンランド外交関係樹立100周年記念イベント Feel Finland」にて、風間こずえ先生とのコラボフラワーデモンストレーション開催', '4월 핀란드대사관 주최 「일본-핀란드 수교 100주년 기념 이벤트 Feel Finland」에서 가자마 고즈에 선생과 협업 데먼스트레이션', 'Apr: Joint demonstration with Kozue Kazama at “Feel Finland”, the Finnish Embassy’s event for 100 years of Japan–Finland diplomatic relations'],
      ['3月　大塚製薬の小冊子「エクオールライフ」の年間表紙のフラワーアレンジメント制作開始', '3월 오쓰카제약 소책자 「에쿠올 라이프」 연간 표지 플라워 어레인지먼트 제작 시작', 'Mar: Began creating the year-long cover arrangements for Otsuka Pharmaceutical’s “Equol Life” booklet'],
      ['2月　新潟（株）ホクエーにてインテリアフラワーアレンジメント講習会開催', '2월 니가타 (주)호쿠에이에서 인테리어 플라워 어레인지먼트 강습회', 'Feb: Interior flower arrangement seminar at Hokuei Co., Niigata'],
    ]],
    ['2018', [
      ['12月　横浜山手西洋館「世界のクリスマス2018」ブラフ18番館をフィンランドのXmasをテーマに全館装飾、クリスマスパーティーを企画開催', '12월 요코하마 야마테 서양관 「세계의 크리스마스 2018」 브라프 18번관 전관을 핀란드 크리스마스 테마로 장식, 크리스마스 파티 기획·개최', 'Dec: Decorated all of Bluff No.18 for “Christmas Around the World 2018” (Yamate Western Houses, Yokohama) with a Finnish Christmas theme, and hosted a Christmas party'],
      ['12月　日本橋高島屋1F「北欧Xmasフェスティバル」にてクリスマスPOP UP SHOP開催', '12월 니혼바시 다카시마야 1층 「북유럽 크리스마스 페스티벌」 크리스마스 팝업숍', 'Dec: Christmas pop-up shop at the “Nordic Xmas Festival”, Nihombashi Takashimaya 1F'],
      ['12月　文京区湯島にてコスメとのコラボによるLINOKA Kukkaインテリアフラワーのアンテナショップオープン', '12월 분쿄구 유시마에 코스메틱과 협업한 LINOKA Kukka 인테리어 플라워 안테나숍 오픈', 'Dec: Opened a LINOKA Kukka interior-flower showroom in Yushima, Bunkyo, in collaboration with a cosmetics brand'],
      ['9月　第4回ヘンティネン・クミと行く7泊9日フィンランドフラワースタディーツアー企画開催', '9월 제4회 헨티넨 쿠미와 함께하는 7박 9일 핀란드 플라워 스터디 투어', 'Sep: 4th Finland Flower Study Tour with Kumi Henttinen (9 days)'],
      ['7月　六本木ヒルズ「フィンランド料理キッチン・タロ」にてフィンレイソンとコラボワークショップ開催', '7월 롯폰기힐스 「핀란드 요리 키친 타로」에서 핀레이손과 협업 워크숍', 'Jul: Collaborative workshop with Finlayson at the Finnish restaurant “Kitchen Taro”, Roppongi Hills'],
      ['6月　フィンランド映画「オンネリとアンネリのおうち」恵比寿ガーデンシネマ会場装飾＆サーラ監督と舞台挨拶', '6월 핀란드 영화 「온넬리와 안넬리의 집」 에비스 가든 시네마 장식 & 사라 감독과 무대 인사', 'Jun: Decorated Yebisu Garden Cinema for the Finnish film “Onneli and Anneli’s House” and appeared on stage with director Saara'],
      ['6月　阪急うめだ本店9F「第1回夏の北欧フェア」にてPOP UP SHOP展開', '6월 한큐 우메다 본점 9층 「제1회 여름 북유럽 페어」 팝업숍', 'Jun: Pop-up shop at the 1st Summer Nordic Fair, Hankyu Umeda 9F'],
      ['6月　ピリヨ・コッピ氏のスペシャルフラワーデモのマネジメント・通訳・解説およびコラボワークショップ開催', '6월 피르요 코피 씨 스페셜 데모 매니지먼트·통역·해설 및 협업 워크숍', 'Jun: Managed, interpreted and commented on Pirjo Koppi’s special demonstration, with a joint workshop'],
      ['5月　上野松坂屋1F特別会場にて「クミ＆ピリヨによるスペシャルフラワーデモンストレーション」開催', '5월 우에노 마쓰자카야 1층 특별 회장 「쿠미 & 피르요 스페셜 데먼스트레이션」', 'May: “Special demonstration by Kumi & Pirjo” at Matsuzakaya Ueno 1F'],
      ['3月　上野松坂屋＆PARCO_yaにてホワイトデーPOP UP SHOP＆ワークショップ開催', '3월 우에노 마쓰자카야 & PARCO_ya 화이트데이 팝업숍 & 워크숍', 'Mar: White Day pop-up shop and workshop at Matsuzakaya Ueno & PARCO_ya'],
    ]],
    ['2017', [
      ['12月　自著「森の植物が教えてくれた北欧フィンランドのフラワーデザイン」中国語版発刊', '12월 저서 「숲의 식물이 가르쳐 준 북유럽 핀란드의 플라워 디자인」 중국어판 발간', 'Dec: Chinese edition of the book “Nordic Finnish Flower Design, as Taught by the Plants of the Forest”'],
      ['12月　オペラ二期会会報誌の表紙用アレンジ制作', '12월 오페라 니키카이 회보 표지 어레인지 제작', 'Dec: Cover arrangement for the Nikikai Opera members’ magazine'],
      ['12月　日本橋高島屋1F「北欧Xmasフェスティバル」にてクリスマスPOP UP SHOP開催', '12월 니혼바시 다카시마야 1층 「북유럽 크리스마스 페스티벌」 크리스마스 팝업숍', 'Dec: Christmas pop-up shop at the “Nordic Xmas Festival”, Nihombashi Takashimaya 1F'],
      ['12月　松屋銀座バンケットホールにてフィンランドのクリスマスアレンジのワークショップ開催', '12월 마쓰야 긴자 연회장에서 핀란드 크리스마스 어레인지 워크숍', 'Dec: Finnish Christmas arrangement workshop at Matsuya Ginza banquet hall'],
      ['12月　松屋銀座イッタラショップにてフィンランド独立100周年記念のワークショップ開催', '12월 마쓰야 긴자 이딸라숍에서 핀란드 독립 100주년 기념 워크숍', 'Dec: Workshop for the 100th anniversary of Finnish independence at the iittala shop, Matsuya Ginza'],
      ['12月　日本橋三越カルチャーサロンにて北欧フィンランドのXmasアレンジメントのワークショップ開催', '12월 니혼바시 미쓰코시 컬처살롱에서 북유럽 핀란드 크리스마스 어레인지먼트 워크숍', 'Dec: Finnish Christmas arrangement workshop at Nihombashi Mitsukoshi Culture Salon'],
      ['11月　上野松坂屋1Fにてクリスマスの POP UP SHOP開催', '11월 우에노 마쓰자카야 1층 크리스마스 팝업숍', 'Nov: Christmas pop-up shop at Matsuzakaya Ueno 1F'],
      ['10月　（株）東京堂主催デザイナーズ講習会にてクリスマスリースの講習会開催', '10월 (주)도쿄도 주최 디자이너 강습회에서 크리스마스 리스 강습', 'Oct: Christmas wreath class at Tokyo-do Co.’s designers’ seminar'],
      ['10月　汐留のレストラン・ラベファーナにてLINOKA Kukka 3周年記念パーティー開催', '10월 시오도메 레스토랑 라 베파나에서 LINOKA Kukka 3주년 기념 파티', 'Oct: LINOKA Kukka 3rd anniversary party at the restaurant La Befana, Shiodome'],
      ['9月　「第4回北欧フィンランドのフラワーデザインカレンダー2018」制作＆監修（ネコパブリッシング社）', '9월 「제4회 북유럽 핀란드 플라워 디자인 캘린더 2018」 제작·감수 (네코 퍼블리싱)', 'Sep: Created and supervised the 4th “Nordic Finnish Flower Design Calendar 2018” (Neko Publishing)'],
      ['7月　近畿日本ツーリスト主催「クミと行く北軽井沢スペシャルフラワースタディーツアー」開催', '7월 긴키닛폰투어리스트 주최 「쿠미와 함께하는 기타카루이자와 스페셜 플라워 스터디 투어」', 'Jul: “Kita-Karuizawa special flower study tour with Kumi” (Kinki Nippon Tourist)'],
      ['5月　伊勢丹新宿本店＆三越日本橋本店4F「フィンランドのÄitienpäivä」母の日のPOP UP SHOP開催', '5월 이세탄 신주쿠 본점 & 미쓰코시 니혼바시 본점 4층 「핀란드의 Äitienpäivä」 어머니의 날 팝업숍', 'May: “Äitienpäivä” Mother’s Day pop-up shop at Isetan Shinjuku and Mitsukoshi Nihombashi 4F'],
      ['5月　三越日本橋本店3F お得意様限定招待「クミ＆ピリヨによるスペシャルフラワーデモンストレーション」開催', '5월 미쓰코시 니혼바시 본점 3층 VIP 고객 초대 「쿠미 & 피르요 스페셜 데먼스트레이션」', 'May: Invitation-only “Special demonstration by Kumi & Pirjo” at Mitsukoshi Nihombashi 3F'],
      ['5月　第9回台東モノマチイベントにてワークショップ開催', '5월 제9회 다이토 모노마치 이벤트에서 워크숍', 'May: Workshop at the 9th Taito Monomachi event'],
      ['3〜4月　アーリッカ＆LINOKAのコラボワークショップ開催（枚方蔦屋書店・ネコパブリッシング社）', '3~4월 아리카 & LINOKA 협업 워크숍 (히라카타 쓰타야 서점·네코 퍼블리싱)', 'Mar–Apr: Aarikka × LINOKA collaborative workshops (Hirakata T-SITE, Neko Publishing)'],
      ['2月　（株）東京堂大阪展示会にてデザイナーズ講習会開催', '2월 (주)도쿄도 오사카 전시회에서 디자이너 강습회', 'Feb: Designers’ seminar at Tokyo-do Co.’s Osaka exhibition'],
    ]],
  ]},
  { range: '2007 – 2016', years: [
    ['2016', [
      ['東京ドーム「世界のらん展」読売カルチャー主催のイベントブース設営及びワークショップ開催', '도쿄돔 「세계 난 전시회」 요미우리 컬처 주최 이벤트 부스 설치 및 워크숍', 'Event booth and workshop for Yomiuri Culture at the Japan Grand Prix International Orchid Festival, Tokyo Dome'],
      ['LINOKAにて「ピリヨ氏＆中村有孝氏のコラボデモ及びワークショップ」をプロデュース', 'LINOKA에서 「피르요 씨 & 나카무라 씨(中村有孝) 협업 데모 및 워크숍」 프로듀스', 'Produced a joint demonstration and workshop by Pirjo Koppi and Mr. Nakamura (中村有孝) at LINOKA'],
      ['ホテルオークラ「世界の大使夫人のガーデニング」にてワークショップ開催', '호텔 오쿠라 「세계 대사 부인들의 가드닝」에서 워크숍', 'Workshop at “Gardening of Ambassadors’ Spouses of the World”, Hotel Okura'],
      ['フィンランド大使館協力により、メディア向けにクミ・ヘンティネン、ピリヨ・コッピ、ティーナ・コスキネン3名のフラワーデザイナーによる北欧フラワーデモンストレーション開催', '핀란드대사관 협력으로 언론 대상 쿠미 헨티넨·피르요 코피·티나 코스키넨 3인의 북유럽 플라워 데먼스트레이션', 'Nordic flower demonstration for the press by Kumi Henttinen, Pirjo Koppi and Tiina Koskinen, with the Embassy of Finland'],
      ['ネコパブリッシング社「北欧のフラワーデザイン2017」カレンダー制作＆監修', '네코 퍼블리싱 「북유럽의 플라워 디자인 2017」 캘린더 제작·감수', 'Created and supervised the “Nordic Flower Design 2017” calendar (Neko Publishing)'],
      ['品川プリンスホテルにて「公式サンタクロース認定トントゥ1級検定」ワークショップ開催', '시나가와 프린스호텔 「공식 산타클로스 인정 톤투 1급 검정」 워크숍', 'Workshop at the “Official Santa Claus Tonttu Certificate” event, Shinagawa Prince Hotel'],
      ['NFD埼玉支部にてフラワーデモンストレーション＆ワークショップ開催', 'NFD 사이타마 지부에서 데먼스트레이션 & 워크숍', 'Demonstration and workshop for the NFD Saitama branch'],
      ['日本橋高島屋1F「北欧フェア」にてクリスマスPOP UP SHOP開催', '니혼바시 다카시마야 1층 「북유럽 페어」 크리스마스 팝업숍', 'Christmas pop-up shop at the Nordic Fair, Nihombashi Takashimaya 1F'],
    ]],
    ['2015', [
      ['阪急うめだ本店、トーベ・ヤンソン生誕100周年記念「ムーミンマーケット」会場装飾', '한큐 우메다 본점, 토베 얀손 탄생 100주년 기념 「무민 마켓」 회장 장식', 'Venue decoration for the “Moomin Market” celebrating Tove Jansson’s centenary, Hankyu Umeda'],
      ['西武池袋本店、トーベ・ヤンソン生誕100周年記念「ムーミンマーケット」ワークショップ開催', '세이부 이케부쿠로 본점, 토베 얀손 탄생 100주년 기념 「무민 마켓」 워크숍', 'Workshop at the “Moomin Market” for Tove Jansson’s centenary, Seibu Ikebukuro'],
      ['インターフローラワールドカップ・ベルリン大会3位のフィンランドのトップフラワーデザイナー、ピリヨ・コッピ氏を日本に招致し、デモンストレーションや講習会をマネジメント', '인터플로라 월드컵 베를린 대회 3위인 핀란드 톱 플라워 디자이너 피르요 코피 씨를 일본에 초청, 데모와 강습회 매니지먼트', 'Brought Pirjo Koppi, Finland’s top designer and 3rd at the Interflora World Cup in Berlin, to Japan and managed demonstrations and classes'],
      ['ピリヨ・コッピ氏＆ガブリエル久保氏のコラボデモ＆ワークショップ開催・通訳', '피르요 코피 씨 & 가브리엘 구보 씨 협업 데모 & 워크숍 개최·통역', 'Organised and interpreted a joint demonstration and workshop by Pirjo Koppi and Gabriel Kubo'],
      ['クミ＆ピリヨと行く北軽井沢フラワースタディーツアー2泊3日の旅開催', '쿠미 & 피르요와 함께하는 기타카루이자와 플라워 스터디 투어 2박 3일', 'Three-day Kita-Karuizawa flower study tour with Kumi & Pirjo'],
      ['ネコパブリッシング社よりカレンダー「北欧フラワーデザイン2015」発行', '네코 퍼블리싱에서 캘린더 「북유럽 플라워 디자인 2015」 발행', '“Nordic Flower Design 2015” calendar published by Neko Publishing'],
      ['伊勢丹新宿本店4Fセンターパークにてフィンランド企業とのコラボイベントをプロデュース', '이세탄 신주쿠 본점 4층 센터파크에서 핀란드 기업과의 협업 이벤트 프로듀스', 'Produced a collaborative event with Finnish companies at Isetan Shinjuku 4F Center Park'],
      ['「フィンランドのリトルクリスマス」をプロデュースし、店頭にてカンテレ＆フラワーデモンストレーション＆ワークショップを連日開催', '「핀란드의 리틀 크리스마스」 프로듀스, 매장에서 칸텔레 & 플라워 데모 & 워크숍 연일 개최', 'Produced “Finnish Little Christmas”, with daily kantele performances, flower demonstrations and workshops in store'],
      ['日本橋三越本店3Fにて北欧スタイルのクリスマスフラワーアレンジメント販売、店頭にてカンテレ＆フラワーデモンストレーション＆ワークショップを連日開催', '니혼바시 미쓰코시 본점 3층에서 북유럽 스타일 크리스마스 어레인지먼트 판매, 칸텔레 & 데모 & 워크숍 연일 개최', 'Sold Nordic-style Christmas arrangements at Nihombashi Mitsukoshi 3F, with daily kantele, demonstrations and workshops'],
      ['日本橋高島屋本店1F特設会場「クリスマス北欧フェスティバル」POP UP SHOP開催', '니혼바시 다카시마야 본점 1층 특설 회장 「크리스마스 북유럽 페스티벌」 팝업숍', 'Pop-up shop at the “Christmas Nordic Festival”, Nihombashi Takashimaya 1F'],
      ['イッタラGINZA スプリングフェスティバル・クリスマスフェスティバルにてワークショップ開催', '이딸라 GINZA 스프링 페스티벌·크리스마스 페스티벌 워크숍', 'Workshops at the iittala GINZA Spring and Christmas Festivals'],
      ['（株）東京堂にてデザイナーズ講習会開催', '(주)도쿄도 디자이너 강습회', 'Designers’ seminar at Tokyo-do Co.'],
    ]],
    ['2014', [
      ['六耀社より自著「森の植物が教えてくれた北欧フィンランドのフラワーデザイン」発刊', '리쿠요샤에서 저서 「숲의 식물이 가르쳐 준 북유럽 핀란드의 플라워 디자인」 발간', 'Published the book “Nordic Finnish Flower Design, as Taught by the Plants of the Forest” (Rikuyosha)'],
      ['ネコパブリッシング社よりカレンダー「北欧フラワーデザイン2014」発行', '네코 퍼블리싱에서 캘린더 「북유럽 플라워 디자인 2014」 발행', '“Nordic Flower Design 2014” calendar published by Neko Publishing'],
      ['東京・台東区の新御徒町駅上にLINOKA Kukka移転', '도쿄 다이토구 신오카치마치역 위로 LINOKA Kukka 이전', 'LINOKA Kukka moved to Shin-Okachimachi Station, Taito, Tokyo'],
      ['日本橋高島屋本店1F特設会場「クリスマス北欧フェスティバル」出店', '니혼바시 다카시마야 본점 1층 「크리스마스 북유럽 페스티벌」 출점', 'Shop at the “Christmas Nordic Festival”, Nihombashi Takashimaya 1F'],
      ['グランドプリンスホテル新高輪「北欧フェスティバル」にて出店及びワークショップ開催', '그랜드 프린스호텔 신타카나와 「북유럽 페스티벌」 출점 및 워크숍', 'Shop and workshop at the Nordic Festival, Grand Prince Hotel New Takanawa'],
      ['第4回フィンランドフラワースタディーツアー2014開催', '제4회 핀란드 플라워 스터디 투어 2014', '4th Finland Flower Study Tour 2014'],
      ['イッタラGINZA スプリングフェスティバル・クリスマスフェスティバルにてワークショップ開催', '이딸라 GINZA 스프링·크리스마스 페스티벌 워크숍', 'Workshops at the iittala GINZA Spring and Christmas Festivals'],
      ['（株）東京堂にてデザイナーズ講習会開催、本館4Fクリスマスディスプレイ担当、大阪展示会にてワークショップ開催', '(주)도쿄도 디자이너 강습회, 본관 4층 크리스마스 디스플레이 담당, 오사카 전시회 워크숍', 'Tokyo-do Co.: designers’ seminar, Christmas display for the main building 4F, and a workshop at the Osaka exhibition'],
      ['（株）丸幸（福岡・博多）にてフラワーデモンストレーション＆デザイナーズ講習会開催', '(주)마루코(후쿠오카 하카타) 데먼스트레이션 & 디자이너 강습회', 'Demonstration and designers’ seminar at Marukou Co., Hakata, Fukuoka'],
      ['NHK青山主催「フィンランドのガーデニング」にてワークショップ開催', 'NHK 아오야마 주최 「핀란드의 가드닝」 워크숍', 'Workshop at “Finnish Gardening”, NHK Culture Aoyama'],
    ]],
    ['2013', [
      ['第3回フィンランドフラワースタディーツアー2013開催', '제3회 핀란드 플라워 스터디 투어 2013', '3rd Finland Flower Study Tour 2013'],
      ['（株）東京堂アーティス館B2 春とクリスマスのディスプレイ担当', '(주)도쿄도 아티스관 B2 봄·크리스마스 디스플레이 담당', 'Spring and Christmas displays at Tokyo-do Co. Artis building B2'],
      ['日本橋高島屋本店7Fにてフラワーデモンストレーション開催、およびクリスマス商品の店頭販売開始', '니혼바시 다카시마야 본점 7층 데먼스트레이션 및 크리스마스 상품 매장 판매 시작', 'Demonstration at Nihombashi Takashimaya 7F, and Christmas products on sale in store'],
      ['イッタラGINZA スプリングフェスティバル・クリスマスフェスティバルにてワークショップ開催', '이딸라 GINZA 스프링·크리스마스 페스티벌 워크숍', 'Workshops at the iittala GINZA Spring and Christmas Festivals'],
      ['（株）東京堂・東京堂クレアにてデザイナーズ講習会開催、大阪展示会にてワークショップ開催', '(주)도쿄도·도쿄도 클레어 디자이너 강습회, 오사카 전시회 워크숍', 'Designers’ seminars at Tokyo-do Co. and Tokyo-do Clair, and a workshop at the Osaka exhibition'],
      ['（株）東京堂主催・北海道北見市花市場にてフラワーデモンストレーション開催', '(주)도쿄도 주최, 홋카이도 기타미시 꽃시장 데먼스트레이션', 'Demonstration at the Kitami flower market, Hokkaido (Tokyo-do Co.)'],
      ['読売カルチャーセンター柏にてスペシャルクリスマスフラワーアレンジメント講座開催', '요미우리 컬처센터 가시와 스페셜 크리스마스 어레인지먼트 강좌', 'Special Christmas arrangement course at Yomiuri Culture Center Kashiwa'],
      ['朝日カルチャーセンター名古屋にてフィンランドの春の森のフラワーアレンジメント講座開催', '아사히 컬처센터 나고야 핀란드 봄 숲 어레인지먼트 강좌', '“Finnish spring forest” arrangement course at Asahi Culture Center Nagoya'],
      ['NFD城北支部にてフラワーデモンストレーション＆ワークショップ開催', 'NFD 조호쿠 지부 데먼스트레이션 & 워크숍', 'Demonstration and workshop for the NFD Johoku branch'],
    ]],
    ['2012', [
      ['第2回フィンランドフラワースタディーツアー2012開催', '제2회 핀란드 플라워 스터디 투어 2012', '2nd Finland Flower Study Tour 2012'],
      ['イッタラGINZA スプリングフェスティバル・クリスマスフェスティバルにてデモンストレーション＆ワークショップ開催', '이딸라 GINZA 스프링·크리스마스 페스티벌 데모 & 워크숍', 'Demonstrations and workshops at the iittala GINZA Spring and Christmas Festivals'],
      ['（株）東京堂・東京堂クレアにてデザイナーズ講習会開催', '(주)도쿄도·도쿄도 클레어 디자이너 강습회', 'Designers’ seminars at Tokyo-do Co. and Tokyo-do Clair'],
      ['読売カルチャーセンター柏にて講座開設', '요미우리 컬처센터 가시와 강좌 개설', 'Started a course at Yomiuri Culture Center Kashiwa'],
      ['「フィンランドのヨウル」クリスマス個展開催', '「핀란드의 요울」 크리스마스 개인전', '“Finnish Joulu” Christmas solo exhibition'],
    ]],
    ['2011', [
      ['北欧フラワーデザインのパイオニア、ヨウニ・セッパネン氏をフィンランドより日本に招致し、（株）東京堂、NFDをはじめ各所でフラワーデモンストレーション及びレッスンをマネジメント', '북유럽 플라워 디자인의 개척자 요우니 세파넨 씨를 핀란드에서 초청, (주)도쿄도·NFD 등 각지의 데모와 레슨 매니지먼트', 'Brought Nordic flower design pioneer Jouni Seppänen from Finland and managed demonstrations and lessons at Tokyo-do Co., NFD and elsewhere'],
      ['イッタラGINZA スプリングフェスティバル・クリスマスフェスティバルにてデモンストレーション＆ワークショップ開催', '이딸라 GINZA 스프링·크리스마스 페스티벌 데모 & 워크숍', 'Demonstrations and workshops at the iittala GINZA Spring and Christmas Festivals'],
      ['フィンランド大使館にて大使夫人とのデモンストレーション＆トークショーのコラボイベント開催', '핀란드대사관에서 대사 부인과 데먼스트레이션 & 토크쇼 협업 이벤트', 'Joint demonstration and talk show with the Ambassador’s spouse at the Embassy of Finland'],
      ['帝国ホテルロビー「フィンランドのクリスマス」にて多数作品展示', '제국호텔 로비 「핀란드의 크리스마스」에 다수 작품 전시', 'Exhibited many works at “A Finnish Christmas” in the Imperial Hotel lobby'],
      ['（株）東京堂・東京堂クレアにてデザイナーズ講習会開催', '(주)도쿄도·도쿄도 클레어 디자이너 강습회', 'Designers’ seminars at Tokyo-do Co. and Tokyo-do Clair'],
    ]],
    ['2010', [
      ['梨乃花FIND 北欧フラワーデザイン協会 フラワースクール LINOKA Kukka設立', '리노카 FIND 북유럽 플라워 디자인 협회 플라워 스쿨 LINOKA Kukka 설립', 'Founded LINOKA FIND, the Nordic Flower Design Association, and Flower School LINOKA Kukka'],
      ['インターフローラワールドカップ2010にて日本代表のファイナルステージで通訳を務める', '인터플로라 월드컵 2010 결승 무대에서 일본 대표 통역', 'Interpreter for the Japanese finalist on the final stage of the Interflora World Cup 2010'],
      ['第1回フィンランドフラワースタディーツアー2010開催', '제1회 핀란드 플라워 스터디 투어 2010', '1st Finland Flower Study Tour 2010'],
      ['横浜山手西洋館「世界のクリスマス2010」に参加、「フィンランドのヨウル」をテーマにベーリックホール全館の装飾を担当', '요코하마 야마테 서양관 「세계의 크리스마스 2010」 참가, 「핀란드의 요울」 테마로 베릭홀 전관 장식', 'Took part in “Christmas Around the World 2010” at the Yamate Western Houses, decorating all of Berrick Hall on the theme “Finnish Joulu”'],
      ['フィンランド大使館後援のワークショップ開催', '핀란드대사관 후원 워크숍', 'Workshop supported by the Embassy of Finland'],
      ['森の研究家・宮澤氏とのコラボフラワーデモンストレーション開催', '숲 연구가 미야자와 씨와 협업 데먼스트레이션', 'Joint demonstration with forest researcher Mr. Miyazawa'],
      ['NHK「いっとろっけん」に出演しベーリックホールの装飾を紹介、神奈川TV出演', 'NHK 「잇토롯켄」 출연, 베릭홀 장식 소개, 가나가와 TV 출연', 'Introduced the Berrick Hall decorations on NHK’s “Ittoroken”; also appeared on TV Kanagawa'],
    ]],
    ['2007–2008', [
      ['2008年　フィンランドから千葉に拠点を移し「フラワースクール 梨乃花」を始める', '2008년 핀란드에서 지바로 거점을 옮겨 「플라워 스쿨 리노카」 시작', '2008: Moved from Finland to Chiba and started “Flower School LINOKA”'],
      ['2008年　葛西生花市場にて母の日のフラワーデモンストレーション開催', '2008년 가사이 생화 시장에서 어머니의 날 데먼스트레이션', '2008: Mother’s Day demonstration at the Kasai flower market'],
      ['2007年　日本に帰国', '2007년 일본으로 귀국', '2007: Returned to Japan'],
    ]],
  ]},
  { range: '1978 – 2006', years: [
    ['2006', [
      ['フィンランドのデザインホテル「クラウスクルキ」全館の装飾を担当', '핀란드 디자인 호텔 「클라우스 쿠르키」 전관 장식 담당', 'Decorated all of the Finnish design hotel Klaus K'],
      ['在フィンランド日本大使館の公邸レセプション装花を担当', '주핀란드 일본대사관 공저 리셉션 꽃장식 담당', 'Reception flowers at the residence of the Embassy of Japan in Finland'],
      ['アメリカ、イギリス、南アフリカの各大使館でデモおよびレセプション装花を担当', '미국·영국·남아프리카 각 대사관 데모 및 리셉션 꽃장식', 'Demonstrations and reception flowers for the US, British and South African embassies'],
      ['アメリカ大使夫妻の帰国パーティーの公邸装飾にて、マック大使夫妻より礼状を授かる', '미국 대사 부부 귀국 파티 공저 장식으로 Mac 대사 부부에게 감사장을 받음', 'Received a letter of thanks from Ambassador Mac and spouse for decorating their farewell party at the residence'],
    ]],
    ['2005', [
      ['老舗フラワーショップ「リーサ・ワード」の権利を取得してヘルシンキにショップを移転し、「株式会社 梨乃花 LINOKA Kukka」設立', '노포 플라워숍 「리사 워드」의 권리를 인수해 헬싱키로 숍을 이전, 「주식회사 리노카 LINOKA Kukka」 설립', 'Acquired a long-established Helsinki flower shop, moved there and founded LINOKA Kukka Ltd.'],
      ['在フィンランド日本大使館にて東洋と西洋の花文化のフラワーデモンストレーション開催、公邸レセプション装花を担当', '주핀란드 일본대사관에서 동양과 서양 꽃 문화 데먼스트레이션, 공저 리셉션 꽃장식 담당', 'Demonstration on Eastern and Western flower cultures at the Embassy of Japan in Finland, and reception flowers at the residence'],
      ['フィンランドを代表するデザインホテル「クラウスクルキ」の全館装飾を任される', '핀란드를 대표하는 디자인 호텔 「클라우스 쿠르키」 전관 장식', 'Entrusted with decorating all of Klaus K, Finland’s leading design hotel'],
      ['アメリカ大使館マック大使ご夫妻離任式パーティー会場装花を任される', '미국대사관 Mac 대사 부부 이임식 파티 회장 꽃장식', 'Flowers for the farewell party of Ambassador Mac and spouse, US Embassy'],
      ['イギリス大使館にてクリスマスフラワーデモンストレーション開催', '영국대사관 크리스마스 플라워 데먼스트레이션', 'Christmas flower demonstration at the British Embassy'],
      ['南アフリカ大使館より独立記念パーティー会場装花を任される', '남아프리카대사관 독립기념 파티 회장 꽃장식', 'Flowers for the South African Embassy’s Freedom Day party'],
      ['インターナショナルウーマンズアソシエーション、アメリカンガーデニングクラブにてフラワーレッスン開催', '국제여성협회·아메리칸 가드닝 클럽 플라워 레슨', 'Flower lessons for the International Women’s Association and the American Gardening Club'],
      ['エスポーガーデニングクラブにてフラワーデモンストレーション開催', '에스포 가드닝 클럽 데먼스트레이션', 'Demonstration for the Espoo Gardening Club'],
      ['フィンランドのTVに出演し「和モダンのテーブルフラワーデコレーション」を紹介', '핀란드 TV에 출연해 「와모던 테이블 플라워 데코레이션」 소개', 'Appeared on Finnish TV presenting “Japanese-modern table flower decoration”'],
      ['在フィンランド日本大使館の依頼により、ヘルシンキの高校にて生け花のデモを開催', '주핀란드 일본대사관 의뢰로 헬싱키 고등학교에서 이케바나 데모', 'Ikebana demonstration at a Helsinki high school at the request of the Embassy of Japan'],
      ['フィンランド駐在の各国大使館・武官夫人へのフラワーレッスン開催', '핀란드 주재 각국 대사관·무관 부인 대상 플라워 레슨', 'Flower lessons for embassy and military attaché spouses in Finland'],
    ]],
    ['2002–2004', [
      ['2004年　エスポー市内でショップを移転、フラワースクール開校', '2004년 에스포시 안에서 숍 이전, 플라워 스쿨 개교', '2004: Moved the shop within Espoo and opened a flower school'],
      ['2004年　ガラス工芸家ロバート・タンネヒル氏とコラボ開催', '2004년 유리공예가 로버트 태너힐 씨와 협업', '2004: Collaboration with glass artist Robert Tannehill'],
      ['2003年　エスポー市内にフラワーショップ「梨乃花 LINOKA Kukka」をオープン', '2003년 에스포시에 플라워숍 「리노카 LINOKA Kukka」 오픈', '2003: Opened the flower shop LINOKA Kukka in Espoo'],
      ['2002年　フィンランド国立ケンペレン花卉芸術学校 マスターフローリスト科卒業', '2002년 핀란드 국립 켐펠레 화훼예술학교(OSAO) 마스터 플로리스트과 졸업', '2002: Graduated from the Master Florist course, Kempele national school of floral art (OSAO), Finland'],
    ]],
    ['1998–2002', [
      ['ヘンティネン・ユッカと結婚し、フィンランドに移住', '헨티넨 유카와 결혼해 핀란드로 이주', 'Married Jukka Henttinen and moved to Finland'],
      ['ワールドカップブライダル部門チャンピオンで北欧フラワーデザインのパイオニア、ヨウニ・セッパネン氏のフラワーショップに入社。商品プロデュースの責任者に任命される', '월드컵 브라이덜 부문 챔피언이자 북유럽 플라워 디자인의 개척자 요우니 세파넨 씨의 플라워숍 입사, 상품 프로듀스 책임자로 임명', 'Joined the shop of Jouni Seppänen, World Cup bridal champion and pioneer of Nordic flower design, as head of product development'],
      ['セッパネン氏の専属アシスタントに就任し、ブライダル本の制作アシスタントを務める', '세파넨 씨의 전속 어시스턴트로서 브라이덜 책 제작 어시스턴트', 'Became Seppänen’s personal assistant and assisted on Seppänen’s bridal book'],
      ['日本のフローリストへの「フィンランドフラワースタディーツアー」をオーガナイズ', '일본 플로리스트 대상 「핀란드 플라워 스터디 투어」 기획', 'Organised “Finland Flower Study Tours” for Japanese florists'],
    ]],
    ['1985–1998', [
      ['1996〜1998年　オランダに移住し3店舗のフラワーショップに勤務。ウィム・ハゼラー氏＆ニコ・クラーバー氏に師事、インターナショナルダッチフローリスト ディプロマ取得', '1996~1998년 네덜란드로 이주해 플라워숍 3곳에서 근무. 빔 하젤러 씨 & 니코 클라버 씨에게 사사, 인터내셔널 더치 플로리스트 디플로마 취득', '1996–1998: Moved to the Netherlands and worked at three flower shops, studying under Wim Hazeler and Nico Klaver; earned the International Dutch Florist diploma'],
      ['1995年　単身渡英。ジェーン・パッカーフラワースクール ロンドン校にて全コース修了、ディプロマ取得。ハムステッド語学学校卒', '1995년 홀로 영국으로. 제인 패커 플라워 스쿨 런던 교에서 전 과정 수료, 디플로마 취득. 햄스테드 어학원 졸업', '1995: Moved to England alone; completed every course at the Jane Packer Flower School in London (diploma) and graduated from a language school in Hampstead'],
      ['1985年〜　心斎橋大丸のフラワーショップ「ブーケ」に勤務。高島屋大阪店のフラワーショップに10年間勤務し、店長・チーフコーディネーターを務める', '1985년~ 신사이바시 다이마루 플라워숍 「부케」 근무. 다카시마야 오사카점 플라워숍에서 10년간 점장·치프 코디네이터', 'From 1985: Worked at the flower shop “Bouquet” in Daimaru Shinsaibashi, then ten years as manager and chief coordinator of the flower shop at Takashimaya Osaka'],
    ]],
    ['1978', [
      ['13歳から華道池坊を学ぶ。京都池坊学院 華道芸術科師範科卒業、京都池坊短期大学卒業', '13살부터 이케노보 꽃꽂이를 배움. 교토 이케노보 학원 화도예술과 사범과 졸업, 교토 이케노보 단기대학 졸업', 'Studied Ikenobo ikebana from age 13; graduated from the instructor course at Ikenobo Gakuin and from Ikenobo Junior College, Kyoto'],
    ]],
  ]},
];

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const L = { ja: 0, ko: 1, en: 2 };

function html(lang) {
  const u = UI[lang], i = L[lang], m = MESSAGE[lang];
  const out = [];
  out.push(`  <div class="message reveal">`);
  out.push(`    <h3 class="profile__h">${u.message}<small>${u.from}</small></h3>`);
  out.push(`    <p>${esc(m[0])}</p>`);
  out.push(`    <details class="more">`);
  out.push(`      <summary>${u.more}</summary>`);
  for (const p of m.slice(1)) out.push(`      <p>${esc(p)}</p>`);
  out.push(`    </details>`);
  out.push(`  </div>`);
  out.push(`  <div class="history reveal">`);
  out.push(`    <h3 class="profile__h">${u.history}</h3>`);
  ERAS.forEach((era, n) => {
    const count = era.years.reduce((s, y) => s + y[1].length, 0);
    out.push(`    <details${n === 0 ? ' open' : ''}>`);
    out.push(`      <summary>${era.range}<small>${u.count(count)}</small></summary>`);
    out.push(`      <dl>`);
    for (const [year, items] of era.years) {
      out.push(`        <dt>${year}</dt>`);
      out.push(`        <dd><ul>${items.map(it => `<li>${esc(it[i])}</li>`).join('')}</ul></dd>`);
    }
    out.push(`      </dl>`);
    out.push(`    </details>`);
  });
  out.push(`  </div>`);
  return out.join('\n');
}

for (const lang of Object.keys(UI)) {
  const f = path.join(ROOT, UI[lang].file);
  let s = fs.readFileSync(f, 'utf8');
  const A = '<!-- PROFILE:START -->', B = '<!-- PROFILE:END -->';
  if (!s.includes(A)) {
    // 初回：プロフィール section の終わりにマーカーを入れる
    const start = s.indexOf('id="profile"');
    const end = s.indexOf('</section>', start);
    s = s.slice(0, end) + `  ${A}\n  ${B}\n` + s.slice(end);
  }
  s = s.slice(0, s.indexOf(A) + A.length) + '\n' + html(lang) + '\n  ' + s.slice(s.indexOf(B));
  fs.writeFileSync(f, s);
  const total = ERAS.reduce((a, e) => a + e.years.reduce((b, y) => b + y[1].length, 0), 0);
  console.log('更新:', UI[lang].file, `（年表 ${total}件）`);
}
