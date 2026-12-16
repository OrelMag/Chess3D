/** Runs Maia-3 off the main thread on the WebAssembly backend. */
import * as ort from 'onnxruntime-web/wasm'
import { fetchModel } from './download'
import { encodeBoard, legalPolicy, outcome, type Candidate } from './encoding'

export type MaiaRequest =
  | { type: 'load'; model: string; bytes: number; fresh: boolean }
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

self.onmessage = async ({ data }: MessageEvent<MaiaRequest>) => {
  if (data.type === 'load') {
    try {
      const buffer = await fetchModel(CACHE, data.model, data.bytes, data.fresh, (fraction) => post({ type: 'progress', fraction }))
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
