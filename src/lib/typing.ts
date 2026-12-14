export type TypingGroup = 'short' | 'medium' | 'long'
export type TypingMode = 'dictation' | 'translate' | 'speed'

export type EnglishSentence = {
  id: string
  group: TypingGroup
  en: string
  by: string
}

export type WordDiff =
  | { kind: 'ok'; target: string; typed: string }
  | { kind: 'wrong'; target: string; typed: string }
  | { kind: 'missing'; target: string }
  | { kind: 'extra'; typed: string }

export type CheckResult = {
  /** True when every word matches (ignoring case and punctuation). */
  correct: boolean
  /** True when words match but capitalization or punctuation differs from the model. */
  caseOrPunct: boolean
  diffs: WordDiff[]
}

const VI_DIACRITICS = /[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/i

export function hasVietnameseDiacritics(text: string): boolean {
  return VI_DIACRITICS.test(text)
}

/** Normalize curved apostrophes and collapse extra whitespace. */
export function normalizeSpaces(text: string): string {
  return text.replace(/[’‘]/g, "'").trim().replace(/\s+/g, ' ')
}

/** Tokenize a sentence into words, keeping internal apostrophes, stripping outer punctuation. */
function tokenizeWords(text: string, expandContractions: boolean): { raw: string; norm: string }[] {
  const cleaned = normalizeSpaces(text)
  if (!cleaned) return []
  const rawTokens = cleaned.split(' ')
  const out: { raw: string; norm: string }[] = []

  for (const tok of rawTokens) {
    const stripped = tok.replace(/^[^a-zA-Z0-9']+|[^a-zA-Z0-9']+$/g, '')
    if (!stripped) continue
    const lower = stripped.toLowerCase()
    if (expandContractions && CONTRACTIONS[lower]) {
      for (const part of CONTRACTIONS[lower]) {
        out.push({ raw: stripped, norm: part })
      }
    } else {
      out.push({ raw: stripped, norm: lower })
    }
  }
  return out
}

// Unambiguous contractions only; 's and 'd are excluded because they are ambiguous.
const CONTRACTIONS: Record<string, string[]> = {
  "i'm": ['i', 'am'],
  "you're": ['you', 'are'],
  "we're": ['we', 'are'],
  "they're": ['they', 'are'],
  "i've": ['i', 'have'],
  "you've": ['you', 'have'],
  "we've": ['we', 'have'],
  "they've": ['they', 'have'],
  "i'll": ['i', 'will'],
  "you'll": ['you', 'will'],
  "he'll": ['he', 'will'],
  "she'll": ['she', 'will'],
  "it'll": ['it', 'will'],
  "we'll": ['we', 'will'],
  "they'll": ['they', 'will'],
  "isn't": ['is', 'not'],
  "aren't": ['are', 'not'],
  "wasn't": ['was', 'not'],
  "weren't": ['were', 'not'],
  "don't": ['do', 'not'],
  "doesn't": ['does', 'not'],
  "didn't": ['did', 'not'],
  "haven't": ['have', 'not'],
  "hasn't": ['has', 'not'],
  "hadn't": ['had', 'not'],
  "won't": ['will', 'not'],
  "wouldn't": ['would', 'not'],
  "can't": ['can', 'not'],
  cannot: ['can', 'not'],
  "couldn't": ['could', 'not'],
  "shouldn't": ['should', 'not'],
  "mustn't": ['must', 'not'],
  "let's": ['let', 'us'],
}

/**
 * Align typed words against target words using Levenshtein edit distance.
 * Missing a word at the start will not shift and mark all following words wrong.
 */
export function checkTyping(
  typed: string,
  target: string,
  options: { expandContractions?: boolean } = {},
): CheckResult {
  const expand = options.expandContractions ?? false
  const a = tokenizeWords(typed, expand)
  const b = tokenizeWords(target, expand)
  const n = a.length
  const m = b.length

  // dp[i][j] = min edits to turn a[0..i) into b[0..j)
  const dp: number[][] = Array.from({ length: n + 1 }, () => Array(m + 1).fill(0))
  for (let i = 0; i <= n; i++) dp[i][0] = i
  for (let j = 0; j <= m; j++) dp[0][j] = j

  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      if (a[i - 1].norm === b[j - 1].norm) {
        dp[i][j] = dp[i - 1][j - 1]
      } else {
        dp[i][j] = 1 + Math.min(dp[i - 1][j - 1], dp[i][j - 1], dp[i - 1][j])
      }
    }
  }

  const diffs: WordDiff[] = []
  let i = n
  let j = m
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && a[i - 1].norm === b[j - 1].norm) {
      diffs.push({ kind: 'ok', target: b[j - 1].raw, typed: a[i - 1].raw })
      i--
      j--
    } else if (i > 0 && j > 0 && dp[i][j] === dp[i - 1][j - 1] + 1) {
      diffs.push({ kind: 'wrong', target: b[j - 1].raw, typed: a[i - 1].raw })
      i--
      j--
    } else if (j > 0 && dp[i][j] === dp[i][j - 1] + 1) {
      diffs.push({ kind: 'missing', target: b[j - 1].raw })
      j--
    } else {
      diffs.push({ kind: 'extra', typed: a[i - 1].raw })
      i--
    }
  }
  diffs.reverse()

  const correct = diffs.length > 0 && diffs.every((d) => d.kind === 'ok')
  const caseOrPunct = correct && normalizeSpaces(typed) !== normalizeSpaces(target)
  return { correct, caseOrPunct, diffs }
}

