// Offline support. Hashed files never change, so the cache wins for them;
// everything else is refreshed from the network whenever there is one.
const CACHE = 'twotongues-9'

self.addEventListener('install', (e) => {
  self.skipWaiting()
  e.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE)
      // The first page load happens before this worker is in charge, so read the
      // names of the current script and style files from the page itself.
      const page = await (await fetch('/', { cache: 'no-store' })).text()
      const assets = page.match(/\/assets\/[\w.-]+\.(?:js|css)/g) ?? []
      await cache.addAll(['/', '/content/hsk1.json', '/content/hsk2.json', '/content/hsk3.json', '/content/strokes.json', '/content/dialogues.json', '/content/english.json', '/content/vocab.json', '/icon.svg', '/manifest.webmanifest', ...assets])
    })(),
  )
})
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  )
})
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url)
  // The learner's tapes are large and only exist next to the local server. Their
  // own word lists are kept, so levels 4-6 also open offline.
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/') || /^\/personal\/(?!content\/)/.test(url.pathname)) return
  const key = e.request.mode === 'navigate' ? '/' : e.request
  e.respondWith(
    (async () => {
      const cache = await caches.open(CACHE)
      // Servers may send `Vary: Origin`, which would hide the copies saved at install.
      const hit = await cache.match(key, { ignoreVary: true })
      if (hit && /^\/(assets|(personal\/)?content\/audio)\//.test(url.pathname)) return hit
      try {
        const res = await fetch(e.request)
        if (res.ok) cache.put(key, res.clone())
        return res
      } catch (err) {
        if (hit) return hit
        throw err
      }
    })(),
  )
})
