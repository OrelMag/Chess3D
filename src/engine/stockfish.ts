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
}

export class Stockfish {
  private port?: UciPort
  private queue: Promise<unknown> = Promise.resolve()
  private listener: (line: string) => void = () => {}
  private fail: (e: Error) => void = () => {}

  constructor(private open: () => UciPort) {}

  private async boot() {
    if (this.port) return
    const port = (this.port = this.open())
    port.onmessage = (e) => {
      for (const line of String(e.data).split('\n')) this.listener(line)
    }
    port.onerror = () => {
      this.port = undefined
      this.fail(new Error('Stockfish stopped'))
    }
    await this.ask('uci', 'uciok')
    port.postMessage('setoption name Hash value 32')
  }

  private ask(command: string, until: string): Promise<void> {
    return new Promise((resolve, reject) => {
      this.fail = reject
      this.listener = (l) => l.startsWith(until) && resolve()
      this.port!.postMessage(command)
    })
  }

  search(fen: string, o: SearchOptions): Promise<Line[]> {
    const run = async () => {
      if (o.signal?.aborted) return []
      await this.boot()
      const port = this.port!
      port.postMessage(`setoption name MultiPV value ${o.lines ?? 1}`)
      port.postMessage(`setoption name UCI_LimitStrength value ${o.elo ? 'true' : 'false'}`)
      if (o.elo) port.postMessage(`setoption name UCI_Elo value ${Math.round(Math.min(3190, Math.max(1320, o.elo)))}`)
      await this.ask('isready', 'readyok')
      const lines: Line[] = []
      const stop = () => port.postMessage('stop')
      o.signal?.addEventListener('abort', stop, { once: true })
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
        o.signal?.removeEventListener('abort', stop)
      }
    }
    const result = this.queue.then(run, run)
    this.queue = result.catch(() => undefined)
    return result
  }
}

export const browserStockfish = () =>
  new Stockfish(() => new Worker(`${import.meta.env.BASE_URL}engine/stockfish-19-lite-single.js`) as unknown as UciPort)
