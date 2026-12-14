/** Rules, clocks and result keeping around chess.js. Knows nothing about pixels. */
import { ENGINE_LEVEL } from './engine/levels'
import { Chess, DEFAULT_POSITION, type Color, type Move, type PieceSymbol } from 'chess.js'

export type { Color, Move, PieceSymbol }
export type EndReason = 'checkmate' | 'stalemate' | 'repetition' | 'fifty-move rule' | 'insufficient material' | 'resignation' | 'time' | 'agreement'
export interface Result {
  winner: Color | null
  reason: EndReason
}
export interface TimeControl {
  minutes: number
  increment: number
}
export interface Settings {
  elo: number
  playerElo: number
  player: Color
  /** nobody plays: both sides choose their own moves, `player` at playerElo against elo */
  watch?: boolean
  time: TimeControl | null
}
export interface SavedGame {
  settings: Settings
  moves: string[]
  clock: Record<Color, number> | null
  result: Result | null
}

export const other = (c: Color): Color => (c === 'w' ? 'b' : 'w')

export class Game {
  readonly chess = new Chess()
  result: Result | null = null
  /** milliseconds left */
  clock: Record<Color, number> | null
  private since: number | null = null

  constructor(
    readonly settings: Settings,
    private now: () => number = () => performance.now(),
  ) {
    const t = settings.time
    this.clock = t && { w: t.minutes * 60_000, b: t.minutes * 60_000 }
  }

  get turn(): Color {
    return this.chess.turn()
  }
  get history(): Move[] {
    return this.chess.history({ verbose: true })
  }
  get ply(): number {
    return this.chess.history().length
  }
  get playersTurn(): boolean {
    return !this.settings.watch && !this.result && this.turn === this.settings.player
  }
  /** The level a side plays at. */
  eloOf(side: Color): number {
    return side === this.settings.player ? this.settings.playerElo : this.settings.elo
  }

  movesFrom(square: string): Move[] {
    return this.result ? [] : this.chess.moves({ verbose: true }).filter((m) => m.from === square)
  }

  play(uci: string): Move {
    if (this.result) throw new Error('the game is over')
    const mover = this.turn
    this.tick()
    if (this.result) throw new Error('the flag has fallen')
    const move = this.chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
    if (this.clock) {
      // clocks start once both sides have moved
      if (this.ply > 2) this.clock[mover] += this.settings.time!.increment * 1000
      this.since = this.ply >= 2 ? this.now() : null
    }
    this.result = this.ending()
    return move
  }

  private ending(): Result | null {
    const c = this.chess
    if (c.isCheckmate()) return { winner: other(c.turn()), reason: 'checkmate' }
    if (c.isStalemate()) return { winner: null, reason: 'stalemate' }
    if (c.isInsufficientMaterial()) return { winner: null, reason: 'insufficient material' }
    if (c.isThreefoldRepetition()) return { winner: null, reason: 'repetition' }
    if (c.isDrawByFiftyMoves()) return { winner: null, reason: 'fifty-move rule' }
    return null
  }

  /** Charges elapsed time to the side to move; returns true when the flag just fell. */
  tick(): boolean {
    if (!this.clock || this.result || this.since === null) return false
    const t = this.now()
    const side = this.turn
    this.clock[side] = Math.max(0, this.clock[side] - (t - this.since))
    this.since = t
    if (this.clock[side] > 0) return false
    const rival = other(side)
    const pieces = this.chess.board().flat().filter((p) => p?.color === rival)
    const canMate = pieces.length > 2 || pieces.some((p) => p && 'pqr'.includes(p.type))
    this.result = { winner: canMate ? rival : null, reason: 'time' }
    return true
  }

  /** Stops the clock until `resume`. */
  pause() {
    this.tick()
    this.since = null
  }
  resume() {
    if (this.clock && this.ply >= 2 && !this.result) this.since = this.now()
  }

  finish(result: Result) {
    this.tick()
    this.result ??= result
  }

  /** Takes back to the player's previous decision. */
  takeBack(): number {
    const mine = this.settings.player
    let undone = 0
    this.result = null
    do {
      if (!this.chess.undo()) break
      undone++
    } while (this.turn !== mine)
    if (this.since !== null) this.since = this.now()
    return undone
  }
  get canTakeBack(): boolean {
    const first = this.settings.player === 'w' ? 0 : 1
    // a fallen flag stays down: there is no time left to play on with
    return this.ply > first && this.result?.reason !== 'time'
  }

  pgn(): string {
    const { player, watch } = this.settings
    const name = (side: Color) => {
      if (!watch && side === player) return 'You'
      const elo = this.eloOf(side)
      return elo >= ENGINE_LEVEL ? 'Stockfish' : `Maia ${elo}`
    }
    const score = !this.result ? '*' : this.result.winner === null ? '1/2-1/2' : this.result.winner === 'w' ? '1-0' : '0-1'
    const c = new Chess()
    for (const m of this.history) c.move(m.san)
    const d = new Date()
    const pad = (n: number) => String(n).padStart(2, '0')
    c.setHeader('Event', 'Casual game')
    c.setHeader('Site', 'Staunton')
    c.setHeader('Date', `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}`)
    c.setHeader('White', name('w'))
    c.setHeader('Black', name('b'))
    c.setHeader('Result', score)
    return c.pgn()
  }

  save(): SavedGame {
    this.tick()
    return { settings: this.settings, moves: this.history.map((m) => m.lan), clock: this.clock, result: this.result }
  }

  static restore(s: SavedGame, now?: () => number): Game {
    const g = new Game(s.settings, now)
    for (const m of s.moves) g.chess.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] })
    g.clock = s.clock
    g.result = s.result
    g.resume()
    return g
  }
}
export { DEFAULT_POSITION }
