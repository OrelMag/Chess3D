/**
 * Runs KataGo's human-like network off the main thread: on the graphics card where the browser offers WebGPU, about
 * ten times faster, which is what lets a professional read ahead; otherwise on the processor in WebAssembly.
 *
 * Only one build of onnxruntime is ever loaded, as each reserves its own memory and phones have little: the WebGPU
 * build, twice the download, where there is a graphics card (it runs on the processor too, should the card fail or
 * answer wrongly), and the smaller WebAssembly build elsewhere.
 */
import type * as Ort from 'onnxruntime-web'
import { fetchModel } from './download'
import { encode, GLOBAL, GRID, META, SPATIAL, type Inputs } from './kata'
import { Go } from '../go'

export type KataRequest =
  | { type: 'load'; model: string; bytes: number; fresh: boolean }
  | ({ type: 'think'; id: number } & Inputs)
export type KataReply =
  | { type: 'progress'; fraction: number }
  /** where the network runs, and how long its first looks took */
  | { type: 'ready'; gpu: boolean; ms: number }
  /** the graphics card failed during play, and the network has moved to the processor */
  | { type: 'processor' }
  | { type: 'failed'; message: string }
  | { type: 'thought'; id: number; policy: Float32Array; value: Float32Array; lead: number; ownership: Float32Array; ms: number }
  | { type: 'error'; id: number; message: string }

const CACHE = 'staunton-kata'
const post = (m: KataReply) => postMessage(m)
let ort: typeof Ort
let session: Ort.InferenceSession | undefined
/** the network's file, kept for moving to the processor if the graphics card fails */
let model: ArrayBuffer | undefined
let onGpu = false
/** the move to the processor, once begun, which every look that failed with the graphics card waits for */
let moving: Promise<Ort.InferenceSession> | undefined
/** a graphics card slower than this a look is no better than the processor */
const SLOW = 600

const create = (buffer: ArrayBuffer, ep: 'wasm' | 'webgpu') =>
  ort.InferenceSession.create(buffer.slice(0), { graphOptimizationLevel: 'all', executionProviders: [ep] })
const feeds = (i: Inputs) => ({
  spatial: new ort.Tensor('float32', i.spatial, [1, SPATIAL, GRID, GRID]),
  global: new ort.Tensor('float32', i.global, [1, GLOBAL]),
  meta: new ort.Tensor('float32', i.meta, [1, META]),
})

/**
 * A position whose answer is known from WebAssembly: a graphics card's driver can be wrong without saying so, and
 * one that is is not used. Black E5 G7 D6, White C3 C7, seen by 9 dan, White to move.
 */
const REFERENCE = { moves: ['E5', 'C3', 'G7', 'C7', 'D6'], top: [97, 43], logits: [5.182, 4.935], value: 4.252, lead: 0.925 }
/** How long a look takes on `s`, after checking its answer; throws when the answer is wrong. */
async function trial(s: Ort.InferenceSession): Promise<number> {
  const go = new Go({ size: 9, scoring: 'area', komi: 7.5 })
  for (const m of REFERENCE.moves) go.play(m)
  await s.run(feeds(encode(go, '9d')))
  const began = performance.now()
  const r = await s.run(feeds(encode(go, '9d')))
  const ms = performance.now() - began
  const policy = r.policy.data as Float32Array
  const ok =
    REFERENCE.top.every((k, i) => Math.abs(policy[k] - REFERENCE.logits[i]) < 0.3) &&
    Math.abs((r.value.data as Float32Array)[0] - REFERENCE.value) < 0.3 &&
    Math.abs((r.lead.data as Float32Array)[0] - REFERENCE.lead) < 1
  if (!ok) throw new Error('its answers are wrong')
  return ms
}

/** Whether the browser has a real graphics card for WebGPU: one drawn in software is slower than WebAssembly. */
async function hasGraphics(): Promise<boolean> {
  type Adapter = { isFallbackAdapter?: boolean; info?: { isFallbackAdapter?: boolean } }
  const gpu = (navigator as unknown as { gpu?: { requestAdapter(): Promise<Adapter | null> } }).gpu
  const adapter = await gpu?.requestAdapter().catch(() => null)
  return !!adapter && !adapter.isFallbackAdapter && !adapter.info?.isFallbackAdapter
}

async function load(buffer: ArrayBuffer): Promise<{ gpu: boolean; ms: number }> {
  if (await hasGraphics()) {
    ort = await import('onnxruntime-web/webgpu')
    // GitHub Pages cannot send the headers that shared memory needs
    ort.env.wasm.numThreads = 1
    try {
      session = await create(buffer, 'webgpu')
      const ms = await trial(session)
      if (ms > SLOW) throw new Error(`it takes ${Math.round(ms)} ms a look`)
      return { gpu: true, ms }
    } catch (e) {
      console.warn(`The Go network runs on the processor, as the graphics card would not: ${e instanceof Error ? e.message : e}`)
      await session?.release().catch(() => undefined)
    }
  } else {
    ort = await import('onnxruntime-web/wasm')
    ort.env.wasm.numThreads = 1
  }
  session = await create(buffer, 'wasm')
  return { gpu: false, ms: await trial(session) }
}

self.onmessage = async ({ data }: MessageEvent<KataRequest>) => {
  if (data.type === 'load') {
    try {
      const buffer = await fetchModel(CACHE, data.model, data.bytes, data.fresh, (fraction) => post({ type: 'progress', fraction }))
      model = buffer
      const { gpu, ms } = await load(buffer)
      onGpu = gpu
      post({ type: 'ready', gpu, ms })
    } catch (e) {
      post({ type: 'failed', message: e instanceof Error ? e.message : String(e) })
    }
    return
  }
  try {
    if (!session) throw new Error('the Go network is not loaded')
    const began = performance.now()
    let r: Ort.InferenceSession.OnnxValueMapType
    try {
      r = await session.run(feeds(data))
    } catch (e) {
      // a graphics card can be lost during play, to a driver's reset or a sleep: the rest is played on the processor
      if (!model || !(onGpu || moving)) throw e
      if (!moving) {
        console.warn(`The Go network moves to the processor, as the graphics card failed: ${e instanceof Error ? e.message : e}`)
        onGpu = false
        const dead = session
        moving = dead.release().catch(() => undefined).then(() => create(model!, 'wasm'))
        post({ type: 'processor' })
      }
      session = await moving
      r = await session.run(feeds(data))
    }
    post({
      type: 'thought',
      id: data.id,
      policy: r.policy.data as Float32Array,
      value: r.value.data as Float32Array,
      lead: (r.lead.data as Float32Array)[0],
      ownership: r.ownership.data as Float32Array,
      ms: performance.now() - began,
    })
  } catch (e) {
    post({ type: 'error', id: data.id, message: e instanceof Error ? e.message : String(e) })
  }
}
