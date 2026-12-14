import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { check, explain, lengthOf, resample, type Fault, type Path, type Point } from '../src/lib/strokes.ts'
import type { Pack, StrokeData } from '../src/lib/types.ts'

const read = (f: string) => JSON.parse(readFileSync(new URL(`../public/content/${f}`, import.meta.url), 'utf8'))
const strokes: Record<string, StrokeData> = read('strokes.json')
const chars = [1, 2, 3].flatMap((n) => (read(`hsk${n}.json`) as Pack).writing.map((w) => w.char))
const medians = (c: string) => strokes[c].medians as Path[]

/** Same numbers on every run. */
function dice(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
/** An imitated hand: every stroke off by a little, trembling, the whole smaller and off centre. */
function hand(paths: Path[], seed: number, shake = 1): Path[] {
  const r = dice(seed)
  const off = (n: number) => (r() * 2 - 1) * n * shake
  const k = 0.7 + r() * 0.4
  const [dx, dy] = [(r() * 2 - 1) * 90 + 512 * (1 - k), (r() * 2 - 1) * 90 + 388 * (1 - k)]
  return paths.map((p) => {
    const [sx, sy, bend, phase, size] = [off(28), off(28), off(16), r() * 6, 1 + off(0.1)]
    const c = p[Math.floor(p.length / 2)]
    return resample(p, 24).map(([x, y], i): Point => [
      ((x - c[0]) * size + c[0] + sx + bend * Math.sin(i / 4 + phase) + off(4)) * k + dx,
      ((y - c[1]) * size + c[1] + sy + bend * Math.cos(i / 4 + phase) + off(4)) * k + dy,
    ])
  })
}
const show = (f: Fault[]) => f.map((x) => `${x.kind}${'n' in x ? x.n : ''}`).join('+')
const rate = (name: string, results: [string, boolean][], least: number) => {
  const bad = results.filter(([, ok]) => !ok)
  const share = 1 - bad.length / results.length
  console.log(`${name}: ${(share * 100).toFixed(1)}% of ${results.length}; missed: ${bad.slice(0, 40).map(([c]) => c).join(' ') || '-'}`)
  assert.ok(share >= least, `${name}: ${share}`)
}

for (const [label, shake, loose] of [['steady', 1, 1], ['fast', 1.7, 1.35]] as const) {
  const fast = label === 'fast'
  test(`${label}: a correct character is not marked wrong`, () => {
    rate(`${label} right`, chars.map((c, i) => { const f = check(hand(medians(c), i, shake), medians(c), loose); return [`${c}(${show(f)})`, !f.length] }), fast ? 0.95 : 0.98)
  })
  test(`${label}: two neighbouring strokes swapped`, () => {
    const all: [string, boolean][] = []
    chars.forEach((c, i) => medians(c).slice(1).forEach((_, j) => {
      const order = medians(c).map((_, q) => (q === j ? j + 1 : q === j + 1 ? j : q))
      const f = check(hand(order.map((q) => medians(c)[q]), i * 50 + j, shake), medians(c), loose)
      all.push([`${c}${j + 1}(${show(f)})`, f.length === 1 && f[0].kind === 'order' && [j + 1, j + 2].includes(f[0].n)])
    }))
    rate(`${label} swapped`, all, fast ? 0.9 : 0.95)
  })
  test(`${label}: a stroke pulled backwards`, () => {
    const all: [string, boolean][] = []
    chars.forEach((c, i) => medians(c).forEach((m, j) => {
      if (lengthOf(m) < 150) return
      const f = check(hand(medians(c).map((p, q) => (q === j ? [...p].reverse() : p)), i * 50 + j, shake), medians(c), loose)
      all.push([`${c}${j + 1}(${show(f)})`, f.length === 1 && f[0].kind === 'reversed' && f[0].n === j + 1])
    }))
    rate(`${label} reversed`, all, fast ? 0.9 : 0.95)
  })
  test(`${label}: a stroke left out, added or run together`, () => {
    const [missing, extra, joined]: [string, boolean][][] = [[], [], []]
    chars.forEach((c, i) => {
      const m = medians(c)
      if (m.length < 2) return
      const j = i % m.length
      let f = check(hand(m.filter((_, q) => q !== j), i, shake), m, loose)
      missing.push([`${c}${j + 1}(${show(f)})`, f.length === 1 && f[0].kind === 'missing' && f[0].n === j + 1])
      f = check(hand([...m, [[200, 100], [420, 330], [800, 700]]], i, shake), m, loose)
      extra.push([`${c}(${show(f)})`, f.length === 1 && f[0].kind === 'extra'])
      const q = i % (m.length - 1)
      f = check(hand([...m.slice(0, q), [...m[q], ...m[q + 1]], ...m.slice(q + 2)], i, shake), m, loose)
      joined.push([`${c}${q + 1}(${show(f)})`, f.length === 1 && f[0].kind === 'joined' && f[0].n === q + 1])
    })
    rate(`${label} missing`, missing, 0.9)
    rate(`${label} extra`, extra, 0.9)
    rate(`${label} joined`, joined, 0.8)
  })
}

test('a refused stroke is explained', () => {
  const all: [string, boolean][] = []
  const back: [string, boolean][] = []
  chars.forEach((c, i) => {
    const m = medians(c)
    const near = (p: Path) => hand([p], i).length && resample(p, 24).map(([x, y]): Point => [x + 12, y - 12])
    for (let j = 0; j + 1 < m.length; j++) {
      const f = explain(near(m[j + 1]) as Path, m, j)
      all.push([`${c}${j + 1}(${f.kind})`, f.kind === 'order' && f.n === j + 2])
    }
    m.forEach((p, j) => { if (lengthOf(p) >= 150) { const f = explain((near(p) as Path).reverse(), m, j); back.push([`${c}${j + 1}(${f.kind})`, f.kind === 'reversed']) } })
  })
  rate('explain order', all, 0.95)
  rate('explain reversed', back, 0.95)
})
