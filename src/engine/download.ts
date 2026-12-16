/** Downloads a network once and keeps it in the browser's cache, for the workers that run one. */

/** The model as this browser keeps it. The cache can be missing, full or damaged: then it counts as empty. */
async function stored(cache: string, url: string, expected: number): Promise<ArrayBuffer | null> {
  try {
    const hit = await (await caches.open(cache)).match(url)
    const buffer = await hit?.arrayBuffer()
    return buffer?.byteLength === expected ? buffer : null
  } catch {
    return null
  }
}
async function store(name: string, url: string, data: Uint8Array<ArrayBuffer>) {
  try {
    const cache = await caches.open(name)
    await cache.put(url, new Response(data))
    for (const key of await cache.keys()) if (key.url !== url) await cache.delete(key)
  } catch {
    // it will be downloaded again next time
  }
}

/** `fresh` goes past everything the browser has kept, in case that is what is broken. */
export async function fetchModel(
  cache: string,
  url: string,
  expected: number,
  fresh: boolean,
  progress: (fraction: number) => void,
): Promise<ArrayBuffer> {
  const kept = fresh ? null : await stored(cache, url, expected)
  if (kept) return kept
  const response = await fetch(url, fresh ? { cache: 'reload' } : undefined)
  if (!response.ok || !response.body) throw new Error(`model request failed (${response.status})`)
  const data = new Uint8Array(expected)
  const reader = response.body.getReader()
  let received = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    if (received + value.length > expected) throw new Error('model file has an unexpected size')
    data.set(value, received)
    received += value.length
    progress(received / expected)
  }
  if (received !== expected) throw new Error('model download was cut short')
  await store(cache, url, data)
  return data.buffer
}
