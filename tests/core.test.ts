import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { LEVELS, mergePacks, OWN_LEVELS } from '../src/lib/content.ts'
import { accent, wordPinyin } from '../src/lib/pinyin.ts'
import { advance, buildPlan, gradeWriting } from '../src/lib/session.ts'
import { apply, dayOf, isDue, previewDays, replay, type CardState } from '../src/lib/srs.ts'
import { stats } from '../src/lib/stats.ts'
import type { Dialogue, Grade, Pack, Review, StrokeData } from '../src/lib/types.ts'

const read = (f: string) => JSON.parse(readFileSync(new URL(`../public/content/${f}`, import.meta.url), 'utf8'))
const packs: Pack[] = LEVELS.map((n) => read(`hsk${n}.json`))
const pack = mergePacks(packs)
const dialogues: Dialogue[] = read('dialogues.json')
const strokes: Record<string, StrokeData> = read('strokes.json')
const BRITISH_ENGLISH = /\b(mum|colou?r(?<=our)\w*|favourite|neighbour\w*|travell\w*|cinema|football|trousers|supper|grey)\b/i
const DAY = 86_400_000
const T0 = new Date(2026, 11, 14, 20).getTime()
let n = 0
const rev = (card: string, ts: number, grade: Grade = 3): Review => ({ id: `r${n++}`, ts, card, grade })
const limits = { newWords: 8, newChars: 3 }

test('every level is complete', () => {
  assert.deepEqual(packs.map((p) => p.words.length), [300, 198, 497])
  assert.equal(new Set(pack.words.map((w) => w.id)).size, pack.words.length)
  assert.equal(pack.writing.length, 250)
  assert.equal(new Set(pack.writing.map((h) => h.id)).size, 250)
  for (const w of pack.words) {
    assert.ok(w.en.length, `${w.hanzi} has no meaning`)
    assert.equal(w.syl.length, [...w.hanzi].length, `${w.hanzi}: one syllable per character`)
    for (const c of w.hanzi) assert.ok(strokes[c]?.strokes.length, `${c} has no strokes`)
    for (const id of w.sentences) assert.ok(pack.sentences[id].tokens.includes(w.hanzi), `${w.hanzi} not in ${id}`)
    if (w.audio) assert.ok(existsSync(new URL(`../public/content/audio/words/${w.audio}.mp3`, import.meta.url)), w.audio)
  }
  const known = new Set<string>()
  for (const p of packs) {
    for (const w of p.words) known.add(w.hanzi)
    for (const s of Object.values(p.sentences)) {
      assert.ok(s.en && s.zh === s.tokens.join(''), s.id)
      for (const t of s.tokens) if (/[一-鿿]/.test(t)) assert.ok(known.has(t), `${s.id}: ${t} is above level ${p.level}`)
    }
  }
})

test('a character with two readings gets a card and sentences for each', () => {
  const only = pack.words.find((w) => w.id === 'w:只:zhi3')!
  assert.deepEqual(only.syl, ['zhi3'])
  for (const id of only.sentences) {
    const s = pack.sentences[id]
    assert.equal(s.read?.[s.tokens.indexOf('只')], only.id, s.zh)
  }
  for (const s of Object.values(pack.sentences)) {
    // 两只, 这只: always the measure word zhī.
    s.tokens.forEach((t, i) => { if (t === '只' && /^[两一三这那哪]$/.test(s.tokens[i - 1] ?? '') && s.tokens[i + 1] !== '会') assert.equal(s.read?.[i], undefined, s.zh) })
  }
})

test('dialogue lines are complete and in order', () => {
  const ids = new Set(pack.words.map((w) => w.id))
  assert.equal(dialogues.length, 70)
  for (const d of dialogues) {
    let before = 0
    assert.equal(!!d.scene, !!d.sceneVi, `${d.id}: scene without Vietnamese`)
    assert.ok(d.rate >= 1 && d.rate <= 1.7, `${d.id} plays at ${d.rate}`)
    assert.ok(existsSync(new URL(`../public/content/audio/dialogues/${d.audio}.mp3`, import.meta.url)), d.audio)
    assert.ok(new Set(d.lines.map((l) => l.who)).size >= 2, `${d.id} has one speaker`)
    for (const l of d.lines) {
      assert.ok(l.vi && l.en, `${d.id}: no translation for ${l.zh}`)
      assert.ok(!/[|]|\(=|\]/.test(l.vi + l.en), `${d.id}: ${l.vi} / ${l.en}`)
      assert.equal(l.words.map((w) => w[0]).join('').replace(/\s/g, ''), l.zh.replace(/\s/g, ''))
      assert.ok(l.at[0] >= before - 0.3 && l.at[1] > l.at[0], `${d.id}: ${l.zh} at ${l.at}`)
      before = l.at[1]
      for (const [text, py, id] of l.words) {
        if (/[一-鿿]/.test(text)) assert.equal(py?.split(' ').length, [...text].length, `${d.id}: ${text}`)
        if (id) assert.ok(ids.has(id), id)
      }
    }
  }
})

