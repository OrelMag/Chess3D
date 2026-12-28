/** Rules, clocks and result keeping around chess.js. Knows nothing about pixels. */
import type { EndgameSettings } from './endgames'
import type { TrainingSettings } from './training'
import { ENGINE_LEVEL } from './engine/levels.ts'
import { pawnsName } from './pawns.ts'
import type { Setup } from './setup'
import { Chess, DEFAULT_POSITION, type Color, type Move, type PieceSymbol } from 'chess.js'
import type { ChessLearnt } from './chessideas'

export type { Color, Move, PieceSymbol }
export type EndReason = 'checkmate' | 'stalemate' | 'repetition' | 'fifty-move rule' | 'insufficient material' | 'resignation' | 'time' | 'agreement' | 'promotion' | 'unrecorded'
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
  /** two people at one board: `player` is only the side that sat down first */
  local?: boolean
  time: TimeControl | null
  /** where the game began, when that is not the usual position */
  start?: string
  /** half-moves that were already made when the game was loaded: the clocks do not count them */
  given?: number
  /** what a loaded game that is over says about itself: players, event, date */
  record?: Record<string, string>
  /** a puzzle from `start`: the opponent plays its moves, and the player looks for the rest */
  puzzle?: PuzzleSettings
  /** an opening being practised (`training.ts`): the opponent plays its moves, then answers as people do */
  training?: TrainingSettings
  /** an endgame being practised (`endgames.ts`) against Stockfish, from `start` */
  endgame?: EndgameSettings
  /** a step of the lessons (`course.ts`), of the first ones when no book is named */
  course?: { step: number; book?: string; /** a wrong move or help along the way */ missed?: boolean }
  /** the game of pawns (`pawns.ts`): the first pawn across wins. The computer's level, or `people` for two at the board */
  pawns?: string
  /** the side that begins with half the time, as odds */
  halved?: Color
  /** a friend plays the other side from their own browser; `player` is the side played here */
  online?: { id: string }
  /** the task of the chess teacher's session that the game is (`chessteacher.ts`), as session/place */
  taught?: string
  /** what the coach does in this game, where that is not the player's own choice */
  coach?: string
  /** the game's place in the library, once it has one */
  entry?: string
}
export interface PuzzleSettings {
  id: string
  rating: number
  line: string[]
  mate: number
  /** a wrong move, a hint or the solution was asked for along the way */
  missed?: boolean
  solved?: boolean
  /** not from the collection but from a game of the player's own: the move that was a mistake there, whom it was against and when */
  lesson?: { played: string; against: string; when: number }
}
export interface SavedGame {
  settings: Settings
  moves: string[]
  clock: Record<Color, number> | null
  result: Result | null
  /** what the coach saw the player find and miss, in a guided game */
  learnt?: ChessLearnt
}

export const other = (c: Color): Color => (c === 'w' ? 'b' : 'w')
/**
 * How long past zero a friend's clock may run on this screen before their flag falls here. Their clock started
 * when the move reached them, a little after it started here, and their own page says when it falls.
 */
export const ONLINE_GRACE = 3000

/** How the position on the board ends the game, if it does. */
export function endingOf(c: Chess): Result | null {
  if (c.isCheckmate()) return { winner: other(c.turn()), reason: 'checkmate' }
  if (c.isStalemate()) return { winner: null, reason: 'stalemate' }
  if (c.isInsufficientMaterial()) return { winner: null, reason: 'insufficient material' }
  if (c.isThreefoldRepetition()) return { winner: null, reason: 'repetition' }
  if (c.isDrawByFiftyMoves()) return { winner: null, reason: 'fifty-move rule' }
  return null
}

export class Game {
  readonly chess: Chess
  private made: Move[] = []
  result: Result | null = null
  /** kept with the game, and of no weight in it (`chessideas.ts`) */
  learnt?: ChessLearnt
  /** an online game's friend is not connected, so nobody may move until they are */
  away = false
  /** milliseconds left */
  clock: Record<Color, number> | null
  private since: number | null = null
  /** how long the side to move has been out of time, while its flag is given its grace */
  private overdue = 0

