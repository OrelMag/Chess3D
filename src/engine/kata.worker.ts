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
import { boardIn, cut, encode, GLOBAL, META, SPATIAL, widen, type Inputs } from './kata'
import { Go } from '../go'
import { hasGraphics } from './graphics'

export type KataRequest =
  /** `gpu`: the page allows the graphics card on this device; `threads`: several of the processor's cores */
  /**
   * `count`: keep count of the bind groups not yet collected (`sitetest.ts`); `nudge`: looks between nudges of the
   * garbage collector, 0 for none
   */
  | { type: 'load'; model: string; bytes: number; fresh: boolean; gpu: boolean; threads: boolean; count?: boolean; nudge?: number }
  | ({ type: 'think'; id: number } & Inputs)
  /** lets go of the network and all it holds on the graphics card, before the worker is ended */
  | { type: 'release' }
export type KataReply =
  | { type: 'released' }
  | { type: 'progress'; fraction: number }
  /** downloaded, and starting: a step of it is done */
  | { type: 'starting' }
  /** where the network runs, on how many of the processor's cores, and how long its first looks took */
  | { type: 'ready'; gpu: boolean; ms: number; threads: number }
  /** the graphics card failed during play, and the network has moved to the processor */
  | { type: 'processor' }
  /** `downloaded` when the network had come down whole, so that a second try need not fetch it again */
  | { type: 'failed'; message: string; downloaded: boolean }
  | { type: 'thought'; id: number; policy: Float32Array; value: Float32Array; lead: number; ownership: Float32Array; ms: number; bindGroups?: number }
  | { type: 'error'; id: number; message: string }

const CACHE = 'staunton-kata'
const post = (m: KataReply) => postMessage(m)
let ort: typeof Ort
let session: Ort.InferenceSession | undefined
/**
 * Where the network's file is, to move to the processor should the graphics card fail: read again from the browser's
 * cache then, rather than kept here meanwhile, as 27 MB more beside the card's own copy would crowd a phone.
 */
let model: { url: string; bytes: number } | undefined
let onGpu = false
/** the move to the processor, once begun, which every look that failed with the graphics card waits for */
let moving: Promise<Ort.InferenceSession> | undefined
/**
 * onnxruntime's WebGPU build makes a new bind group for every step of the network, some 1260 a look here, and never
 * reuses one (microsoft/onnxruntime#33750). WebGPU cannot destroy a bind group: Safari keeps each one's memory until the
 * garbage collector takes it, which a worker that makes little garbage of its own seldom runs, and a page there was
 * ended with some 150,000 not yet collected. Asking for memory that is let go at once nudges the collector.
 */
let nudgeEvery = 0
let looked = 0
function nudge() {
  // only the card's looks make bind groups
  if (!nudgeEvery || !onGpu || ++looked % nudgeEvery) return
  // never written to, so the pages are not taken; the collector counts them all the same
  let junk: ArrayBuffer[] | null = []
  for (let i = 0; i < 8; i++) junk.push(new ArrayBuffer(4 << 20))
  junk = null
}
/** the bind groups made and not yet collected, when counted */
let uncollected: number | undefined
function countBindGroups() {
  if (uncollected !== undefined || typeof GPUDevice === 'undefined') return
  uncollected = 0
  const collected = new FinalizationRegistry(() => uncollected!--)
  const make = GPUDevice.prototype.createBindGroup
  GPUDevice.prototype.createBindGroup = function (this: GPUDevice, d: GPUBindGroupDescriptor) {
    const group = make.call(this, d)
    uncollected!++
    collected.register(group, 0)
    return group
  }
}
/** a graphics card slower than this a look is no better than the processor */
const SLOW = 600

const create = (buffer: ArrayBuffer, ep: 'wasm' | 'webgpu') =>
  // a view, not a copy: onnxruntime copies the network into its own memory, and phones have little to spare
  ort.InferenceSession.create(new Uint8Array(buffer), { graphOptimizationLevel: 'all', executionProviders: [ep] })
/** One look at the board's own corner of the grid (see `cut`), the answer put back on the whole grid. */
async function look(s: Ort.InferenceSession, i: Inputs) {
  const n = boardIn(i.spatial)
  const r = await s.run({
    spatial: new ort.Tensor('float32', cut(i.spatial, n), [1, SPATIAL, n, n]),
    global: new ort.Tensor('float32', i.global, [1, GLOBAL]),
    meta: new ort.Tensor('float32', i.meta, [1, META]),
  })
  const { policy, ownership } = widen(r.policy.data as Float32Array, r.ownership.data as Float32Array, n)
  return { policy, value: r.value.data as Float32Array, lead: (r.lead.data as Float32Array)[0], ownership }
}

/**
 * A position whose answer is known from WebAssembly: a graphics card's driver can be wrong without saying so, and
 * one that is is not used. Black E5 G7 D6, White C3 C7, seen by 9 dan, White to move.
 */
const REFERENCE = { moves: ['E5', 'C3', 'G7', 'C7', 'D6'], top: [97, 43], logits: [5.182, 4.935], value: 4.252, lead: 0.925 }
/**
 * How long a look takes on `s`. On the graphics card its answer is checked too, and a wrong one throws; the
 * processor is the last resort, and is trusted.
 */
