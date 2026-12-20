import type { Go } from '../go'
import { encode, read, type Reading } from './kata'
import type { KataReply, KataRequest } from './kata.worker'
import { appleMobile, graphicsDone, graphicsLeft, graphicsLooked, graphicsStarting, useGraphics } from './graphics'

// named anew when the network changes, so that a browser does not keep the old one from its cache
const MODEL = 'kata/human-sized.onnx'
const MODEL_BYTES = 27_342_539

/** A try that brings no news for this long is given up. Starting the network is silent, so be generous. */
const SILENCE = 60_000
/** looks on an iPhone's card after which the worker is started afresh (`freshen`) */
const FRESHEN = 150
/** `one` where onnxruntime's threads would not start, so that the network starts on one core at once */
const CORES = 'staunton.kataCores'
const remembered = (key: string) => {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}
const remember = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value)
  } catch {
    // tried again next time
  }
}

const UNANSWERED = 'the network stopped answering'

/** Main-thread handle on the worker that runs KataGo's human-like network. Loading starts on first use. */
export class GoPlayer {
  progress = 0
  state: 'idle' | 'loading' | 'ready' | 'failed' = 'idle'
  /** why the last try failed */
  reason = ''
  /** whether the network runs on the graphics card, ten times as fast as on the processor */
  gpu = false
  /** how long a look takes on this device, in milliseconds, as the page waits for it: a running average per board size */
  private times = new Map<number, number>([[19, 500]])
  /**
   * How long a look at a board of `size` lines takes here. The network is shown only the board (`cut` in `kata.ts`): on
   * the processor a 19×19 look costs some four 9×9 ones, while a graphics card does either in about the same time.
   */
  lookAt(size: number) {
    const known = this.times.get(size)
    if (known) return known
    const [other, ms] = [...this.times][0]
    return this.gpu ? ms : (ms * size * size) / (other * other)
  }
  onchange: () => void = () => {}
  private worker?: Worker
  private loading?: Promise<void>
  private waiting = new Map<number, { resolve: (r: KataReply & { type: 'thought' }) => void; reject: (e: Error) => void }>()
  private next = 0
  /** stops the worker running now, failing every look it owes */
  private stop?: (message: string) => void
  /** downloaded, and being started */
  private starting = false
  /** the network has run here before: loading again is a restart, not a download */
  private wasReady = false

  /** What loading is doing, for people. */
  get loadingText() {
    if (this.wasReady) return 'Starting the network again…'
    if (this.starting) return 'Starting the network…'
    return `Fetching the network… ${Math.round(this.progress * 100)}%`
  }

  load(): Promise<void> {
    if (this.loading) return this.loading
    this.state = 'loading'
    this.progress = 0
    this.onchange()
    // a second try goes past what the browser kept, in case that is what is broken; but a network that came down
    // whole and would not start is not fetched again, which on a phone's data would cost 27 MB for nothing
    // not on iPhones and iPads: there the go page crashed once the network was given several cores, as Safari ran out
    // of memory (each thread loads onnxruntime anew, and a refused start leaves a second worker loading meanwhile)
    const threads = remembered(CORES) !== 'one' && !appleMobile()
    this.loading = this.start(false, threads)
      .catch(async (e: Error & { downloaded?: boolean }) => {
        const many = this.many
        // the second try is on one core: a browser may refuse onnxruntime's threads, and with them the start
        await this.start(!e.downloaded, false)
        // one that came down whole and would not start on several cores does not try them again here
        if (many && e.downloaded) remember(CORES, 'one')
      })
      .then(
        () => {
          this.state = 'ready'
          this.onchange()
        },
        (e: Error) => {
          console.warn(`The Go network could not be loaded: ${e.message}`)
          this.state = 'failed'
          this.reason = e.message
          this.loading = undefined
          this.onchange()
          throw e
        },
      )
    return this.loading
  }

  /** whether the last start asked for several cores and the page could give them */
  private many = false

