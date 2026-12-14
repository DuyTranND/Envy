import type { LiveServerMessage } from '@google/genai'
import {
  IDLE_TIMEOUT_SECONDS,
  LIVE_VOICE,
  MAX_SESSION_SECONDS,
  WARN_REMAINING_SECONDS,
} from './chat-scenarios.ts'
import { base64ToBytes, downsampleToPcm16, int16ToBase64, pcm16ToFloat32 } from './pcm.ts'
import { hush } from './speech.ts'

export type LiveAvailability = 'ready' | 'no_key' | 'unavailable'

export type LivePhase = 'connecting' | 'listening' | 'speaking' | 'muted' | 'closed'

export type LiveClientError =
  | 'mic_denied'
  | 'missing_key'
  | 'invalid_key'
  | 'quota'
  | 'network'
  | 'idle_timeout'
  | 'time_limit'
  | 'upstream_error'

export type LiveExplain = { pinyin: string; vi: string; en: string }

export type LiveCallbacks = {
  onPhase: (phase: LivePhase) => void
  onUserTranscript: (text: string) => void
  onAiTranscript: (text: string, done: boolean) => void
  onRemaining: (seconds: number) => void
  onEnded: (reason?: LiveClientError) => void
}

export type LiveSessionHandle = {
  setMuted: (muted: boolean) => void
  askSlower: () => void
  close: () => void
}

const WORKLET_CODE = `
class PcmCaptureProcessor extends AudioWorkletProcessor {
  process(inputs) {
    const channel = inputs[0]?.[0];
    if (channel && channel.length) {
      this.port.postMessage(new Float32Array(channel));
    }
    return true;
  }
}
registerProcessor('pcm-capture', PcmCaptureProcessor);
`

export async function checkLiveStatus(): Promise<LiveAvailability> {
  try {
    const res = await fetch('/api/live/status', { cache: 'no-store' })
    const ct = res.headers.get('content-type') ?? ''
    if (!res.ok || !ct.includes('application/json')) return 'unavailable'
    const data = (await res.json()) as { ready?: unknown }
    if (typeof data.ready !== 'boolean') return 'unavailable'
    return data.ready ? 'ready' : 'no_key'
  } catch {
    return 'unavailable'
  }
}

const explainCache = new Map<string, Promise<LiveExplain | null>>()

export function explainSentence(zh: string): Promise<LiveExplain | null> {
  const key = zh.trim()
  if (!key) return Promise.resolve(null)
  let hit = explainCache.get(key)
  if (!hit) {
    hit = fetch('/api/live/explain', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ zh: key }),
    })
      .then(async (res) => {
        const ct = res.headers.get('content-type') ?? ''
        if (!res.ok || !ct.includes('application/json')) return null
        const data = (await res.json()) as Partial<LiveExplain>
        if (!data.pinyin || !data.vi || !data.en) return null
        return { pinyin: data.pinyin, vi: data.vi, en: data.en }
      })
      .catch(() => null)
    explainCache.set(key, hit)
  }
  return hit
}

function playChime(kind: 'warn' | 'end') {
  try {
    const ctx = new AudioContext()
    const now = ctx.currentTime
    const notes = kind === 'warn' ? [660] : [660, 520]
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      const t0 = now + idx * 0.14
      osc.type = 'sine'
      osc.frequency.setValueAtTime(freq, t0)
      gain.gain.setValueAtTime(0.0001, t0)
      gain.gain.exponentialRampToValueAtTime(0.12, t0 + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.16)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(t0)
      osc.stop(t0 + 0.17)
    })
    window.setTimeout(() => { void ctx.close().catch(() => {}) }, 450)
  } catch {
    // Ignore audio errors if browser blocks unprompted AudioContext.
  }
}

function mapServerError(code: unknown): LiveClientError {
  if (code === 'missing_key' || code === 'invalid_key' || code === 'quota' || code === 'network') return code
  return 'upstream_error'
}

