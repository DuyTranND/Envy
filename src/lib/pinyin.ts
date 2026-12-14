const VOWELS: Record<string, string> = { a: 'āáǎà', e: 'ēéěè', i: 'īíǐì', o: 'ōóǒò', u: 'ūúǔù', ü: 'ǖǘǚǜ' }

/** ni3 -> nǐ. The fifth tone carries no mark. */
export function accent(syl: string): string {
  const tone = Number(syl.at(-1))
  const base = syl.replace(/\d/g, '').replace('u:', 'ü')
  if (!(tone >= 1 && tone <= 4)) return base
  const low = base.toLowerCase()
  let i = low.indexOf('a')
  if (i < 0) i = low.indexOf('e')
  if (i < 0 && low.includes('ou')) i = low.indexOf('o')
  if (i < 0) i = [...low].findLastIndex((c) => c in VOWELS)
  if (i < 0) return base
  const marked = VOWELS[low[i]][tone - 1]
  return base.slice(0, i) + (base[i] === low[i] ? marked : marked.toUpperCase()) + base.slice(i + 1)
}

export const toneOf = (syl: string): number => Number(syl.at(-1)) || 5

/** Whole word: ["na3","r5"] -> nǎr, ["nu:3","er2"] -> nǚ'ér */
export function wordPinyin(syl: string[]): string {
  return syl.map(accent).reduce((out, s) => (out && /^[aeoāáǎàēéěèōóǒò]/i.test(s) ? `${out}'${s}` : out + s), '')
}
