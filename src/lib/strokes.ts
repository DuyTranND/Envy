// Compares handwriting with the standard strokes of a character. Pure functions:
// points use the stroke data's own space (1024 wide, y pointing up).

export type Point = [number, number]
export type Path = Point[]

/** What is wrong with one stroke. `n` is the stroke's standard number and `at` the
 *  turn in which it was written, both counted from 1. */
export type Fault =
  | { kind: 'order'; n: number; at: number }
  | { kind: 'reversed'; n: number; at: number }
  | { kind: 'shape'; n: number; at: number }
  | { kind: 'joined'; n: number; to: number; at: number }
  | { kind: 'extra'; at: number }
  | { kind: 'missing'; n: number }

/** Average distance, in stroke units, up to which a stroke counts as well written. */
const GOOD = 135
/** Beyond this it is taken for some other mark altogether. */
const FAR = 270
/** Strokes shorter than this have no direction a hand can be judged by. */
const DOT = 130
/** How much better, per stroke, another order has to fit before it is reported. */
const SURE = 28
const N = 20

const dist = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1])
export const lengthOf = (p: Path) => p.slice(1).reduce((sum, q, i) => sum + dist(p[i], q), 0)

/** The same line as N points at equal distances. */
export function resample(p: Path, n = N): Path {
  const total = lengthOf(p)
  if (p.length < 2 || total === 0) return Array.from({ length: n }, () => p[0])
  const out: Path = [p[0]]
  let i = 1
  let gone = 0
  for (let k = 1; k < n - 1; k++) {
    const want = (total * k) / (n - 1)
    while (i < p.length - 1 && gone + dist(p[i - 1], p[i]) < want) gone += dist(p[i - 1], p[i++])
    const step = dist(p[i - 1], p[i]) || 1
    const f = Math.min(1, (want - gone) / step)
    out.push([p[i - 1][0] + (p[i][0] - p[i - 1][0]) * f, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * f])
  }
  return [...out, p.at(-1)!]
}

const centre = (p: Path): Point => [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length]

/** Place and shape together: both lines hold N points, compared one to one, so
 *  direction, length and position all count. */
function gap(a: Path, b: Path): number {
  const [ca, cb] = [centre(a), centre(b)]
  let place = 0
  let shape = 0
  for (let i = 0; i < a.length; i++) {
    place += dist(a[i], b[i])
    shape += Math.hypot(a[i][0] - ca[0] - b[i][0] + cb[0], a[i][1] - ca[1] - b[i][1] + cb[1])
  }
  return (place * 0.6 + shape * 0.8) / a.length
}
const flip = (p: Path) => [...p].reverse()

/** Cheapest pairing of rows with columns (Hungarian method, square matrix). */
function pair(cost: number[][]): number[] {
  const n = cost.length
  const u = Array(n + 1).fill(0)
  const v = Array(n + 1).fill(0)
  const p = Array(n + 1).fill(0)
  const way = Array(n + 1).fill(0)
  for (let i = 1; i <= n; i++) {
    p[0] = i
    let j0 = 0
    const min = Array(n + 1).fill(Infinity)
    const used = Array(n + 1).fill(false)
    do {
      used[j0] = true
      let delta = Infinity
      let j1 = 0
      for (let j = 1; j <= n; j++) {
        if (used[j]) continue
        const cur = cost[p[j0] - 1][j - 1] - u[p[j0]] - v[j]
        if (cur < min[j]) { min[j] = cur; way[j] = j0 }
        if (min[j] < delta) { delta = min[j]; j1 = j }
      }
      for (let j = 0; j <= n; j++) {
        if (used[j]) { u[p[j]] += delta; v[j] -= delta } else min[j] -= delta
      }
      j0 = j1
    } while (p[j0] !== 0)
    do { p[j0] = p[way[j0]]; j0 = way[j0] } while (j0)
  }
  const out = Array(n).fill(-1)
  for (let j = 1; j <= n; j++) out[p[j] - 1] = j - 1
  return out
}

type Pairs = { of: number[]; total: number }

