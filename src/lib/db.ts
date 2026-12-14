import { openDB, type DBSchema } from 'idb'
import type { Grade, Review, Settings } from './types.ts'

export type Book = { id: string; name: string; file: Blob; marks: Record<string, number> }

interface Schema extends DBSchema {
  reviews: { key: string; value: Review }
  books: { key: string; value: Book }
}

const db = openDB<Schema>('twotongues', 1, {
  upgrade(d) {
    d.createObjectStore('reviews', { keyPath: 'id' })
    d.createObjectStore('books', { keyPath: 'id' })
  },
})

export const allReviews = async () => (await db).getAll('reviews')
export const addReview = async (r: Review) => void (await (await db).put('reviews', r))
export const removeReview = async (id: string) => (await db).delete('reviews', id)
export const allBooks = async () => (await db).getAll('books')
export const addBook = async (b: Book) => void (await (await db).put('books', b))
export const removeBook = async (id: string) => (await db).delete('books', id)

const KEY = 'twotongues.settings'
export function loadSettings(): Settings {
  const base: Settings = { newWords: 8, newChars: 3, lang: navigator.languages.some((l) => l.startsWith('vi')) ? 'vi' : 'en', autoplay: true }
  try {
    return { ...base, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }
  } catch {
    return base
  }
}
export const saveSettings = (s: Settings) => localStorage.setItem(KEY, JSON.stringify(s))

// --- backup -----------------------------------------------------------------

export const makeBackup = (reviews: Review[]) => JSON.stringify({ app: 'twotongues', version: 1, reviews })

/** Throws when the file is not one of ours; a damaged file must not half-import. */
export function readBackup(text: string): Review[] {
  const data = JSON.parse(text)
  if (data?.app !== 'twotongues' || data.version !== 1 || !Array.isArray(data.reviews)) throw new Error('format')
  return data.reviews.map((r: Record<string, unknown>) => {
    const ok =
      typeof r?.id === 'string' && r.id !== '' && Number.isFinite(r.ts) &&
      typeof r.card === 'string' && /^[whd]:./.test(r.card) && [1, 2, 3, 4].includes(r.grade as number)
    if (!ok) throw new Error('format')
    return { id: r.id as string, ts: r.ts as number, card: r.card as string, grade: r.grade as Grade }
  })
}

export async function mergeReviews(reviews: Review[]) {
  const tx = (await db).transaction('reviews', 'readwrite')
  for (const r of reviews) void tx.store.put(r)
  await tx.done
}
