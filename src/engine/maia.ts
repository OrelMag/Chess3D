import type { Candidate } from './encoding'
import type { MaiaReply, MaiaRequest } from './maia.worker'

export interface Prediction {
  policy: Candidate[]
  /** loss, draw, win for the side to move */
  value: [number, number, number]
}

const MODEL = 'maia/maia3-int8.onnx'
const MODEL_BYTES = 23_489_411

/** Pauses before the second and the third try, in milliseconds. */
const PATIENCE = [800, 3000]
/** A try that brings no news for this long is given up. Starting the network is silent, so be generous. */
const SILENCE = 60_000
/** After that the game goes on without Maia and looks again this much later. */
const REST = 60_000

/** Main-thread handle on the Maia worker. Loading starts on first use. */
export class Maia {
  progress = 0
  state: 'idle' | 'loading' | 'ready' | 'failed' = 'idle'
  /** why the last try failed */
  reason = ''
  onchange: () => void = () => {}
  private worker?: Worker
  private loading?: Promise<void>
  private failedAt = -Infinity
  private waiting = new Map<number, { resolve: (p: Prediction) => void; reject: (e: Error) => void }>()
  private next = 0
  /** counts the loadings, so that one let go of in a pause between two tries does not go on after it */
  private round = 0
  /** ends the worker running now, failing what it owes */
  private stop?: (message: string) => void
  /**
   * Why Maia may not be loaded now, if it may not: on an iPhone or iPad its memory is the go network's while go is
   * played, as Safari ended the page with both there. Go never needs Maia.
   */
  barred: () => string | null = () => null

  /** `again` asks for a new try now, even if one has just failed. */
  load(again = false): Promise<void> {
    const barred = this.barred()
    if (barred) return Promise.reject(new Error(barred))
    if (this.loading) return this.loading
    if (!again && performance.now() - this.failedAt < REST) return Promise.reject(new Error(this.reason))
    this.state = 'loading'
    this.progress = 0
    this.onchange()
    const mine = ++this.round
    this.loading = this.persist(mine).then(
      () => {
        this.state = 'ready'
        this.onchange()
      },
      (e: Error) => {
        // unloaded meanwhile, and perhaps loading anew
        if (mine !== this.round) throw e
        // let go of on purpose, which is no failure: it loads again, from the browser's cache, when it may
        if (this.barred()) {
          this.idle()
          throw e
        }
        console.warn(`Maia could not be loaded: ${e.message}`)
        this.lost(e.message)
        throw e
      },
    )
    return this.loading
  }

  /** Ends the worker and frees all it holds; the next use loads Maia again, from the browser's cache. */
  unload() {
    if (!this.worker && !this.loading) return
    this.round++
    this.stop?.('Maia was let go')
    this.idle()
  }

  private idle() {
    this.worker = undefined
    this.stop = undefined
    this.loading = undefined
    this.state = 'idle'
    this.onchange()
  }

  private lost(reason: string) {
    this.state = 'failed'
    this.reason = reason
    this.failedAt = performance.now()
    this.loading = undefined
    this.onchange()
  }

  private async persist(mine: number) {
    // a runtime that could not start has nothing to do with the download, which need not be fetched again over mobile data
    let downloaded = true
    for (let attempt = 0; ; attempt++)
      try {
        return await this.start(attempt > 0 && !downloaded)
      } catch (e) {
        if (this.barred() || mine !== this.round) throw e
        downloaded = /memory|backend|wasm/i.test((e as Error).message)
        if (attempt === PATIENCE.length) throw e
        await new Promise((r) => setTimeout(r, PATIENCE[attempt]))
        if (this.barred() || mine !== this.round) throw e
      }
  }

  /** One try with a worker of its own. */
  private start(fresh: boolean): Promise<void> {
    return new Promise((resolve, reject) => {
      const worker = (this.worker = new Worker(new URL('./maia.worker.ts', import.meta.url), { type: 'module' }))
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
      worker.onmessage = ({ data }: MessageEvent<MaiaReply>) => {
        switch (data.type) {
          case 'progress':
            clearTimeout(timer)
            timer = setTimeout(() => fail('the download stalled'), SILENCE)
            this.progress = data.fraction
            return this.onchange()
          case 'ready':
            ready = true
            clearTimeout(timer)
            return resolve()
          case 'failed':
            return fail(data.message)
          case 'prediction':
            this.waiting.get(data.id)?.resolve({ policy: data.policy, value: data.value })
            this.waiting.delete(data.id)
            return
          case 'error':
            this.waiting.get(data.id)?.reject(new Error(data.message))
            this.waiting.delete(data.id)
        }
      }
      const model = new URL(import.meta.env.BASE_URL + MODEL, location.href).href
      worker.postMessage({ type: 'load', model, bytes: MODEL_BYTES, fresh } satisfies MaiaRequest)
    })
  }

  async predict(fen: string, elo: number, opponentElo: number): Promise<Prediction> {
    await this.load()
    const id = this.next++
    return new Promise((resolve, reject) => {
      this.waiting.set(id, { resolve, reject })
      this.worker!.postMessage({ type: 'predict', id, fen, elo, opponentElo } satisfies MaiaRequest)
    })
  }
}
