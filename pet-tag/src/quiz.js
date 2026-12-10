// 毎日のクイズ（日替わり）。[日本語, 한국어, English]
// q: 問題, a: 選択肢（最初が正解・表示するときに並べ替える）, why: 解説
export const QUIZ = [
  {
    q: ['犬に食べさせると危ないのはどれ？', '강아지에게 먹이면 위험한 것은?', 'Which food is dangerous for dogs?'],
    a: [['チョコレート', '초콜릿', 'Chocolate'], ['ゆでた鶏むね肉', '삶은 닭가슴살', 'Boiled chicken breast'], ['にんじん', '당근', 'Carrot']],
    why: ['チョコレートのテオブロミンは犬には毒になります。少しでも食べたら動物病院へ相談を。', '초콜릿의 테오브로민은 강아지에게 독이에요. 조금이라도 먹었다면 동물병원에 상담하세요.', 'Theobromine in chocolate is toxic to dogs. Call a vet if they eat any.'],
  },
  {
    q: ['猫にとくに危ない植物は？', '고양이에게 특히 위험한 식물은?', 'Which plant is especially dangerous for cats?'],
    a: [['ユリ', '백합', 'Lily'], ['猫草（えん麦）', '캣그라스(귀리싹)', 'Cat grass (oat)'], ['キャットニップ', '캣닢', 'Catnip']],
    why: ['ユリは花粉や花瓶の水でも腎臓を傷めることがあります。家に置かないのが安心です。', '백합은 꽃가루나 꽃병 물만으로도 신장을 해칠 수 있어요. 집에 두지 않는 게 안전해요.', 'Even lily pollen or vase water can damage a cat\'s kidneys. Keep lilies out of the house.'],
  },
  {
    q: ['うちの子が迷子になったら、まずすることは？', '우리 아이를 잃어버렸다면 가장 먼저 할 일은?', 'Your pet is missing. What should you do first?'],
    a: [['すぐに近くを探して、周りに知らせる', '바로 근처를 찾고 주변에 알린다', 'Search nearby right away and tell people around'], ['一日待ってみる', '하루 기다려 본다', 'Wait a day'], ['ひとりで静かに探す', '혼자 조용히 찾는다', 'Search quietly alone']],
    why: ['最初の数時間がいちばん大切。迷子モードをオンにして、ポスターとシェアで一気に知らせましょう。', '처음 몇 시간이 가장 중요해요. 미아 모드를 켜고 포스터와 공유로 한 번에 알리세요.', 'The first hours matter most. Turn on lost mode and spread the poster and link.'],
  },
  {
    q: ['犬の平熱に近いのは？', '강아지의 정상 체온에 가까운 것은?', 'What is close to a dog\'s normal temperature?'],
    a: [['38〜39℃', '38~39℃', '38–39°C (100–102°F)'], ['36.5℃', '36.5℃', '36.5°C'], ['41℃', '41℃', '41°C']],
    why: ['犬や猫は人より体温が高め。40℃を超えるときは動物病院へ。', '강아지와 고양이는 사람보다 체온이 높아요. 40℃가 넘으면 동물병원에 가세요.', 'Dogs and cats run warmer than people. Above 40°C, see a vet.'],
  },
  {
    q: ['災害にそなえて用意したいペットのフードと水は？', '재난에 대비해 준비할 반려동물 사료와 물은?', 'How much pet food and water should you keep for disasters?'],
    a: [['少なくとも5日分', '최소 5일분 이상', 'At least 5 days\' worth'], ['1日分', '하루분', 'One day\'s worth'], ['いらない', '필요 없다', 'None needed']],
    why: ['避難所ではペット用品が足りないことが多いので、5日分以上（できれば7日分）を用意しましょう。', '대피소에는 반려동물 용품이 부족한 경우가 많아요. 5일분 이상(가능하면 7일분) 준비하세요.', 'Shelters often lack pet supplies. Keep 5+ days (ideally 7).'],
  },
  {
    q: ['犬にぶどうをあげると？', '강아지에게 포도를 주면?', 'What about grapes for dogs?'],
    a: [['少しでも危ないことがある', '조금이라도 위험할 수 있다', 'Even a few can be dangerous'], ['体にいい', '몸에 좋다', 'They are healthy'], ['皮をむけば大丈夫', '껍질만 벗기면 괜찮다', 'Fine if peeled']],
    why: ['ぶどうやレーズンは腎臓を傷めることがあります。量に関係なく与えないでください。', '포도와 건포도는 신장을 해칠 수 있어요. 양과 상관없이 주지 마세요.', 'Grapes and raisins can harm kidneys. Don\'t give any.'],
  },
  {
    q: ['暑い日の散歩の前にすることは？', '더운 날 산책 전에 할 일은?', 'Before a walk on a hot day, you should…'],
    a: [['地面を手の甲で5秒さわってみる', '손등으로 바닥을 5초 만져 본다', 'Touch the ground with the back of your hand for 5 seconds'], ['いちばん暑い昼に行く', '가장 더운 한낮에 나간다', 'Go at midday'], ['何もしなくていい', '아무것도 안 해도 된다', 'Nothing']],
    why: ['アスファルトは60℃近くになることも。熱くて手を置けなければ、肉球もやけどします。', '아스팔트는 60℃ 가까이 오르기도 해요. 손을 대기 뜨거우면 발바닥도 화상을 입어요.', 'Asphalt can near 60°C. Too hot for your hand means too hot for paws.'],
  },
  {
    q: ['おびえている迷子の犬を見つけたら？', '겁먹은 미아 강아지를 발견하면?', 'You find a scared lost dog. What do you do?'],
    a: [['走らず、低い姿勢でゆっくり近づく', '뛰지 말고 낮은 자세로 천천히 다가간다', 'Don\'t run; approach slowly and low'], ['大きな声で呼びながら走っていく', '큰 소리로 부르며 뛰어간다', 'Run toward it calling loudly'], ['追いかける', '쫓아간다', 'Chase it']],
    why: ['追いかけると逃げてしまいます。首輪のQRを読めたら、飼い主にすぐ連絡できます。', '쫓아가면 도망가요. 목걸이의 QR을 찍으면 보호자에게 바로 연락할 수 있어요.', 'Chasing makes them run. If you can scan the collar QR, the owner is one tap away.'],
  },
  {
    q: ['猫が1日に眠る時間は？', '고양이가 하루에 자는 시간은?', 'How long do cats sleep a day?'],
    a: [['12〜16時間くらい', '12~16시간 정도', 'About 12–16 hours'], ['4時間くらい', '4시간 정도', 'About 4 hours'], ['24時間ずっと', '24시간 내내', 'All 24 hours']],
    why: ['猫はよく眠る動物です。急に眠り方や食欲が変わったら、体調のサインかもしれません。', '고양이는 잠이 많은 동물이에요. 갑자기 잠이나 식욕이 바뀌면 건강 신호일 수 있어요.', 'Cats sleep a lot. Sudden changes in sleep or appetite can be a health sign.'],
  },
  {
    q: ['引っ越して電話番号が変わったら？', '이사해서 전화번호가 바뀌면?', 'You moved and your phone number changed. Now what?'],
    a: [['マイクロチップや迷子札の情報も変更する', '동물등록(마이크로칩)과 이름표 정보도 바꾼다', 'Update the microchip and tag info too'], ['もう一度チップを入れる', '칩을 다시 심는다', 'Implant a new chip'], ['そのままにする', '그대로 둔다', 'Leave it']],
    why: ['古い番号のままだと連絡が届きません。QR迷子札ならマイページからすぐ変えられます。', '옛 번호 그대로면 연락이 닿지 않아요. QR 이름표는 마이페이지에서 바로 바꿀 수 있어요.', 'An old number means no call reaches you. A QR tag can be updated from My page anytime.'],
  },
];
