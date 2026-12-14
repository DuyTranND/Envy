import { createEmptyCard, fsrs, type Card } from 'ts-fsrs'
import type { Grade, Review } from './types.ts'

// Whole-day intervals only: the first answer of the day counts, and words missed
// today are repeated inside the session without touching the schedule.
const scheduler = fsrs({ enable_short_term: false, enable_fuzz: false, request_retention: 0.9 })

export type CardState = { card: Card; first: number; count: number }

const HOUR = 3_600_000
/** A study day starts at 4 a.m. local time, so late evenings count as the same day. */
export function dayOf(ts: number): number {
  const d = new Date(ts - 4 * HOUR)
  return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / (24 * HOUR))
}

export function apply(state: CardState | undefined, r: Review): CardState {
  const at = new Date(r.ts)
  const before = state?.card ?? createEmptyCard(at)
  return { card: scheduler.next(before, at, r.grade).card, first: state?.first ?? r.ts, count: (state?.count ?? 0) + 1 }
}

export function replay(reviews: Review[]): Map<string, CardState> {
  const cards = new Map<string, CardState>()
  for (const r of [...reviews].sort((a, b) => a.ts - b.ts || (a.id < b.id ? -1 : 1))) {
    cards.set(r.card, apply(cards.get(r.card), r))
  }
  return cards
}

export const isDue = (s: CardState, now: number) => dayOf(s.card.due.getTime()) <= dayOf(now)

/** Days until the next review for each possible answer. */
export function previewDays(state: CardState | undefined, now: number): Record<Grade, number> {
  const days = (grade: Grade) =>
    Math.max(1, dayOf(apply(state, { id: '', ts: now, card: '', grade }).card.due.getTime()) - dayOf(now))
  return { 1: days(1), 2: days(2), 3: days(3), 4: days(4) }
}
