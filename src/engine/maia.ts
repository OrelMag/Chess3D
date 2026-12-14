import type { Candidate } from './encoding'
import type { MaiaReply, MaiaRequest } from './maia.worker'

export interface Prediction {
  policy: Candidate[]
  /** loss, draw, win for the side to move */
  value: [number, number, number]
}

const MODEL = 'maia/maia3-int8.onnx'
const MODEL_BYTES = 23_489_411

/** Main-thread handle on the Maia worker. Loading starts on first use. */
export class Maia {
  progress = 0
  state: 'idle' | 'loading' | 'ready' | 'failed' = 'idle'
  onchange: () => void = () => {}
  private worker?: Worker
  private loading?: Promise<void>
  private waiting = new Map<number, { resolve: (p: Prediction) => void; reject: (e: Error) => void }>()
  private next = 0

  load(): Promise<void> {
    this.loading ??= new Promise<void>((resolve, reject) => {
      this.state = 'loading'
      const worker = (this.worker = new Worker(new URL('./maia.worker.ts', import.meta.url), { type: 'module' }))
      const fail = (message: string) => {
        const error = new Error(message)
        this.state = 'failed'
        this.loading = undefined // a later call may try again
        worker.terminate()
        for (const w of this.waiting.values()) w.reject(error)
        this.waiting.clear()
        reject(error)
        this.onchange()
      }
      worker.onerror = (e) => fail(e.message || 'the Maia worker stopped')
      worker.onmessage = ({ data }: MessageEvent<MaiaReply>) => {
        switch (data.type) {
          case 'progress':
            this.progress = data.fraction
            return this.onchange()
          case 'ready':
            this.state = 'ready'
            resolve()
            return this.onchange()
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
      worker.postMessage({ type: 'load', model, bytes: MODEL_BYTES } satisfies MaiaRequest)
      this.onchange()
    })
    return this.loading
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
