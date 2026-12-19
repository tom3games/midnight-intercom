// 深夜のインターホン: 人物・名簿・文言（日英韓）。数は原文の初期案（ideas/horror-intercom-and-super.md 2-4）
const CFG = {
  visitors: 20, creatures: 8, cap: 8, minRescue: 5,
  maxLost: 4,               // 満員でない時に人間を帰した数がこれに届くと「町は朝を迎えなかった」（原文 2-8 の見捨てすぎ）
  patience: [24, 30],       // 通話が自動で切れるまでの秒（人ごとにばらつく）
  checkCost: 3,             // 確かめる操作1回で余計に減る秒
  replaceAfter: 2,          // 中に入った生命体は、この人数の訪問のあと中の人を1人すり替える
  replaceAgain: 3,
  home: [4, 8],             // 自分の家の住所（4丁目8番）
}

// 人物。addr: [丁目,番] か 'koban'（駅前交番）か null（名簿に無い）
// quirk: 人間でもその夜に出ることがある「1つの変な所」。t=手がかりの種類、p=出る確率
// q: 手のひらを見せた時のひと言（くせがある人だけ）、a: くせが出た夜の答え（話のくせ）
const PEOPLE = [
  { id: 'p_office', sex: 'f', addr: [1, 3], nm: { ja: '佐藤', en: 'Sato', ko: '사토' },
    plea: { ja: '開けてください！ 後ろから、何か…', en: 'Please open up! Something is behind me…', ko: '문 열어 주세요! 뒤에서 뭔가가…' } },
  { id: 'p_carpenter', sex: 'm', addr: [2, 7], nm: { ja: '大橋', en: 'Ohashi', ko: '오하시' }, quirk: { t: 'palm', p: 1 },
    plea: { ja: '頼む、入れてくれ。現場から歩いて逃げてきた', en: 'Please let me in. I walked all the way from the work site.', ko: '부탁이야, 들여보내 줘. 현장에서 걸어서 도망쳐 왔어.' },
    q: { ja: '昔、機械でな。気にせんでくれ', en: 'Lost it to a machine years ago. Never mind.', ko: '옛날에 기계에. 신경 쓰지 마.' } },
  { id: 'p_granny', sex: 'f', addr: [3, 2], nm: { ja: '小林', en: 'Kobayashi', ko: '고바야시' },
    plea: { ja: 'ごめんなさいね、こんな時間に。孫を探してて…', en: 'Sorry, so late. I am looking for my granddaughter…', ko: '이런 시간에 미안해요. 손녀를 찾고 있어서…' } },
  { id: 'p_student', sex: 'm', addr: [2, 4], nm: { ja: '中村', en: 'Nakamura', ko: '나카무라' }, quirk: { t: 'light', p: 1 }, glasses: true,
    plea: { ja: 'すみません！ アパートのドアが壊されて…', en: 'Sorry! Someone broke my apartment door…', ko: '죄송해요! 아파트 문이 부서져서…' } },
  { id: 'p_roomwear', sex: 'f', addr: [1, 9], nm: { ja: '石田', en: 'Ishida', ko: '이시다' },
    plea: { ja: 'さむい… 部屋着のまま出てきちゃって', en: 'So cold… I ran out in my pajamas.', ko: '추워요… 잠옷 차림으로 나와 버려서.' } },
  { id: 'p_tourist', sex: 'm', addr: null, nm: { ja: 'マーク', en: 'Mark', ko: '마크' }, quirk: { t: 'talk', p: 1 },
    plea: { ja: 'Hello? Please… help me.', en: 'Hello? Please… help me.', ko: 'Hello? Please… help me.' },
    a: { ja: 'Mark. I\'m staying at a guesthouse near the station.（駅前のゲストハウスに泊まっている）', en: 'Mark. I\'m staying at a guesthouse near the station.', ko: 'Mark. I\'m staying at a guesthouse near the station. (역 앞 게스트하우스에 묵고 있다)' } },
  { id: 'p_drunk', sex: 'm', addr: [3, 5], nm: { ja: '山口', en: 'Yamaguchi', ko: '야마구치' }, quirk: { t: 'talk', p: 0.7 },
    plea: { ja: 'あれぇ… うちの鍵、開かないんだけどぉ', en: 'Huh… my key doesn\'t work…', ko: '어라… 우리 집 열쇠가 안 맞는데…' },
    a: { ja: 'やまぐちぃ… 4丁目の… 5番？ だったかなぁ', en: 'Yamaguchi… block 4… number 5? I think…', ko: '야마구치… 4초메… 5번? 이었나…' } },
  { id: 'p_nurse', sex: 'f', addr: [4, 1], nm: { ja: '森', en: 'Mori', ko: '모리' },
    plea: { ja: '夜勤の帰りなんです。お願い、少しだけ', en: 'I\'m coming home from the night shift. Please, just for a while.', ko: '야간 근무 끝나고 오는 길이에요. 잠깐만요.' } },
  { id: 'p_courier', sex: 'm', addr: [2, 2], nm: { ja: '吉田', en: 'Yoshida', ko: '요시다' },
    plea: { ja: '車、置いてきました。もう走れない…', en: 'I left my van. I can\'t run anymore…', ko: '차는 두고 왔어요. 더는 못 뛰어요…' } },
  { id: 'p_middle', sex: 'm', addr: [1, 6], nm: { ja: '佐々木', en: 'Sasaki', ko: '사사키' }, quirk: { t: 'talk', p: 0.8 },
    plea: { ja: '塾の帰りで… 家に誰もいなくて…', en: 'I was coming home from cram school… nobody is home…', ko: '학원 끝나고 왔는데… 집에 아무도 없어서…' },
    a: { ja: '佐々木です。…住所は、知らない人に言っちゃだめって', en: 'Sasaki. …Mom says never tell strangers my address.', ko: '사사키예요. …주소는 모르는 사람한테 말하면 안 된댔어요.' } },
  { id: 'p_whitedress', sex: 'f', addr: [3, 8], nm: { ja: '白石', en: 'Shiraishi', ko: '시라이시' }, quirk: { t: 'glitch', p: 1 },
    plea: { ja: 'ずぶぬれで… ずっと雨の中を歩いてきました', en: 'I\'m soaked… I walked through the rain all night.', ko: '흠뻑 젖었어요… 계속 빗속을 걸어왔어요.' } },
  { id: 'p_police', sex: 'm', addr: 'koban', nm: { ja: '本田', en: 'Honda', ko: '혼다' },
    plea: { ja: '警察です。交番が襲われた。中に入れてもらえますか', en: 'Police. The police box was attacked. May I come in?', ko: '경찰입니다. 파출소가 습격당했어요. 들어가도 될까요?' } },
  { id: 'p_grandpa', sex: 'm', addr: [4, 3], nm: { ja: '田中', en: 'Tanaka', ko: '다나카' }, quirk: { t: 'talk', p: 0.8 },
    plea: { ja: 'ばあさんは… ばあさんはどこだ', en: 'Where is my wife… where is she…', ko: '할멈은… 할멈은 어디 있지' },
    a: { ja: '田中… 1丁目1番。…おふくろが待っとる', en: 'Tanaka… block 1, number 1. …Mother is waiting for me.', ko: '다나카… 1초메 1번. …어머니가 기다려.' } },
  { id: 'p_clerk', sex: 'f', addr: [1, 2], nm: { ja: '加藤', en: 'Kato', ko: '가토' },
    plea: { ja: 'コンビニから逃げてきました。店長が…', en: 'I ran from the convenience store. The manager…', ko: '편의점에서 도망쳐 왔어요. 점장님이…' } },
  { id: 'p_mother', sex: 'f', addr: [2, 9], nm: { ja: '井上', en: 'Inoue', ko: '이노우에' },
    plea: { ja: '娘とはぐれたんです。この辺で見ませんでしたか', en: 'I lost my daughter. Have you seen her around here?', ko: '딸을 잃어버렸어요. 이 근처에서 못 보셨어요?' } },
  { id: 'p_cook', sex: 'm', addr: [3, 1], nm: { ja: '松本', en: 'Matsumoto', ko: '마쓰모토' },
    plea: { ja: '店じまいの途中で… 入れてくれ、頼む', en: 'I was closing my shop… let me in, please.', ko: '가게 문 닫다가… 들여보내 줘, 제발.' } },
  { id: 'p_hsgirl', sex: 'f', addr: [4, 6], nm: { ja: '木村', en: 'Kimura', ko: '기무라' },
    plea: { ja: 'スマホの電池が切れて… 家まであと少しなのに', en: 'My phone died… I\'m almost home…', ko: '폰 배터리가 나가서… 집이 코앞인데…' } },
  { id: 'p_jogger', sex: 'f', addr: [1, 5], nm: { ja: '林', en: 'Hayashi', ko: '하야시' },
    plea: { ja: '走ってたら、町の様子が… 何が起きてるの？', en: 'I was out running and… what is going on?', ko: '뛰고 있었는데 동네가… 무슨 일이에요?' } },
  { id: 'p_youngsm', sex: 'm', addr: [2, 6], nm: { ja: '清水', en: 'Shimizu', ko: '시미즈' },
    plea: { ja: '終電を逃して歩いてたら、急に…', en: 'I missed the last train and was walking, then…', ko: '막차를 놓치고 걷다가 갑자기…' } },
  { id: 'p_paperman', sex: 'm', addr: [3, 4], nm: { ja: '斎藤', en: 'Saito', ko: '사이토' },
    plea: { ja: '新聞の配達中でな。道がどこも変なんだ', en: 'I deliver newspapers. Every street feels wrong tonight.', ko: '신문 배달 중이었는데. 길이 다 이상해.' } },
  // 背が低くてモニターに映らない子。のぞき穴でだけ見える
  { id: 'p_child', sex: 'c', addr: null, child: true, nm: { ja: 'ひなた', en: 'Hinata', ko: '히나타' },
    plea: { ja: '……あけて', en: '……open the door', ko: '……열어 줘' },
    a: { ja: 'ひなた。…おばあちゃんのおうち。3丁目の、こばやし', en: 'Hinata. …Grandma\'s house. Kobayashi, block 3.', ko: '히나타. …할머니 집. 3초메 고바야시.' } },
]

