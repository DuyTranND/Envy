// Everything the app plays goes through one player, so a new sound always
// stops the previous one.

const player = new Audio()
let finish: (() => void) | null = null

export function stop() {
  player.pause()
  const done = finish
  finish = null
  done?.()
}

/** Resolves when the sound ends or something else takes over; rejects if it cannot play. */
export function play(url: string, rate = 1): Promise<void> {
  stop()
  return new Promise((resolve, reject) => {
    finish = resolve
    player.onended = stop
    player.onerror = () => {
      if (finish !== resolve) return
      finish = null
      reject(new Error(`cannot play ${url}`))
    }
    player.src = url
    player.defaultPlaybackRate = player.playbackRate = rate
    player.play().catch((e: unknown) => {
      if (finish !== resolve) return
      finish = null
      reject(e)
    })
  })
}

const fetched = new Map<string, Promise<string>>()
/** A local copy of a small file, so replays are instant and work offline. */
export function local(url: string): Promise<string> {
  let hit = fetched.get(url)
  if (!hit) {
    hit = fetch(url).then(async (res) => {
      if (!res.ok) throw new Error(`${url}: ${res.status}`)
      return URL.createObjectURL(await res.blob())
    })
    hit.catch(() => fetched.delete(url))
    fetched.set(url, hit)
  }
  return hit
}

/** Cuts a recording into one sound per line. Seeking inside an mp3 is not exact
 *  enough for this, so the file is decoded and each line becomes its own clip. */
export async function clips(url: string, spans: [number, number][]): Promise<string[]> {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`${url}: ${res.status}`)
  const ctx = new OfflineAudioContext(1, 1, 32_000)
  const buffer = await ctx.decodeAudioData(await res.arrayBuffer())
  const channels = Array.from({ length: buffer.numberOfChannels }, (_, i) => buffer.getChannelData(i))
  return spans.map(([from, to]) => {
    const start = Math.max(0, Math.round(from * buffer.sampleRate))
    const end = Math.min(buffer.length, Math.round(to * buffer.sampleRate))
    const out = new Float32Array(Math.max(0, end - start))
    for (const c of channels) for (let i = 0; i < out.length; i++) out[i] += c[start + i] / channels.length
    return URL.createObjectURL(wav(out, buffer.sampleRate))
  })
}

export function wav(samples: Float32Array, rate: number): Blob {
  const view = new DataView(new ArrayBuffer(44 + samples.length * 2))
  const text = (at: number, s: string) => [...s].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)))
  text(0, 'RIFF')
  view.setUint32(4, 36 + samples.length * 2, true)
  text(8, 'WAVEfmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, rate, true)
  view.setUint32(28, rate * 2, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  text(36, 'data')
  view.setUint32(40, samples.length * 2, true)
  samples.forEach((v, i) => view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, v)) * 0x7fff, true))
  return new Blob([view], { type: 'audio/wav' })
}

// --- microphone -------------------------------------------------------------

export type Recording = { stop: () => Promise<string>; cancel: () => void }

/** Starts recording. Rejects when there is no microphone or it is not allowed. */
export async function record(): Promise<Recording> {
  stop()
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: true } })
  const recorder = new MediaRecorder(stream)
  const parts: Blob[] = []
  recorder.ondataavailable = (e) => parts.push(e.data)
  const release = () => stream.getTracks().forEach((t) => t.stop())
  const ended = new Promise<string>((resolve) => {
    recorder.onstop = () => {
      release()
      resolve(URL.createObjectURL(new Blob(parts, { type: recorder.mimeType })))
    }
  })
  recorder.start()
  const halt = () => { if (recorder.state !== 'inactive') recorder.stop() }
  return {
    stop: () => { halt(); return ended },
    cancel: () => { halt(); void ended.then((url) => URL.revokeObjectURL(url)) },
  }
}
