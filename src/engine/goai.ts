import type { Go } from '../go'
import { encode, read, type Reading } from './kata'
import type { KataReply, KataRequest } from './kata.worker'

const MODEL = 'kata/human-int8.onnx'
const MODEL_BYTES = 27_313_862

/** A try that brings no news for this long is given up. Starting the network is silent, so be generous. */
const SILENCE = 60_000

const UNANSWERED = 'the network stopped answering'

/** Main-thread handle on the worker that runs KataGo's human-like network. Loading starts on first use. */
export class GoPlayer {
  progress = 0
  state: 'idle' | 'loading' | 'ready' | 'failed' = 'idle'
  /** why the last try failed */
  reason = ''
  /** whether the network runs on the graphics card, ten times as fast as on the processor */
  gpu = false
  /** how long a look takes on this device, in milliseconds: a running average, from the first looks on */
  look = 500
  onchange: () => void = () => {}
  private worker?: Worker
  private loading?: Promise<void>
  private waiting = new Map<number, { resolve: (r: KataReply & { type: 'thought' }) => void; reject: (e: Error) => void }>()
  private next = 0
  /** stops the worker running now, failing every look it owes */
  private stop?: (message: string) => void

  load(): Promise<void> {
    if (this.loading) return this.loading
    this.state = 'loading'
    this.progress = 0
    this.onchange()
    // a second try goes past what the browser kept, in case that is what is broken
    this.loading = this.start(false)
      .catch(() => this.start(true))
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

  private start(fresh: boolean): Promise<void> {
    return new Promise((resolve, reject) => {
      this.worker?.terminate()
      const worker = (this.worker = new Worker(new URL('./kata.worker.ts', import.meta.url), { type: 'module' }))
      let ready = false
      let timer = setTimeout(() => fail('the download stalled'), SILENCE)
      const fail = (message: string) => {
        const error = new Error(message)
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
          case 'ready':
            ready = true
            this.gpu = data.gpu
            this.look = data.ms
            clearTimeout(timer)
            return resolve()
          case 'failed':
            return fail(data.message)
          case 'processor':
            this.gpu = false
            // the processor's speed is learnt again from its looks
            this.look = Math.max(this.look, 500)
            return
          case 'thought':
            this.look = 0.8 * this.look + 0.2 * data.ms
            this.waiting.get(data.id)?.resolve(data)
            this.waiting.delete(data.id)
            return
          case 'error':
            this.waiting.get(data.id)?.reject(new Error(data.message))
            this.waiting.delete(data.id)
        }
      }
      const model = new URL(import.meta.env.BASE_URL + MODEL, location.href).href
      worker.postMessage({ type: 'load', model, bytes: MODEL_BYTES, fresh } satisfies KataRequest)
    })
  }

  /** Where the network runs, for people: "on the graphics card" or "on the processor". */
  get where() {
    return this.gpu ? 'on the graphics card' : 'on the processor'
  }

  /** What players of `rank` would think of the position, for the side to move. */
  async think(go: Go, rank: string, again = true): Promise<Reading> {
    await this.load()
    const inputs = encode(go, rank)
    const id = this.next++
    try {
      const r = await new Promise<KataReply & { type: 'thought' }>((resolve, reject) => {
        // a look the worker never answers would leave the game waiting for good: the worker is started afresh
        const timer = setTimeout(() => this.stop?.(UNANSWERED), Math.max(30_000, this.look * 40))
        const done = () => clearTimeout(timer)
        this.waiting.set(id, { resolve: (x) => (done(), resolve(x)), reject: (e) => (done(), reject(e)) })
        this.worker!.postMessage({ type: 'think', id, ...inputs } satisfies KataRequest, [
          inputs.spatial.buffer,
          inputs.global.buffer,
          inputs.meta.buffer,
        ])
      })
      return read(go, r.policy, r.value, r.lead, r.ownership)
    } catch (e) {
      // once, on a fresh worker
      if (again && e instanceof Error && e.message === UNANSWERED) return this.think(go, rank, false)
      throw e
    }
  }
}