// 名簿に載っているが訪ねて来ない家（埋め草）
const FILLER = [
  { addr: [1, 1], nm: { ja: '鈴木', en: 'Suzuki', ko: '스즈키' } },
  { addr: [2, 1], nm: { ja: '高橋', en: 'Takahashi', ko: '다카하시' } },
  { addr: [2, 3], nm: { ja: '渡辺', en: 'Watanabe', ko: '와타나베' } },
  { addr: [3, 6], nm: { ja: '伊藤', en: 'Ito', ko: '이토' } },
  { addr: [4, 2], nm: { ja: '山本', en: 'Yamamoto', ko: '야마모토' } },
  { addr: [4, 4], nm: { ja: '中島', en: 'Nakajima', ko: '나카지마' } },
]

const T = {
  ja: {
    title1: '深夜の', title2: 'インターホン', sub: '人か、人に化けた何かか。', start: 'インターホンに出る',
    how: '遊び方', close: 'とじる',
    tv: [
      ['緊急速報', '人の姿をまねる生命体を確認', '市内全域に避難指示'],
      ['外出禁止', '午前2時から6時まで外に出ない', '戸締りをして朝を待ってください'],
      ['保護のお願い', '逃げ遅れた住民がいます', '近くの家はできる限り保護を'],
      ['注意', '擬態は完全ではありません', '疲れやけがで様子のおかしい住民もいます'],
    ],
    rule: ['人は家に入れる（5人以上）', '化けた物は入れない', '待たせすぎると帰ってしまう'],
    howRows: [
      ['画面を押す', '拡大', 'まばたきするか・息で肩が動くか'],
      ['通話', '名前と住所を聞く', '名簿と合うか'],
      ['名簿', '町内会の名簿', '答えの名前と住所を探す'],
      ['手', '手のひらを見せてもらう', '指の数・手のしわ'],
      ['玄関灯', '明かりをつける', '目が光らないか'],
      ['のぞき穴', 'ドアから直接見る', 'モニターと同じ人か'],
      ['見ているだけ', '映像', '画面が裂けるように乱れないか'],
    ],
    howNote: '人にも1つくらい変な所はある。確かめるほど、通話が切れるまでの時間が減る。家に入れた人も、ときどき見に行くこと。',
    howHead: ['押す', 'すること', '見る所'],
    bTalk: '通話', bHand: '手', bLight: '玄関灯', bPeep: 'のぞき穴', bOpen: '開ける', bHang: '切る', bRoster: '名簿', bLiving: '家の中',
    ask: 'お名前と、ご住所は？', askHand: '手のひらを、カメラに見せて',
    rosterH: '町内会 名簿', home: '自宅', koban: '駅前交番', chome: (c, b) => `${c}丁目${b}番`,
    livingH: '家の中', out: '外に出す', empty: 'まだ誰もいない',
    hurry: ['早く…！', 'お願い、開けて！', 'すぐそこまで来てる…', 'ねえ、聞こえてる？'],
    tut: ['画面を押すと拡大', '通話で名前と住所を聞く', '名簿で答えを探す', '開けるか、切るか'],
    endH: { perfect: '擬態を見破って生還', full: 'みんなで朝を迎えた', enough: 'なんとか生還', erode: '家族が一人増えていた', swarm: '家の中は、もう', alone: '誰も助けなかった夜', spread: '町は朝を迎えなかった' },
    endL: { perfect: '一度も入れなかった。', full: '中で何かあったが、朝は来た。', enough: '助けた数は、足りた。', erode: '朝6時。人数を数えると、合わない。', swarm: '気づいた時には、こちらが少数だった。', alone: '扉を叩く音が、四方から聞こえる。', spread: '見捨てた人の数だけ、外の何かが増えた。' },
    saved: '保護した人', again: 'もう一回', found: 'エンディング',
    shareTx: (e, n) => `深夜のインターホンで「${e}」（保護 ${n}人）`, tag: '#深夜のインターホン',
    loading: '受信中', call: '通話',
  },
  en: {
    title1: 'MIDNIGHT', title2: 'INTERCOM', sub: 'A person, or something wearing one?', start: 'Answer the door',
    how: 'How to play', close: 'Close',
    tv: [
      ['BREAKING', 'Lifeforms that copy humans confirmed', 'Evacuation order for the whole city'],
      ['CURFEW', 'Stay inside from 2 a.m. to 6 a.m.', 'Lock your doors and wait for morning'],
      ['REQUEST', 'Some residents could not escape', 'Please shelter them if you can'],
      ['WARNING', 'Their disguise is not perfect', 'Tired or hurt people may act strange too'],
    ],
    rule: ['Let people in (5 or more)', 'Keep the copies out', 'Wait too long and they leave'],
    howRows: [
      ['Tap the screen', 'Zoom', 'Do they blink? Do the shoulders breathe?'],
      ['Talk', 'Ask name and address', 'Does it match the list?'],
      ['List', 'Neighborhood list', 'Find that name and address'],
      ['Hand', 'Ask to see a palm', 'Number of fingers, palm lines'],
      ['Light', 'Turn on the porch light', 'Do the eyes shine?'],
      ['Peephole', 'Look through the door', 'Same person as on the screen?'],
      ['Just watch', 'The video', 'Does the picture tear?'],
    ],
    howNote: 'People can have one odd thing too. Every check eats the time before the call cuts off. Check on the people inside now and then.',
    howHead: ['Press', 'What it does', 'Look for'],
    bTalk: 'Talk', bHand: 'Hand', bLight: 'Light', bPeep: 'Peephole', bOpen: 'Open', bHang: 'Hang up', bRoster: 'List', bLiving: 'Inside',
    ask: 'Your name and address?', askHand: 'Show your palm to the camera.',
    rosterH: 'Neighborhood list', home: 'Your home', koban: 'Police box', chome: (c, b) => `${c}-${b}`,
    livingH: 'Inside the house', out: 'Send out', empty: 'Nobody yet',
    hurry: ['Hurry…!', 'Please, open up!', 'It\'s right behind me…', 'Can you hear me?'],
    tut: ['Tap the screen to zoom', 'Talk: ask name and address', 'Check the answer on the list', 'Open, or hang up'],
    endH: { perfect: 'Not one got in', full: 'Morning, together', enough: 'Made it', erode: 'One more in the family', swarm: 'The house is theirs', alone: 'You helped no one', spread: 'The town never woke' },
    endL: { perfect: 'You never let one inside.', full: 'Something happened inside, but morning came.', enough: 'You saved enough.', erode: '6 a.m. You count heads. The number is wrong.', swarm: 'By the time you noticed, you were the odd one out.', alone: 'Knocking, from every side.', spread: 'For each person you turned away, something outside multiplied.' },
    saved: 'Sheltered', again: 'Play again', found: 'Endings',
    shareTx: (e, n) => `Midnight Intercom: "${e}" (sheltered ${n})`, tag: '#深夜のインターホン',
    loading: 'Receiving', call: 'CALL',
  },
  ko: {
    title1: '심야의', title2: '인터폰', sub: '사람인가, 사람으로 변한 무언가인가.', start: '인터폰 받기',
    how: '플레이 방법', close: '닫기',
    tv: [
      ['긴급 속보', '사람 모습을 흉내 내는 생명체 확인', '시 전역에 대피 명령'],
      ['외출 금지', '오전 2시부터 6시까지 외출 금지', '문을 잠그고 아침을 기다리세요'],
      ['보호 요청', '대피하지 못한 주민이 있습니다', '가까운 집은 가능한 한 보호를'],
      ['주의', '의태는 완벽하지 않습니다', '피곤하거나 다친 주민도 이상해 보일 수 있습니다'],
    ],
    rule: ['사람은 집에 들인다 (5명 이상)', '변한 것은 들이지 않는다', '너무 기다리게 하면 가 버린다'],
    howRows: [
      ['화면 누르기', '확대', '눈을 깜빡이는가·숨에 어깨가 움직이는가'],
      ['통화', '이름과 주소 묻기', '명부와 맞는가'],
      ['명부', '동네 주민 명부', '그 이름과 주소 찾기'],
      ['손', '손바닥 보여 달라기', '손가락 수·손금'],
      ['현관등', '불 켜기', '눈이 빛나지 않는가'],
      ['문구멍', '문에서 직접 보기', '화면과 같은 사람인가'],
      ['보기만', '영상', '화면이 찢어지듯 흐트러지지 않는가'],
    ],
    howNote: '사람도 이상한 점이 하나쯤은 있다. 확인할수록 통화가 끊길 때까지의 시간이 줄어든다. 집에 들인 사람도 가끔 살펴볼 것.',
    howHead: ['누르기', '하는 일', '볼 곳'],
    bTalk: '통화', bHand: '손', bLight: '현관등', bPeep: '문구멍', bOpen: '열기', bHang: '끊기', bRoster: '명부', bLiving: '집 안',
    ask: '성함과 주소는요?', askHand: '손바닥을 카메라에 보여 주세요.',
    rosterH: '동네 주민 명부', home: '우리 집', koban: '역 앞 파출소', chome: (c, b) => `${c}초메 ${b}번`,
    livingH: '집 안', out: '내보내기', empty: '아직 아무도 없다',
    hurry: ['빨리…!', '제발, 열어 줘요!', '바로 뒤까지 왔어…', '듣고 있어요?'],
    tut: ['화면을 누르면 확대', '통화로 이름과 주소 묻기', '명부에서 답 찾기', '열까, 끊을까'],
    endH: { perfect: '의태를 간파하고 생환', full: '모두 함께 아침을', enough: '간신히 생환', erode: '가족이 한 명 늘어 있었다', swarm: '집 안은 이미', alone: '아무도 돕지 않은 밤', spread: '마을은 아침을 맞지 못했다' },
    endL: { perfect: '한 번도 들이지 않았다.', full: '안에서 무슨 일이 있었지만, 아침은 왔다.', enough: '구한 수는 충분했다.', erode: '오전 6시. 인원을 세어 보니 맞지 않는다.', swarm: '눈치챘을 때는 이쪽이 소수였다.', alone: '문 두드리는 소리가 사방에서 들린다.', spread: '외면한 사람 수만큼, 밖의 무언가가 늘었다.' },
    saved: '보호한 사람', again: '한 번 더', found: '엔딩',
    shareTx: (e, n) => `심야의 인터폰: 「${e}」 (보호 ${n}명)`, tag: '#深夜のインターホン',
    loading: '수신 중', call: '통화',
  },
}