test('pinyin marks', () => {
  assert.deepEqual(['ni3', 'hao3', 'liu4', 'gui4', 'dou1', 'ma5', 'nu:3', 'Zhong1'].map(accent), ['nǐ', 'hǎo', 'liù', 'guì', 'dōu', 'ma', 'nǚ', 'Zhōng'])
  assert.equal(wordPinyin(['na3', 'r5']), 'nǎr')
  assert.equal(wordPinyin(['nu:3', 'er2']), "nǚ'ér")
})

test('study day turns over at 4 a.m.', () => {
  const at = (d: number, h: number) => new Date(2026, 11, d, h).getTime()
  assert.equal(dayOf(at(14, 23)), dayOf(at(15, 3)))
  assert.equal(dayOf(at(15, 5)), dayOf(at(14, 23)) + 1)
})

test('schedule does not depend on the order reviews arrive in', () => {
  const rs = [rev('w:我', T0), rev('w:我', T0 + 3 * DAY), rev('w:我', T0 + 10 * DAY, 1)]
  assert.deepEqual(replay(rs), replay([rs[2], rs[0], rs[1]]))
})

test('a card is not due on the day it was answered, and a miss returns first', () => {
  for (const g of [1, 2, 3, 4] as Grade[]) assert.equal(isDue(replay([rev('w:我', T0, g)]).get('w:我')!, T0), false)
  const p = previewDays(undefined, T0)
  assert.ok(p[1] <= p[2] && p[2] <= p[3] && p[3] < p[4], JSON.stringify(p))
})

test('first day: 8 words and 3 characters taken from words already met', () => {
  const plan = buildPlan(pack, new Map(), T0, limits)
  assert.deepEqual([plan.due, plan.fresh, plan.write], [0, 8, 3])
  assert.deepEqual(plan.steps.slice(0, 5).map((s) => s.kind), ['intro', 'intro', 'intro', 'intro', 'recall'])
  const met = new Set(pack.words.slice(0, 8).map((w) => w.id))
  for (const s of plan.steps) if (s.kind === 'write') assert.ok(met.has(pack.writing.find((h) => h.id === s.id)!.word!))
})

test('the daily limit holds after leaving and coming back', () => {
  const done = pack.words.slice(0, 5).map((w) => rev(w.id, T0))
  assert.equal(buildPlan(pack, replay(done), T0 + 3_600_000, limits).fresh, 3)
  assert.equal(buildPlan(pack, replay(done), T0 + DAY, limits).fresh, 8)
})

test('four months of study finish three levels without flooding any day', () => {
  let cards = new Map<string, CardState>()
  let worst = 0
  let day = 0
  for (; day < 200; day++) {
    const now = T0 + day * DAY
    const plan = buildPlan(pack, cards, now, limits)
    worst = Math.max(worst, plan.due)
    cards = new Map(cards)
    let q = plan.steps
    let guard = 0
    while (q.length) {
      assert.ok(guard++ < 2000, 'session never ends')
      const s = q[0]
      const g: Grade | undefined = s.kind === 'intro' ? undefined : guard % 10 === 0 ? 1 : 3
      if (s.kind !== 'intro' && s.scored) cards.set(s.id, apply(cards.get(s.id), rev(s.id, now + guard * 1000, g!)))
      q = advance(q, g)
    }
    if (pack.words.every((w) => cards.has(w.id))) break
  }
  assert.equal(day + 1, Math.ceil(pack.words.length / 8))
  assert.ok(worst <= 90, `busiest day has ${worst} reviews`)
})

test('missed items return unscored, once each', () => {
  const q = buildPlan(pack, new Map(), T0, limits).steps.slice(4, 8)
  const next = advance(q, 1)
  assert.equal(next.length, 4)
  assert.deepEqual(next[3], { ...q[0], scored: false })
  assert.equal(advance(q, 3).length, 3)
  assert.deepEqual([0, 1, 2, 3, 4].map(gradeWriting), [3, 3, 2, 2, 1])
})

