import { createReadStream, readdirSync, statSync } from 'node:fs'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { join } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { live } from './server/live.ts'
import { tts } from './server/tts.ts'

/** Serves the learner's own files from `personal/` at /personal: the tapes, and
 *  under /personal/content the levels built from their decks. The folder stays
 *  out of `public/`, so a build never contains files that may not be shared. */
function personal(): Plugin {
  const root = join(import.meta.dirname, 'personal')
  const folder = join(root, 'fsi')
  // Only names from a listing are opened, never a path from the request.
  const MIME: Record<string, string> = {
    '.json': 'application/json',
    '.mp3': 'audio/mpeg',
    '.wav': 'audio/wav',
    '.ogg': 'audio/ogg',
    '.m4a': 'audio/mp4',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.gif': 'image/gif',
    '.webp': 'image/webp',
  }
  const own = (url: string, res: ServerResponse) => {
    const [, sub, name] = /^\/content\/((?:audio\/en|audio|radicals)\/)?([^/]+)$/.exec(url) ?? []
    let names: string[] = []
    try { names = readdirSync(join(root, 'content', sub ?? '')) } catch { /* not built */ }
    const ext = name?.match(/\.[^.]+$/)?.[0]?.toLowerCase() ?? ''
    if (!name || !MIME[ext] || !names.includes(name)) {
      res.statusCode = 404
      return res.end()
    }
    res.setHeader('Content-Type', MIME[ext])
    res.setHeader('Cache-Control', 'no-cache')
    createReadStream(join(root, 'content', sub ?? '', name)).on('error', () => res.destroy()).pipe(res)
  }
  const serveRangeAudio = (path: string, contentType: string, req: IncomingMessage, res: ServerResponse) => {
    const size = statSync(path).size
    const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range ?? '')
    const start = range ? Number(range[1]) : 0
    const end = range?.[2] ? Math.min(Number(range[2]), size - 1) : size - 1
    res.setHeader('Accept-Ranges', 'bytes')
    if (start > end) {
      res.statusCode = 416
      res.setHeader('Content-Range', `bytes */${size}`)
      return res.end()
    }
    res.setHeader('Content-Type', contentType)
    res.setHeader('Content-Length', end - start + 1)
    if (range) {
      res.statusCode = 206
      res.setHeader('Content-Range', `bytes ${start}-${end}/${size}`)
    }
    createReadStream(path, { start, end }).on('error', () => res.destroy()).pipe(res)
  }
  const real = (url: string, req: IncomingMessage, res: ServerResponse) => {
    const realRoot = join(root, 'real')
    if (url === '/real/index.json') {
      try {
        statSync(join(realRoot, 'index.json'))
        res.setHeader('Content-Type', 'application/json; charset=utf-8')
        res.setHeader('Cache-Control', 'no-cache')
        return createReadStream(join(realRoot, 'index.json')).on('error', () => res.destroy()).pipe(res)
      } catch {
        res.statusCode = 404
        return res.end()
      }
    }
    const tr = /^\/real\/transcripts\/([^/]+\.json)$/.exec(url)
    if (tr) {
      let names: string[] = []
      try { names = readdirSync(join(realRoot, 'transcripts')) } catch { /* not built */ }
      if (!names.includes(tr[1])) { res.statusCode = 404; return res.end() }
      res.setHeader('Content-Type', 'application/json; charset=utf-8')
      res.setHeader('Cache-Control', 'no-cache')
      return createReadStream(join(realRoot, 'transcripts', tr[1])).on('error', () => res.destroy()).pipe(res)
    }
    const au = /^\/real\/audio\/([^/]+\.(mp3|wav))$/.exec(url)
    if (au) {
      let names: string[] = []
      try { names = readdirSync(join(realRoot, 'audio')) } catch { /* not built */ }
      if (!names.includes(au[1])) { res.statusCode = 404; return res.end() }
      return serveRangeAudio(join(realRoot, 'audio', au[1]), au[2] === 'wav' ? 'audio/wav' : 'audio/mpeg', req, res)
    }
    res.statusCode = 404
    return res.end()
  }
  const handle = (req: IncomingMessage, res: ServerResponse) => {
    const url = decodeURIComponent((req.url ?? '').split('?')[0])
    if (url.startsWith('/content/')) return own(url, res)
    if (url.startsWith('/real/')) return real(url, req, res)
    let files: string[] = []
    try { files = readdirSync(folder).filter((f) => f.endsWith('.mp3')).sort() } catch { /* no tapes */ }
    const name = url.slice(1)
    if (name === 'index.json') {
      res.setHeader('Content-Type', 'application/json')
      return res.end(JSON.stringify(files))
    }
    // Only names from the listing are opened, never a path from the request.
    if (!files.includes(name)) {
      res.statusCode = 404
      return res.end()
    }
    serveRangeAudio(join(folder, name), 'audio/mpeg', req, res)
  }
  return {
    name: 'personal-audio',
    configureServer: (s) => void s.middlewares.use('/personal', handle),
    configurePreviewServer: (s) => void s.middlewares.use('/personal', handle),
  }
}

// Learning data lives in the browser per address, so both ports are fixed:
// 4173 is the real app, 5173 is for development and has separate data.
export default defineConfig({
  plugins: [react(), personal(), live(), tts()],
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    watch: { ignored: ['**/personal/**', '**/.tools/**'] },
    fs: { deny: ['.env', '.env.*', '*.pem', '*.key'] },
  },
  preview: { host: '127.0.0.1', port: 4173, strictPort: true },
})
