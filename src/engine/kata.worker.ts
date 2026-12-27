/**
 * Runs one of KataGo's networks off the main thread: on the graphics card where the browser offers WebGPU, about
 * ten times faster, which is what lets a professional read ahead; otherwise on the processor in WebAssembly.
 *
 * Only one build of onnxruntime is ever loaded, as each reserves its own memory and phones have little: the WebGPU
 * build, twice the download, where there is a graphics card (it runs on the processor too, should the card fail or
 * answer wrongly), and the smaller WebAssembly build elsewhere.
 */
import type * as Ort from 'onnxruntime-web'
import { fetchModel } from './download'
import { PEOPLE, STRONGEST } from './networks'
import { boardIn, cut, encode, GLOBAL, GRID, META, offBoard, PASS, SPATIAL, widen, type Inputs } from './kata'
import { unflatten } from './unflatten'
import { Go } from '../go'
import { hasGraphics } from './graphics'
import { churn, READY, SLOT, watchCollector } from '../flight'

export type KataRequest =
  /** `gpu`: the page allows the graphics card on this device; `threads`: several of the processor's cores */
  /**
   * `count`: keep count of the bind groups not yet collected (`sitetest.ts`); `nudge`: looks between nudges of the
   * garbage collector, 0 for none; `capture`: on the card, capture the network's steps once and replay them;
   * `collect`: nudge the collector once the network is started, for the copies of its file left behind;
   * `jspi`: on the card, onnxruntime's build that WebAssembly itself suspends (JSPI), smaller than the usual one, whose
   * code is rewritten for it (asyncify);
   * `box`: the memory of the test's recorder (`blackbox.ts`), where the worker says how far it is
   */
  | { type: 'load'; model: string; bytes: number; cache: string; fresh: boolean; gpu: boolean; threads: boolean; count?: boolean; nudge?: number; capture?: boolean; collect?: boolean; jspi?: boolean; patient?: boolean; box?: { buffer: SharedArrayBuffer; base: number } }
  | ({ type: 'think'; id: number } & Inputs)
  /** lets go of the network and all it holds on the graphics card, before the worker is ended */
  | { type: 'release' }
  /** for the site's test: the worker's collector made to run thoroughly, now */
  | { type: 'churn' }
export type KataReply =
  | { type: 'released' }
  /** the browser took the graphics card away, with its reason */
  | { type: 'lost'; reason: string }
  | { type: 'progress'; fraction: number }
  /** downloaded, and starting: a step of it is done */
  | { type: 'starting' }
  /** where the network runs, on how many of the processor's cores, how long its first looks took, and whether captured */
  | { type: 'ready'; gpu: boolean; ms: number; threads: number; captured: boolean; refused?: string }
  /** the graphics card failed during play, and the network has moved to the processor */
  | { type: 'processor' }
  /** `downloaded` when the network had come down whole, so that a second try need not fetch it again */
  | { type: 'failed'; message: string; downloaded: boolean }
  | { type: 'thought'; id: number; policy: Float32Array; value: Float32Array; lead: number; ownership: Float32Array; ms: number; counts?: Counts }
  | { type: 'error'; id: number; message: string }

const post = (m: KataReply) => postMessage(m)

/** The test's recorder: written here directly, as a message would wait for the page's thread, which may be what stopped. */
let box: Int32Array | undefined
let boxBase = 0
const mark = (slot: number, value?: number) => {
  if (box) Atomics.store(box, slot, value ?? Date.now() - boxBase + 1)
}
const more = (slot: number) => {
  if (box) Atomics.add(box, slot, 1)
}
let ort: typeof Ort
let session: Ort.InferenceSession | undefined
/**
 * Where the network's file is, to move to the processor should the graphics card fail: read again from the browser's
 * cache then, rather than kept here meanwhile, as 27 MB more beside the card's own copy would crowd a phone.
 */
let model: { url: string; bytes: number; cache: string } | undefined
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
  // only the card's looks make bind groups, and none once its steps are captured
  if (!nudgeEvery || !onGpu || captured || ++looked % nudgeEvery) return
  shake(8)
}
/** asks for `n` × 4 MB and lets it go, never written to, so the pages are not taken; the collector counts them all the same */
function shake(n: number) {
  let junk: ArrayBuffer[] | null = []
  for (let i = 0; i < n; i++) junk.push(new ArrayBuffer(4 << 20))
  junk = null
}
/**
 * What the worker holds, counted for the site's test (`count`): the bind groups made and not yet collected, the
 * buffers on the card neither destroyed nor collected and their size, and onnxruntime's memory, which never shrinks.
 */
