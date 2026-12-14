/** Real-life modern spoken Mandarin dialogues and "Textbook vs Street" swaps. */

export type SpokenSwap = {
  id: string
  textbook: string
  real: string
  realPy: string
  vi: string
  en: string
  noteVi: string
  noteEn: string
}

export type RealLine = {
  who: string
  zh: string
  py: string
  vi: string
  en: string
}

export type RealDialogue = {
  id: string
  titleVi: string
  titleEn: string
  sceneVi: string
  sceneEn: string
  lines: RealLine[]
}

export const SPOKEN_SWAPS: SpokenSwap[] = [
  {
    id: 'swap-greet',
    textbook: '你好吗？',
    real: '最近怎么样？ / 吃了吗？',
    realPy: 'Zuìjìn zěnmeyàng? / Chī le ma?',
    vi: 'Dạo này sao rồi? / Ăn cơm chưa?',
    en: "How've you been? / Have you eaten?",
    noteVi: 'Người Trung hầu như không hỏi "你好吗？" với bạn bè — nghe như dịch máy từ tiếng Anh.',
    noteEn: 'Native speakers almost never say "你好吗？" to friends; it sounds translated from English.',
  },
  {
    id: 'swap-name',
    textbook: '请问您贵姓？',
    real: '怎么称呼呀？',
    realPy: 'Zěnme chēnghu ya?',
    vi: 'Gọi bạn là gì nhỉ?',
    en: 'What should I call you?',
    noteVi: '"贵姓" chỉ dùng khi rất trang trọng; gặp đồng nghiệp hay người mới cứ dùng "怎么称呼".',
    noteEn: '"贵姓" is very formal; use "怎么称呼" in everyday work or social settings.',
  },
  {
    id: 'swap-welcome',
    textbook: '不客气。',
    real: '没事儿 / 客气啥',
    realPy: 'Méishìr / Kèqi shá',
    vi: 'Không có gì đâu / Khách sáo gì chứ',
    en: 'No problem / No worries',
    noteVi: '"没事儿" tự nhiên và thân mật hơn hẳn "不客气".',
    noteEn: '"没事儿" sounds much warmer and more natural than textbook "不客气".',
  },
  {
    id: 'swap-bye',
    textbook: '再见。',
    real: '拜拜 / 先走了哈',
    realPy: 'Bàibài / Xiān zǒu le ha',
    vi: 'Bye nhé / Mình về trước nha',
    en: "Bye / I'm heading out",
    noteVi: '"再见" giữa bạn bè nghe hơi xa cách; ngoài đời hay nói "拜拜", "回见", "先走了".',
    noteEn: '"再见" can feel stiff with friends; locals say "拜拜" or "先走了".',
  },
  {
    id: 'swap-ok',
    textbook: '好的，是的。',
    real: '行 / 好嘞 / 对对对',
    realPy: 'Xíng / Hǎo lei / Duì duì duì',
    vi: 'Được / Rồi ok luôn / Đúng đúng đúng',
    en: 'Sure / You got it / Yep, totally',
    noteVi: 'Khi đồng tình nhanh, người bản xứ dùng "行", "好嘞" (quán ăn) hoặc lặp "对对对".',
    noteEn: 'For quick agreement, locals use "行", "好嘞" (at shops), or repeat "对对对".',
  },
  {
    id: 'swap-order',
    textbook: '我想要一碗面。',
    real: '老板，来碗牛肉面！',
    realPy: 'Lǎobǎn, lái wǎn niúròu miàn!',
    vi: 'Chủ quán ơi, cho bát mì bò!',
    en: 'Boss, bring me a bowl of beef noodles!',
    noteVi: 'Gọi món ngoài quán dùng động từ "来" (cho tôi...) ngắn gọn và đúng chất bản xứ.',
    noteEn: 'At restaurants, "来 + dish" is the standard natural way to order.',
  },
  {
    id: 'swap-understand',
    textbook: '我不明白。',
    real: '不好意思，没听懂。',
    realPy: 'Bù hǎoyìsi, méi tīng dǒng.',
    vi: 'Ngại quá, mình nghe chưa hiểu.',
    en: "Sorry, I didn't catch that.",
    noteVi: 'Khi nghe không rõ/không hiểu lời nói, dùng "没听懂" hoặc "听不懂" thay vì "不明白".',
    noteEn: 'Use "没听懂 / 听不懂" for speech you did not catch; "明白" is more for abstract concepts.',
  },
  {
    id: 'swap-sorry',
    textbook: '对不起。',
    real: '不好意思 / 麻烦一下',
    realPy: 'Bù hǎoyìsi / Máfan yíxià',
    vi: 'Ngại quá / Làm phiền chút nha',
    en: 'Excuse me / Sorry to bother you',
    noteVi: '"对不起" khá nặng (khi làm sai chuyện lớn); nhờ vả hay va nhẹ chỉ cần "不好意思".',
    noteEn: '"对不起" is heavy; for minor apologies or getting attention, always use "不好意思".',
  },
  {
    id: 'swap-omit',
    textbook: '我去过北京。',
    real: '去过了。',
    realPy: 'Qù guò le.',
    vi: 'Đi rồi.',
    en: 'Been there.',
    noteVi: 'Khẩu ngữ thường lược bỏ chủ ngữ ("我", "你") và tân ngữ khi cả hai đều đã rõ ngữ cảnh.',
    noteEn: 'Spoken Mandarin routinely drops obvious subjects and objects for speed.',
  },
  {
    id: 'swap-nevermind',
    textbook: '没有关系，算了吧。',
    real: '没事儿，算了。',
    realPy: 'Méishìr, suàn le.',
    vi: 'Không sao đâu, thôi bỏ qua đi.',
    en: 'No big deal, forget it.',
    noteVi: 'Nói gọn "算了" là đủ ý "thôi bỏ đi / khỏi cần nữa".',
    noteEn: 'A short "算了" naturally conveys "never mind / forget it".',
  },
]