async function trial(s: Ort.InferenceSession, check: boolean): Promise<number> {
  const go = new Go({ size: 9, scoring: 'area', komi: 7.5 })
  for (const m of REFERENCE.moves) go.play(m)
  await look(s, encode(go, '9d'))
  const began = performance.now()
  const r = await look(s, encode(go, '9d'))
  const ms = performance.now() - began
  const ok =
    REFERENCE.top.every((k, i) => Math.abs(r.policy[k] - REFERENCE.logits[i]) < 0.3) &&
    Math.abs(r.value[0] - REFERENCE.value) < 0.3 &&
    Math.abs(r.lead - REFERENCE.lead) < 1
  if (!ok && check) throw new Error('its answers are wrong')
  if (!ok) console.warn('The Go network answers a known position differently on the processor')
  return ms
}


/**
 * The processor's cores the network may use: several once the page is isolated from other origins, which the service
 * worker does from the second visit (`isolated` in `sw.js`), else one. Four cores make a 19×19 look three times
 * faster on a computer; a phone has two fast cores. More than four gain little and take memory from the page.
 */
const cores = (allowed: boolean) =>
  allowed && self.crossOriginIsolated ? Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 1) - 1)) : 1
/**
 * onnxruntime's threads are workers started from this one, and a browser may refuse them: WebKit, as tried, does not
 * let them pass through the service worker that isolates the site, and refuses their scripts. onnxruntime would then
 * wait for them for good; the error they raise is passed on instead, and the page starts the network on one core.
 */
function watchThreads() {
  const refused = () => post({ type: 'failed', message: 'its threads could not start', downloaded: true })
  // a worker refused says so only to the one that made it, and onnxruntime keeps that to itself
  const Native = self.Worker
  self.Worker = class extends Native {
    constructor(url: string | URL, options?: WorkerOptions) {
      super(url, options)
      this.addEventListener('error', refused)
    }
  }
  return () => {
    self.Worker = Native
  }
}

/** Each step of starting the network can take seconds on a phone: the page is told, so it does not think it stalled. */
const step = () => post({ type: 'starting' })

async function load(buffer: ArrayBuffer, allowed: boolean, threads: boolean): Promise<{ gpu: boolean; ms: number; threads: number }> {
  if (allowed && (await hasGraphics())) {
    ort = await import('onnxruntime-web/webgpu')
    // the card needs no threads, and on a phone every one takes memory the card wants; should the card fail, one core
    ort.env.wasm.numThreads = 1
    step()
    try {
      session = await create(buffer, 'webgpu')
      step()
      const ms = await trial(session, true)
      if (ms > SLOW) throw new Error(`it takes ${Math.round(ms)} ms a look`)
      return { gpu: true, ms, threads: 1 }
    } catch (e) {
      console.warn(`The Go network runs on the processor, as the graphics card would not: ${e instanceof Error ? e.message : e}`)
      await session?.release().catch(() => undefined)
    }
  } else {
    ort = await import('onnxruntime-web/wasm')
    ort.env.wasm.numThreads = cores(threads)
  }
  const many = (ort.env.wasm.numThreads ?? 1) > 1
  const unwatch = many ? watchThreads() : () => {}
  try {
    step()
    session = await create(buffer, 'wasm')
    step()
    return { gpu: false, ms: await trial(session, false), threads: ort.env.wasm.numThreads ?? 1 }
  } finally {
    unwatch()
  }
}

self.onmessage = async ({ data }: MessageEvent<KataRequest>) => {
  if (data.type === 'release') {
    // a worker ended frees its card's memory only when Safari gets round to it, and a new one started meanwhile needs
    // as much again: the network's buffers are freed here first, before the page ends the worker
    await session?.release().catch(() => undefined)
    session = undefined
    post({ type: 'released' })
    return
  }
  if (data.type === 'load') {
    nudgeEvery = data.nudge ?? 0
    if (data.count) countBindGroups()
    let downloaded = false
    try {
      const buffer = await fetchModel(CACHE, data.model, data.bytes, data.fresh, (fraction) => post({ type: 'progress', fraction }))
      downloaded = true
      step()
      const { gpu, ms, threads } = await load(buffer, data.gpu, data.threads)
      onGpu = gpu
      model = gpu ? { url: data.model, bytes: data.bytes } : undefined
      post({ type: 'ready', gpu, ms, threads })
    } catch (e) {
      post({ type: 'failed', message: e instanceof Error ? e.message : String(e), downloaded })
      model = undefined
    }
    return
  }
  try {
    if (!session) throw new Error('the Go network is not loaded')
    const began = performance.now()
    let r: Awaited<ReturnType<typeof look>>
    try {
      r = await look(session, data)
    } catch (e) {
      // a graphics card can be lost during play, to a driver's reset or a sleep: the rest is played on the processor
      if (!model || !(onGpu || moving)) throw e
      if (!moving) {
        console.warn(`The Go network moves to the processor, as the graphics card failed: ${e instanceof Error ? e.message : e}`)
        onGpu = false
        const dead = session
        const { url, bytes } = model
        moving = dead
          .release()
          .catch(() => undefined)
          .then(() => fetchModel(CACHE, url, bytes, false, () => {}))
          .then((buffer) => create(buffer, 'wasm'))
        post({ type: 'processor' })
      }
      session = await moving
      r = await look(session, data)
    }
    post({
      type: 'thought',
      id: data.id,
      ...r,
      ms: performance.now() - began,
      bindGroups: uncollected,
    })
    // after the answer is on its way, so that the page reads it meanwhile
    nudge()
  } catch (e) {
    post({ type: 'error', id: data.id, message: e instanceof Error ? e.message : String(e) })
  }
}
