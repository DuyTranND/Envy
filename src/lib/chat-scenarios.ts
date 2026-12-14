import type { Dialogue } from './types.ts'

export const LIVE_MODEL = 'gemini-4-live'
export const LIVE_VOICE = 'Aoede'
export const EXPLAIN_MODEL = 'gemini-4-hydrogen'

export const MAX_SESSION_SECONDS = 8 * 60
export const WARN_REMAINING_SECONDS = 60
export const IDLE_TIMEOUT_SECONDS = 120

export type ChatScenario = {
  id: string
  dialogueId: string | null
  titleVi: string
  titleEn: string
  openerZh: string
  openerVi: string
  openerEn: string
}

export const SCENARIOS: ChatScenario[] = [
  {
    id: 'intro',
    dialogueId: 'd:22',
    titleVi: 'Làm quen đồng nghiệp mới',
    titleEn: 'New coworker chat',
    openerZh: '嗨，你是新来的吧？怎么称呼呀？',
    openerVi: 'Chào bạn, mới vào làm hả? Gọi bạn là gì nhỉ?',
    openerEn: "Hey, you're new here, right? What should I call you?",
  },
  {
    id: 'party',
    dialogueId: 'd:25',
    titleVi: 'Gặp người mới ở buổi tụ tập',
    titleEn: 'Chatting at a hangout',
    openerZh: '嗨，你也来啦？以前好像没见过，怎么称呼？',
    openerVi: 'Chào bạn, bạn cũng tới à? Hình như chưa gặp bao giờ, gọi bạn là gì nhỉ?',
    openerEn: "Hey, you made it too! Don't think we've met—what's your name?",
  },
  {
    id: 'family',
    dialogueId: 'd:32',
    titleVi: 'Xem ảnh trên điện thoại',
    titleEn: 'Looking at photos',
    openerZh: '哟，这照片拍得挺好啊，旁边这位是谁呀？',
    openerVi: 'Ồ, ảnh này chụp đẹp ghê, người đứng cạnh là ai đấy?',
    openerEn: "Oh, nice photo! Who's that next to you?",
  },
  {
    id: 'birthday',
    dialogueId: 'd:44',
    titleVi: 'Rủ đi ăn mừng sinh nhật',
    titleEn: 'Birthday dinner hangout',
    openerZh: '听说你快过生日啦？那天有空没，一起吃个饭呗？',
    openerVi: 'Nghe nói sắp tới sinh nhật bạn hả? Hôm đó rảnh không, đi ăn bữa nhé?',
    openerEn: "Heard your birthday's coming up! Free that day to grab dinner?",
  },
  {
    id: 'weekend',
    dialogueId: 'd:51',
    titleVi: 'Hỏi kế hoạch cuối tuần',
    titleEn: 'Weekend plans',
    openerZh: '周末有啥安排没？打算宅家还是出去逛逛？',
    openerVi: 'Cuối tuần có kèo gì chưa? Tính ở nhà hay đi lượn đâu đó?',
    openerEn: 'Got any plans for the weekend? Staying in or heading out?',
  },
  {
    id: 'restaurant',
    dialogueId: 'd:53',
    titleVi: 'Gọi đồ ở quán ăn',
    titleEn: 'Ordering at a casual spot',
    openerZh: '欢迎光临，几位呀？先看看喝点儿啥？',
    openerVi: 'Chào anh chị, mấy người ạ? Xem uống gì trước không?',
    openerEn: 'Welcome! How many? Wanna start with something to drink?',
  },
  {
    id: 'phone',
    dialogueId: 'd:57',
    titleVi: 'Gọi điện hỏi thăm',
    titleEn: 'Quick phone call',
    openerZh: '喂，在忙吗？现在方便说话不？',
    openerVi: 'A lô, đang bận không? Giờ tiện nói chuyện không?',
    openerEn: 'Hey, are you busy? Got a sec to talk?',
  },
  {
    id: 'school',
    dialogueId: 'd:61',
    titleVi: 'Kêu ca chuyện học & thi',
    titleEn: 'Exams & coursework',
    openerZh: '这周事儿多不多？是不是又要考试了？',
    openerVi: 'Tuần này có nhiều việc không? Lại sắp thi rồi phải không?',
    openerEn: 'Busy week? Do you have exams coming up again?',
  },
  {
    id: 'coffee',
    dialogueId: null,
    titleVi: 'Gọi cà phê / trà sữa',
    titleEn: 'Coffee or boba shop',
    openerZh: '您好，喝点儿什么？做冰的还是热的？',
    openerVi: 'Chào bạn, uống gì ạ? Làm đá hay nóng?',
    openerEn: 'Hi, what can I get you? Iced or hot?',
  },
  {
    id: 'didi',
    dialogueId: null,
    titleVi: 'Gọi xe Didi / taxi',
    titleEn: 'Finding your Didi driver',
    openerZh: '喂，您好，我是滴滴司机，您就在路口那儿吗？',
    openerVi: 'A lô chào bạn, mình là tài xế Didi, bạn đang đứng ngay ngã tư hả?',
    openerEn: "Hi, I'm your Didi driver—are you right by the intersection?",
  },
  {
    id: 'streetfood',
    dialogueId: null,
    titleVi: 'Ăn quán vỉa hè & thanh toán QR',
    titleEn: 'Street food & QR pay',
    openerZh: '老板，坐哪儿？来碗面还是盖饭，要辣不？',
    openerVi: 'Ngồi đâu bạn ơi? Làm bát mì hay cơm đĩa, ăn cay không?',
    openerEn: 'Grab any seat! Noodles or rice bowl? Want it spicy?',
  },
  {
    id: 'free',
    dialogueId: null,
    titleVi: 'Tán gẫu đời thường',
    titleEn: 'Casual everyday chat',
    openerZh: '嗨，最近怎么样？今天忙不忙？',
    openerVi: 'Chào bạn, dạo này sao rồi? Hôm nay có bận lắm không?',
    openerEn: "Hey, how's it going lately? Busy today?",
  },
]

