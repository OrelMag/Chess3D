// The service worker that lets the site be installed and played offline.
// `vite.config.ts` writes it into the build as `sw.js`, with the build's files and a version made from their contents.
// Everything is fetched relative to the worker's scope, because the site lives under a path of its own.
const VERSION = '__VERSION__'
/** files kept at install: everything but Maia, so a visit once is enough to play offline */
const KEPT = __KEPT__
/** every file of this build, to know which of those kept on first use are out of date */
const FILES = __FILES__
const OFFLINE = `staunton-offline-${VERSION}`
// files kept when first fetched, such as the 15 MB runtime Maia needs: a cache of their own, so that a new version does not fetch them again
const LATER = 'staunton-later'
const at = (path) => new URL(path, self.registration.scope).href

self.addEventListener('install', (event) => {
  // `no-cache` asks the server whether a file has changed, so an unchanged one costs a short answer, not a download
  event.waitUntil(caches.open(OFFLINE).then((cache) => cache.addAll(KEPT.map((path) => new Request(at(path), { cache: 'no-cache' })))))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      // the Maia cache belongs to its worker and is left alone
      for (const name of await caches.keys()) if (name.startsWith('staunton-offline-') && name !== OFFLINE) await caches.delete(name)
      const later = await caches.open(LATER)
      const current = new Set(FILES.map(at))
      for (const request of await later.keys()) if (!current.has(request.url)) await later.delete(request)
      // the page that installed the worker keeps what it fetches next
      await self.clients.claim()
    })(),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== location.origin) return
  // "Try again" goes past every copy kept, in case that is what is broken; and Maia's network is kept by her worker
  if (request.cache === 'reload' || url.pathname.endsWith('.onnx')) return
  event.respondWith(answer(request))
})

async function answer(request) {
  // the page is kept as `./`, and is the one this worker came with, so that it always matches the files kept with it
  const page = request.mode === 'navigate'
  // scripts and styles are asked for with an Origin header, and a server that varies by it would never find them kept
  const kept = (await caches.match(request, { cacheName: OFFLINE, ignoreSearch: page, ignoreVary: true })) ?? (await caches.match(request, { cacheName: LATER, ignoreVary: true }))
  if (kept) return kept
  const response = await fetch(request)
  if (response.ok && FILES.some((path) => at(path) === request.url)) {
    const copy = response.clone()
    caches.open(LATER).then((cache) => cache.put(request, copy))
  }
  return response
}