export type Counts = { bindGroups: number; buffers: number; bufferMB: number; wasmMB: number }
let counts: Counts | undefined
/** the memories of onnxruntime's WebAssembly, made in it or given to it */
const memories: WeakRef<WebAssembly.Memory>[] = []
function count() {
  if (counts || typeof GPUDevice === 'undefined') return
  const c: Counts = (counts = { bindGroups: 0, buffers: 0, bufferMB: 0, wasmMB: 0 })
  const groups = new FinalizationRegistry(() => c.bindGroups--)
  const makeGroup = GPUDevice.prototype.createBindGroup
  GPUDevice.prototype.createBindGroup = function (this: GPUDevice, d: GPUBindGroupDescriptor) {
    const group = makeGroup.call(this, d)
    c.bindGroups++
    groups.register(group, 0)
    return group
  }
  // a buffer is gone once destroyed or collected, whichever comes first
  const gone = (size: number, done: { yes: boolean }) => {
    if (done.yes) return
    done.yes = true
    c.buffers--
    c.bufferMB -= size / 2 ** 20
  }
  const buffers = new FinalizationRegistry<{ size: number; done: { yes: boolean } }>(({ size, done }) => gone(size, done))
  const makeBuffer = GPUDevice.prototype.createBuffer
  GPUDevice.prototype.createBuffer = function (this: GPUDevice, d: GPUBufferDescriptor) {
    const buffer = makeBuffer.call(this, d)
    const done = { yes: false }
    c.buffers++
    c.bufferMB += d.size / 2 ** 20
    buffers.register(buffer, { size: d.size, done })
    const destroy = buffer.destroy
    buffer.destroy = function (this: GPUBuffer) {
      gone(d.size, done)
      return destroy.call(this)
    }
    return buffer
  }
  const Memory = WebAssembly.Memory
  WebAssembly.Memory = class extends Memory {
    constructor(d: WebAssembly.MemoryDescriptor) {
      super(d)
      memories.push(new WeakRef(this))
    }
  } as typeof WebAssembly.Memory
  const keep = (instance: WebAssembly.Instance) => {
    for (const e of Object.values(instance.exports)) if (e instanceof Memory) memories.push(new WeakRef(e))
  }
  const instantiate = WebAssembly.instantiate
  WebAssembly.instantiate = (async (source: BufferSource | WebAssembly.Module, imports?: WebAssembly.Imports) => {
    const made = await instantiate(source as BufferSource, imports)
    keep('instance' in made ? made.instance : (made as WebAssembly.Instance))
    return made
  }) as typeof WebAssembly.instantiate
  const streaming = WebAssembly.instantiateStreaming
  if (streaming)
    WebAssembly.instantiateStreaming = async (source, imports) => {
      const made = await streaming(source, imports)
      keep(made.instance)
      return made
    }
}
function counted(): Counts | undefined {
  if (!counts) return undefined
  const seen = new Set<WebAssembly.Memory>()
  for (const r of memories) {
    const m = r.deref()
    if (m) seen.add(m)
  }
  const wasmMB = [...seen].reduce((n, m) => n + m.buffer.byteLength, 0) / 2 ** 20
  return { ...counts, wasmMB }
}
/** a graphics card slower than this a look is no better than the processor; a lab's borrowed Mac may be */
const SLOW = 600
/** why the card was not used, for the site's test */
let refused: string | undefined
let patient = false

const create = (buffer: ArrayBuffer, ep: 'wasm' | 'webgpu', capture = false) =>
  capture
    ? ort.InferenceSession.create(unflatten(new Uint8Array(buffer)), {
        graphOptimizationLevel: 'all',
        executionProviders: [{ name: 'webgpu' }],
        enableGraphCapture: true,
      })
    : // a view, not a copy: onnxruntime copies the network into its own memory, and phones have little to spare
      ort.InferenceSession.create(new Uint8Array(buffer), { graphOptimizationLevel: 'all', executionProviders: [ep] })

/**
 * Graph capture: onnxruntime records the card's steps at the first look and replays them at every later one, so that
 * no bind group, nor anything else, is made again (the 1260 a look that Safari is slow to collect, see `nudge`). It
 * asks for the same shapes at every look, so the whole grid is shown, the board in its corner (a small board costs as
 * much as a 19×19 one), and for the inputs on the card: they are written into buffers kept here, and the answers
 * copied out of the card into one buffer read back, both made once.
 */
