/** Runs KataGo's human-like network off the main thread on the WebAssembly backend. */
import * as ort from 'onnxruntime-web/wasm'
import { fetchModel } from './download'
import { GLOBAL, GRID, META, SPATIAL, type Inputs } from './kata'

export type KataRequest =
  | { type: 'load'; model: string; bytes: number; fresh: boolean }
  | ({ type: 'think'; id: number } & Inputs)
export type KataReply =
  | { type: 'progress'; fraction: number }
  | { type: 'ready' }
  | { type: 'failed'; message: string }
  | { type: 'thought'; id: number; policy: Float32Array; value: Float32Array; lead: number; ownership: Float32Array }
  | { type: 'error'; id: number; message: string }

const CACHE = 'staunton-kata'
const post = (m: KataReply) => postMessage(m)
let session: ort.InferenceSession | undefined
// GitHub Pages cannot send the headers that shared memory needs
ort.env.wasm.numThreads = 1

self.onmessage = async ({ data }: MessageEvent<KataRequest>) => {
  if (data.type === 'load') {
    try {
      const buffer = await fetchModel(CACHE, data.model, data.bytes, data.fresh, (fraction) => post({ type: 'progress', fraction }))
      session = await ort.InferenceSession.create(buffer, { graphOptimizationLevel: 'all' })
      post({ type: 'ready' })
    } catch (e) {
      post({ type: 'failed', message: e instanceof Error ? e.message : String(e) })
    }
    return
  }
  try {
    if (!session) throw new Error('the Go network is not loaded')
    const r = await session.run({
      spatial: new ort.Tensor('float32', data.spatial, [1, SPATIAL, GRID, GRID]),
      global: new ort.Tensor('float32', data.global, [1, GLOBAL]),
      meta: new ort.Tensor('float32', data.meta, [1, META]),
    })
    post({
      type: 'thought',
      id: data.id,
      policy: r.policy.data as Float32Array,
      value: r.value.data as Float32Array,
      lead: (r.lead.data as Float32Array)[0],
      ownership: r.ownership.data as Float32Array,
    })
  } catch (e) {
    post({ type: 'error', id: data.id, message: e instanceof Error ? e.message : String(e) })
  }
}
