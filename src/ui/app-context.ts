import { createContext, useContext } from 'react'
import type { T } from '../i18n'
import type { CardState } from '../lib/srs'
import type { Course } from '../lib/content'
import type { Dialogue, Review, Settings, StrokeData, Word } from '../lib/types'

export type App = {
  t: T
  pack: Course
  dialogues: Dialogue[]
  strokes: Record<string, StrokeData>
  byId: Map<string, Word>
  /** By characters; the reading taught first when there are two. */
  byHanzi: Map<string, Word>
  reviews: Review[]
  cards: Map<string, CardState>
  settings: Settings
  voice: boolean | null
  setSettings: (s: Settings) => void
  record: (r: Review) => Promise<void>
  unrecord: (id: string) => Promise<void>
  reload: () => Promise<void>
}
export const AppContext = createContext<App | null>(null)
export const useApp = () => useContext(AppContext)!