export async function startLiveChat(opts: {
  scenarioId: string
  learnedWords: string[]
  signal: AbortSignal
  callbacks: LiveCallbacks
}): Promise<LiveSessionHandle> {
  hush()
  const { callbacks, signal } = opts
  callbacks.onPhase('connecting')

  let stream: MediaStream
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    })
  } catch {
    callbacks.onPhase('closed')
    callbacks.onEnded('mic_denied')
    return { setMuted: () => {}, askSlower: () => {}, close: () => {} }
  }

  const stopStream = () => stream.getTracks().forEach((t) => t.stop())
  if (signal.aborted) {
    stopStream()
    callbacks.onPhase('closed')
    return { setMuted: () => {}, askSlower: () => {}, close: () => {} }
  }

  let token = ''
  let model = ''
  try {
    const res = await fetch('/api/live/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ scenario: opts.scenarioId, words: opts.learnedWords }),
      signal,
    })
    const ct = res.headers.get('content-type') ?? ''
    const data = ct.includes('application/json') ? ((await res.json()) as { token?: string; model?: string; error?: string }) : {}
    if (!res.ok || !data.token || !data.model) {
      stopStream()
      callbacks.onPhase('closed')
      callbacks.onEnded(mapServerError(data.error))
      return { setMuted: () => {}, askSlower: () => {}, close: () => {} }
    }
    token = data.token
    model = data.model
  } catch {
    stopStream()
    callbacks.onPhase('closed')
    if (!signal.aborted) callbacks.onEnded('network')
    return { setMuted: () => {}, askSlower: () => {}, close: () => {} }
  }

  let closed = false
  let muted = false
  let session: Awaited<ReturnType<InstanceType<typeof import('@google/genai').GoogleGenAI>['live']['connect']>> | null = null
  let captureCtx: AudioContext | null = null
  let playCtx: AudioContext | null = null
  let workletNode: AudioWorkletNode | null = null
  let micSource: MediaStreamAudioSourceNode | null = null
  let workletUrl: string | null = null
  let timerId: number | null = null
  const activeSources = new Set<AudioBufferSourceNode>()
  let nextPlayTime = 0
  let aiBuf = ''
  let userBuf = ''
  let lastActivityAt = Date.now()
  let remaining = MAX_SESSION_SECONDS

  const stopPlayback = () => {
    for (const src of activeSources) {
      try { src.stop() } catch {}
    }
    activeSources.clear()
    nextPlayTime = 0
  }

  const cleanup = (reason?: LiveClientError) => {
    if (closed) return
    closed = true
    if (timerId !== null) {
      window.clearInterval(timerId)
      timerId = null
    }
    stopPlayback()
    try { workletNode?.port.close() } catch {}
    try { workletNode?.disconnect() } catch {}
    try { micSource?.disconnect() } catch {}
    stopStream()
    try { void captureCtx?.close() } catch {}
    try { void playCtx?.close() } catch {}
    if (workletUrl) {
      URL.revokeObjectURL(workletUrl)
      workletUrl = null
    }
    try { session?.sendRealtimeInput({ audioStreamEnd: true }) } catch {}
    try { session?.close() } catch {}
    session = null
    callbacks.onPhase('closed')
    callbacks.onEnded(reason)
  }

  signal.addEventListener('abort', () => cleanup(), { once: true })

  try {
    const { GoogleGenAI, Modality } = await import('@google/genai')
    if (closed || signal.aborted) {
      cleanup()
      return { setMuted: () => {}, askSlower: () => {}, close: () => {} }
    }

    captureCtx = new AudioContext()
    playCtx = new AudioContext({ sampleRate: 24_000 })
    if (captureCtx.state === 'suspended') await captureCtx.resume()
    if (playCtx.state === 'suspended') await playCtx.resume()

    workletUrl = URL.createObjectURL(new Blob([WORKLET_CODE], { type: 'application/javascript' }))
    await captureCtx.audioWorklet.addModule(workletUrl)

    const ai = new GoogleGenAI({ apiKey: token, httpOptions: { apiVersion: 'v1alpha' } })

    const flushPlaybackCheck = () => {
      if (closed) return
      if (activeSources.size === 0) {
        callbacks.onPhase(muted ? 'muted' : 'listening')
      }
    }

    const schedulePcm24k = (b64: string) => {
      if (closed || !playCtx) return
      const samples = pcm16ToFloat32(base64ToBytes(b64))
      if (!samples.length) return
      const buffer = playCtx.createBuffer(1, samples.length, 24_000)
      buffer.copyToChannel(new Float32Array(samples), 0)
      const src = playCtx.createBufferSource()
      src.buffer = buffer
      src.connect(playCtx.destination)
      const startAt = Math.max(playCtx.currentTime + 0.02, nextPlayTime)
      nextPlayTime = startAt + buffer.duration
      activeSources.add(src)
      callbacks.onPhase('speaking')
      src.onended = () => {
        activeSources.delete(src)
        flushPlaybackCheck()
      }
      src.start(startAt)
    }

    const handleServerMessage = (msg: LiveServerMessage) => {
      if (closed) return
      const sc = msg.serverContent
      if (!sc) return
      lastActivityAt = Date.now()

      if (sc.interrupted) {
        stopPlayback()
        if (aiBuf.trim()) {
          callbacks.onAiTranscript(aiBuf.trim(), true)
          aiBuf = ''
        }
        callbacks.onPhase(muted ? 'muted' : 'listening')
        return
      }

      if (sc.inputTranscription?.text) {
        userBuf += sc.inputTranscription.text
        callbacks.onUserTranscript(userBuf)
      }

      if (sc.outputTranscription?.text) {
        aiBuf += sc.outputTranscription.text
        callbacks.onAiTranscript(aiBuf, false)
      }

      for (const part of sc.modelTurn?.parts ?? []) {
        if (part.inlineData?.data && part.inlineData.mimeType?.startsWith('audio/pcm')) {
          schedulePcm24k(part.inlineData.data)
        }
      }

      if (sc.turnComplete) {
        if (userBuf.trim()) {
          callbacks.onUserTranscript(userBuf.trim())
          userBuf = ''
        }
        if (aiBuf.trim()) {
          callbacks.onAiTranscript(aiBuf.trim(), true)
          aiBuf = ''
        }
        flushPlaybackCheck()
      }
    }

    session = await ai.live.connect({
      model,
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: LIVE_VOICE } } },
        inputAudioTranscription: {},
        outputAudioTranscription: {},
      },
      callbacks: {
        onmessage: handleServerMessage,
        onerror: () => cleanup('network'),
        onclose: () => cleanup(),
      },
    })

    if (closed || signal.aborted) {
      cleanup()
      return { setMuted: () => {}, askSlower: () => {}, close: () => {} }
    }

    micSource = captureCtx.createMediaStreamSource(stream)
    workletNode = new AudioWorkletNode(captureCtx, 'pcm-capture')
    const inRate = captureCtx.sampleRate
    workletNode.port.onmessage = (e: MessageEvent<Float32Array>) => {
      if (closed || muted || !session) return
      const pcm = downsampleToPcm16(e.data, inRate, 16_000)
      if (!pcm.length) return
      try {
        session.sendRealtimeInput({
          audio: { data: int16ToBase64(pcm), mimeType: 'audio/pcm;rate=16000' },
        })
      } catch {
        // Ignore transient send errors when socket is closing.
      }
    }
    micSource.connect(workletNode)

    callbacks.onPhase('listening')
    callbacks.onRemaining(remaining)

    timerId = window.setInterval(() => {
      if (closed) return
      remaining -= 1
      callbacks.onRemaining(Math.max(0, remaining))
      if (remaining === WARN_REMAINING_SECONDS) {
        playChime('warn')
      }
      if (remaining <= 0) {
        playChime('end')
        cleanup('time_limit')
        return
      }
      if (Date.now() - lastActivityAt >= IDLE_TIMEOUT_SECONDS * 1000) {
        cleanup('idle_timeout')
      }
    }, 1000)

    // Prompt AI to open the conversation first.
    session.sendClientContent({
      turns: [{ role: 'user', parts: [{ text: '你好，我们开始吧。请先说。' }] }],
      turnComplete: true,
    })

    return {
      setMuted(next: boolean) {
        muted = next
        if (closed) return
        if (muted) {
          try { session?.sendRealtimeInput({ audioStreamEnd: true }) } catch {}
        }
        callbacks.onPhase(activeSources.size > 0 ? 'speaking' : muted ? 'muted' : 'listening')
      },
      askSlower() {
        if (closed || !session) return
        stopPlayback()
        lastActivityAt = Date.now()
        session.sendClientContent({
          turns: [{ role: 'user', parts: [{ text: '请说慢一点，再说一遍刚才那句话。' }] }],
          turnComplete: true,
        })
      },
      close: () => cleanup(),
    }
  } catch {
    cleanup('network')
    return { setMuted: () => {}, askSlower: () => {}, close: () => {} }
  }
}