export const REAL_DIALOGUES: RealDialogue[] = [
  {
    id: 'real-noodles',
    titleVi: 'Gọi món ở quán mì bình dân',
    titleEn: 'Ordering at a local noodle shop',
    sceneVi: 'Quán ăn nhanh ngoài phố, gọi món ngắn gọn, thêm đồ và gói mang về.',
    sceneEn: 'Fast casual eatery: ordering, spice level, and takeaway.',
    lines: [
      { who: 'Chủ quán', zh: '欢迎光临！坐哪儿？', py: 'Huānyíng guānglín! Zuò nǎr?', vi: 'Mời vào! Ngồi chỗ nào bạn?', en: 'Welcome! Where would you like to sit?' },
      { who: 'Khách', zh: '就这儿吧。老板，来一碗牛肉面，加个鸡蛋。', py: 'Jiù zhèr ba. Lǎobǎn, lái yì wǎn niúròu miàn, jiā ge jīdàn.', vi: 'Ngồi ngay đây ạ. Chủ quán, cho bát mì bò, thêm quả trứng nhé.', en: 'Right here is fine. Boss, one beef noodles, add an egg.' },
      { who: 'Chủ quán', zh: '好嘞！面要粗的还是细的？要辣不？', py: 'Hǎo lei! Miàn yào cū de háishì xì de? Yào là bu?', vi: 'Ok luôn! Mì sợi to hay sợi nhỏ? Ăn cay không?', en: 'You got it! Thick or thin noodles? Want it spicy?' },
      { who: 'Khách', zh: '细的，微辣。再打包一杯豆浆。', py: 'Xì de, wēi là. Zài dǎbāo yì bēi dòujiāng.', vi: 'Sợi nhỏ, cay nhẹ thôi. Gói mang về thêm ly sữa đậu nành nữa.', en: 'Thin, mild spice. Also pack a soy milk to go.' },
      { who: 'Chủ quán', zh: '行，一共三十五，扫桌上码就行。', py: 'Xíng, yígòng sānshí wǔ, sǎo zhuō shàng mǎ jiù xíng.', vi: 'Được, tổng cộng 35 tệ, quét mã trên bàn là được.', en: 'Sure, 35 kuai total—just scan the QR code on the table.' },
    ],
  },
  {
    id: 'real-coffee',
    titleVi: 'Gọi cà phê / trà sữa (đá, đường)',
    titleEn: 'Ordering coffee / boba (ice & sugar)',
    sceneVi: 'Gọi đồ uống kiểu Luckin / tiệm trà sữa, đổi ý giữa chừng rất tự nhiên.',
    sceneEn: 'Modern cafe order with size, milk, sugar level, and changing your mind.',
    lines: [
      { who: 'Nhân viên', zh: '您好，喝点儿什么？', py: 'Nín hǎo, hē diǎnr shénme?', vi: 'Chào bạn, bạn uống gì ạ?', en: 'Hi, what can I get for you?' },
      { who: 'Khách', zh: '要一杯冰拿铁，大杯，换燕麦奶。', py: 'Yào yì bēi bīng nátiě, dà bēi, huàn yànmài nǎi.', vi: 'Cho một ly latte đá, cỡ lớn, đổi sang sữa yến mạch nhé.', en: "I'll get a large iced latte with oat milk." },
      { who: 'Nhân viên', zh: '好的，糖度要标准糖还是少糖？', py: 'Hǎo de, tángdù yào biāozhǔn táng háishì shǎo táng?', vi: 'Vâng, độ ngọt lấy bình thường hay ít đường ạ?', en: 'Sure, regular sugar or less sugar?' },
      { who: 'Khách', zh: '少糖就行，去冰...不对，还是少冰吧。', py: 'Shǎo táng jiù xíng, qù bīng... búduì, háishì shǎo bīng ba.', vi: 'Ít đường là được, không đá... à khoan, thôi lấy ít đá đi.', en: 'Less sugar is fine, no ice... actually, make it light ice.' },
      { who: 'Nhân viên', zh: '没问题，做好了叫您。', py: 'Méi wèntí, zuò hǎo le jiào nín.', vi: 'Không vấn đề, làm xong mình gọi bạn nhé.', en: "No problem, I'll call you when it's ready." },
    ],
  },
  {
    id: 'real-didi',
    titleVi: 'Gọi điện tìm tài xế Didi / taxi',
    titleEn: 'Finding your Didi / rideshare driver',
    sceneVi: 'Tài xế gọi điện xác nhận vị trí đón ngoài đường đông.',
    sceneEn: 'Driver calling to confirm pickup spot on a busy street.',
    lines: [
      { who: 'Tài xế', zh: '喂，您好！我是滴滴司机，您在哪儿呢？路边不好停。', py: 'Wèi, nín hǎo! Wǒ shì Dīdī sījī, nín zài nǎr ne? Lùbiān bù hǎo tíng.', vi: 'A lô chào bạn! Mình là tài xế Didi, bạn đang ở đâu thế? Bên đường khó đỗ quá.', en: "Hi, I'm your Didi driver—where are you? Hard to pull over here." },
      { who: 'Khách', zh: '我在路口商场门口，穿黑外套，正看着呢。', py: 'Wǒ zài lùkǒu shāngchǎng ménkǒu, chuān hēi wàitào, zhèng kànzhe ne.', vi: 'Mình ở ngay cổng trung tâm thương mại góc ngã tư, mặc áo khoác đen, đang nhìn ra đây.', en: "I'm by the mall entrance at the corner, black jacket, looking right out." },
      { who: 'Tài xế', zh: '看到您了！前面那辆白车，直接过来上车吧。', py: 'Kàndào nín le! Qiánmian nà liàng bái chē, zhíjiē guòlái shàng chē ba.', vi: 'Thấy bạn rồi! Chiếc xe trắng phía trước ấy, đi thẳng qua lên xe đi.', en: 'Got you! The white car ahead—come on over and hop in.' },
      { who: 'Khách', zh: '好嘞，马上到！', py: 'Hǎo lei, mǎshàng dào!', vi: 'Ok, qua liền đây!', en: 'Got it, coming right over!' },
    ],
  },
  {
    id: 'real-pay',
    titleVi: 'Thanh toán mã QR / WeChat Pay',
    titleEn: 'Paying with QR code / WeChat Pay',
    sceneVi: 'Tính tiền nhanh ở cửa hàng tiện lợi hoặc quán nhỏ.',
    sceneEn: 'Quick checkout at a convenience store.',
    lines: [
      { who: 'Thu ngân', zh: '好了，一共二十八块五。需要袋子吗？', py: 'Hǎo le, yígòng èrshí bā kuài wǔ. Xūyào dàizi ma?', vi: 'Xong rồi, tổng cộng 28 tệ rưỡi. Có lấy túi không bạn?', en: 'All set, 28.50 total. Need a bag?' },
      { who: 'Khách', zh: '不用了，谢谢。扫码吗？', py: 'Búyòng le, xièxie. Sǎo mǎ ma?', vi: 'Không cần đâu, cảm ơn. Quét mã hả?', en: 'No thanks. Scan the code?' },
      { who: 'Thu ngân', zh: '对，扫这个就行，或者您亮付款码我扫您。', py: 'Duì, sǎo zhège jiù xíng, huòzhě nín liàng fùkuǎn mǎ wǒ sǎo nín.', vi: 'Đúng rồi, quét mã này là được, hoặc bạn mở mã thanh toán mình quét cho.', en: 'Yeah, scan this one, or show me your payment code.' },
      { who: 'Khách', zh: '好，扫过去了哈。', py: 'Hǎo, sǎo guòqù le ha.', vi: 'Rồi, mình quét sang rồi nha.', en: 'Alright, just sent it.' },
      { who: 'Thu ngân', zh: '收到，慢走！', py: 'Shōudào, màn zǒu!', vi: 'Nhận được rồi, đi cẩn thận nhé!', en: 'Got it, take care!' },
    ],
  },
  {
    id: 'real-hangout',
    titleVi: 'Gặp bạn & rủ đi ăn (kiểu tự nhiên)',
    titleEn: 'Catching up & grabbing food with a friend',
    sceneVi: 'Hỏi thăm bạn bè và chọn quán ăn không khách sáo.',
    sceneEn: 'Casual friend chat about dinner plans.',
    lines: [
      { who: 'A', zh: '嗨，最近咋样？好久没见了！', py: 'Hāi, zuìjìn zǎyàng? Hǎojiǔ méi jiàn le!', vi: 'Ê, dạo này sao rồi? Lâu quá không gặp!', en: "Hey, how's it going? Long time no see!" },
      { who: 'B', zh: '还行吧，就天天加班。你呢？', py: 'Hái xíng ba, jiù tiāntiān jiābān. Nǐ ne?', vi: 'Cũng tạm, toàn tăng ca suốt. Còn bạn?', en: 'Not bad, just working overtime every day. You?' },
      { who: 'A', zh: '我也差不多。晚上有空没，一起吃个饭呗？', py: 'Wǒ yě chàbuduō. Wǎnshang yǒukòng méi, yìqǐ chī ge fàn bei?', vi: 'Mình cũng thế. Tối rảnh không, đi ăn bữa đi?', en: 'Same here. Free tonight? Wanna grab dinner?' },
      { who: 'B', zh: '行啊！想吃啥？', py: 'Xíng a! Xiǎng chī shá?', vi: 'Được luôn! Muốn ăn gì nào?', en: 'Sure! What are you craving?' },
      { who: 'A', zh: '随便，我都行，要不吃火锅？', py: 'Suíbiàn, wǒ dōu xíng, yàobu chī huǒguō?', vi: 'Gì cũng được, mình sao cũng ok, hay ăn lẩu nhé?', en: "Whatever works for me—how about hotpot?" },
      { who: 'B', zh: '走起！一会儿微信联系。', py: 'Zǒuqǐ! Yíhuìr Wēixìn liánxì.', vi: 'Chốt luôn! Tí nữa nhắn WeChat nha.', en: "Let's do it! I'll text you on WeChat later." },
    ],
  },
  {
    id: 'real-bargain',
    titleVi: 'Hỏi giá & mặc cả ngoài chợ',
    titleEn: 'Asking price & bargaining at a market',
    sceneVi: 'Hỏi giá nhanh và trả giá tự nhiên ngoài phố.',
    sceneEn: 'Casual street shopping and quick haggling.',
    lines: [
      { who: 'Khách', zh: '老板，这个怎么卖呀？', py: 'Lǎobǎn, zhège zěnme mài ya?', vi: 'Chủ quán ơi, cái này bán sao thế?', en: 'How much is this one?' },
      { who: 'Chủ quán', zh: '八十，质量特别好。', py: 'Bāshí, zhìliàng tèbié hǎo.', vi: '80 tệ, chất lượng cực tốt luôn.', en: '80 kuai, really good quality.' },
      { who: 'Khách', zh: '有点儿贵啊，能便宜点儿不？六十行不行？', py: 'Yǒudiǎnr guì a, néng piányi diǎnr bu? Liùshí xíng bù xíng?', vi: 'Hơi đắt á, bớt chút được không? 60 được không?', en: "A bit pricey—can you come down a little? How about 60?" },
      { who: 'Chủ quán', zh: '六十真不行，最少七十，给你拿个新的。', py: 'Liùshí zhēn bù xíng, zuìshǎo qīshí, gěi nǐ ná ge xīn de.', vi: '60 thật sự không bán được, thấp nhất 70, lấy cho bạn cái mới tinh.', en: "Can't do 60, lowest is 70—I'll grab you a brand-new one." },
      { who: 'Khách', zh: '行吧，那拿一个。', py: 'Xíng ba, nà ná yí ge.', vi: 'Thôi được, lấy một cái nhé.', en: "Alright, I'll take one." },
    ],
  },
]
