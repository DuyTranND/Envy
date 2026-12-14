import { GoogleGenAI, Modality, Type } from '@google/genai'
import { readFileSync } from 'node:fs'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { join } from 'node:path'
import type { Plugin } from 'vite'
import {
  EXPLAIN_MODEL,
  LIVE_MODEL,
  LIVE_VOICE,
  SCENARIOS,
  buildSystemInstruction,
  sanitizeLearnedWords,
} from '../src/lib/chat-scenarios.ts'
import type { Dialogue } from '../src/lib/types.ts'

export type ExplainResult = { pinyin: string; vi: string; en: string }

export type LiveErrorCode =
  | 'missing_key'
  | 'invalid_key'
  | 'quota'
  | 'network'
  | 'bad_request'
  | 'payload_too_large'
  | 'forbidden'
  | 'upstream_error'

export type LiveDeps = {
  root: string
  readKey?: () => string | null
  createToken?: (apiKey: string, systemInstruction: string) => Promise<{ token: string; expiresAt: string }>
  explain?: (apiKey: string, zh: string) => Promise<ExplainResult>
  dialogues?: () => Dialogue[]
}

const HOST_RE = /^127\.0\.0\.1:\d+$/
const HANZI_RE = /[一-鿿]/

/** Reads GEMINI_API_KEY from `.env.local` dynamically so pasting the key requires no server restart. */
export function readApiKey(root: string): string | null {
  try {
    const raw = readFileSync(join(root, '.env.local'), 'utf8')
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim()
      if (!trimmed || trimmed.startsWith('#')) continue
      const match = /^GEMINI_API_KEY\s*=\s*(.*)$/.exec(trimmed)
      if (!match) continue
      let val = match[1].trim()
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1).trim()
      }
      return val.length > 0 ? val : null
    }
  } catch {
    // Missing or unreadable .env.local simply means the key is not configured yet.
  }
  return null
}

/** Rejects requests from non-loopback hosts or mismatched origins. */
export function isLocalRequest(req: Pick<IncomingMessage, 'headers' | 'method'>): boolean {
  const host = typeof req.headers.host === 'string' ? req.headers.host : ''
  if (!HOST_RE.test(host)) return false
  const origin = typeof req.headers.origin === 'string' ? req.headers.origin : ''
  if (origin && origin !== `http://${host}`) return false
  if (req.method === 'POST' && !origin) return false
  return true
}

export class BodyError extends Error {
  status: number
  code: LiveErrorCode
  constructor(status: number, code: LiveErrorCode) {
    super(code)
    this.status = status
    this.code = code
  }
}

export async function readJsonBody(req: IncomingMessage, maxBytes: number): Promise<unknown> {
  const chunks: Buffer[] = []
  let total = 0
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
    total += buf.length
    if (total > maxBytes) throw new BodyError(413, 'payload_too_large')
    chunks.push(buf)
  }
  const text = Buffer.concat(chunks).toString('utf8').trim()
  if (!text) return {}
  try {
    return JSON.parse(text)
  } catch {
    throw new BodyError(400, 'bad_request')
  }
}

function sendJson(res: ServerResponse, status: number, payload: unknown) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify(payload))
}

function classifyUpstreamError(err: unknown): { status: number; code: LiveErrorCode } {
  if (err instanceof BodyError) return { status: err.status, code: err.code }
  const status = typeof (err as { status?: unknown })?.status === 'number' ? (err as { status: number }).status : 0
  const msg = String((err as { message?: unknown })?.message ?? '').toLowerCase()
  if (status === 401 || status === 403 || /api key|invalid.*key|unauthorized|permission/.test(msg)) {
    return { status: 401, code: 'invalid_key' }
  }
  if (status === 429 || /quota|resource_exhausted|rate limit/.test(msg)) {
    return { status: 429, code: 'quota' }
  }
  if (/fetch failed|enotfound|econnrefused|etimedout|network|socket/.test(msg)) {
    return { status: 502, code: 'network' }
  }
  return { status: 502, code: 'upstream_error' }
}

async function defaultCreateToken(apiKey: string, systemInstruction: string) {
  const ai = new GoogleGenAI({ apiKey, httpOptions: { apiVersion: 'v1alpha' } })
  const now = Date.now()
  const expireTime = new Date(now + 10 * 60_000).toISOString()
  const newSessionExpireTime = new Date(now + 90_000).toISOString()
  const authToken = await ai.authTokens.create({
    config: {
      uses: 1,
      expireTime,
      newSessionExpireTime,
      liveConnectConstraints: {
        model: LIVE_MODEL,
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: LIVE_VOICE } } },
          systemInstruction,
          inputAudioTranscription: {},
          outputAudioTranscription: {},
        },
      },
      lockAdditionalFields: [],
    },
  })
  if (!authToken.name) throw new Error('upstream_empty_token')
  return { token: authToken.name, expiresAt: expireTime }
}