type Captured = {
  session: Ort.InferenceSession
  device: GPUDevice
  inputs: { spatial: GPUBuffer; global: GPUBuffer; meta: GPUBuffer }
  feeds: Record<string, Ort.Tensor>
  answers: GPUBuffer
}
/** the answers, in the order they are read back, each with its length */
const ANSWERS = [['policy', PASS + 1], ['value', 3], ['lead', 1], ['ownership', GRID * GRID]] as const
let captured: Captured | undefined
/** WebGPU's `GPUBufferUsage` and `GPUMapMode.READ`, which this worker's types do not know */
const STORAGE = 0x80
const COPY_SRC = 0x04
const COPY_DST = 0x08
const MAP_READ = 0x01
const READ = 0x01
async function hold(session: Ort.InferenceSession): Promise<Captured> {
  const device = await ort.env.webgpu.device
  const usage = STORAGE | COPY_SRC | COPY_DST
  const shapes = { spatial: [1, SPATIAL, GRID, GRID], global: [1, GLOBAL], meta: [1, META] }
  const buffer = (shape: number[]) => device.createBuffer({ size: shape.reduce((a, b) => a * b, 4), usage })
  const inputs = { spatial: buffer(shapes.spatial), global: buffer(shapes.global), meta: buffer(shapes.meta) }
  const feeds = Object.fromEntries(
    (['spatial', 'global', 'meta'] as const).map((k) => [k, ort.Tensor.fromGpuBuffer(inputs[k], { dataType: 'float32', dims: shapes[k] })]),
  )
  const length = ANSWERS.reduce((n, [, l]) => n + l, 0)
  const answers = device.createBuffer({ size: length * 4, usage: MAP_READ | COPY_DST })
  return { session, device, inputs, feeds, answers }
}
function letGo(c: Captured | undefined) {
  if (!c) return
  for (const b of [c.inputs.spatial, c.inputs.global, c.inputs.meta, c.answers]) b.destroy()
}
async function lookCaptured(c: Captured, i: Inputs) {
  c.device.queue.writeBuffer(c.inputs.spatial, 0, i.spatial)
  c.device.queue.writeBuffer(c.inputs.global, 0, i.global)
  c.device.queue.writeBuffer(c.inputs.meta, 0, i.meta)
  const r = await c.session.run(c.feeds)
  try {
    const encoder = c.device.createCommandEncoder()
    let at = 0
    for (const [name, length] of ANSWERS) {
      encoder.copyBufferToBuffer(r[name].gpuBuffer, 0, c.answers, at * 4, length * 4)
      at += length
    }
    c.device.queue.submit([encoder.finish()])
    await c.answers.mapAsync(READ)
    const all = new Float32Array(c.answers.getMappedRange().slice(0))
    c.answers.unmap()
    const policy = all.slice(0, PASS + 1)
    const ownership = all.slice(PASS + 5)
    offBoard(policy, ownership, boardIn(i.spatial))
    return { policy, value: all.slice(PASS + 1, PASS + 4), lead: all[PASS + 4], ownership }
  } finally {
    // the buffers stay the session's; onnxruntime's hold on them is let go
    for (const t of Object.values(r)) t.dispose()
  }
}

