/**
 * Runs KataGo's human-like network off the main thread: on the graphics card where the browser offers WebGPU, about
 * ten times faster, which is what lets a professional read ahead; otherwise on the processor in WebAssembly. The
 * WebGPU build of onnxruntime is twice the download, so only a browser that can use it fetches it.
 */
import type * as Ort from 'onnxruntime-web'
import { fetchModel } from './download'
import { GLOBAL, GRID, META, SPATIAL, type Inputs } from './kata'

export type KataRequest =
  | { type: 'load'; model: string; bytes: number; fresh: boolean }
  | ({ type: 'think'; id: number } & Inputs)
export type KataReply =
  | { type: 'progress'; fraction: number }
  | { type: 'ready'; gpu: boolean }
  /** the graphics card failed during play, and the network has moved to the processor */
  | { type: 'processor' }
  | { type: 'failed'; message: string }
  | { type: 'thought'; id: number; policy: Float32Array; value: Float32Array; lead: number; ownership: Float32Array }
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

async function onProcessor(buffer: ArrayBuffer): Promise<Ort.InferenceSession> {
  ort = await import('onnxruntime-web/wasm')
  // GitHub Pages cannot send the headers that shared memory needs
  ort.env.wasm.numThreads = 1
  return ort.InferenceSession.create(buffer.slice(0), { graphOptimizationLevel: 'all' })
}

/** A session on the graphics card, or undefined where there is none or it will not run the network. */
async function onGraphics(model: ArrayBuffer): Promise<Ort.InferenceSession | undefined> {
  type Adapter = { isFallbackAdapter?: boolean; info?: { isFallbackAdapter?: boolean } }
  const gpu = (navigator as unknown as { gpu?: { requestAdapter(): Promise<Adapter | null> } }).gpu
  const adapter = await gpu?.requestAdapter().catch(() => null)
  // a graphics card drawn in software, where there is no real one, is slower than WebAssembly
  if (!adapter || adapter.isFallbackAdapter || adapter.info?.isFallbackAdapter) return undefined
  try {
    const onnx = await import('onnxruntime-web/webgpu')
    // GitHub Pages cannot send the headers that shared memory needs
    onnx.env.wasm.numThreads = 1
    const s = await onnx.InferenceSession.create(model.slice(0), { graphOptimizationLevel: 'all', executionProviders: ['webgpu'] })
    ort = onnx
    return s
  } catch (e) {
    console.warn(`The Go network runs on the processor, as the graphics card would not: ${e instanceof Error ? e.message : e}`)
    return undefined
  }
}

self.onmessage = async ({ data }: MessageEvent<KataRequest>) => {
  if (data.type === 'load') {
    try {
      const buffer = await fetchModel(CACHE, data.model, data.bytes, data.fresh, (fraction) => post({ type: 'progress', fraction }))
      model = buffer
      session = await onGraphics(buffer)
      onGpu = !!session
      session ??= await onProcessor(buffer)
      post({ type: 'ready', gpu: onGpu })
    } catch (e) {
      post({ type: 'failed', message: e instanceof Error ? e.message : String(e) })
    }
    return
  }
  try {
    if (!session) throw new Error('the Go network is not loaded')
    const run = () =>
      session!.run({
        spatial: new ort.Tensor('float32', data.spatial, [1, SPATIAL, GRID, GRID]),
        global: new ort.Tensor('float32', data.global, [1, GLOBAL]),
        meta: new ort.Tensor('float32', data.meta, [1, META]),
      })
    let r: Ort.InferenceSession.OnnxValueMapType
    try {
      r = await run()
    } catch (e) {
      // a graphics card can be lost during play, to a driver's reset or a sleep: the rest is played on the processor
      if (!model || !(onGpu || moving)) throw e
      if (!moving) {
        console.warn(`The Go network moves to the processor, as the graphics card failed: ${e instanceof Error ? e.message : e}`)
        onGpu = false
        moving = onProcessor(model)
        post({ type: 'processor' })
      }
      session = await moving
      r = await run()
    }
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
