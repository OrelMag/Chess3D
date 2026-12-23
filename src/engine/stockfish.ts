/** Promise wrapper around Stockfish's UCI worker; one search runs at a time. */
import type { Move } from 'chess.js'

export interface Line {
  uci: string
  pv: string[]
  depth: number
  /** centipawns for the side to move; mates are folded in as +-(100000 - plies) */
  score: number
}
/** How a position came about: the position to begin from, and the moves made since, in UCI. */
export interface Past {
  from: string
  moves: string[]
}
/**
 * What the engine must know of a game to see a draw by repetition coming: a position alone does not say which came
 * before it. Only the moves since the last capture or pawn move count, since nothing before those can come back; none
 * when there are none of them.
 */
export function pastOf(moves: readonly Move[]): Past | undefined {
  let i = moves.length
  // a move that is not one, as a file may hold (`--`), is not for the engine to hear
  while (i > 0 && !moves[i - 1].captured && moves[i - 1].piece !== 'p' && moves[i - 1].from !== moves[i - 1].to) i--
  return i < moves.length ? { from: moves[i].before, moves: moves.slice(i).map((m) => m.lan) } : undefined
}

export interface SearchOptions {
  /** how the position came about, so that repetitions are seen */
  past?: Past
  /** the engine at its strongest: on several of the processor's cores, where there is such an engine */
  strongest?: boolean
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

/**
 * Parses "info ... multipv n score cp|mate x ... pv ..."; null for other output. A search cut short often ends on a
 * score marked `lowerbound` or `upperbound`, which is close to the true one and is the only word on its move: it counts,
 * and is told apart by `bound`, as its line is cut short.
 */
export function parseInfo(text: string): (Line & { rank: number; bound: boolean }) | null {
  const m = /^info .*?\bdepth (\d+).*?(?:\bmultipv (\d+) )?score (cp|mate) (-?\d+)\b( (?:lower|upper)bound)?.*? pv (.+)$/.exec(text)
  if (!m) return null
  const n = Number(m[4])
  const pv = m[6].trim().split(' ')
  return {
    bound: !!m[5],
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

/** Settings an engine starts with, and how long its start may take before it counts as dead, in milliseconds. */
export interface Setup {
  hash?: number
  threads?: number
  patience?: number
}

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
    private setup: Setup = {},
  ) {}

  /** Starts the engine ahead of its first search; rejects if it will not start. */
  start(): Promise<void> {
    const result = this.queue.then(() => this.boot())
    this.queue = result.catch(() => undefined)
    return result
  }
  /** Lets the engine and its memory go; a search under way fails, and a later one starts it again. */
  close() {
    if (this.port) this.drop(this.port)
  }

  private async boot() {
    if (this.port) return
    await this.prepare()
    const port = (this.port = this.open())
    port.onmessage = (e) => {
      for (const line of String(e.data).split('\n')) this.listener(line)
    }
    port.onerror = () => this.drop(port)
    await this.ask('uci', 'uciok', this.setup.patience)
    // before the memory, which the threads clear between them
    if (this.setup.threads) {
      port.postMessage(`setoption name Threads value ${this.setup.threads}`)
      await this.ask('isready', 'readyok', this.setup.patience)
    }
    port.postMessage(`setoption name Hash value ${this.setup.hash ?? 32}`)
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

  private ask(command: string, until: string, limit?: number): Promise<void> {
    const heard = this.watchdog(limit)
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
              const { rank, bound, ...line } = info
              const was = lines[rank - 1]
              // the longer line found before says more of the same move
              if (bound && was && was.pv.length > line.pv.length && line.pv.every((m, i) => was.pv[i] === m)) line.pv = was.pv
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
          port.postMessage(o.past ? `position fen ${o.past.from} moves ${o.past.moves.join(' ')}` : `position fen ${fen}`)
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

/** Downloads a build of the engine ahead of the worker, which then finds it in the browser's cache. Shared by all engines of the build. */
function downloads(build: string, tries = 3): () => Promise<void> {
  let fetched: Promise<void> | undefined
  let failedAt = -Infinity
  const get = async (file: string, again: boolean) => {
    const r = await fetch(import.meta.env.BASE_URL + file, again ? { cache: 'reload' } : undefined)
    if (!r.ok) throw new Error(`engine request failed (${r.status})`)
    await r.arrayBuffer()
  }
  const fetchEngine = async () => {
    for (let attempt = 0; ; attempt++)
      try {
        await Promise.all(['js', 'wasm'].map((kind) => get(`engine/${build}.${kind}`, attempt > 0)))
        return
      } catch (e) {
        if (attempt === tries - 1) throw e
        await new Promise((r) => setTimeout(r, 700 + attempt * 2000))
      }
  }
  return () => {
    if (!fetched && performance.now() - failedAt < 20_000) return Promise.reject(new Error('Stockfish could not be loaded'))
    return (fetched ??= fetchEngine().catch((e) => {
      console.warn(`Stockfish could not be loaded: ${e.message}`)
      fetched = undefined
      failedAt = performance.now()
      throw e
    }))
  }
}
const SINGLE = 'stockfish-19-lite-single'
/** the same engine and network, built to search on several cores */
const THREADED = 'stockfish-19-lite'
const open = (build: string) => () => new Worker(`${import.meta.env.BASE_URL}engine/${build}.js`) as unknown as UciPort
const single = downloads(SINGLE)
/** Tried once, since there is another engine to play instead; not at all offline, unless it was kept from an earlier game. */
const threaded = async () => {
  if (!navigator.onLine && !(await caches.match(new URL(`${import.meta.env.BASE_URL}engine/${THREADED}.wasm`, location.href).href, { ignoreVary: true }))) throw new Error('offline')
  return threadedDownload()
}
const threadedDownload = downloads(THREADED, 1)

export const browserStockfish = () => new Stockfish(open(SINGLE), single)

type Search = (fen: string, o: SearchOptions) => Promise<Line[]>
/** What the choice of engines goes by. */
export interface Device {
  cores: number
  /** a phone or tablet: little memory, and it grows hot */
  mobile: boolean
  /** Safari, and every browser on an iPhone: it refuses the threads (see `isolated` in `sw.js`) */
  webkit: boolean
  /** the page may share memory between threads: from the second visit on */
  isolated: boolean
}
const device = (): Device => ({
  cores: navigator.hardwareConcurrency || 1,
  mobile: /Android|Mobile|iPhone|iPad/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1),
  webkit: /Apple/.test(navigator.vendor),
  isolated: crossOriginIsolated,
})
/** The cores the engine at full strength may use, one left for the picture and one for the rest; 1 where it must do with one. */
export const threadsFor = (d: Device) => (d.isolated && !d.mobile && !d.webkit && d.cores >= 4 ? Math.min(4, d.cores - 2) : 1)
/** How many engines go over a game together: half the cores, which on most computers is as many as there really are. */
export const reviewersFor = (d: Device) => (d.mobile ? 1 : Math.max(1, Math.min(6, Math.floor(d.cores / 2))))

/** Whether this device has more to give than one core at a time, for the setting that holds it back. */
export const worksHard = () => !device().mobile

/**
 * Stockfish at full strength: on several cores where the browser lets it, and otherwise, or once that has failed,
 * `plain`, the engine on one core. Threads that will not start may say nothing, so the start has a time limit; `ready`
 * starts them ahead of the first move.
 */
export class Strongest {
  /** the cores it searches on, for the site's checks */
  threads: number
  private engine?: Stockfish
  private starting?: Promise<void>
  constructor(
    private plain: Search,
    make = (threads: number) => new Stockfish(open(THREADED), threaded, { threads, hash: 64, patience: 8000 }),
    threads = threadsFor(device()),
  ) {
    this.threads = threads
    if (threads > 1) this.engine = make(threads)
  }
  private giveUp(e: unknown) {
    if (!this.engine) return
    console.warn(`Stockfish plays on one core: ${e instanceof Error ? e.message : e}`)
    this.engine.close()
    this.engine = undefined
    this.threads = 1
  }
  ready() {
    return (this.starting ??= this.engine?.start().catch((e) => this.giveUp(e)) ?? Promise.resolve())
  }
  async search(fen: string, o: SearchOptions): Promise<Line[]> {
    await this.ready()
    if (this.engine)
      try {
        return await this.engine.search(fen, o)
      } catch (e) {
        if (o.signal?.aborted) throw e
        this.giveUp(e)
      }
    return this.plain(fen, o)
  }
}

/**
 * Several engines that share the positions of a review. Each position is searched from a cleared memory to a fixed
 * depth, so it does not matter which engine takes it. The first is the page's own, which stays; the others are let go
 * by `close`, and what one of them fails at is given to the first.
 */
export class Reviewers {
  private others: Stockfish[]
  private busy: number[]
  constructor(
    private first: Search,
    readonly size = reviewersFor(device()),
    make: () => Stockfish = browserStockfish,
  ) {
    this.others = Array.from({ length: size - 1 }, make)
    this.busy = Array(size).fill(0)
  }
  search: Search = async (fen, o) => {
    const i = this.busy.indexOf(Math.min(...this.busy))
    this.busy[i]++
    try {
      if (!i) return await this.first(fen, o)
      return await this.others[i - 1].search(fen, o).catch((e) => {
        if (o.signal?.aborted) throw e
        // it is not asked again
        this.busy[i] = Infinity
        return this.first(fen, o)
      })
    } finally {
      this.busy[i]--
    }
  }
  close() {
    for (const e of this.others) e.close()
  }
}