/** One look at the board's own corner of the grid (see `cut`), the answer put back on the whole grid. */
async function look(s: Ort.InferenceSession, i: Inputs) {
  if (captured?.session === s) return lookCaptured(captured, i)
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
const ASKED = ['E5', 'C3', 'G7', 'C7', 'D6']
/** what each network says of it, by the cache it is kept in */
const REFERENCES: Record<string, { top: number[]; logits: number[]; value: number; lead: number }> = {
  [PEOPLE.cache]: { top: [97, 43], logits: [5.182, 4.935], value: 4.252, lead: 0.925 },
  [STRONGEST.cache]: { top: [43, 97], logits: [6.169, 6.016], value: 5.411, lead: 2.12 },
}
let reference = REFERENCES[PEOPLE.cache]
/**
 * How long a look takes on `s`. On the graphics card its answer is checked too, and a wrong one throws; the
 * processor is the last resort, and is trusted.
 */
async function trial(s: Ort.InferenceSession, check: boolean): Promise<number> {
  const go = new Go({ size: 9, scoring: 'area', komi: 7.5 })
  for (const m of ASKED) go.play(m)
  await look(s, encode(go, '9d'))
  const began = performance.now()
  const r = await look(s, encode(go, '9d'))
  const ms = performance.now() - began
  const ok =
    reference.top.every((k, i) => Math.abs(r.policy[k] - reference.logits[i]) < 0.3) &&
    Math.abs(r.value[0] - reference.value) < 0.3 &&
    Math.abs(r.lead - reference.lead) < 1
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
const step = () => {
  more(SLOT.net)
  post({ type: 'starting' })
}

/**
 * Tells the page when the browser takes the card away. onnxruntime gives the device or a promise of it, whatever its
 * types say, and a note for the test must never cost the player the card, so nothing here may throw.
 */
async function tellLost() {
  try {
    const l = (await (await ort.env.webgpu.device).lost) as { reason?: string; message?: string }
    mark(SLOT.gpuLost)
    post({ type: 'lost', reason: l.message || l.reason || 'no reason' })
  } catch {
    // the test goes without the note
  }
}

async function load(
  buffer: ArrayBuffer,
  allowed: boolean,
  threads: boolean,
  capture: boolean,
  jspi: boolean,
): Promise<{ gpu: boolean; ms: number; threads: number; captured: boolean }> {
  if (allowed && (await hasGraphics())) {
    ort = await (jspi ? import('onnxruntime-web/jspi') : import('onnxruntime-web/webgpu'))
    // the card needs no threads, and on a phone every one takes memory the card wants; should the card fail, one core
    ort.env.wasm.numThreads = 1
    // captured if asked, and should that fail, not
    for (const capturing of capture ? [true, false] : [false]) {
      step()
      try {
        session = await create(buffer, 'webgpu', capturing)
        if (capturing) captured = await hold(session)
        step()
        const ms = await trial(session, true)
        void tellLost()
        if (ms > (patient ? 60_000 : SLOW)) throw new Error(`it takes ${Math.round(ms)} ms a look`)
        return { gpu: true, ms, threads: 1, captured: capturing }
      } catch (e) {
        const why = e instanceof Error ? e.message : e
        refused = String(why)
        console.warn(capturing ? `The Go network's steps are not captured on the graphics card: ${why}` : `The Go network runs on the processor, as the graphics card would not: ${why}`)
        await session?.release().catch(() => undefined)
        letGo(captured)
        captured = undefined
      }
    }
  } else {
    if (allowed) refused = 'no graphics card for WebGPU'
    ort = await import('onnxruntime-web/wasm')
    ort.env.wasm.numThreads = cores(threads)
  }
  const many = (ort.env.wasm.numThreads ?? 1) > 1
  const unwatch = many ? watchThreads() : () => {}
  try {
    step()
    session = await create(buffer, 'wasm')
    step()
    return { gpu: false, ms: await trial(session, false), threads: ort.env.wasm.numThreads ?? 1, captured: false }
  } finally {
    unwatch()
  }
}

self.onmessage = async ({ data }: MessageEvent<KataRequest>) => {
  if (data.type === 'churn') return void churn()
  if (data.type === 'release') {
    // a worker ended frees its card's memory only when Safari gets round to it, and a new one started meanwhile needs
    // as much again: the network's buffers are freed here first, before the page ends the worker
    await session?.release().catch(() => undefined)
    session = undefined
    letGo(captured)
    captured = undefined
    post({ type: 'released' })
    return
  }
  if (data.type === 'load') {
    nudgeEvery = data.nudge ?? 0
    patient = !!data.patient
    reference = REFERENCES[data.cache] ?? reference
    if (data.count) count()
    if (data.box) {
      box = new Int32Array(data.box.buffer)
      boxBase = data.box.base
      watchCollector(() => {
        mark(SLOT.workerGc)
        more(SLOT.workerGcs)
      })
    }
    let downloaded = false
    try {
      const buffer = await fetchModel(data.cache, data.model, data.bytes, data.fresh, (fraction) => post({ type: 'progress', fraction }))
      downloaded = true
      step()
      const { gpu, ms, threads, captured: replayed } = await load(buffer, data.gpu, data.threads, !!data.capture, !!data.jspi)
      onGpu = gpu
      model = gpu ? { url: data.model, bytes: data.bytes, cache: data.cache } : undefined
      mark(SLOT.net, READY)
      post({ type: 'ready', gpu, ms, threads, captured: replayed, refused })
      // the network's file, and its copy rewritten for capture, are left behind, 27 MB each, and a worker that makes
      // little garbage of its own keeps them for half a minute
      if (data.collect) shake(16)
    } catch (e) {
      post({ type: 'failed', message: e instanceof Error ? e.message : String(e), downloaded })
      model = undefined
    }
    return
  }
  try {
    if (!session) throw new Error('the Go network is not loaded')
    const began = performance.now()
    more(SLOT.begun)
    mark(SLOT.begunAt)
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
        letGo(captured)
        captured = undefined
        const { url, bytes, cache } = model
        moving = dead
          .release()
          .catch(() => undefined)
          .then(() => fetchModel(cache, url, bytes, false, () => {}))
          .then((buffer) => create(buffer, 'wasm'))
        post({ type: 'processor' })
      }
      session = await moving
      r = await look(session, data)
    }
    more(SLOT.done)
    mark(SLOT.doneAt)
    post({
      type: 'thought',
      id: data.id,
      ...r,
      ms: performance.now() - began,
      counts: counted(),
    })
    // after the answer is on its way, so that the page reads it meanwhile
    nudge()
  } catch (e) {
    post({ type: 'error', id: data.id, message: e instanceof Error ? e.message : String(e) })
  }
}
