import { dayOf } from './srs.ts'
import type { Review } from './types.ts'

export const GATE = { days: 10, window: 14, recall: 0.8 }

export function stats(reviews: Review[], now: number) {
  const today = dayOf(now)
  const perDay = new Map<number, number>()
  const seen = new Set<string>()
  let asked = 0
  let known = 0
  for (const r of [...reviews].sort((a, b) => a.ts - b.ts)) {
    const day = dayOf(r.ts)
    perDay.set(day, (perDay.get(day) ?? 0) + 1)
    // The first answer is learning; only later ones measure memory.
    if (r.card.startsWith('w:')) {
      if (seen.has(r.card) && today - day < GATE.window) {
        asked++
        if (r.grade > 1) known++
      }
      seen.add(r.card)
    }
  }
  const days = Array.from({ length: GATE.window }, (_, i) => perDay.get(today - GATE.window + 1 + i) ?? 0)
  return { days, studied: days.filter(Boolean).length, asked, recall: asked ? known / asked : null }
}