  constructor(
    public settings: Settings,
    private now: () => number = () => performance.now(),
  ) {
    this.chess = this.opening()
    const t = settings.time
    const given = (c: Color) => t!.minutes * 60_000 * (settings.halved === c ? 0.5 : 1)
    this.clock = t && { w: given('w'), b: given('b') }
  }

  /** A board as it stood before the first move. */
  opening(): Chess {
    return new Chess(this.settings.start ?? DEFAULT_POSITION)
  }
  /** the side that made, or will make, the first move */
  get first(): Color {
    return this.settings.start?.split(' ')[1] === 'b' ? 'b' : 'w'
  }
  /** One person plays against the machine, and can be called "you". */
  get personal(): boolean {
    return !this.settings.watch && !this.settings.local
  }
  get turn(): Color {
    return this.chess.turn()
  }
  /** Every move so far. chess.js would work them all out again each time it is asked, which takes longer with every move. */
  get history(): readonly Move[] {
    return this.made
  }
  get ply(): number {
    return this.made.length
  }
  get playersTurn(): boolean {
    return !this.settings.watch && !this.result && !this.away && (!!this.settings.local || this.turn === this.settings.player)
  }
  /** The level a side plays at. */
  eloOf(side: Color): number {
    return side === this.settings.player ? this.settings.playerElo : this.settings.elo
  }

  /** The rating a side is known to have, also when people play. */
  ratingOf(side: Color): number | null {
    if (this.settings.online || this.settings.pawns) return null
    if (!this.settings.local) return this.eloOf(side)
    return Number(this.settings.record?.[side === 'w' ? 'WhiteElo' : 'BlackElo']) || null
  }
  /** Who plays a side, for the record. */
  nameOf(side: Color): string {
    const { player, local, record } = this.settings
    if (local) return record?.[side === 'w' ? 'White' : 'Black'] ?? (side === 'w' ? 'White' : 'Black')
    if (this.personal && side === player) return 'You'
    if (this.settings.online) return 'Friend'
    if (this.settings.pawns) return pawnsName(this.settings.pawns)
    if (this.settings.puzzle) return this.settings.puzzle.lesson ? 'Opponent' : `Lichess puzzle ${this.settings.puzzle.id}`
    const elo = this.eloOf(side)
    return elo >= ENGINE_LEVEL ? 'Stockfish' : `Maia ${elo}`
  }
  /** half-moves made here, not counting those the game was loaded with */
  private get own(): number {
    return this.ply - (this.settings.given ?? 0)
  }

  movesFrom(square: string): Move[] {
    return this.result ? [] : this.chess.moves({ verbose: true }).filter((m) => m.from === square)
  }

  private push(uci: string): Move {
    const move = this.chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
    this.made.push(move)
    return move
  }

  play(uci: string): Move {
    if (this.result) throw new Error('the game is over')
    const mover = this.turn
    this.tick()
    if (this.result) throw new Error('the flag has fallen')
    const move = this.push(uci)
    if (this.clock) {
      // clocks start once both sides have moved
      if (this.own > 2) this.clock[mover] += this.settings.time!.increment * 1000
      this.since = this.own >= 2 ? this.now() : null
      this.overdue = 0
    }
    this.result = this.settings.pawns && move.promotion ? { winner: mover, reason: 'promotion' } : endingOf(this.chess)
    return move
  }

  /** Charges elapsed time to the side to move; returns true when the flag just fell. */
  tick(): boolean {
    if (!this.clock || this.result || this.since === null) return false
    const t = this.now()
    const side = this.turn
    const left = this.clock[side] - (t - this.since)
    this.clock[side] = Math.max(0, left)
    this.since = t
    if (left > 0) return false
    this.overdue -= left
    // a friend's own page decides when their flag falls, unless it says nothing for a while
    if (this.settings.online && side !== this.settings.player && this.overdue < ONLINE_GRACE) return false
    const rival = other(side)
    const pieces = this.chess.board().flat().filter((p) => p?.color === rival)
    const canMate = pieces.length > 2 || pieces.some((p) => p && 'pqr'.includes(p.type))
    this.result = { winner: canMate ? rival : null, reason: 'time' }
    return true
  }

