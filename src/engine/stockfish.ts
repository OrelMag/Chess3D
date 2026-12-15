/** Promise wrapper around Stockfish's UCI worker; one search runs at a time. */

export interface Line {
  uci: string
  pv: string[]
  depth: number
  /** centipawns for the side to move; mates are folded in as +-(100000 - plies) */
  score: number
}
export interface SearchOptions {
  movetime?: number
  depth?: number
  lines?: number
  only?: string[]
  /** forget earlier searches first, so the same position always gets the same answer */
  fresh?: boolean
  /** limit strength to this UCI Elo */
  elo?: number
  onUpdate?: (lines: Line[]) => void
  signal?: AbortSignal
}

const MATE = 100_000
export const isMate = (score: number) => Math.abs(score) > MATE - 1000
export const mateIn = (score: number) => Math.sign(score) * Math.ceil((MATE - Math.abs(score)) / 2)

/** Parses "info ... multipv n score cp|mate x ... pv ..."; null for other output. */
export function parseInfo(text: string): (Line & { rank: number }) | null {
  const m = /^info .*?\bdepth (\d+).*?(?:\bmultipv (\d+) )?score (cp|mate) (-?\d+)(?! (?:lower|upper)bound).*? pv (.+)$/.exec(text)
  if (!m) return null
  const n = Number(m[4])
  const pv = m[5].trim().split(' ')
  return {
    rank: Number(m[2] ?? 1),
    depth: Number(m[1]),
    score: m[3] === 'cp' ? n : n > 0 ? MATE - (2 * n - 1) : -(MATE + 2 * n),
    uci: pv[0],
    pv,
  }
}

export interface UciPort {
  postMessage(line: string): void
  onmessage: ((e: MessageEvent) => void) | null
  onerror?: ((e: ErrorEvent) => void) | null
  terminate?(): void
}

/** An engine that says nothing for this long has died, in milliseconds. */
const SILENCE = 20_000

export class Stockfish {
  private port?: UciPort
  private queue: Promise<unknown> = Promise.resolve()
  private listener: (line: string) => void = () => {}
  private get revivable() {
    return this.port === undefined
  }
  private fail: (e: Error) => void = () => {}

  /** `prepare` fetches what the engine needs, because the engine itself does not say when that fails. */
  constructor(
    private open: () => UciPort,
    private prepare: () => Promise<void> = async () => {},
  ) {}

  private async boot() {
    if (this.port) return
    await this.prepare()
    const port = (this.port = this.open())
    port.onmessage = (e) => {
      for (const line of String(e.data).split('\n')) this.listener(line)
    }
    port.onerror = () => this.drop(port)
    await this.ask('uci', 'uciok')
    port.postMessage('setoption name Hash value 32')
  }

  /** Gives up on an engine; the next search starts another. */
  private drop(port: UciPort) {
    if (this.port !== port) return
    this.port = undefined
    port.terminate?.()
    this.fail(new Error('Stockfish stopped'))
  }
  private watchdog(limit = SILENCE) {
    const port = this.port!
    const timer = setTimeout(() => this.drop(port), limit)
    return () => clearTimeout(timer)
  }

  private ask(command: string, until: string): Promise<void> {
    const heard = this.watchdog()
    return new Promise<void>((resolve, reject) => {
      this.fail = reject
      this.listener = (l) => l.startsWith(until) && resolve()
      this.port!.postMessage(command)
    }).finally(heard)
  }

  search(fen: string, o: SearchOptions): Promise<Line[]> {
    const once = async () => {
      if (o.signal?.aborted) return []
      await this.boot()
      const port = this.port!
      port.postMessage(`setoption name MultiPV value ${o.lines ?? 1}`)
      port.postMessage(`setoption name UCI_LimitStrength value ${o.elo ? 'true' : 'false'}`)
      if (o.elo) port.postMessage(`setoption name UCI_Elo value ${Math.round(Math.min(3190, Math.max(1320, o.elo)))}`)
      if (o.fresh) port.postMessage('ucinewgame')
      await this.ask('isready', 'readyok')
      if (o.signal?.aborted) return []
      const lines: Line[] = []
      const stop = () => port.postMessage('stop')
      o.signal?.addEventListener('abort', stop, { once: true })
      const heard = this.watchdog((o.movetime ?? 0) + 2 * SILENCE)
      try {
        return await new Promise<Line[]>((resolve, reject) => {
          this.fail = reject
          this.listener = (text) => {
            const info = parseInfo(text)
            if (info) {
              const { rank, ...line } = info
              lines[rank - 1] = line
              if (rank === (o.lines ?? 1)) o.onUpdate?.(lines.filter(Boolean))
            } else if (text.startsWith('bestmove')) {
              // with limited strength the move played is not the first line
              const best = text.split(' ')[1]
              const i = lines.findIndex((l) => l?.uci === best)
              if (best && best !== '(none)' && i !== 0)
                lines.unshift(i > 0 ? lines.splice(i, 1)[0] : { uci: best, pv: [best], depth: 0, score: 0 })
              resolve(lines.filter(Boolean))
            }
          }
          port.postMessage(`position fen ${fen}`)
          const limit = (o.depth ? ` depth ${o.depth}` : '') + (o.movetime ? ` movetime ${o.movetime}` : '')
          port.postMessage(`go${limit}${o.only ? ` searchmoves ${o.only.join(' ')}` : ''}`)
        })
      } finally {
        heard()
        o.signal?.removeEventListener('abort', stop)
      }
    }
    // an engine that died is replaced once before the search counts as failed
    const run = () => once().catch((e) => (o.signal?.aborted || !this.revivable ? Promise.reject(e) : once()))
    const result = this.queue.then(run, run)
    this.queue = result.catch(() => undefined)
    return result
  }
}

/** Downloads the engine ahead of the worker, which then finds it in the browser's cache. Shared by all engines. */
let fetched: Promise<void> | undefined
let failedAt = -Infinity
async function fetchEngine() {
  const get = async (file: string, again: boolean) => {
    const r = await fetch(import.meta.env.BASE_URL + file, again ? { cache: 'reload' } : undefined)
    if (!r.ok) throw new Error(`engine request failed (${r.status})`)
    await r.arrayBuffer()
  }
  for (let attempt = 0; ; attempt++)
    try {
      await Promise.all(['js', 'wasm'].map((kind) => get(`engine/stockfish-19-lite-single.${kind}`, attempt > 0)))
      return
    } catch (e) {
      if (attempt === 2) throw e
      await new Promise((r) => setTimeout(r, 700 + attempt * 2000))
    }
}
function prepared(): Promise<void> {
  if (!fetched && performance.now() - failedAt < 20_000) return Promise.reject(new Error('Stockfish could not be loaded'))
  return (fetched ??= fetchEngine().catch((e) => {
    console.warn(`Stockfish could not be loaded: ${e.message}`)
    fetched = undefined
    failedAt = performance.now()
    throw e
  }))
}

export const browserStockfish = () =>
  new Stockfish(() => new Worker(`${import.meta.env.BASE_URL}engine/stockfish-19-lite-single.js`) as unknown as UciPort, prepared)