  private start(fresh: boolean, threads: boolean): Promise<void> {
    this.many = threads && crossOriginIsolated
    return new Promise((resolve, reject) => {
      this.worker?.terminate()
      const worker = (this.worker = new Worker(new URL('./kata.worker.ts', import.meta.url), { type: 'module' }))
      let ready = false
      let timer = setTimeout(() => fail('the download stalled'), SILENCE)
      this.starting = false
      const fail = (message: string, downloaded = false) => {
        const error = Object.assign(new Error(message), { downloaded })
        clearTimeout(timer)
        worker.terminate()
        for (const w of this.waiting.values()) w.reject(error)
        this.waiting.clear()
        // a worker that stops in the middle of a game is started again at the next move
        if (ready) this.loading = undefined
        else reject(error)
      }
      this.stop = fail
      worker.onerror = (e) => fail(e.message || 'part of the page is missing, reloading it may help')
      worker.onmessage = ({ data }: MessageEvent<KataReply>) => {
        switch (data.type) {
          case 'progress':
            clearTimeout(timer)
            timer = setTimeout(() => fail('the download stalled'), SILENCE)
            this.progress = data.fraction
            return this.onchange()
          case 'starting':
            if (card && !this.starting) graphicsStarting()
            clearTimeout(timer)
            timer = setTimeout(() => fail('starting the network stalled', true), SILENCE)
            this.starting = true
            return this.onchange()
          case 'ready':
            // only a device that tried the card learns from it; a crash stays remembered
            if (card) graphicsDone(data.gpu)
            ready = true
            this.wasReady = true
            this.starting = false
            this.gpu = data.gpu
            this.cores = data.threads
            this.looks = 0
            // the worker times a 9×9 board
            this.times = new Map([[9, data.ms]])
            clearTimeout(timer)
            return resolve()
          case 'failed':
            if (card) graphicsDone(null)
            return fail(data.message, data.downloaded)
          case 'processor':
            graphicsLeft()
            this.cores = 1
            this.gpu = false
            // the processor's speed is learnt again from its looks
            this.times = new Map([[19, Math.max(this.lookAt(19), 500)]])
            return
          case 'thought':
            this.waiting.get(data.id)?.resolve(data)
            this.waiting.delete(data.id)
            return
          case 'error':
            this.waiting.get(data.id)?.reject(new Error(data.message))
            this.waiting.delete(data.id)
        }
      }
      const model = new URL(import.meta.env.BASE_URL + MODEL, location.href).href
      // whether the card is allowed: marked as being started once the download is done, so that a page closed
      // while downloading is not taken for one that crashed
      let card = false
      void useGraphics().then((gpu) => {
        card = gpu
        worker.postMessage({ type: 'load', model, bytes: MODEL_BYTES, fresh, gpu, threads } satisfies KataRequest)
      })
    })
  }

  /** the processor's cores the network runs on, when it is not on the graphics card */
  cores = 1
  /** Where the network runs, for people: "on the graphics card", "on the processor" or "on 3 of the processor's cores". */
  get where() {
    return this.gpu ? 'on the graphics card' : this.cores > 1 ? `on ${this.cores} of the processor’s cores` : 'on the processor'
  }

  /**
   * Starts the network afresh at the next look, as Settings › Graphics card for go changed: a worker holds one build
   * of onnxruntime, for the card or for the processor. The network comes from the browser's cache, not downloaded.
   * A look under way finishes first.
   */
  restart() {
    if (!this.loading) return
    if (this.waiting.size) {
      this.stale = true
      return
    }
    this.stale = false
    this.worker?.terminate()
    this.worker = undefined
    this.loading = undefined
    this.stop = undefined
    graphicsLeft()
    this.state = 'idle'
    this.onchange()
  }
  private stale = false
  /** being started afresh by `freshen`: the card is let go only for a moment */
  freshening = false
  /** looks since the worker started */
  private looks = 0
  /**
   * Starts the worker afresh, in the background, on an iPhone or iPad whose card it has used for a while: Safari
   * there frees the card's memory only as its collector of JavaScript objects runs, which knows nothing of that memory,
   * and a page that read some hundreds of positions there was reloaded. A worker ended frees all it held. Called once
   * the computer has moved, so that the start is made while the player thinks.
   */
  freshen() {
    if (!this.gpu || !appleMobile() || this.looks < FRESHEN || this.state !== 'ready') return
    this.freshening = true
    this.restart()
    void this.load()
      .catch(() => undefined)
      .finally(() => {
        this.freshening = false
        this.onchange()
      })
  }

  /** What players of `rank` would think of the position, for the side to move. */
  async think(go: Go, rank: string, again = true): Promise<Reading> {
    await this.load()
    // the time a look costs the game, as the page sees it: the inputs made, the network's answer and its reading
    const began = performance.now()
    const inputs = encode(go, rank)
    const id = this.next++
    try {
      const r = await new Promise<KataReply & { type: 'thought' }>((resolve, reject) => {
        // a look the worker never answers would leave the game waiting for good: the worker is started afresh
        const timer = setTimeout(() => this.stop?.(UNANSWERED), Math.max(30_000, this.lookAt(go.size) * 40))
        const done = () => clearTimeout(timer)
        this.waiting.set(id, { resolve: (x) => (done(), resolve(x)), reject: (e) => (done(), reject(e)) })
        this.worker!.postMessage({ type: 'think', id, ...inputs } satisfies KataRequest, [
          inputs.spatial.buffer,
          inputs.global.buffer,
          inputs.meta.buffer,
        ])
      })
      const reading = read(go, r.policy, r.value, r.lead, r.ownership)
      this.looks++
      if (this.gpu) graphicsLooked()
      this.times.set(go.size, 0.8 * this.lookAt(go.size) + 0.2 * (performance.now() - began))
      return reading
    } catch (e) {
      // once, on a fresh worker
      if (again && e instanceof Error && e.message === UNANSWERED) return this.think(go, rank, false)
      throw e
    } finally {
      // a restart asked for while this look was under way
      if (this.stale && !this.waiting.size) this.restart()
    }
  }
}
