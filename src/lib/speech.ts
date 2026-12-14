import { local, play, stop } from './audio'

const supported = 'speechSynthesis' in window

function pick(): SpeechSynthesisVoice | null {
  const zh = speechSynthesis.getVoices().filter((v) => /^(zh|cmn)[-_](Hans[-_])?CN$/i.test(v.lang))
  const named = (re: RegExp) => zh.find((v) => re.test(v.name))
  return named(/(Xiaoxiao|晓晓).*natural/i) ?? named(/natural/i) ?? named(/google/i) ?? zh[0] ?? null
}

/** Local Neural TTS (/api/tts) works in every browser, so voice playback is always ready. */
export function useChineseVoice(): boolean | null {
  return true
}

function pickEnglish(): SpeechSynthesisVoice | null {
  const en = speechSynthesis.getVoices().filter((v) => /^en[-_]US$/i.test(v.lang))
  const named = (re: RegExp) => en.find((v) => re.test(v.name))
  return named(/natural/i) ?? named(/google/i) ?? en[0] ?? null
}

export function useEnglishVoice(): boolean | null {
  return true
}

function synthesiseFallback(text: string, lang: 'zh' | 'en', slow: boolean) {
  if (!supported) return
  const voice = lang === 'en' ? pickEnglish() : pick()
  if (!voice) return
  const u = new SpeechSynthesisUtterance(text)
  u.voice = voice
  u.lang = voice.lang
  u.rate = slow ? (lang === 'en' ? 0.75 : 0.7) : (lang === 'en' ? 1.35 : 1.25)
  speechSynthesis.speak(u)
}

export function hush() {
  turn++
  stop()
  if (supported) speechSynthesis.cancel()
}

// Word recordings (audio-cmn) run at ~3 syl/s; 1.3x brings them to native pace (~5 syl/s).
const PACE = { word: 1.3, wordSlow: 0.75 }

let turn = 0

async function playNeural(text: string, lang: 'zh' | 'en', slow: boolean, mine: number): Promise<boolean> {
  try {
    const qs = new URLSearchParams({ lang, text, slow: slow ? '1' : '0' })
    const url = await local(`/api/tts?${qs.toString()}`)
    if (mine !== turn) return true
    await play(url, 1)
    return true
  } catch {
    return false
  }
}

export async function speakEnglish(text: string, slow = false) {
  hush()
  const mine = turn
  if (await playNeural(text, 'en', slow, mine)) return
  if (mine === turn) synthesiseFallback(text, 'en', slow)
}

/** Plays a person's recording when available, else local Microsoft Neural TTS, else browser voice. */
export async function speak(text: string, audio?: string, slow = false) {
  hush()
  const mine = turn
  if (audio) {
    try {
      const url = await local(audio.startsWith('/') ? audio : `/content/audio/words/${audio}.mp3`)
      if (mine === turn) await play(url, slow ? PACE.wordSlow : PACE.word)
      return
    } catch {
      if (mine !== turn) return
    }
  }
  if (await playNeural(text, 'zh', slow, mine)) return
  if (mine === turn) synthesiseFallback(text, 'zh', slow)
}
