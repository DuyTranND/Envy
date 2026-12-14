import type { Dialogue, Pack, Sentence, StrokeData, Word, WritingItem } from './types.ts'

export const LEVELS = [1, 2, 3]
/** Built from the learner's own decks. Served from `personal/`, never part of a build. */
export const OWN_LEVELS = [4, 5, 6]

/** The levels as one course, studied in order. */
export type Course = {
  words: Word[]
  sentences: Record<string, Sentence>
  writing: WritingItem[]
  /** Words of each level, for showing progress. */
  levels: { level: number; words: Word[] }[]
}

export const mergePacks = (packs: Pack[]): Course => ({
  words: packs.flatMap((p) => p.words),
  sentences: Object.assign({}, ...packs.map((p) => p.sentences)),
  writing: packs.flatMap((p) => p.writing),
  levels: packs.map((p) => ({ level: p.level, words: p.words })),
})

async function json<V>(path: string): Promise<V> {
  const res = await fetch(path)
  if (!res.ok) throw new Error(`${path}: ${res.status}`)
  return res.json() as Promise<V>
}

/** Levels 4-6 and Vietnamese meanings for levels 1-3, or nothing at all when this copy of the app does not have them. */
async function own() {
  try {
    const [strokes, vi, ...packs] = await Promise.all([
      json<Record<string, StrokeData>>('/personal/content/strokes.json'),
      json<Record<string, string[]>>('/personal/content/vi.json'),
      ...OWN_LEVELS.map((n) => json<Pack>(`/personal/content/hsk${n}.json`)),
    ])
    return { packs, strokes, vi }
  } catch {
    return { packs: [], strokes: {}, vi: {} as Record<string, string[]> }
  }
}

export async function loadContent() {
  const [packs, strokes, dialogues, more] = await Promise.all([
    Promise.all(LEVELS.map((n) => json<Pack>(`/content/hsk${n}.json`))),
    json<Record<string, StrokeData>>('/content/strokes.json'),
    json<Dialogue[]>('/content/dialogues.json'),
    own(),
  ])
  for (const w of packs.flatMap((p) => p.words)) if (more.vi[w.id]) w.vi = more.vi[w.id]
  return { pack: mergePacks([...packs, ...more.packs]), strokes: { ...strokes, ...more.strokes }, dialogues }
}