/** Standard stroke for each written one, -1 for none, whatever the order. */
function anyOrder(cost: number[][], n: number, far: number): Pairs {
  const m = cost.length
  // A spare column for every written stroke and a spare row for every standard one.
  const full = Array.from({ length: m + n }, (_, i) =>
    Array.from({ length: m + n }, (_, j) => (i < m && j < n ? Math.min(cost[i][j], far * 2) : i >= m && j >= n ? 0 : far)))
  const all = pair(full)
  return { of: all.slice(0, m).map((j) => (j < n ? j : -1)), total: all.reduce((s, j, i) => s + full[i][j], 0) }
}

/** The same, but keeping the standard order. */
function inOrder(cost: number[][], n: number, far: number): Pairs {
  const m = cost.length
  const best = Array.from({ length: m + 1 }, (_, i) => Array.from({ length: n + 1 }, (_, j) => (i && j ? 0 : (i + j) * far)))
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) {
    best[i][j] = Math.min(best[i - 1][j - 1] + Math.min(cost[i - 1][j - 1], far * 2), best[i - 1][j] + far, best[i][j - 1] + far)
  }
  const of = Array(m).fill(-1)
  for (let i = m, j = n; i && j;) {
    if (best[i][j] === best[i - 1][j] + far) i--
    else if (best[i][j] === best[i][j - 1] + far) j--
    else of[--i] = --j
  }
  return { of, total: best[m][n] }
}

/** Turns holding a longest run in the right order; every other turn is misplaced. */
function steady(of: number[]): Set<number> {
  const at = of.map((j, i) => [j, i]).filter(([j]) => j >= 0)
  const len = at.map(() => 1)
  const prev = at.map(() => -1)
  let end = -1
  at.forEach(([j], k) => {
    for (let q = 0; q < k; q++) if (at[q][0] < j && len[q] + 1 > len[k]) { len[k] = len[q] + 1; prev[k] = q }
    if (end < 0 || len[k] > len[end]) end = k
  })
  const keep = new Set<number>()
  for (let k = end; k >= 0; k = prev[k]) keep.add(at[k][1])
  return keep
}

const box = (ps: Path[]) => {
  const all = ps.flat()
  const xs = all.map((p) => p[0])
  const ys = all.map((p) => p[1])
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, size: Math.max(x1 - x0, y1 - y0, 1) }
}
const move = (ps: Path[], k: number, dx: number, dy: number): Path[] => ps.map((p) => p.map(([x, y]): Point => [x * k + dx, y * k + dy]))
const clamp = (k: number) => Math.min(2.2, Math.max(0.6, k))

/** Scale and shift that bring written strokes closest to the standard ones they were paired with. */
function settle(drawn: Path[], std: Path[], of: number[]): Path[] {
  const a: Point[] = []
  const b: Point[] = []
  of.forEach((j, i) => { if (j >= 0) { a.push(...drawn[i]); b.push(...std[j]) } })
  if (a.length < 2 * N) return drawn
  const [ca, cb] = [centre(a), centre(b)]
  // From the spread of each, not a best fit, which would favour shrinking.
  const spread = (p: Point[], c: Point) => Math.sqrt(p.reduce((s, q) => s + (q[0] - c[0]) ** 2 + (q[1] - c[1]) ** 2, 0))
  const k = clamp(spread(b, cb) / (spread(a, ca) || 1))
  return move(drawn, k, cb[0] - ca[0] * k, cb[1] - ca[1] * k)
}

/** Checks a whole character written freely. An empty list means it is right.
 *  `loose` allows the shakier strokes of fast writing; order is judged the same. */
