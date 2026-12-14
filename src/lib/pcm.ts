import { wordPinyin } from './pinyin.ts'

/** Resamples float [-1, 1] audio from `inRate` to 16-bit signed little-endian PCM at `outRate`. */
export function downsampleToPcm16(input: Float32Array, inRate: number, outRate = 16_000): Int16Array {
  if (input.length === 0) return new Int16Array(0)
  const clampToInt16 = (v: number) => {
    const c = Math.max(-1, Math.min(1, v))
    return c < 0 ? Math.round(c * 0x8000) : Math.round(c * 0x7fff)
  }
  if (inRate === outRate) {
    const out = new Int16Array(input.length)
    for (let i = 0; i < input.length; i++) out[i] = clampToInt16(input[i])
    return out
  }
  const ratio = inRate / outRate
  const length = Math.max(1, Math.round(input.length / ratio))
  const out = new Int16Array(length)
  for (let i = 0; i < length; i++) {
    const start = Math.floor(i * ratio)
    const end = Math.min(input.length, Math.floor((i + 1) * ratio))
    if (end <= start) {
      out[i] = clampToInt16(input[Math.min(start, input.length - 1)])
      continue
    }
    let sum = 0
    for (let j = start; j < end; j++) sum += input[j]
    out[i] = clampToInt16(sum / (end - start))
  }
  return out
}

/** Converts 16-bit signed little-endian PCM bytes into normalized [-1, 1] float samples. */
export function pcm16ToFloat32(bytes: Uint8Array): Float32Array {
  const count = Math.floor(bytes.byteLength / 2)
  const out = new Float32Array(count)
  const view = new DataView(bytes.buffer, bytes.byteOffset, count * 2)
  for (let i = 0; i < count; i++) out[i] = view.getInt16(i * 2, true) / 0x8000
  return out
}

export function int16ToBase64(pcm: Int16Array): string {
  const bytes = new Uint8Array(pcm.buffer, pcm.byteOffset, pcm.byteLength)
  let bin = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk))
  }
  return btoa(bin)
}

export function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64)
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return bytes
}

export type PinyinToken = { text: string; py?: string }

const HANZI_CHAR = /[一-鿿]/

/** Segments `zh` using learned/course words (`byHanzi`), reporting whether every Hanzi character was matched. */
export function segmentLocalPinyin(
  zh: string,
  byHanzi: Map<string, { syl: string[] }>,
): { tokens: PinyinToken[]; complete: boolean } {
  const chars = [...zh]
  const tokens: PinyinToken[] = []
  let complete = true
  let i = 0
  while (i < chars.length) {
    if (!HANZI_CHAR.test(chars[i])) {
      tokens.push({ text: chars[i] })
      i++
      continue
    }
    let matched: { len: number; py: string } | null = null
    for (let len = Math.min(4, chars.length - i); len >= 1; len--) {
      const slice = chars.slice(i, i + len).join('')
      const w = byHanzi.get(slice)
      if (w) {
        matched = { len, py: wordPinyin(w.syl) }
        break
      }
    }
    if (matched) {
      tokens.push({ text: chars.slice(i, i + matched.len).join(''), py: matched.py })
      i += matched.len
    } else {
      complete = false
      tokens.push({ text: chars[i] })
      i++
    }
  }
  return { tokens, complete }
}
