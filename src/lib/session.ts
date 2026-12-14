import { dayOf, isDue, type CardState } from './srs.ts'
import type { Grade, Pack } from './types.ts'

export type Step =
  | { kind: 'intro'; id: string }
  /** `scored` is false when a missed item comes round again in the same session. */
  | { kind: 'recall'; id: string; scored: boolean }
  | { kind: 'write'; id: string; scored: boolean; guided: boolean }

export type Plan = { steps: Step[]; due: number; fresh: number; write: number }

const CHUNK = 4
const MAX_DUE = 120

export function buildPlan(
  pack: Pick<Pack, 'words' | 'writing'>,
  cards: Map<string, CardState>,
  now: number,
  limits: { newWords: number; newChars: number },
): Plan {
  const today = dayOf(now)
  const startedToday = (prefix: string) =>
    [...cards].filter(([id, s]) => id.startsWith(prefix) && dayOf(s.first) === today).length
  const dueOf = (ids: string[]) =>
    ids
      .filter((id) => cards.has(id) && isDue(cards.get(id)!, now))
      .sort((a, b) => cards.get(a)!.card.due.getTime() - cards.get(b)!.card.due.getTime())

  const due = dueOf(pack.words.map((w) => w.id)).slice(0, MAX_DUE)
  const fresh = pack.words
    .filter((w) => !cards.has(w.id))
    .slice(0, Math.max(0, limits.newWords - startedToday('w:')))
    .map((w) => w.id)

  // Only write characters that belong to a word already met.
  const met = new Set([...cards.keys(), ...fresh])
  const writeDue = dueOf(pack.writing.map((h) => h.id))
  const writeNew = pack.writing
    .filter((h) => !cards.has(h.id) && h.word !== null && met.has(h.word))
    .slice(0, Math.max(0, limits.newChars - startedToday('h:')))
    .map((h) => h.id)

  const steps: Step[] = due.map((id) => ({ kind: 'recall', id, scored: true }))
  for (let i = 0; i < fresh.length; i += CHUNK) {
    const part = fresh.slice(i, i + CHUNK)
    steps.push(...part.map((id): Step => ({ kind: 'intro', id })))
    steps.push(...part.map((id): Step => ({ kind: 'recall', id, scored: true })))
  }
  steps.push(...writeDue.map((id): Step => ({ kind: 'write', id, scored: true, guided: false })))
  steps.push(...writeNew.map((id): Step => ({ kind: 'write', id, scored: true, guided: true })))
  return { steps, due: due.length, fresh: fresh.length, write: writeDue.length + writeNew.length }
}

/** Queue after answering its first step. A miss comes back three steps later. */
export function advance(queue: Step[], grade?: Grade): Step[] {
  const [head, ...rest] = queue
  if (!head || head.kind === 'intro' || grade !== 1) return rest
  const again: Step = head.kind === 'write' ? { ...head, scored: false, guided: true } : { ...head, scored: false }
  return [...rest.slice(0, 3), again, ...rest.slice(3)]
}

/** Writing is graded from the strokes that missed, not by the learner. */
export const gradeWriting = (mistakes: number): Grade => (mistakes <= 1 ? 3 : mistakes <= 3 ? 2 : 1)