export function check(written: Path[], medians: Path[], loose = 1): Fault[] {
  const marks = written.filter((p) => p.length > 0)
  const n = medians.length
  if (!marks.length) return medians.map((_, j) => ({ kind: 'missing', n: j + 1 }))
  const [good, far] = [GOOD * loose, FAR * loose]
  const std = medians.map((p) => resample(p))
  const raw = marks.map((p) => resample(p))

  const costs = (ink: Path[]) => ink.map((d) => std.map((s) => Math.min(gap(d, s), gap(flip(d), s) + 15)))
  // Written small or off centre: compare as written and as fitted to the standard size.
  const [from, to] = [box(raw), box(std)]
  const k = clamp(to.size / from.size)
  let best: { ink: Path[]; cost: number[][]; free: Pairs } | null = null
  for (const start of [raw, move(raw, k, to.x - from.x * k, to.y - from.y * k)]) {
    let ink = start
    for (let turn = 0; turn < 3; turn++) {
      const cost = costs(ink)
      const free = anyOrder(cost, n, far)
      if (!best || free.total < best.free.total) best = { ink, cost, free }
      ink = settle(ink, std, free.of)
    }
  }
  const { ink, cost } = best!
  const faults: Fault[] = []

  // One line drawn through several strokes in a row.
  const joined = new Map<number, number>()
  const taken = new Set<number>()
  for (let spare = n - marks.length; spare > 0;) {
    let hit: { i: number; j: number; many: number; gain: number } | null = null
    for (let i = 0; i < ink.length; i++) {
      if (joined.has(i)) continue
      const alone = Math.min(...cost[i])
      for (let many = 2; many <= Math.min(4, spare + 1); many++) {
        for (let j = 0; j + many <= n; j++) {
          if ([...Array(many).keys()].some((q) => taken.has(j + q))) continue
          const fit = gap(ink[i], resample(medians.slice(j, j + many).flat()))
          const gain = alone - fit
          if (fit < good * 0.75 && gain > SURE && (!hit || gain > hit.gain)) hit = { i, j, many, gain }
        }
      }
    }
    if (!hit) break
    joined.set(hit.i, hit.j)
    for (let q = 0; q < hit.many; q++) taken.add(hit.j + q)
    faults.push({ kind: 'joined', n: hit.j + 1, to: hit.j + hit.many, at: hit.i + 1 })
    spare -= hit.many - 1
  }

  const turns = ink.map((_, i) => i).filter((i) => !joined.has(i))
  const left = std.map((_, j) => j).filter((j) => !taken.has(j))
  const rest = turns.map((i) => left.map((j) => cost[i][j]))
  const free = anyOrder(rest, left.length, far)
  const kept = inOrder(rest, left.length, far)
  const back = (p: Pairs) => ink.map((_, i) => joined.get(i) ?? (p.of[turns.indexOf(i)] >= 0 ? left[p.of[turns.indexOf(i)]] : -1))
  const moved = free.of.filter((j, i) => j !== kept.of[i]).length
  // Strokes that look alike fit either way round: give the learner the benefit of the doubt.
  const of = back(moved && kept.total - free.total > SURE * moved ? free : kept)

  const keep = steady(of)
  of.forEach((j, i) => {
    if (joined.has(i)) return
    if (j < 0) return void faults.push({ kind: 'extra', at: i + 1 })
    if (!keep.has(i)) faults.push({ kind: 'order', n: j + 1, at: i + 1 })
    const [ahead, behind] = [gap(ink[i], std[j]), gap(flip(ink[i]), std[j])]
    if (lengthOf(std[j]) >= DOT && behind < good && ahead - behind > SURE * 1.5) faults.push({ kind: 'reversed', n: j + 1, at: i + 1 })
    else if (Math.min(ahead, behind) > good) faults.push({ kind: 'shape', n: j + 1, at: i + 1 })
  })
  std.forEach((_, j) => { if (!taken.has(j) && !of.includes(j)) faults.push({ kind: 'missing', n: j + 1 }) })
  return faults.sort((a, b) => ('at' in a ? a.at : 99) - ('at' in b ? b.at : 99))
}

/** Why a single stroke was refused when stroke `now` (from 0) was expected. */
export function explain(stroke: Path, medians: Path[], now: number): Fault {
  const d = resample(stroke)
  const at = now + 1
  const fit = medians.map((p) => gap(d, resample(p)))
  const behind = gap(flip(d), resample(medians[now]))
  let other = -1
  for (let j = now + 1; j < medians.length; j++) if (other < 0 || fit[j] < fit[other]) other = j
  if (other > 0 && fit[other] < GOOD && fit[other] + SURE < Math.min(fit[now], behind)) return { kind: 'order', n: other + 1, at }
  if (lengthOf(medians[now]) >= DOT && behind < GOOD * 1.2 && behind + SURE < fit[now]) return { kind: 'reversed', n: at, at }
  return { kind: 'shape', n: at, at }
}

/** Where a stroke mainly heads, for telling the learner which way to pull it. */
export function heading(p: Path): 'right' | 'left' | 'down' | 'up' {
  const [dx, dy] = [p.at(-1)![0] - p[0][0], p.at(-1)![1] - p[0][1]]
  return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'up' : 'down'
}
