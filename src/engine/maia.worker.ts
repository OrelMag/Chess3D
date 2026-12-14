/** Runs Maia-3 off the main thread on the WebAssembly backend. */
import * as ort from 'onnxruntime-web/wasm'
import { encodeBoard, legalPolicy, outcome, type Candidate } from './encoding'

export type MaiaRequest =
  | { type: 'load'; model: string; bytes: number }
  | { type: 'predict'; id: number; fen: string; elo: number; opponentElo: number }
export type MaiaReply =
  | { type: 'progress'; fraction: number }
  | { type: 'ready' }
  | { type: 'failed'; message: string }
  | { type: 'prediction'; id: number; policy: Candidate[]; value: [number, number, number] }
  | { type: 'error'; id: number; message: string }

const CACHE = 'staunton-maia'
const post = (m: MaiaReply) => postMessage(m)
let session: ort.InferenceSession | undefined
// GitHub Pages cannot send the headers that shared memory needs
ort.env.wasm.numThreads = 1

async function fetchModel(url: string, expected: number): Promise<ArrayBuffer> {
  // The Cache API is missing in some private windows: the game still works without it.
  const cache = await caches.open(CACHE).catch(() => undefined)
  const hit = await cache?.match(url)
  if (hit) {
    const buffer = await hit.arrayBuffer()
    if (buffer.byteLength === expected) return buffer
    await cache?.delete(url)
  }
  const response = await fetch(url)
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
    post({ type: 'progress', fraction: received / expected })
  }
  if (received !== expected) throw new Error('model download was cut short')
  await cache?.put(url, new Response(data)).catch(() => undefined)
  for (const key of (await cache?.keys()) ?? []) if (key.url !== url) await cache?.delete(key)
  return data.buffer
}

self.onmessage = async ({ data }: MessageEvent<MaiaRequest>) => {
  if (data.type === 'load') {
    try {
      const buffer = await fetchModel(data.model, data.bytes)
      session = await ort.InferenceSession.create(buffer, { graphOptimizationLevel: 'basic' })
      post({ type: 'ready' })
    } catch (e) {
      post({ type: 'failed', message: e instanceof Error ? e.message : String(e) })
    }
    return
  }
  try {
    if (!session) throw new Error('Maia is not loaded')
    const r = await session.run({
      tokens: new ort.Tensor('float32', encodeBoard(data.fen), [1, 64, 12]),
      elo_self: new ort.Tensor('float32', Float32Array.of(data.elo), [1]),
      elo_oppo: new ort.Tensor('float32', Float32Array.of(data.opponentElo), [1]),
    })
    post({
      type: 'prediction',
      id: data.id,
      policy: legalPolicy(r.logits_move.data as Float32Array, data.fen),
      value: outcome(r.logits_value.data as Float32Array),
    })
  } catch (e) {
    post({ type: 'error', id: data.id, message: e instanceof Error ? e.message : String(e) })
  }
}