test('recall ignores first answers and writing', () => {
  const s = stats([rev('w:我', T0 - DAY, 1), rev('w:我', T0, 3), rev('w:你', T0 - DAY), rev('w:你', T0, 1), rev('h:我', T0 - DAY), rev('h:我', T0, 1)], T0)
  assert.equal(s.asked, 2)
  assert.equal(s.recall, 0.5)
  assert.equal(s.studied, 2)
  assert.equal(stats([], T0).recall, null)
})

test('every example sentence has Vietnamese and American English', () => {
  for (const [id, s] of Object.entries(pack.sentences)) {
    assert.ok(s.vi && s.en, `${id} ${s.zh}`)
    assert.ok(!BRITISH_ENGLISH.test(s.en), `${id} ${s.en}`)
  }
})

test('dictionary files are not shipped', () => assert.ok(!existsSync(new URL('../public/content/cedict.gz', import.meta.url))))

const ownFile = (f: string) => new URL(`../personal/content/${f}`, import.meta.url)
test("levels 4-6 from the learner's decks fit the course", { skip: !existsSync(ownFile('hsk4.json')) }, () => {
  const own: Pack[] = OWN_LEVELS.map((l) => JSON.parse(readFileSync(ownFile(`hsk${l}.json`), 'utf8')))
  const course = mergePacks([...packs, ...own])
  const lines = { ...strokes, ...JSON.parse(readFileSync(ownFile('strokes.json'), 'utf8')) }
  const ids = new Set(course.words.map((w) => w.id))
  const vi: Record<string, string[]> = JSON.parse(readFileSync(ownFile('vi.json'), 'utf8'))
  for (const id of Object.keys(vi)) assert.ok(pack.words.some((w) => w.id === id), id)
  assert.deepEqual(pack.words.filter((w) => !vi[w.id]?.length).map((w) => w.hanzi), [], 'words without Vietnamese')
  assert.ok(vi['w:刮'].join().includes('thổi') && vi['w:阴'].join().includes('âm u'))
  assert.ok(vi['w:花'].join().includes('hoa') && /đợi|chờ/.test(vi['w:等'].join()), 'main senses are missing')
  assert.deepEqual(own.map((p) => p.words.length), [997, 1591, 1792])
  assert.equal(ids.size, course.words.length)
  assert.equal(new Set(course.writing.map((h) => h.id)).size, course.writing.length)
  for (const w of own.flatMap((p) => p.words)) {
    assert.ok(w.vi?.length && w.en.length, `${w.hanzi} has no meaning`)
    assert.equal(w.syl.length, [...w.hanzi].length, `${w.hanzi}: one syllable per character`)
    for (const c of w.hanzi) assert.ok(lines[c], `${c} has no strokes`)
    if (w.audio) assert.ok(existsSync(new URL(`..${w.audio}`, import.meta.url)), w.audio)
    for (const id of w.sentences) {
      const s = course.sentences[id]
      assert.equal(s.zh, s.tokens.join(''), id)
      assert.ok(!/[<>\u0001]|&\w+;/.test(s.zh + (s.vi ?? '')), `${id}: markup left in ${s.zh}`)
      for (const r of Object.values(s.read ?? {})) assert.ok(r === '' || ids.has(r), `${id}: ${r}`)
    }
    for (const m of w.vi ?? []) assert.ok(m && !/<\/?\w|&\w+;/.test(m), `${w.hanzi}: ${m}`)
  }
  for (const h of own.flatMap((p) => p.writing)) assert.ok(ids.has(h.word!) && lines[h.char], h.id)
  // The first three levels must be the same course with or without the others.
  assert.deepEqual(buildPlan(course, new Map(), T0, limits), buildPlan(pack, new Map(), T0, limits))
})

// Keep this acceptance check strict while translations are in progress.
for (const level of OWN_LEVELS) {
  test(`personal HSK ${level}: every example has Vietnamese and American English`, { skip: !existsSync(ownFile(`hsk${level}.json`)) }, () => {
    const own: Pack = JSON.parse(readFileSync(ownFile(`hsk${level}.json`), 'utf8'))
    const sentences = Object.values(own.sentences)
    const missing = sentences.filter((s) => !s.vi?.trim() || !s.en?.trim())
    const british = sentences.filter((s) => s.en && BRITISH_ENGLISH.test(s.en))
    assert.equal(missing.length + british.length, 0,
      `HSK ${level}: ${missing.length}/${sentences.length} sentences need translations; ${british.length} have British English. Missing ids: ${missing.slice(0, 5).map((s) => s.id).join(', ')}. British ids: ${british.slice(0, 5).map((s) => s.id).join(', ')}`)
  })
}
