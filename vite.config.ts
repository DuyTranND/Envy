import { createReadStream, readdirSync, statSync } from 'node:fs'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { join } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

/** Serves the learner's own files from `personal/` at /personal: the tapes, and
 *  under /personal/content the levels built from their decks. The folder stays
 *  out of `public/`, so a build never contains files that may not be shared. */
function personal(): Plugin {
  const root = join(import.meta.dirname, 'personal')
  const folder = join(root, 'fsi')
  // Only names from a listing are opened, never a path from the request.
  const own = (url: string, res: ServerResponse) => {
    const [, sub, name] = /^\/content\/(audio\/)?([^/]+)$/.exec(url) ?? []
    let names: string[] = []
    try { names = readdirSync(join(root, 'content', sub ?? '')) } catch { /* not built */ }
    if (!name || !/\.(json|mp3)$/.test(name) || !names.includes(name)) {
      res.statusCode = 404
      return res.end()
    }
    res.setHeader('Content-Type', name.endsWith('.json') ? 'application/json' : 'audio/mpeg')
    res.setHeader('Cache-Control', 'no-cache')
    createReadStream(join(root, 'content', sub ?? '', name)).on('error', () => res.destroy()).pipe(res)
  }
  const handle = (req: IncomingMessage, res: ServerResponse) => {
    const url = decodeURIComponent((req.url ?? '').split('?')[0])
    if (url.startsWith('/content/')) return own(url, res)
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
    const path = join(folder, name)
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
    res.setHeader('Content-Type', 'audio/mpeg')
    res.setHeader('Content-Length', end - start + 1)
    if (range) {
      res.statusCode = 206
      res.setHeader('Content-Range', `bytes ${start}-${end}/${size}`)
    }
    createReadStream(path, { start, end }).on('error', () => res.destroy()).pipe(res)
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
  plugins: [react(), personal()],
  server: { host: '127.0.0.1', port: 5173, strictPort: true, watch: { ignored: ['**/personal/**', '**/.tools/**'] } },
  preview: { host: '127.0.0.1', port: 4173, strictPort: true },
})
