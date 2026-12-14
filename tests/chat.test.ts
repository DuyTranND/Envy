import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { readFileSync } from 'node:fs'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { Readable } from 'node:stream'
import { test } from 'node:test'
import { createLiveHandler, isLocalRequest } from '../server/live.ts'
import { en, vi } from '../src/i18n.ts'
import { SCENARIOS, buildSystemInstruction, sanitizeLearnedWords } from '../src/lib/chat-scenarios.ts'
import { downsampleToPcm16, pcm16ToFloat32 } from '../src/lib/pcm.ts'
import type { Dialogue } from '../src/lib/types.ts'

const dialogues: Dialogue[] = JSON.parse(
  readFileSync(new URL('../public/content/dialogues.json', import.meta.url), 'utf8'),
)

function mockReq(opts: { method: string; url: string; host?: string; origin?: string; body?: string }): IncomingMessage {
  const stream = Readable.from(opts.body !== undefined ? [Buffer.from(opts.body, 'utf8')] : []) as IncomingMessage
  stream.method = opts.method
  stream.url = opts.url
  stream.headers = {}
  if (opts.host !== undefined) stream.headers.host = opts.host
  if (opts.origin !== undefined) stream.headers.origin = opts.origin
  return stream
}

function mockRes() {
  const headers: Record<string, string> = {}
  const emitter = new EventEmitter()
  let body = ''
  const res = Object.assign(emitter, {
    statusCode: 200,
    setHeader(k: string, v: string) { headers[k.toLowerCase()] = String(v) },
    end(chunk?: string | Buffer) {
      if (chunk) body += chunk.toString()
      emitter.emit('finish')
    },
  }) as unknown as ServerResponse
  return { res, headers, getBody: () => body }
}

async function callHandler(
  handler: ReturnType<typeof createLiveHandler>,
  reqOpts: Parameters<typeof mockReq>[0],
) {
  const req = mockReq(reqOpts)
  const { res, headers, getBody } = mockRes()
  let nextCalled = false
  await handler(req, res, () => { nextCalled = true })
  return { status: res.statusCode, headers, json: JSON.parse(getBody()), nextCalled }
}

test('rejects foreign Host or mismatched Origin', async () => {
  assert.equal(isLocalRequest({ method: 'GET', headers: { host: '127.0.0.1:4173' } }), true)
  assert.equal(isLocalRequest({ method: 'GET', headers: { host: 'evil.com:4173' } }), false)
  assert.equal(isLocalRequest({ method: 'POST', headers: { host: '127.0.0.1:4173', origin: 'http://evil.com' } }), false)
  assert.equal(isLocalRequest({ method: 'POST', headers: { host: '127.0.0.1:4173' } }), false)

  const handler = createLiveHandler({ root: 'E:/TwoTongues', readKey: () => 'fake-key', dialogues: () => dialogues })
  const badHost = await callHandler(handler, { method: 'GET', url: '/status', host: 'localhost:4173' })
  assert.equal(badHost.status, 403)
  assert.equal(badHost.json.error, 'forbidden')

  const badOrigin = await callHandler(handler, {
    method: 'POST',
    url: '/token',
    host: '127.0.0.1:4173',
    origin: 'https://attacker.example',
    body: '{}',
  })
  assert.equal(badOrigin.status, 403)
})

test('reports missing API key safely without leaking secrets', async () => {
  const handler = createLiveHandler({ root: 'E:/TwoTongues', readKey: () => null, dialogues: () => dialogues })

  const st = await callHandler(handler, { method: 'GET', url: '/status', host: '127.0.0.1:4173' })
  assert.equal(st.status, 200)
  assert.equal(st.headers['cache-control'], 'no-store')
  assert.deepEqual(st.json, { ready: false })

  const tok = await callHandler(handler, {
    method: 'POST',
    url: '/token',
    host: '127.0.0.1:4173',
    origin: 'http://127.0.0.1:4173',
    body: JSON.stringify({ scenario: 'intro', words: ['你好'] }),
  })
  assert.equal(tok.status, 503)
  assert.equal(tok.json.error, 'missing_key')

  const exp = await callHandler(handler, {
    method: 'POST',
    url: '/explain',
    host: '127.0.0.1:4173',
    origin: 'http://127.0.0.1:4173',
    body: JSON.stringify({ zh: '你好' }),
  })
  assert.equal(exp.status, 503)
  assert.equal(exp.json.error, 'missing_key')
})

