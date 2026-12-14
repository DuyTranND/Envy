import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import {
  calcAccuracy,
  calcWpm,
  checkTyping,
  hasVietnameseDiacritics,
  pickSessionItems,
  qualifiesForRecord,
  type EnglishSentence,
} from '../src/lib/typing.ts'

test('exact match, case, punctuation, extra spaces, and curved apostrophes', () => {
  const exact = checkTyping("I don't know where Tom is.", "I don't know where Tom is.")
  assert.equal(exact.correct, true)
  assert.equal(exact.caseOrPunct, false)

  const relaxed = checkTyping("  i   don’t know where tom is  ", "I don't know where Tom is.")
  assert.equal(relaxed.correct, true)
  assert.equal(relaxed.caseOrPunct, true)
})

test('wrong word, missing word at start/middle/end, extra word, and empty input', () => {
  const wrong = checkTyping('I want to see him.', 'I want to see her.')
  assert.equal(wrong.correct, false)
  assert.deepEqual(wrong.diffs.filter((d) => d.kind !== 'ok'), [{ kind: 'wrong', typed: 'him', target: 'her' }])

  // Missing at start must not shift and mark remaining words wrong
  const missStart = checkTyping('want to see her.', 'I want to see her.')
  assert.equal(missStart.correct, false)
  assert.deepEqual(missStart.diffs.filter((d) => d.kind !== 'ok'), [{ kind: 'missing', target: 'I' }])
  assert.equal(missStart.diffs.filter((d) => d.kind === 'ok').length, 4)

  const missMid = checkTyping('I want see her.', 'I want to see her.')
  assert.equal(missMid.correct, false)
  assert.deepEqual(missMid.diffs.filter((d) => d.kind !== 'ok'), [{ kind: 'missing', target: 'to' }])

  const missEnd = checkTyping('I want to see', 'I want to see her.')
  assert.equal(missEnd.correct, false)
  assert.deepEqual(missEnd.diffs.filter((d) => d.kind !== 'ok'), [{ kind: 'missing', target: 'her' }])

  const extra = checkTyping('I really want to see her.', 'I want to see her.')
  assert.equal(extra.correct, false)
  assert.deepEqual(extra.diffs.filter((d) => d.kind !== 'ok'), [{ kind: 'extra', typed: 'really' }])

  const empty = checkTyping('   ', 'I want to see her.')
  assert.equal(empty.correct, false)
  assert.equal(empty.diffs.filter((d) => d.kind === 'missing').length, 5)
})

test("I'm vs I am differs in dictation and matches in translate", () => {
  const dict = checkTyping('I am ready.', "I'm ready.", { expandContractions: false })
  assert.equal(dict.correct, false)

  const tr = checkTyping('I am ready.', "I'm ready.", { expandContractions: true })
  assert.equal(tr.correct, true)

  const trDont = checkTyping('I do not know.', "I don't know.", { expandContractions: true })
  assert.equal(trDont.correct, true)
})

test('WPM, accuracy including deleted mistakes, and abandoned sentences', () => {
  // 50 chars in 30 seconds = 10 words in 0.5 min = 20 WPM
  assert.equal(calcWpm(50, 30_000), 20)
  assert.equal(calcWpm(0, 30_000), 0)

  // 19 correct chars out of 20 keystrokes (1 deleted typo) = 95%
  assert.equal(calcAccuracy(19, 20), 95)
  assert.equal(calcAccuracy(18, 20), 90)

  assert.equal(qualifiesForRecord(false, true, 100), false)
  assert.equal(qualifiesForRecord(true, false, 100), false)
  assert.equal(qualifiesForRecord(true, true, 94), false)
  assert.equal(qualifiesForRecord(true, true, 95), true)
})

test('Vietnamese diacritic detection and session queue priority', () => {
  assert.equal(hasVietnameseDiacritics('Hello world'), false)
  assert.equal(hasVietnameseDiacritics('Hôm nay'), true)
  assert.equal(hasVietnameseDiacritics('đi học'), true)

  const pool = [{ id: '1' }, { id: '2' }, { id: '3' }, { id: '4' }]
  const picked = pickSessionItems(pool, { retry: ['3'], seen: ['1'], records: {} }, 3)
  assert.deepEqual(picked.map((x) => x.id), ['3', '2', '4'])
})

test('english.json has 400 per group, unique IDs, authors, and valid word counts', () => {
  const raw = readFileSync(new URL('../public/content/english.json', import.meta.url), 'utf8')
  const items = JSON.parse(raw) as EnglishSentence[]
  assert.equal(items.length, 1200)

  const ids = new Set<string>()
  const counts = { short: 0, medium: 0, long: 0 }
  const bounds = { short: [5, 8], medium: [9, 13], long: [14, 22] } as const

  for (const item of items) {
    assert.ok(!ids.has(item.id), `duplicate id ${item.id}`)
    ids.add(item.id)
    assert.ok(item.by && item.by.trim().length > 0 && item.by !== '\\N', `missing author on ${item.id}`)
    counts[item.group]++
    const words = item.en.match(/[A-Za-z]+(?:'[A-Za-z]+)?/g) ?? []
    const [min, max] = bounds[item.group]
    assert.ok(words.length >= min && words.length <= max, `${item.id} (${item.group}) has ${words.length} words: ${item.en}`)
  }

  assert.deepEqual(counts, { short: 400, medium: 400, long: 400 })
})