async function defaultExplain(apiKey: string, zh: string): Promise<ExplainResult> {
  const ai = new GoogleGenAI({ apiKey })
  const res = await ai.models.generateContent({
    model: EXPLAIN_MODEL,
    contents: `Translate and add tone-marked pinyin for this Chinese line.\nSentence: ${zh}\nRules:\n- pinyin: standard Hanyu Pinyin with tone marks, spaces between words.\n- vi: natural Vietnamese.\n- en: natural American English.`,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          pinyin: { type: Type.STRING },
          vi: { type: Type.STRING },
          en: { type: Type.STRING },
        },
        required: ['pinyin', 'vi', 'en'],
      },
    },
  })
  const parsed = JSON.parse(res.text ?? '{}') as Partial<ExplainResult>
  if (!parsed.pinyin || !parsed.vi || !parsed.en) throw new Error('incomplete_explain')
  return { pinyin: parsed.pinyin.trim(), vi: parsed.vi.trim(), en: parsed.en.trim() }
}

export function createLiveHandler(deps: LiveDeps) {
  let cachedDialogues: Dialogue[] | null = null
  const getDialogues = () => {
    if (deps.dialogues) return deps.dialogues()
    if (!cachedDialogues) {
      const raw = readFileSync(join(deps.root, 'public/content/dialogues.json'), 'utf8')
      cachedDialogues = JSON.parse(raw) as Dialogue[]
    }
    return cachedDialogues
  }
  const getKey = deps.readKey ?? (() => readApiKey(deps.root))
  const createToken = deps.createToken ?? defaultCreateToken
  const explain = deps.explain ?? defaultExplain

  return async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    const pathname = (req.url ?? '').split('?')[0]
    if (!pathname.startsWith('/')) return next()

    if (!isLocalRequest(req)) {
      return sendJson(res, 403, { error: 'forbidden' })
    }

    if (req.method === 'GET' && pathname === '/status') {
      return sendJson(res, 200, { ready: getKey() !== null })
    }

    if (req.method === 'POST' && pathname === '/token') {
      const key = getKey()
      if (!key) return sendJson(res, 503, { error: 'missing_key' })
      try {
        const body = await readJsonBody(req, 16 * 1024)
        if (!body || typeof body !== 'object' || Array.isArray(body)) {
          return sendJson(res, 400, { error: 'bad_request' })
        }
        const { scenario: scenarioId, words } = body as { scenario?: unknown; words?: unknown }
        const scenario = SCENARIOS.find((s) => s.id === scenarioId)
        if (!scenario) return sendJson(res, 400, { error: 'bad_request' })

        const learned = sanitizeLearnedWords(words)
        const dialogue = scenario.dialogueId
          ? getDialogues().find((d) => d.id === scenario.dialogueId) ?? null
          : null
        const systemInstruction = buildSystemInstruction(scenario, dialogue, learned)
        const issued = await createToken(key, systemInstruction)
        return sendJson(res, 200, {
          token: issued.token,
          model: LIVE_MODEL,
          voice: LIVE_VOICE,
          expiresAt: issued.expiresAt,
        })
      } catch (err) {
        const mapped = classifyUpstreamError(err)
        return sendJson(res, mapped.status, { error: mapped.code })
      }
    }

    if (req.method === 'POST' && pathname === '/explain') {
      const key = getKey()
      if (!key) return sendJson(res, 503, { error: 'missing_key' })
      try {
        const body = await readJsonBody(req, 4 * 1024)
        if (!body || typeof body !== 'object' || Array.isArray(body)) {
          return sendJson(res, 400, { error: 'bad_request' })
        }
        const zh = typeof (body as { zh?: unknown }).zh === 'string' ? (body as { zh: string }).zh.trim() : ''
        if (!zh || zh.length > 300 || !HANZI_RE.test(zh)) {
          return sendJson(res, 400, { error: 'bad_request' })
        }
        const result = await explain(key, zh)
        return sendJson(res, 200, result)
      } catch (err) {
        const mapped = classifyUpstreamError(err)
        return sendJson(res, mapped.status, { error: mapped.code })
      }
    }

    return sendJson(res, 404, { error: 'bad_request' })
  }
}

/** Local API plugin for Gemini 4 Live ephemeral tokens and sentence explanations. */
export function live(root = join(import.meta.dirname, '..')): Plugin {
  const handler = createLiveHandler({ root })
  return {
    name: 'live-api',
    configureServer: (s) => void s.middlewares.use('/api/live', (req, res, next) => void handler(req, res, next)),
    configurePreviewServer: (s) => void s.middlewares.use('/api/live', (req, res, next) => void handler(req, res, next)),
  }
}
