// The service worker that lets the site be installed and played offline.
// `vite.config.ts` writes it into the build as `sw.js`, with the build's files and a version made from their contents.
// Everything is fetched relative to the worker's scope, because the site lives under a path of its own.
const VERSION = '__VERSION__'
/** files kept at install: what the first picture needs, and Stockfish, so that a visit once is enough to play offline */
const KEPT = __KEPT__
/** every file of this build with the sum of its contents, to know which of those kept on first use are out of date */
const FILES = __FILES__
const OFFLINE = `staunton-offline-${VERSION}`
// files kept when first fetched, such as the other sets and the 15 MB runtime Maia needs:
// a cache of their own, so that a new version fetches again only those that changed
const LATER = 'staunton-later'
/** the header that holds the sum of a file kept on first use */
const SUM = 'x-staunton-sum'
const at = (path) => new URL(path, self.registration.scope).href
/** the sum of each file of this build, by its full address */
const sums = new Map(Object.entries(FILES).map(([path, sum]) => [at(path), sum]))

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
      for (const request of await later.keys()) {
        const sum = sums.get(request.url)
        // the bundler names its files by their contents, so one of those is current if it is still in the build
        const named = sum && new URL(request.url).pathname.includes('/assets/')
        const kept = named || (await later.match(request, { ignoreVary: true }))?.headers.get(SUM) === sum
        if (!sum || !kept) await later.delete(request)
      }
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
  // the page between two of the site's own comes without the headers below, for the browser to change process (`hop.html`)
  if (url.pathname.endsWith('/hop.html')) return
  event.respondWith(answer(request).then(isolated))
})

/**
 * The headers that isolate the site from other origins, which GitHub Pages cannot send: with them a page and its
 * workers may share memory between threads, and the go network runs on several of the processor's cores. They take
 * effect from the visit after this worker is installed, and a page without them plays on one core. The site loads
 * nothing from another origin (online play's sockets and peers are not affected), so nothing is refused for them.
 */
function isolated(response) {
  if (response.type === 'opaque' || response.type === 'opaqueredirect' || response.status === 0) return response
  const headers = new Headers(response.headers)
  headers.set('Cross-Origin-Opener-Policy', 'same-origin')
  headers.set('Cross-Origin-Embedder-Policy', 'require-corp')
  headers.set('Cross-Origin-Resource-Policy', 'same-origin')
  try {
    return new Response(response.body, { status: response.status, statusText: response.statusText, headers })
  } catch {
    return response // a status that may carry no body
  }
}

async function answer(request) {
  // the page is kept as `./`, and is the one this worker came with, so that it always matches the files kept with it
  const page = request.mode === 'navigate'
  // scripts and styles are asked for with an Origin header, and a server that varies by it would never find them kept
  const kept = (await caches.match(request, { cacheName: OFFLINE, ignoreSearch: page, ignoreVary: true })) ?? (await caches.match(request, { cacheName: LATER, ignoreVary: true }))
  if (kept) return kept
  const response = await fetch(request)
  const sum = sums.get(request.url)
  // only whole answers: a range of the file would be kept as if it were all of it
  if (response.status === 200 && sum) {
    const copy = response.clone()
    const headers = new Headers(copy.headers)
    headers.set(SUM, sum)
    copy.blob().then((body) => caches.open(LATER).then((cache) => cache.put(request, new Response(body, { status: 200, statusText: copy.statusText, headers }))))
      .catch(() => undefined) // fetched again next time
  }
  return response
}