  /** Takes the clocks as the mover's page had them after the move: that page timed it. */
  setClocks(clock: Record<Color, number>) {
    if (!this.clock || this.result) return
    this.clock = { ...clock }
    this.overdue = 0
    if (this.since !== null) this.since = this.now()
  }

  /** whether somebody's time runs */
  get running(): boolean {
    return !!this.clock && !this.result && this.since !== null
  }
  /** Stops the clock until `resume`. */
  pause() {
    this.tick()
    this.since = null
  }
  resume() {
    if (this.clock && this.own >= 2 && !this.result) this.since = this.now()
  }

  finish(result: Result) {
    this.tick()
    this.result ??= result
  }

  /** Takes back to the player's previous decision, or one move when two people play. */
  takeBack(): number {
    const mine = this.settings.player
    let to = this.ply
    do to--
    while (to > 0 && !this.settings.local && this.turnAt(to) !== mine)
    return this.rewind(Math.max(0, to))
  }
  get canTakeBack(): boolean {
    const first = this.settings.local || this.settings.player === this.first ? 0 : 1
    return this.ply > first && this.canRewind
  }
  /** a fallen flag stays down: there is no time left to play on with */
  get canRewind(): boolean {
    return !(this.clock && this.result?.reason === 'time')
  }
  /** the side to move after `ply` half-moves */
  private turnAt(ply: number): Color {
    return ply % 2 === 0 ? this.first : other(this.first)
  }

  /** Goes back to the position after `ply` half-moves, to play on from there. The clocks keep the time they show. */
  rewind(ply: number): number {
    let undone = 0
    // the finished game stays in the library as it ended: what is played from here is another
    if (this.result) this.settings = { ...this.settings, entry: undefined }
    this.result = null
    // from here on it is a different game from the one on record
    if (this.settings.record) this.settings = { ...this.settings, record: undefined }
    while (this.ply > Math.max(0, ply) && this.chess.undo()) {
      this.made.pop()
      undone++
    }
    // moves the game was loaded with and that are gone now no longer hold back the clocks
    if ((this.settings.given ?? 0) > this.ply) this.settings = { ...this.settings, given: this.ply }
    // the clocks run again from now, unless too few moves are left for them to have started
    this.since = null
    this.overdue = 0
    this.resume()
    return undone
  }

  pgn(d = new Date()): string {
    const score = !this.result ? '*' : this.result.winner === null ? '1/2-1/2' : this.result.winner === 'w' ? '1-0' : '0-1'
    const c = this.opening()
    for (const m of this.history) c.move(m.san)
    const pad = (n: number) => String(n).padStart(2, '0')
    c.setHeader('Event', 'Casual game')
    c.setHeader('Site', 'Grand Strategy')
    c.setHeader('Date', `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}`)
    c.setHeader('White', this.nameOf('w'))
    c.setHeader('Black', this.nameOf('b'))
    for (const [tag, value] of Object.entries(this.settings.record ?? {})) c.setHeader(tag, value.replace(/[\\"]/g, '\\$&'))
    c.setHeader('Result', score)
    return c.pgn()
  }

  save(): SavedGame {
    this.tick()
    return { settings: this.settings, moves: this.history.map((m) => m.lan), clock: this.clock, result: this.result, ...(this.learnt ? { learnt: this.learnt } : {}) }
  }

  /** Goes on from a loaded position or game, with full clocks. */
  static load(settings: Settings, { start, moves, result, record }: Pick<Setup, 'start' | 'moves' | 'result' | 'record'>, now?: () => number): Game {
    const s: Settings = { ...settings, start, given: moves.length, record: result ? record : undefined }
    return Game.restore({ settings: s, moves, clock: new Game(s).clock, result }, now)
  }

  static restore(s: SavedGame, now?: () => number): Game {
    const g = new Game(s.settings, now)
    for (const m of s.moves) g.push(m)
    g.clock = s.clock
    g.result = s.result
    if (Array.isArray(s.learnt?.seen)) g.learnt = s.learnt
    g.resume()
    return g
  }
}
export { DEFAULT_POSITION }