/** Standard WPM: 5 characters = 1 word. */
export function calcWpm(charCount: number, elapsedMs: number): number {
  if (charCount <= 0 || elapsedMs <= 0) return 0
  return Math.round((charCount / 5) / (elapsedMs / 60_000))
}

/** Accuracy percentage including deleted wrong keystrokes. */
export function calcAccuracy(correctChars: number, totalKeystrokes: number): number {
  if (totalKeystrokes <= 0) return 100
  return Math.max(0, Math.min(100, Math.round((correctChars / totalKeystrokes) * 100)))
}

export function qualifiesForRecord(completed: boolean, exactMatch: boolean, accuracy: number): boolean {
  return completed && exactMatch && accuracy >= 95
}

export type TypingProgress = {
  /** IDs of sentences that still need practice in the next session. */
  retry: string[]
  /** IDs of sentences already seen at least once. */
  seen: string[]
  /** Best WPM per group (only for completed 100%-matched sentences with >= 95% accuracy). */
  records: Partial<Record<TypingGroup, number>>
}

const STORAGE_KEY = 'twotongues.typing'

export function loadTypingProgress(): TypingProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return { retry: [], seen: [], records: {} }
    const parsed = JSON.parse(raw) as Partial<TypingProgress>
    return {
      retry: Array.isArray(parsed.retry) ? parsed.retry : [],
      seen: Array.isArray(parsed.seen) ? parsed.seen : [],
      records: parsed.records && typeof parsed.records === 'object' ? parsed.records : {},
    }
  } catch {
    return { retry: [], seen: [], records: {} }
  }
}

export function saveTypingProgress(progress: TypingProgress): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress))
  } catch {
    /* storage full or unavailable */
  }
}

/**
 * Pick up to `count` items:
 * 1. Items in `retry` first (preserving order)
 * 2. Unseen items next
 * 3. Remaining seen items
 */
export function pickSessionItems<T extends { id: string }>(
  pool: T[],
  progress: TypingProgress,
  count = 10,
): T[] {
  const retrySet = new Set(progress.retry)
  const seenSet = new Set(progress.seen)
  const byId = new Map(pool.map((item) => [item.id, item]))

  const chosen: T[] = []
  const used = new Set<string>()

  for (const id of progress.retry) {
    if (chosen.length >= count) break
    const item = byId.get(id)
    if (item && !used.has(id)) {
      chosen.push(item)
      used.add(id)
    }
  }

  for (const item of pool) {
    if (chosen.length >= count) break
    if (!used.has(item.id) && !seenSet.has(item.id) && !retrySet.has(item.id)) {
      chosen.push(item)
      used.add(item.id)
    }
  }

  for (const item of pool) {
    if (chosen.length >= count) break
    if (!used.has(item.id)) {
      chosen.push(item)
      used.add(item.id)
    }
  }

  return chosen
}