test('rejects malformed, oversized, or invalid request bodies', async () => {
  const handler = createLiveHandler({
    root: 'E:/TwoTongues',
    readKey: () => 'fake-key',
    dialogues: () => dialogues,
    createToken: async () => ({ token: 'auth_tokens/mock', expiresAt: '2026-12-14T00:00:00Z' }),
    explain: async () => ({ pinyin: 'nǐ hǎo', vi: 'xin chào', en: 'hello' }),
  })

  const badJson = await callHandler(handler, {
    method: 'POST',
    url: '/token',
    host: '127.0.0.1:5173',
    origin: 'http://127.0.0.1:5173',
    body: '{bad',
  })
  assert.equal(badJson.status, 400)

  const tooBig = await callHandler(handler, {
    method: 'POST',
    url: '/explain',
    host: '127.0.0.1:5173',
    origin: 'http://127.0.0.1:5173',
    body: JSON.stringify({ zh: '好'.repeat(5000) }),
  })
  assert.equal(tooBig.status, 413)

  const badScenario = await callHandler(handler, {
    method: 'POST',
    url: '/token',
    host: '127.0.0.1:5173',
    origin: 'http://127.0.0.1:5173',
    body: JSON.stringify({ scenario: 'nonexistent', words: [] }),
  })
  assert.equal(badScenario.status, 400)

  const nonHanziExplain = await callHandler(handler, {
    method: 'POST',
    url: '/explain',
    host: '127.0.0.1:5173',
    origin: 'http://127.0.0.1:5173',
    body: JSON.stringify({ zh: 'hello world' }),
  })
  assert.equal(nonHanziExplain.status, 400)
})

test('issues ephemeral token using real dialogue and sanitized words', async () => {
  let capturedPrompt = ''
  const handler = createLiveHandler({
    root: 'E:/TwoTongues',
    readKey: () => 'SECRET_KEY_MUST_NOT_LEAK',
    dialogues: () => dialogues,
    createToken: async (_key, prompt) => {
      capturedPrompt = prompt
      return { token: 'auth_tokens/test123', expiresAt: '2026-12-14T16:00:00Z' }
    },
  })

  const res = await callHandler(handler, {
    method: 'POST',
    url: '/token',
    host: '127.0.0.1:4173',
    origin: 'http://127.0.0.1:4173',
    body: JSON.stringify({ scenario: 'restaurant', words: ['你好', 'bad!', '喝', '你好', '123'] }),
  })
  assert.equal(res.status, 200)
  assert.equal(res.json.token, 'auth_tokens/test123')
  assert.ok(!JSON.stringify(res.json).includes('SECRET_KEY_MUST_NOT_LEAK'))
  assert.ok(capturedPrompt.includes('你好、喝'))
  assert.ok(!capturedPrompt.includes('bad!'))
  assert.ok(capturedPrompt.includes('先生，你们想喝点儿什么？'))
})

test('sanitizeLearnedWords strips non-Hanzi, duplicates, and enforces cap', () => {
  assert.deepEqual(
    sanitizeLearnedWords([' 你好 ', 'hello', '茶1', '水', '水', '一二三四五六七八九', 42, null]),
    ['你好', '水'],
  )
  const many = Array.from({ length: 200 }, (_, i) => String.fromCharCode(0x4e00 + i))
  assert.equal(sanitizeLearnedWords(many).length, 120)
})

test('every scenario points to a real dialogue (except free talk)', () => {
  const byId = new Map(dialogues.map((d) => [d.id, d]))
  const realScenarios = SCENARIOS.filter((s) => s.dialogueId !== null)
  assert.equal(realScenarios.length, 8)
  assert.ok(SCENARIOS.some((s) => s.id === 'free' && s.dialogueId === null))
  for (const s of realScenarios) {
    const d = byId.get(s.dialogueId!)
    assert.ok(d, `Missing dialogue ${s.dialogueId} for scenario ${s.id}`)
    assert.ok(d.lines.length >= 4)
    const prompt = buildSystemInstruction(s, d, ['你好'])
    assert.ok(prompt.includes('Beijing') && prompt.includes(d.lines[0].zh))
  }
})

test('PCM resampling converts 48kHz float audio to 16kHz int16 and decodes back', () => {
  const input = new Float32Array(480)
  for (let i = 0; i < input.length; i++) {
    input[i] = Math.sin((2 * Math.PI * i) / 48) * 0.5
  }
  const pcm = downsampleToPcm16(input, 48_000, 16_000)
  assert.equal(pcm.length, 160)

  const clipped = downsampleToPcm16(new Float32Array([2.5, -2.5, 0]), 16_000, 16_000)
  assert.deepEqual([...clipped], [32767, -32768, 0])

  const bytes = new Uint8Array(pcm.buffer, pcm.byteOffset, pcm.byteLength)
  const restored = pcm16ToFloat32(bytes)
  assert.equal(restored.length, 160)
  assert.ok(Math.abs(restored[4] - 0.5) < 0.08)
})

test('i18n vi and en dictionaries have identical keys', () => {
  assert.deepEqual(Object.keys(vi).sort(), Object.keys(en).sort())
})
