import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { join } from 'node:path'
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts'
import type { Plugin } from 'vite'

const HOST_RE = /^127\.0\.0\.1:\d+$/
const VOICES = {
  zh: 'zh-CN-XiaoxiaoNeural',
  en: 'en-US-JennyNeural',
} as const

function rateFor(lang: 'zh' | 'en', slow: boolean) {
  // Native pace targets from PLAN.md: Mandarin ~5.2 syl/s (+25%), English ~6.2 syl/s (+30%).
  return slow ? '-25%' : lang === 'zh' ? '+25%' : '+30%'
}

async function synthesize(text: string, lang: 'zh' | 'en', slow: boolean): Promise<Buffer> {
  const tts = new MsEdgeTTS()
  try {
    await tts.setMetadata(VOICES[lang], OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3)
    const { audioStream } = tts.toStream(text, { rate: rateFor(lang, slow) })
    const chunks: Buffer[] = []
    for await (const chunk of audioStream) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk))
    }
    return Buffer.concat(chunks)
  } finally {
    tts.close()
  }
}

export function tts(): Plugin {
  const cacheDir = join(import.meta.dirname, '..', 'personal', 'tts-cache')
  const inflight = new Map<string, Promise<Buffer>>()

  const handle = async (req: IncomingMessage, res: ServerResponse) => {
    const host = typeof req.headers.host === 'string' ? req.headers.host : ''
    if (!HOST_RE.test(host) || req.method !== 'GET') {
      res.statusCode = 403
      return res.end()
    }

    const url = new URL(req.url ?? '/', `http://${host}`)
    const text = (url.searchParams.get('text') ?? '').trim()
    const lang = url.searchParams.get('lang') === 'en' ? 'en' : 'zh'
    const slow = url.searchParams.get('slow') === '1'

    if (!text || text.length > 500) {
      res.statusCode = 400
      return res.end()
    }

    const key = createHash('sha256').update(`${VOICES[lang]}|${rateFor(lang, slow)}|${text}`).digest('hex')
    const file = join(cacheDir, `${key}.mp3`)

    try {
      let audio: Buffer
      if (existsSync(file)) {
        audio = readFileSync(file)
      } else {
        let pending = inflight.get(key)
        if (!pending) {
          pending = synthesize(text, lang, slow).then((buf) => {
            mkdirSync(cacheDir, { recursive: true })
            writeFileSync(file, buf)
            return buf
          })
          inflight.set(key, pending)
          pending.finally(() => inflight.delete(key))
        }
        audio = await pending
      }
      res.statusCode = 200
      res.setHeader('Content-Type', 'audio/mpeg')
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable')
      res.end(audio)
    } catch {
      res.statusCode = 502
      res.end()
    }
  }

  return {
    name: 'neural-tts',
    configureServer: (s) => void s.middlewares.use('/api/tts', (req, res) => void handle(req, res)),
    configurePreviewServer: (s) => void s.middlewares.use('/api/tts', (req, res) => void handle(req, res)),
  }
}
