// 深夜のインターホン: 人物・名簿・文言（日英韓）。数は原文の初期案（ideas/horror-intercom-and-super.md 2-4）
const CFG = {
  visitors: 10, creatures: 3, cap: 6, minRescue: 3,
  rageH: 4,                 // 開けないまま人間をこの人数連続で切ると、4人目が逆上して扉を破る
  maxLost: 3,               // 人間を帰した数がこれに届くと、外の生命体が増えて朝までに玄関を破る
  patience: [41, 49],       // 通話が自動で切れるまでの秒（人ごとにばらつく。雑談の時間を含む）。2026-12-23 本人「あと5秒位伸ばして」で 36〜44 から+5
  checkCost: 3,             // 確かめる操作1回で余計に減る秒
  chatCost: 1,            // 雑談1回で余計に減る秒
  chatOddT: 0.6, chatOddN: 0.06,   // 雑談の答えがずれる確率（「話がずれる」兆候あり・なし。人間も化け物も同じ）
  glitchH: 0.1, glitchC: 0.3,       // 映像の乱れ（雨・電波。決め手にならない雑音）
  gap: [7, 11],             // 訪問と訪問の間の静かな時間（秒）。振り返って家の中を見る時間
  ripe0: 0.2, ripe1: 0.45,  // 入れた生命体が腹をすかせるまで: 0人後 20%・1人後 45%・残り2人後
  sated: 2,                 // 食べた後、次に腹をすかせるまでの人数
  attackP: 0.6,             // 腹をすかせた生命体を振り返って見た時に襲われる確率（家に人間がいる時。いなければ必ず）
  roomOddH: 0.15,           // 人間が振り返った時に変に見える確率
  roomOddC: 0.6,
  ripeOdd: 0.7,             // 息が止んだ後に見た時、腹をすかせた化け物が変に見える確率（まだ変に見えていない時）            // 生命体（まだ食べていない）が変に見える確率
  stainC: 0.85, stainH: 0.15,  // 食べられた後、食べた生命体の口元が汚れて見える確率・そばの人間の服が汚れて見える確率
  signH: [0.5, 0.38, 0.12],  // 人間の兆候の数 0/1/2 の割合（くせのある人は別にくせ）
  signC: [0.1, 0.3, 0.4, 0.2], // 化け物の兆候の数 0/1/2/3 の割合
  reasonP: 0.85,            // 人間の兆候に理由がある確率（無い時は雑談でも説明が出ない）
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
const ENDINGS = ['perfect', 'full', 'enough', 'erode', 'swarm', 'alone', 'spread', 'behind', 'rage']
const GOOD = { perfect: 1, full: 1, enough: 1 }

// 2026-12-19 作り直し: 文言の差し替え・追加
Object.assign(T.ja, {
  rule: ['人は家に入れる（3人以上）', '化けた物は入れない', '断った人は、外に残る', '振り返ると、入れた人の様子が見られる'],
  howRows: [
    ['画面を押す', '拡大', 'まばたきするか・息で肩が動くか'],
    ['雑談', '名前と住所・家族・仕事・出来事', '名簿と合うか・兆候の理由を話すか'],
    ['雑談', '話をする（4つまで）', '答えが変にずれないか'],
    ['手', '手のひらを見せてもらう', '指の数・手のしわ'],
    ['玄関灯', '明かりをつける', '目が光らないか'],
    ['のぞき穴', 'ドアから直接見る', 'モニターと同じ人か'],
    ['見ているだけ', '映像', '画面が裂けるように乱れないか'],
    ['振り返る', '後ろの部屋を見る', '荒い息の間は見ない・誰か減っていないか'],
  ],
  howNote: '人間にも、目の充血・顔色・爪の汚れ・話のずれは出る。人間なら理由がある（雑談で話すことがある）。理由の付かない兆候が重なるほど怪しい。断った人は外に残る。5時半に停電する。',
  tut: ['画面を押すと拡大', '雑談で名前と住所を聞く', '名簿で答えを探す', '開けるか、切るか'],
  endH: { perfect: '全員を見分けて|朝を迎えた', full: 'みんなで朝を迎えた', enough: 'なんとか朝を迎えた', erode: '暗闇で、一人が振り向いた', swarm: '暗闇で、全員が振り向いた', alone: '誰も助けなかった夜', spread: '外の何かが、玄関を破った', behind: '振り返ると、そこにいた', rage: '断られ続けた人が、扉を破った' },
  endL: { perfect: '一人も取りこぼさず、一人も化け物を入れなかった。', full: '一人だけ、外に残した。朝は来た。', enough: '見捨てた数はあるが、助けた数は足りた。', erode: '停電のカメラの中で、その人だけが、こちらを向いた。', swarm: '暗闇の中、家の中の何人もが同時にこちらを向いた。', alone: '誰も入れなかった。扉を叩く音が、四方から聞こえる。', spread: '見捨てた人の数だけ、外の何かが増えた。玄関が、壊れる。', behind: '入れた人のひとりが、すぐ後ろに立っていた。もう、人の顔をしていなかった。', rage: '化け物ではなかった。ただの人間が、断られ続けて逆上した。扉が、突き破られる。' },
  bChat: '雑談', bBack: '戻る', tpc: { name: '名前と住所', family: '家族', job: '仕事', what: '出来事', out: '外の様子' },
  chatQ: { name: 'お名前と、ご住所は？', what: 'なにがあったんですか？', family: 'ご家族は？', job: 'お仕事は？', out: '外は、どんな様子ですか？' },
  vagueC: '……はい。……そうです。', vagueH: 'ごめんなさい、頭が回らなくて……', revLine: 'どうして、開けてくれなかったの……？', rageSub: ['……どうして。', '開けろ。', '開けろォッ！！'],
  bTurn: '振り返る', bFront: '前を向く', bExpel: '追い出す',
  thanksH: ['あ、ありがとう、ございます……', '本当に……助かりました……', 'ここ……あったかい、ですね……', 'ごめんなさい、震えが、止まらなくて……'],
  thanksC: ['ありがとう、ございます。ありがとう、ございます。', 'あったかい。あったかい。あったかい、ですね', '……たすかりました。たすかり、ました', '（何も言わずに、こちらを見ている）'],
  scaredH: ['い、今……何か、いた……', '見てない……私、何も見てない……', 'ねえ、さっきの人……どこに行ったの……？'],
  fullC: ['……おなか、いっぱい', '……さっきの人？　帰りましたよ'],
  childH: ['……ありがとう', '……こわかった'],
  innerH: ['（震えている。外は寒かったんだ）', '（手が冷え切っている）', '（まだ息が荒い）', '（目が赤い。泣いていたのかな）'],
  innerOdd: ['（震えていない。さっきまで外にいたのに）', '（まばたきを、していない……？）', '（目が合わない。ずっと、私の後ろを見ている）', '（息をしているように、見えない）'],
  innerStain: '（口のまわりが、黒く濡れている……）', innerStainH: '（服に、黒い染みがついている……）',
  innerBody: '（……さっきまで、あそこに人がいた）', innerEmpty: '（誰もいない。……静かすぎる）',
  turnBell: '（インターホンが鳴っている）', breathSub: '（後ろから、荒い息が聞こえる……）', expelH: 'え……どうして……？　お願い、外は……！', expelC: '……そう。',
  skip: '飛ばす', tapNext: 'タップで次へ',
  intro: ['……テレビで言ってた。人に化けた何かが、町にいるって。', '逃げ遅れた人が、うちを訪ねてくるらしい。入れてあげないと。', 'でも、その中に、化け物が混じってる。', '目が赤い。顔色が悪い。爪が黒い。話がずれる。化け物はそういう所があるらしい。……でも、怖い思いをした人なら、誰だってそうなる。', '話しかけて、名前と住所、家族や仕事を聞こう。名簿と見比べて、変な所に理由があるか確かめる。手を見せてもらうのもいい。化け物は手がおかしいらしい。待たせすぎると帰ってしまう。', '断った人が外でどうなるかは……考えたくない。', '一度断ったのに、また来る顔があったら。それは……', '入れた人は、後ろの部屋にいる。ときどき振り返って、様子を見よう。……でも、後ろから荒い息が聞こえる間は、振り向かないほうがいい。', '……鳴った。'],
  outA: ['サイレンが、ずっと遠くで鳴ってます', 'さっきまで、人の叫び声が…', 'どの家も電気が消えてました', '犬が一匹も、吠えてないんです'],
  jobA: j => `仕事は……${j}です`, childJob: '……わかんない',
  palmQ: '（指は……何本ある？　爪は？）', palmFour: '（指が……4本しかない）', palmNails: '（爪が真っ黒だ。泥……？）', palmOk: '（ふつうの手だ）',
  innerEyes: '（目が真っ赤だ）', innerPale: '（顔が、紙みたいに白い）',
})
Object.assign(T.en, {
  rule: ['Let people in (3 or more)', 'Keep the copies out', 'Those you turn away stay outside', 'Look back to check on the people inside'],
  howRows: [
    ['Tap the screen', 'Zoom', 'Do they blink? Do the shoulders breathe?'],
    ['Chat', 'Name, address, family, job, events', 'Matches the list? Do they explain the odd signs?'],
    ['Chat', 'Small talk (up to 4)', 'Do the answers drift?'],
    ['Hand', 'Ask to see a palm', 'Number of fingers, palm lines'],
    ['Light', 'Turn on the porch light', 'Do the eyes shine?'],
    ['Peephole', 'Look through the door', 'Same person as on the screen?'],
    ['Just watch', 'The video', 'Does the picture tear?'],
    ['Look back', 'Check the room behind', 'Not while you hear breathing. Is anyone missing?'],
  ],
  howNote: 'Humans can have red eyes, pale skin, dirty nails or wander in their talk too. A human has a reason (they may tell you in a chat). The more unexplained signs, the more suspicious. Those you refuse stay outside. The power cuts at 5:30.',
  tut: ['Tap the screen to zoom', 'Chat: ask name and address', 'Check the answer on the list', 'Open, or hang up'],
  endH: { perfect: 'You saw through them all', full: 'Morning, together', enough: 'You made it to morning', erode: 'In the dark, one of them turned', swarm: 'In the dark, all of them turned', alone: 'You helped no one', spread: 'Something outside broke in', behind: 'It was right behind you', rage: 'Turned away once too often, they broke the door' },
  endL: { perfect: 'Nobody left behind, nothing let in.', full: 'One person stayed outside. Morning came.', enough: 'You turned some away, but saved enough.', erode: 'On the blackout camera, only that one faced you.', swarm: 'In the dark, several of them turned at once.', alone: 'You let no one in. Knocking, from every side.', spread: 'For each person you turned away, something outside multiplied. The door gives.', behind: 'One of the people you let in stood right behind you. It no longer wore a human face.', rage: 'Not a monster. Just a person, turned away once too often. The door is smashed in.' },
  bChat: 'Chat', bBack: 'Back', tpc: { name: 'Name', family: 'Family', job: 'Job', what: 'Events', out: 'Outside' },
  chatQ: { name: 'Your name and address?', what: 'What happened?', family: 'Do you have family?', job: 'What do you do?', out: 'How is it outside?' },
  vagueC: '……Yes. ……That is so.', vagueH: 'Sorry, my head is spinning…', revLine: 'Why didn\'t you open the door…?', rageSub: ['…Why.', 'Open up.', 'OPEN THE DOOR!!'],
  bTurn: 'Look back', bFront: 'Face the door', bExpel: 'Send out',
  thanksH: ['Th-thank you… thank you…', 'Really… you saved me…', 'It\'s… so warm in here…', 'Sorry, I can\'t stop shaking…'],
  thanksC: ['Thank you. Thank you. Thank you.', 'Warm. Warm. It is warm, isn\'t it', '…You saved me. You, saved, me', '(It says nothing. It is looking at you.)'],
  scaredH: ['S-something was just… there…', 'I didn\'t see… I didn\'t see anything…', 'Hey… where did that person go…?'],
  fullC: ['…I am full now', '…That person? They went home'],
  childH: ['…thank you', '…I was scared'],
  innerH: ['(Shaking. It must be cold outside.)', '(Their hands are ice cold.)', '(Still out of breath.)', '(Red eyes. They were crying.)'],
  innerOdd: ['(Not shaking at all. They were just outside.)', '(Not… blinking?)', '(They won\'t meet my eyes. They keep looking behind me.)', '(They don\'t seem to be breathing.)'],
  innerStain: '(Something dark and wet around the mouth…)', innerStainH: '(A dark stain on their clothes…)',
  innerBody: '(…Someone was standing there a moment ago.)', innerEmpty: '(No one. …Too quiet.)',
  turnBell: '(The intercom is ringing.)', breathSub: '(Heavy breathing, somewhere behind me…)', expelH: 'What… why…? Please, not outside…!', expelC: '…I see.',
  skip: 'Skip', tapNext: 'Tap to continue',
  intro: ['…The TV said it. Something wearing human faces is in town.', 'People who couldn\'t escape may come knocking. I have to let them in.', 'But some of them are not people.', 'Red eyes. Pale skin. Black nails. Talk that drifts. They say the copies have those. …But anyone who just ran for their life might look like that.', 'Chat with them. Name, address, family, work. Compare with the list and see if the odd things have a reason. Ask to see their hand too: the copies have wrong hands. Keep them waiting too long and they leave.', 'What happens to those I turn away… I don\'t want to think about it.', 'If a face I already refused comes back again… that is…', 'The people I let in will be in the room behind me. I should look back now and then. ……But while I hear heavy breathing back there, better not turn around.', '…It rang.'],
  outA: ['Sirens keep sounding far away', 'Until a minute ago, people were screaming…', 'Every house has its lights off', 'Not a single dog is barking'],
  jobA: j => `I'm… ${j}.`, childJob: '…I don\'t know',
  palmQ: '(How many fingers…? The nails?)', palmFour: '(Only… four fingers.)', palmNails: '(The nails are black. Mud…?)', palmOk: '(An ordinary hand.)',
  innerEyes: '(Their eyes are bright red.)', innerPale: '(Their face is white as paper.)',
})
Object.assign(T.ko, {
  rule: ['사람은 집에 들인다 (3명 이상)', '변한 것은 들이지 않는다', '거절한 사람은 밖에 남는다', '뒤돌아보면 들인 사람의 모습을 볼 수 있다'],
  howRows: [
    ['화면 누르기', '확대', '눈을 깜빡이는가·숨에 어깨가 움직이는가'],
    ['잡담', '이름과 주소・가족・직업・일', '명부와 맞는가・이상한 점의 이유를 말하는가'],
    ['잡담', '이야기하기 (4번까지)', '대답이 어긋나지 않는가'],
    ['손', '손바닥 보여 달라기', '손가락 수·손금'],
    ['현관등', '불 켜기', '눈이 빛나지 않는가'],
    ['문구멍', '문에서 직접 보기', '화면과 같은 사람인가'],
    ['보기만', '영상', '화면이 찢어지듯 흐트러지지 않는가'],
    ['뒤돌아보기', '뒤쪽 방을 본다', '숨소리가 들리는 동안은 보지 않기・누가 사라지지 않았나'],
  ],
  howNote: '사람도 눈 충혈・안색・손톱의 때・말이 어긋나는 일은 있다. 사람이라면 이유가 있다 (잡담에서 말할 때가 있다). 이유 없는 징후가 겹칠수록 수상하다. 거절한 사람은 밖에 남는다. 5시 반에 정전된다.',
  tut: ['화면을 누르면 확대', '잡담으로 이름과 주소 묻기', '명부에서 답 찾기', '열까, 끊을까'],
  endH: { perfect: '전부 간파하고 아침을 맞았다', full: '모두 함께 아침을', enough: '간신히 아침을 맞았다', erode: '어둠 속에서 한 명이 돌아봤다', swarm: '어둠 속에서 모두가 돌아봤다', alone: '아무도 돕지 않은 밤', spread: '밖의 무언가가 현관을 부쉈다', behind: '돌아보니, 거기 있었다', rage: '계속 거절당한 사람이 문을 부쉈다' },
  endL: { perfect: '한 명도 놓치지 않았고, 괴물도 들이지 않았다.', full: '한 명만 밖에 남겼다. 아침은 왔다.', enough: '외면한 사람도 있지만, 구한 수는 충분했다.', erode: '정전 카메라 속에서 그 사람만 이쪽을 향했다.', swarm: '어둠 속에서 집 안의 여럿이 동시에 이쪽을 향했다.', alone: '아무도 들이지 않았다. 문 두드리는 소리가 사방에서 들린다.', spread: '외면한 사람 수만큼 밖의 무언가가 늘었다. 현관이 무너진다.', behind: '들인 사람 중 하나가 바로 뒤에 서 있었다. 더 이상 사람의 얼굴이 아니었다.', rage: '괴물이 아니었다. 계속 거절당한 평범한 사람이 격분했다. 문이 부서진다.' },
  bChat: '잡담', bBack: '뒤로', tpc: { name: '이름・주소', family: '가족', job: '직업', what: '일', out: '바깥' },
  chatQ: { name: '성함과 주소는요?', what: '무슨 일이 있었어요?', family: '가족은요?', job: '무슨 일 하세요?', out: '바깥은 어떤가요?' },
  vagueC: '……네. ……그렇습니다.', vagueH: '미안해요, 머리가 안 돌아가서……', revLine: '왜 문을 안 열어 줬어……?', rageSub: ['……왜.', '열어.', '문 열어어엇!!'],
  bTurn: '뒤돌아보기', bFront: '앞을 보기', bExpel: '내보내기',
  thanksH: ['고, 고맙습니다……', '정말……살았어요……', '여기……따뜻하네요……', '미안해요, 떨림이 안 멈춰서……'],
  thanksC: ['고맙습니다. 고맙습니다.', '따뜻해. 따뜻해. 따뜻, 하네요', '……살았어요. 살, 았어요', '(아무 말 없이 이쪽을 보고 있다)'],
  scaredH: ['바, 방금……뭔가 있었어……', '못 봤어……나 아무것도 못 봤어……', '저기, 아까 그 사람……어디 갔어요……?'],
  fullC: ['……배, 불러', '……아까 그 사람요? 돌아갔어요'],
  childH: ['……고마워요', '……무서웠어'],
  innerH: ['(떨고 있다. 밖이 추웠구나)', '(손이 차갑게 식어 있다)', '(아직 숨이 거칠다)', '(눈이 빨갛다. 울고 있었나)'],
  innerOdd: ['(떨지 않는다. 방금까지 밖에 있었는데)', '(눈을……깜빡이지 않는다……?)', '(눈이 마주치지 않는다. 계속 내 뒤를 보고 있다)', '(숨을 쉬는 것 같지 않다)'],
  innerStain: '(입가가 검게 젖어 있다……)', innerStainH: '(옷에 검은 얼룩이 묻어 있다……)',
  innerBody: '(……방금 전까지 저기에 사람이 있었다)', innerEmpty: '(아무도 없다. ……너무 조용하다)',
  turnBell: '(인터폰이 울리고 있다)', breathSub: '(뒤에서 거친 숨소리가 들린다……)', expelH: '네……왜요……? 제발, 밖은……!', expelC: '……그래.',
  skip: '건너뛰기', tapNext: '탭하면 다음',
  intro: ['……TV에서 그랬어. 사람으로 변한 무언가가 동네에 있다고.', '대피 못 한 사람들이 우리 집을 찾아올 수 있대. 들여보내 줘야 해.', '그런데 그 속에 괴물이 섞여 있어.', '충혈된 눈. 나쁜 안색. 검은 손톱. 어긋나는 말. 괴물은 그렇대. ……하지만 무서운 일을 겪은 사람이라면 누구나 그럴 수 있어.', '말을 걸어서 이름과 주소, 가족과 직업을 묻자. 명부와 비교하고, 이상한 점에 이유가 있는지 확인해. 손을 보여 달라고 해도 좋아. 괴물은 손이 이상하대. 너무 기다리게 하면 가 버려.', '거절한 사람이 밖에서 어떻게 될지는……생각하고 싶지 않아.', '한 번 거절했는데 또 찾아오는 얼굴이 있다면. 그건……', '들인 사람들은 뒤쪽 방에 있어. 가끔 뒤돌아서 살펴보자. ……하지만 뒤에서 거친 숨소리가 들리는 동안은 돌아보지 않는 게 좋아.', '……울렸다.'],
  outA: ['사이렌이 계속 멀리서 울려요', '아까까지 사람들 비명이…', '집마다 불이 꺼져 있었어요', '개가 한 마리도 안 짖어요'],
  jobA: j => `일은……${j}입니다`, childJob: '……몰라',
  palmQ: '(손가락이……몇 개지? 손톱은?)', palmFour: '(손가락이……4개뿐이다)', palmNails: '(손톱이 새까맣다. 진흙……?)', palmOk: '(평범한 손이다)',
  innerEyes: '(눈이 새빨갛다)', innerPale: '(얼굴이 종이처럼 하얗다)',
})
// 名簿の家族と仕事（雑談の「家族」「仕事」の答えと見比べる）
const INFO = {
  p_office: { f: 'alone', fam: ['一人暮らし', 'Lives alone', '혼자 삶'], job: ['会社員', 'an office worker', '회사원'] },
  p_carpenter: { f: 'kids', fam: ['妻・娘2人', 'Wife, 2 daughters', '아내・딸 둘'], job: ['大工（指が4本）', 'a carpenter (4 fingers)', '목수 (손가락 4개)'], jobA: ['大工', 'a carpenter', '목수'] },
  p_granny: { f: 'grand', fam: ['孫のひなたと2人', 'With granddaughter Hinata', '손녀 히나타와 둘'], job: ['年金暮らし', 'retired', '연금 생활'] },
  p_student: { f: 'alone', fam: ['一人暮らし', 'Lives alone', '혼자 삶'], job: ['大学生', 'a college student', '대학생'] },
  p_roomwear: { f: 'parent', fam: ['母と2人', 'With her mother', '어머니와 둘'], job: ['デザイナー', 'a designer', '디자이너'] },
  p_drunk: { f: 'couple', fam: ['妻と2人', 'With his wife', '아내와 둘'], job: ['営業', 'a salesman', '영업사원'] },
  p_nurse: { f: 'couple', fam: ['夫と2人', 'With her husband', '남편과 둘'], job: ['看護師', 'a nurse', '간호사'] },
  p_courier: { f: 'kids', fam: ['妻・子ども2人', 'Wife, 2 kids', '아내・아이 둘'], job: ['配達員', 'a delivery driver', '택배 기사'] },
  p_middle: { f: 'parent', fam: ['母と2人', 'With his mother', '어머니와 둘'], job: ['中学生', 'a middle schooler', '중학생'] },
  p_whitedress: { f: 'sibling', fam: ['妹と2人', 'With her younger sister', '여동생과 둘'], job: ['美容師', 'a hairdresser', '미용사'] },
  p_police: { f: 'couple', fam: ['妻と2人', 'With his wife', '아내와 둘'], job: ['警察官', 'a police officer', '경찰관'] },
  p_grandpa: { f: 'alone', fam: ['一人暮らし（孫は遠方）', 'Lives alone (grandkids far away)', '혼자 삶 (손주는 멀리)'], job: ['元郵便局員', 'a retired postman', '전 우체국 직원'] },
  p_clerk: { f: 'sibling', fam: ['弟と2人', 'With her younger brother', '남동생과 둘'], job: ['コンビニ店員', 'a convenience store clerk', '편의점 직원'] },
  p_mother: { f: 'kids', fam: ['夫・娘の3人', 'Husband, daughter', '남편・딸'], job: ['スーパーのパート', 'a supermarket part-timer', '마트 파트타이머'] },
  p_cook: { f: 'kids', fam: ['妻・息子', 'Wife, son', '아내・아들'], job: ['料理人', 'a cook', '요리사'] },
  p_hsgirl: { f: 'parents', fam: ['両親・兄', 'Parents, older brother', '부모님・오빠'], job: ['高校生', 'a high schooler', '고등학생'] },
  p_jogger: { f: 'alone', fam: ['一人暮らし', 'Lives alone', '혼자 삶'], job: ['エンジニア', 'an engineer', '엔지니어'] },
  p_youngsm: { f: 'alone', fam: ['一人暮らし', 'Lives alone', '혼자 삶'], job: ['銀行員', 'a bank clerk', '은행원'] },
  p_paperman: { f: 'couple', fam: ['妻と2人', 'With his wife', '아내와 둘'], job: ['新聞配達', 'a newspaper deliveryman', '신문 배달원'] },
  p_tourist: { f: 'away', fam: ['旅行者（妻は米国）', 'Traveler (wife in the US)', '여행자 (아내는 미국)'], job: ['旅行者', 'a traveler', '여행자'] },
  p_child: { f: 'grand', fam: ['小林さんの孫', 'Kobayashi\'s granddaughter', '고바야시 씨 손녀'], job: ['', '', ''] },
}
const FILLER_INFO = [['夫婦2人', 'Couple', '부부'], ['一人暮らし', 'Lives alone', '혼자 삶'], ['4人家族', 'Family of 4', '4인 가족'], ['母と2人', 'With mother', '어머니와 둘'], ['夫婦と犬', 'Couple and a dog', '부부와 개'], ['一人暮らし', 'Lives alone', '혼자 삶']]
const FILLER_JOB = [['公務員', 'civil servant', '공무원'], ['会社員', 'office worker', '회사원'], ['教師', 'teacher', '교사'], ['薬剤師', 'pharmacist', '약사'], ['自営業', 'self-employed', '자영업'], ['大学院生', 'grad student', '대학원생']]

// 兆候: 人間にも化け物にも出る。人間には理由があり、雑談のどこかで話す（無いこともある）。化け物は理由を言わない
// eyes 目の充血・pale 顔色が悪い・nails 爪が黒い（手で見る）・palm 指が足りない（手で見る）・light 明かりで目が光る・talk 話がずれる
const SIGNS = ['eyes', 'pale', 'nails', 'palm', 'light', 'talk']
const REASON = {
  eyes: [['ずっと泣いてて……目、ひどいでしょう', 'I\'ve been crying… my eyes must look awful.', '계속 울어서……눈이 엉망이죠'], ['二晩、寝てないんです。目が痛くて', 'I haven\'t slept in two nights. My eyes hurt.', '이틀 밤을 못 잤어요. 눈이 아파요']],
  pale: [['寒くて……指の感覚もないんです', 'It\'s so cold… I can\'t feel my fingers.', '추워서……손가락 감각도 없어요'], ['貧血で……さっき倒れかけて', 'I\'m anemic… I almost fainted out there.', '빈혈이라……아까 쓰러질 뻔했어요']],
  nails: [['塀を乗り越えて逃げてきたから、手が泥だらけで', 'I climbed over walls to get here. My hands are filthy.', '담을 넘어 도망쳐 와서 손이 진흙투성이예요'], ['地面を這って隠れてたんです', 'I hid by crawling along the ground.', '바닥을 기어서 숨어 있었어요']],
}

if (typeof module !== 'undefined') module.exports = { INFO, FILLER_INFO, FILLER_JOB, SIGNS, REASON, CFG, PEOPLE, FILLER, T, ODD_TALK, OK_TALK, ENDINGS, GOOD }