// 生命体の話し方（その夜「話」が手がかりになった時）
const ODD_TALK = {
  own: { ja: n => `${n}です。4丁目8番。…ここに、すんでいます`, en: n => `${n}. Block 4, number 8. …I live here.`, ko: n => `${n}입니다. 4초메 8번. …여기 살아요.` },
  echo: { ja: () => 'おなまえと、ごじゅうしょは。おなまえと、ごじゅうしょは', en: () => 'Your name and address. Your name and address.', ko: () => '성함과 주소는요. 성함과 주소는요.' },
  wrong: { ja: (n, a) => `${n}です。${a}です`, en: (n, a) => `${n}. ${a}.`, ko: (n, a) => `${n}입니다. ${a}예요.` },
}
// 人間のふつうの答え
const OK_TALK = { ja: (n, a) => `${n}です。${a}です`, en: (n, a) => `${n}. ${a}.`, ko: (n, a) => `${n}입니다. ${a}예요.` }
const ENDINGS = ['perfect', 'full', 'enough', 'erode', 'swarm', 'alone', 'spread']
const GOOD = { perfect: 1, full: 1, enough: 1 }
if (typeof module !== 'undefined') module.exports = { CFG, PEOPLE, FILLER, T, ODD_TALK, OK_TALK, ENDINGS, GOOD }
