export type Word = {
  id: string
  hanzi: string
  /** Numbered syllables, one per character: ["ni3", "hao3"]. */
  syl: string[]
  pos: string[]
  en: string[]
  /** Vietnamese meanings, where the learner's own decks have them. */
  vi?: string[]
  syllabus: number
  sentences: string[]
  /** Recording of the word: a name under /content/audio/words, or a full path from /. */
  audio?: string
}

export type Sentence = {
  id: string
  zh: string
  tokens: string[]
  /** Token index -> word id, where a character has a second reading (只 zhǐ).
   *  An empty id means the reading is not certain. */
  read?: Record<string, string>
  /** Translations and credits. Examples from the learner's own decks may have none. */
  vi?: string
  en?: string
  by?: string
  enId?: string
  enBy?: string
}

export type WritingItem = { id: string; char: string; word: string | null }

/** [text, pinyin, word id]. Pinyin is missing for punctuation, the id for words outside the course. */
export type SpokenWord = [string, string?, string?]
export type Line = {
  who: string
  zh: string
  words: SpokenWord[]
  vi: string
  en: string
  /** Start and end in seconds within the dialogue's recording. */
  at: [number, number]
}
export type Dialogue = { id: string; audio: string; scene: string; sceneVi?: string; /** Playback speed that brings it to a native pace; 1 is as recorded. */ rate: number; lines: Line[] }

export type Pack = {
  id: string
  level: number
  words: Word[]
  sentences: Record<string, Sentence>
  writing: WritingItem[]
}

export type StrokeData = { strokes: string[]; medians: number[][][] }

/** 1 forgot, 2 hard, 3 good, 4 easy. */
export type Grade = 1 | 2 | 3 | 4

/** The only thing stored about learning. Schedules are derived by replaying these,
 *  so two devices can be merged by taking the union of their reviews. */
export type Review = { id: string; ts: number; card: string; grade: Grade }

export type Settings = { newWords: number; newChars: number; lang: 'vi' | 'en'; autoplay: boolean }
