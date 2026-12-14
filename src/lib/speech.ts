import { useEffect, useState } from 'react'
import { local, play, stop } from './audio'

const supported = 'speechSynthesis' in window

function pick(): SpeechSynthesisVoice | null {
  // Exactly zh-CN: Edge also lists regional accents such as zh-CN-liaoning.
  const zh = speechSynthesis.getVoices().filter((v) => /^(zh|cmn)[-_](Hans[-_])?CN$/i.test(v.lang))
  const named = (re: RegExp) => zh.find((v) => re.test(v.name))
  return named(/(Xiaoxiao|晓晓).*natural/i) ?? named(/natural/i) ?? named(/google/i) ?? zh[0] ?? null
}

/** null while the browser is still listing its voices. */
export function useChineseVoice(): boolean | null {
  const [ready, setReady] = useState<boolean | null>(supported ? (pick() ? true : null) : false)
  useEffect(() => {
    if (!supported) return
    const check = () => pick() && setReady(true)
    speechSynthesis.addEventListener('voiceschanged', check)
    const timer = setTimeout(() => setReady(pick() !== null), 2500)
    return () => {
      speechSynthesis.removeEventListener('voiceschanged', check)
      clearTimeout(timer)
    }
  }, [])
  return ready
}

function synthesise(text: string, rate: number) {
  const voice = supported ? pick() : null
  if (!voice) return
  const u = new SpeechSynthesisUtterance(text)
  u.voice = voice
  u.lang = voice.lang
  u.rate = rate
  speechSynthesis.speak(u)
}

export function hush() {
  turn++
  stop()
  if (supported) speechSynthesis.cancel()
}

// Measured so that the default is a native pace (about 5 syllables a second):
// Edge's Mandarin voice runs at 4 on its own, and the word recordings at 3.
const PACE = { voice: 1.25, voiceSlow: 0.7, word: 1.3, wordSlow: 0.75 }

let turn = 0
/** A person's recording when there is one, otherwise the browser's voice. */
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
  synthesise(text, slow ? PACE.voiceSlow : PACE.voice)
}