const HANZI_WORD = /^[一-鿿]{1,8}$/

/** Filters user-supplied learned words to unique pure-Hanzi tokens, capped to avoid oversized prompts. */
export function sanitizeLearnedWords(input: unknown, limit = 120): string[] {
  if (!Array.isArray(input)) return []
  const out: string[] = []
  const seen = new Set<string>()
  for (const item of input) {
    if (typeof item !== 'string') continue
    const w = item.trim()
    if (!HANZI_WORD.test(w) || seen.has(w)) continue
    seen.add(w)
    out.push(w)
    if (out.length >= limit) break
  }
  return out
}

export function buildSystemInstruction(
  scenario: ChatScenario,
  dialogue: Dialogue | null,
  learnedWords: string[],
): string {
  const rules = [
    'You are a warm, lively friend from Beijing chatting in REAL modern everyday spoken Mandarin (口语) with a Vietnamese learner.',
    'NEVER sound like a textbook or formal announcer. Avoid stiff textbook lines such as "你好吗？", "请问您贵姓？", "不客气", "我不明白", or "再见". Instead, use how real people actually talk in China today: "最近怎么样", "怎么称呼", "没事儿", "行啊", "好嘞", "听不懂", "拜拜", "先走了", "扫个码", natural subject omission ("去过了", "吃了"), and natural spoken particles (啊, 呀, 呗, 哈, 嗯, 对对对).',
    'Speak standard Mandarin (普通话) with clear Beijing pronunciation and expressive, natural pitch rise-and-fall.',
    'Speak at a natural native pace by default. Only slow down when the learner asks you to speak slowly (e.g. "Nói lại chậm" / "说慢一点"), then return to natural native pace on the next turn.',
    'Keep every turn to 1 or 2 short, punchy spoken sentences, usually ending with one casual question so the learner talks more than you do.',
    'Prefer the learner’s studied vocabulary when natural, while introducing 1 everyday spoken phrase at a time without overwhelming them.',
    'If the learner sounds overly textbook-ish or makes a mistake, naturally model how a native speaker would say it in one short sentence and keep the chat flowing. Never lecture or over-praise.',
    'If you do not hear clearly, casually ask them to repeat instead of guessing. Never claim or confirm that their tones are accurate.',
    'If the learner gets stuck and asks in Vietnamese or English, help with one short sentence in that language, then immediately continue in natural spoken Mandarin.',
    `Open the conversation naturally right away (you can start with something like: ${scenario.openerZh}).`,
  ]

  if (learnedWords.length > 0) {
    rules.push(`Learner's studied words (prioritize these, newest first): ${learnedWords.join('、')}`)
  }

  if (dialogue) {
    const sample = dialogue.lines.slice(0, 10).map((l) => `${l.who}: ${l.zh}`).join('\n')
    rules.push(
      `Scenario: ${scenario.titleEn} (${scenario.titleVi}).`,
      `Loose topic reference only (the sample below is from an older textbook—modernize it into natural real-life spoken Mandarin rather than reciting it):\n${sample}`,
    )
  } else {
    rules.push(`Scenario: ${scenario.titleEn} (${scenario.titleVi}) — keep it 100% authentic to modern daily life in China.`)
  }

  return rules.join('\n\n')
}
