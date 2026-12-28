/**
 * The rules of go: stones, liberties, captures, ko, passing and counting.  Knows nothing about pixels.
 *
 * Two ways of counting, chosen for each game:
 * - area (Chinese): every live stone and every empty point it surrounds counts; ko is positional superko,
 *   so no move may bring back any whole-board position seen before.
 * - territory (Japanese): only surrounded empty points count, plus the stones taken; ko is the simple ko,
 *   which forbids only retaking at once.
 * Either way neutral points (dame) belong to nobody, and points that both sides' live stones touch are neutral,
 * so a seki with shared liberties counts for nobody. The eyes of a group in seki, which Japanese rules
 * also leave uncounted, are counted here as territory.
 */
import { GoClock, type GoClockState, type GoTime } from './goclock'
import type { Learnt } from './goideas'
export type Stone = 'b' | 'w'
export type Scoring = 'area' | 'territory'
export type GoSize = 9 | 13 | 19
export const SIZES: GoSize[] = [9, 13, 19]
export const KOMI: Record<Scoring, number> = { area: 7.5, territory: 6.5 }

export interface GoSettings {
  size: GoSize
  scoring: Scoring
  /** points White receives for moving second */
  komi: number
  /** stones on the board before the first move: handicap stones, or a position from a file */
  setup?: { b: string[]; w: string[] }
  /** who moves first, when it is not Black: White does after handicap stones */
  first?: Stone
  /** how many handicap stones Black was given */
  handicap?: number
  /** the players' names, from a file */
  names?: { b?: string; w?: string }
  /** the sides the computer plays, each with the rank of the people it plays like (as KataGo writes it: 5k, 2d) */
  computer?: { b?: string; w?: string }
  /** how long the computer may think over a move (a \`Thinking\` of gosearch.ts); at once when left out */
  think?: string
  /** a friend plays the other colour from their own browser; `me` is the colour played here */
  online?: { id: string; me: Stone }
  /** the time each side has, in a timed game */
  time?: GoTime
  /** capture go (`capturego.ts`): whoever has taken this many stones first has won, and nobody passes */
  capture?: number
  /** a problem (`goproblems.ts`), which Black solves and whose White answers from its lines */
  problem?: GoProblemSettings
  /** the game's place in the library, once it has one */
  entry?: string
  /** the task of the go teacher's session that this is (`markOf` in teacher.ts); whatever starts another game from these settings must drop it */
  taught?: string
  /** what the coach does in this game, where that is not the player's own choice */
  coach?: string
}
export interface GoProblemSettings {
  id: string
  /** a wrong move or the answer was asked for along the way */
  missed?: boolean
  /** it was solved, or its answer shown */
  done?: 'solved' | 'shown'
  /** a step of the lessons (`course.ts`), of the first ones when no book is named */
  course?: { step: number; book?: string }
  /** a corner sequence (`corners.ts`) instead of one of the collection: the side played, and the way the corner lies */
  corner?: { side: 'hold' | 'visit'; way: number }
  /** an endgame to practise (`goendgames.ts`), under its own number */
  endgame?: boolean
  /** not from the collection but from a game of the player's own (`lessons.ts`) */
  lesson?: {
    /** moves on the board before the one to be found, and who is to find it */
    at: number
    me: Stone
    played: string
    better: string
    against: string
    when: number
    /** another move, found good, or not good enough and why */
    fine?: string
    wrong?: { move: string; why: string }
  }
}
export interface GoResult {
  /** null for a tie, which a whole komi from a game record allows */
  winner: Stone | null
  reason: 'points' | 'resignation' | 'time' | 'capture'
  /** by how many points, when counted */
  margin?: number
}
export interface GoScore {
  /** for each side: points surrounded, stones on the board (area) or taken (territory), komi, and the total */
  b: { territory: number; stones: number; prisoners: number; komi: number; total: number }
  w: { territory: number; stones: number; prisoners: number; komi: number; total: number }
  /** who each point counts for: 0 nobody, 1 Black, 2 White */
  owner: Int8Array
}
export interface SavedGo {
  settings: GoSettings
  moves: string[]
  /** points whose stones were marked dead while counting */
  dead: string[]
  /** the moves are over and the players are counting */
  counting: boolean
  result: GoResult | null
  /** what each side had left in a timed game */
  clock?: GoClockState | null
  /** the result a file gives for its game, which was counted elsewhere */
  recorded?: GoResult | null
  /** what the coach saw the player find and miss, in a guided game */
  learnt?: Learnt
}

export const otherStone = (s: Stone): Stone => (s === 'b' ? 'w' : 'b')
const code = (s: Stone) => (s === 'b' ? 1 : 2)
/** The columns are lettered A to T without I, as on every go board, and the rows numbered from Black's side. */
/** the letters of the columns, from Black's left: I is left out, so that it is not taken for J or 1 */
export const LETTERS = 'ABCDEFGHJKLMNOPQRST'

/** Star points: the corners' 3-3 on 9×9, 4-4 otherwise, with the sides and middle on 19 and the middle on 9 and 13. */
export function starPoints(size: GoSize): [number, number][] {
  const e = size === 9 ? 2 : 3
  const m = (size - 1) / 2
  const far = size - 1 - e
  const corners: [number, number][] = [
    [e, e],
    [far, e],
    [e, far],
    [far, far],
  ]
  if (size === 19)
    return [
      ...corners,
      [m, e],
      [e, m],
      [m, m],
      [far, m],
      [m, far],
    ]
  return [...corners, [m, m]]
}

/**
 * Where handicap stones go, as Black sees the board: the far right corner and the near left first, so that
 * neither player has both near corners; the middle once the corners are taken and the number is odd; then the sides.
 */
export function handicapPoints(size: GoSize, n: number): [number, number][] {
  const e = size === 9 ? 2 : 3
  const m = (size - 1) / 2
  const f = size - 1 - e
  const corners: [number, number][] = [[f, f], [e, e], [f, e], [e, f]]
  const sides: [number, number][] = [[e, m], [f, m], [m, e], [m, f]]
  const most = size === 9 ? 5 : 9
  n = Math.max(0, Math.min(most, n))
  if (n < 2) return []
  if (n <= 4) return corners.slice(0, n)
  const middle: [number, number][] = n % 2 ? [[m, m]] : []
  return [...corners, ...sides.slice(0, n - 4 - middle.length), ...middle]
}
/** The most handicap stones a board takes. */
export const mostHandicap = (size: GoSize) => (size === 9 ? 5 : 9)
/** Komi in a handicap game: half a point against ties; under area counting White also gets a point for each stone. */
export const handicapKomi = (scoring: Scoring, n: number) => (n >= 2 ? (scoring === 'area' ? n : 0) + 0.5 : KOMI[scoring])

interface Ply {
  board: Int8Array
  /** stones each side has taken so far */
  taken: { b: number; w: number }
  /** the point just played, or -1 for a pass or the start */
  last: number
  /** the stones this move took off the board */
  captured: number[]
}

/** A number for each colour on each point, drawn at random but always the same, for `sumOf`. */
const WEIGHTS = (() => {
  let s = 20_261_223
  const next = () => (s = (Math.imul(s, 1_103_515_245) + 12_345) >>> 0)
  return Array.from({ length: 19 * 19 * 3 }, (_, i) => (i % 3 ? next() * 1024 + (next() >>> 22) : 0))
})()
/** A number for a whole board: the same for the same stones, and all but never the same for others. */
function sumOf(board: Int8Array): number {
  let sum = 0
  for (let p = 0; p < board.length; p++) sum += WEIGHTS[3 * p + board[p]]
  return sum
}

export class Go {
  readonly size: GoSize
  readonly moves: string[] = []
  /** kept with the game, and of no weight in it (`goideas.ts`) */
  learnt?: Learnt
  /** points whose stones are marked dead, while counting and once counted */
  readonly dead = new Set<number>()
  counting = false
  result: GoResult | null = null
  /** in a timed game; the page says whose time runs, and when */
  readonly clock: GoClock | null
  private plies: Ply[]
  /** every whole-board position seen, for positional superko */
  private seen = new Map<string, number>()
  /** their sums (`sumOf`): a position whose sum is not here is new */
  private sums = new Map<number, number>()

  constructor(readonly settings: GoSettings) {
    this.size = settings.size
    this.clock = settings.time ? new GoClock(settings.time) : null
    const start = new Int8Array(this.size * this.size)
    for (const [colour, list] of [[1, settings.setup?.b ?? []], [2, settings.setup?.w ?? []]] as const)
      for (const name of list) {
        const p = this.parse(name)
        if (p === null) throw new Error(`There is no point ${name} on a board of ${this.size} lines`)
        start[p] = colour
      }
    this.plies = [{ board: start, taken: { b: 0, w: 0 }, last: -1, captured: [] }]
    this.remember(start)
  }

  get board(): Int8Array {
    return this.plies[this.plies.length - 1].board
  }
  get taken() {
    return this.plies[this.plies.length - 1].taken
  }
  /** the point last played, or -1 */
  get last(): number {
    return this.plies[this.plies.length - 1].last
  }
  /** The board as it was `n` moves ago, or as it began when there were fewer. */
  boardAgo(n: number): Int8Array {
    return this.plies[Math.max(0, this.plies.length - 1 - n)].board
  }
  /** The position after the first `i` moves: its board, the stones each side had taken, and the point last played. */
  positionAt(i: number): { board: Int8Array; taken: { b: number; w: number }; last: number } {
    const { board, taken, last } = this.plies[Math.max(0, Math.min(i, this.plies.length - 1))]
    return { board, taken, last }
  }
  /** Who made each move so far, in order. */
  colourOf(i: number): Stone {
    const first = this.settings.first ?? 'b'
    return i % 2 === 0 ? first : otherStone(first)
  }
  /**
   * The point the side to move may not take back at once: where a single stone was just taken by a single stone
   * that now stands in atari. -1 when there is none.
   */
  get koPoint(): number {
    const { captured, last, board } = this
    if (captured.length !== 1 || last < 0) return -1
    const own = this.chain(board, last)
    return own.stones.length === 1 && own.liberties === 1 ? captured[0] : -1
  }
  /** The stones on a board of this size that could be taken with the next move: those with one liberty left. */
  inAtari(board: Int8Array = this.board): Set<number> {
    const out = new Set<number>()
    const done = new Set<number>()
    for (let p = 0; p < board.length; p++) {
      if (!board[p] || done.has(p)) continue
      const { stones, liberties } = this.chain(board, p)
      for (const s of stones) {
        done.add(s)
        if (liberties === 1) out.add(s)
      }
    }
    return out
  }
  /** The points the side to move may not play on because of ko, of either rule. */
  get closed(): number[] {
    if (this.counting || this.result) return []
    // a stone that takes one can bring a position back, so the points beside a stone in atari are tried
    const near = new Set([...this.inAtari()].flatMap((s) => this.neighbours(s)))
    // and a stone that takes nothing can, where every position counts and that very stone was taken since: the sum tells
    if (this.settings.scoring === 'area') {
      const now = sumOf(this.board)
      for (let p = 0; p < this.board.length; p++) if (this.sums.has(now + WEIGHTS[3 * p + code(this.turn)])) near.add(p)
    }
    return [...near].filter((p) => !this.board[p] && this.why(p) === 'ko')
  }
  /** The chain through `p`, and how many liberties it has, on any board of this size. */
  chainAt(board: Int8Array, p: number) {
    return this.chain(board, p)
  }
  /** the points next to `p` */
  around(p: number): number[] {
    return this.neighbours(p)
  }

  /** stones the last move took */
  get captured(): number[] {
    return this.plies[this.plies.length - 1].captured
  }
  /** Black moves first, unless White begins, as after handicap stones */
  get turn(): Stone {
    const first = this.settings.first ?? 'b'
    return this.moves.length % 2 === 0 ? first : otherStone(first)
  }
  get over(): boolean {
    return this.result !== null
  }
  /** the stone on a point, or null */
  at(p: number): Stone | null {
    const v = this.board[p]
    return v === 1 ? 'b' : v === 2 ? 'w' : null
  }

  // ---- points ------------------------------------------------------------
  point(x: number, y: number): number {
    return y * this.size + x
  }
  xy(p: number): [number, number] {
    return [p % this.size, Math.floor(p / this.size)]
  }
  /** a point's name, such as D4: x from the left as Black sees it, y from Black's edge */
  name(p: number): string {
    const [x, y] = this.xy(p)
    return LETTERS[x] + (y + 1)
  }
  parse(name: string): number | null {
    const m = /^([A-HJ-T])(\d{1,2})$/i.exec(name.trim())
    if (!m) return null
    const x = LETTERS.indexOf(m[1].toUpperCase())
    const y = Number(m[2]) - 1
    return x < this.size && y >= 0 && y < this.size ? this.point(x, y) : null
  }
  private neighbours(p: number): number[] {
    const n = this.size
    const x = p % n
    const out: number[] = []
    if (x > 0) out.push(p - 1)
    if (x < n - 1) out.push(p + 1)
    if (p >= n) out.push(p - n)
    if (p < n * (n - 1)) out.push(p + n)
    return out
  }
  /** The chain of stones joined to `p`, and how many liberties it has. */
  private chain(board: Int8Array, p: number): { stones: number[]; liberties: number } {
    const colour = board[p]
    const stones = [p]
    const inChain = new Set(stones)
    const libs = new Set<number>()
    for (let i = 0; i < stones.length; i++)
      for (const q of this.neighbours(stones[i])) {
        if (board[q] === 0) libs.add(q)
        else if (board[q] === colour && !inChain.has(q)) {
          inChain.add(q)
          stones.push(q)
        }
      }
    return { stones, liberties: libs.size }
  }
  private key(board: Int8Array): string {
    return String.fromCharCode(...board.map((v) => 48 + v))
  }
  private remember(board: Int8Array) {
    const k = this.key(board)
    this.seen.set(k, (this.seen.get(k) ?? 0) + 1)
    const s = sumOf(board)
    this.sums.set(s, (this.sums.get(s) ?? 0) + 1)
  }
  private forget(board: Int8Array) {
    const k = this.key(board)
    const n = (this.seen.get(k) ?? 1) - 1
    if (n) this.seen.set(k, n)
    else this.seen.delete(k)
    const s = sumOf(board)
    const m = (this.sums.get(s) ?? 1) - 1
    if (m) this.sums.set(s, m)
    else this.sums.delete(s)
  }

  // ---- moves -------------------------------------------------------------
  /** What playing at `p` would leave on the board, or why it may not be played. */
  private attempt(p: number): { board: Int8Array; captured: number[] } | 'occupied' | 'suicide' | 'ko' {
    if (this.board[p] !== 0) return 'occupied'
    const me = code(this.turn)
    const them = 3 - me
    const board = this.board.slice()
    board[p] = me
    // stones taken come off before the stone's own liberties are counted, so taking is never suicide
    const captured: number[] = []
    for (const q of this.neighbours(p))
      if (board[q] === them) {
        const c = this.chain(board, q)
        if (c.liberties === 0) for (const s of c.stones) if (board[s]) (board[s] = 0), captured.push(s)
      }
    if (this.chain(board, p).liberties === 0) return 'suicide'
    if (this.settings.scoring === 'area') {
      // the sum first: the key is slow to make, and this is asked of every point before each look of the network
      if (this.sums.has(sumOf(board)) && this.seen.has(this.key(board))) return 'ko'
    } else {
      // simple ko: the position before the opponent's last move may not come back at once
      const before = this.plies[this.plies.length - 2]?.board
      if (before && this.key(before) === this.key(board)) return 'ko'
    }
    return { board, captured }
  }
  /** Why a stone may not go on `p` now, or null when it may. */
  why(p: number): 'occupied' | 'suicide' | 'ko' | 'over' | null {
    if (this.counting || this.result) return 'over'
    const a = this.attempt(p)
    return typeof a === 'string' ? a : null
  }
  legal(p: number): boolean {
    return this.why(p) === null
  }
  /** Plays a stone, a pass ('pass') or a point's name; says whether it was legal. Two passes in a row begin the counting. */
  play(move: number | string): boolean {
    if (this.counting || this.result) return false
    if (move === 'pass') {
      if (this.settings.capture) return false
      const { board, taken } = this
      this.clock?.moved(this.turn)
      const passedBefore = this.moves[this.moves.length - 1] === 'pass'
      this.plies.push({ board, taken, last: -1, captured: [] })
      this.moves.push('pass')
      if (passedBefore) this.count()
      return true
    }
    const p = typeof move === 'number' ? move : this.parse(move)
    if (p === null || p < 0 || p >= this.board.length) return false
    const a = this.attempt(p)
    if (typeof a === 'string') return false
    this.clock?.moved(this.turn)
    const taken = { ...this.taken }
    taken[this.turn] += a.captured.length
    this.plies.push({ board: a.board, taken, last: p, captured: a.captured })
    this.moves.push(this.name(p))
    this.remember(a.board)
    const { capture } = this.settings
    if (capture) {
      const mover = otherStone(this.turn)
      // a side that cannot move has lost as well: it may not pass
      if (taken[mover] >= capture || !this.board.some((_, q) => this.legal(q))) this.result = { winner: mover, reason: 'capture' }
    }
    return true
  }
  /** Takes back the last move; from the counting it goes back to play first, and past the end of a resigned game. */
  undo(): boolean {
    // a fallen flag stays down: there is no time left to play on with
    if (this.result?.reason === 'time') return false
    // the finished game stays in the library as it ended: what is played from here is another
    if (this.result) delete this.settings.entry
    if (this.result?.reason === 'resignation') {
      this.result = null
      // resigned after both had passed: a stone played on two passes could never be loaded again
      if (this.moves.at(-1) === 'pass' && this.moves.at(-2) === 'pass') this.resume()
      return true
    }
    // the stone that won the game comes off again
    if (this.result?.reason === 'capture') this.result = null
    if (this.counting || this.result) {
      this.resume()
      return true
    }
    if (!this.moves.length) return false
    const ply = this.plies.pop()!
    if (this.moves.pop() !== 'pass') this.forget(ply.board)
    return true
  }
  resign(who: Stone) {
    if (this.result) return
    this.counting = false
    this.dead.clear()
    this.result = { winner: otherStone(who), reason: 'resignation' }
  }

  /** A side's time is up. */
  flag(who: Stone) {
    if (this.result) return
    this.counting = false
    this.dead.clear()
    this.result = { winner: otherStone(who), reason: 'time' }
  }

  // ---- counting ----------------------------------------------------------
  /** Two passes: the players now mark the dead stones. */
  private count() {
    this.counting = true
    this.dead.clear()
  }
  /** Back to play, as when the players disagree about what is dead. */
  resume() {
    this.counting = false
    this.result = null
    this.dead.clear()
    // the next move answers the passes, so the last one no longer counts towards ending the game
    if (this.moves[this.moves.length - 1] === 'pass' && this.moves[this.moves.length - 2] === 'pass') this.undo()
  }
  /**
   * Marks a group dead, or alive again. A group is the stones of one colour that reach one another
   * through empty points without crossing the other colour: the stones left inside someone's territory.
   */
  toggleDead(p: number): boolean {
    if (!this.counting || !this.board[p]) return false
    const colour = this.board[p]
    const reach = [p]
    const met = new Set(reach)
    for (let i = 0; i < reach.length; i++)
      for (const q of this.neighbours(reach[i]))
        if (!met.has(q) && (this.board[q] === 0 || this.board[q] === colour)) {
          met.add(q)
          reach.push(q)
        }
    const stones = reach.filter((q) => this.board[q] === colour)
    const kill = !this.dead.has(p)
    for (const s of stones) kill ? this.dead.add(s) : this.dead.delete(s)
    return true
  }
  /** Counts the board as it stands, with the stones marked dead taken off. */
  score(): GoScore {
    const n = this.board.length
    const board = this.board.slice()
    const prisoners = { b: this.taken.b, w: this.taken.w }
    for (const p of this.dead) {
      if (board[p] === 1) prisoners.w++
      if (board[p] === 2) prisoners.b++
      board[p] = 0
    }
    const owner = new Int8Array(n)
    const done = new Uint8Array(n)
    for (let p = 0; p < n; p++) {
      if (board[p]) {
        owner[p] = board[p]
        continue
      }
      if (done[p]) continue
      const region = [p]
      done[p] = 1
      let touches = 0
      for (let i = 0; i < region.length; i++)
        for (const q of this.neighbours(region[i])) {
          if (board[q]) touches |= board[q]
          else if (!done[q]) {
            done[q] = 1
            region.push(q)
          }
        }
      // an empty region touching only one colour is theirs; touching both, or none, it is nobody's
      const who = touches === 1 || touches === 2 ? touches : 0
      for (const q of region) owner[q] = who
    }
    const side = (c: 1 | 2, s: Stone) => {
      let territory = 0
      let stones = 0
      for (let p = 0; p < n; p++)
        if (owner[p] === c) {
          if (board[p]) stones++
          else territory++
        }
      const komi = s === 'w' ? this.settings.komi : 0
      const area = this.settings.scoring === 'area'
      return {
        territory,
        stones: area ? stones : 0,
        prisoners: area ? 0 : prisoners[s],
        komi,
        total: territory + (area ? stones : prisoners[s]) + komi,
      }
    }
    // on the board the stones still stand where they are counted, so owner shows the live stones too
    return { b: side(1, 'b'), w: side(2, 'w'), owner }
  }
  /** The players agree on the dead stones: the game ends on the count. */
  agree(): GoResult {
    const s = this.score()
    const margin = Math.abs(s.b.total - s.w.total)
    this.result = { winner: !margin ? null : s.b.total > s.w.total ? 'b' : 'w', reason: 'points', margin }
    return this.result
  }

  // ---- keeping -----------------------------------------------------------
  save(): SavedGo {
    return { settings: this.settings, moves: [...this.moves], dead: [...this.dead].map((p) => this.name(p)), counting: this.counting, result: this.result, ...(this.clock ? { clock: this.clock.save() } : {}), ...(this.learnt ? { learnt: this.learnt } : {}) }
  }
  static restore(s: SavedGo): Go {
    if (!SIZES.includes(s.settings.size)) throw new Error(`No go board is ${s.settings.size} lines wide`)
    // games kept before the computer could play both sides named the one side it played
    const old = s.settings.computer as { colour?: Stone; rank?: string } | undefined
    const go = new Go(old?.colour ? { ...s.settings, computer: { [old.colour]: old.rank } } : s.settings)
    for (const m of s.moves) if (!go.play(m)) throw new Error(`The move ${m} is not legal here`)
    if (s.clock) go.clock?.set(s.clock)
    if (Array.isArray(s.learnt?.seen)) go.learnt = s.learnt
    if (s.counting || s.result?.reason === 'points') {
      go.counting = true
      for (const d of s.dead) {
        const p = go.parse(d)
        if (p !== null && go.board[p]) go.dead.add(p)
      }
    }
    if (s.result) {
      go.result = s.result
      go.counting = s.result.reason === 'points'
    }
    return go
  }
  /** The game as SGF, the file every go program reads. */
  sgf(): string {
    const sgfPoint = (name: string) => {
      const p = this.parse(name)!
      const [x, y] = this.xy(p)
      // SGF counts rows from the top
      return String.fromCharCode(97 + x) + String.fromCharCode(97 + (this.size - 1 - y))
    }
    const rules = this.settings.scoring === 'area' ? 'Chinese' : 'Japanese'
    const re = this.result && !this.result.winner ? 'RE[0]' : this.result ? `RE[${this.result.winner!.toUpperCase()}+${this.result.reason === 'resignation' ? 'R' : this.result.reason === 'time' ? 'T' : (this.result.margin ?? '')}]` : ''
    const first = this.settings.first ?? 'b'
    const moves = this.moves.map((m, i) => `;${(i % 2 ? otherStone(first) : first).toUpperCase()}[${m === 'pass' ? '' : sgfPoint(m)}]`).join('')
    const { setup, handicap, names, time } = this.settings
    const list = (tag: string, points: string[] | undefined) => (points?.length ? tag + points.map((p) => `[${sgfPoint(p)}]`).join('') : '')
    const text = (s: string) => s.replace(/[\\\]]/g, (c) => '\\' + c)
    const head =
      (time ? `TM[${time.main}]OT[${time.periods ? `${time.periods}x${time.period} byo-yomi` : `${time.increment} fischer`}]` : '') +
      (handicap ? `HA[${handicap}]` : '') +
      list('AB', setup?.b) +
      list('AW', setup?.w) +
      (first === 'w' ? 'PL[W]' : '') +
      (names?.b ? `PB[${text(names.b)}]` : '') +
      (names?.w ? `PW[${text(names.w)}]` : '')
    return `(;GM[1]FF[4]CA[UTF-8]SZ[${this.size}]KM[${this.settings.komi}]RU[${rules}]${head}${re}${moves})`
  }
}

// ---- reading SGF ---------------------------------------------------------
type SgfNode = Record<string, string[]>
interface SgfTree {
  nodes: SgfNode[]
  children: SgfTree[]
}
/** Reads the trees of an SGF file; values keep their escapes undone. */
function sgfTrees(text: string): SgfTree[] {
  let i = 0
  const space = () => {
    while (i < text.length && /\s/.test(text[i])) i++
  }
  const tree = (): SgfTree => {
    // at '('
    i++
    let t: SgfTree = { nodes: [], children: [] }
    // the trees around this one. No function that calls itself: a file nested deep enough would use up the stack
    const around: SgfTree[] = []
    for (;;) {
      space()
      const c = text[i]
      if (c === ';') {
        i++
        const node: SgfNode = {}
        let key = ''
        for (;;) {
          space()
          const d = text[i]
          if (d !== undefined && /[A-Za-z]/.test(d)) {
            key = ''
            while (i < text.length && /[A-Za-z]/.test(text[i])) key += text[i++]
            // old files write lower-case letters inside names: only the capitals count
            key = key.replace(/[a-z]/g, '')
          } else if (d === '[') {
            i++
            let value = ''
            while (i < text.length && text[i] !== ']') {
              if (text[i] === '\\') i++
              value += text[i++]
            }
            i++
            ;(node[key] ??= []).push(value)
          } else break
        }
        t.nodes.push(node)
      } else if (c === '(') {
        i++
        const child: SgfTree = { nodes: [], children: [] }
        t.children.push(child)
        around.push(t)
        t = child
      } else if (c === ')') {
        i++
        if (!around.length) return t
        t = around.pop()!
      } else if (c === undefined) return around[0] ?? t
      else throw new Error('This file is not a go record (SGF) that can be read.')
    }
  }
  const all: SgfTree[] = []
  for (;;) {
    space()
    if (i >= text.length) return all
    if (text[i] !== '(') {
      i++
      continue
    }
    all.push(tree())
  }
}

/**
 * The points a record's komi stands for. Some sites write hundredths (650), and some the stones by which Chinese counting shifts,
 * half as many as the points (3.75, or 375): no komi in points is that large or ends in a quarter.
 */
function komiOf(text: string | undefined): number | undefined {
  let komi = Number(text || NaN)
  if (!Number.isFinite(komi)) return undefined
  if (Math.abs(komi) >= 100) komi /= 100
  return Math.abs(komi % 0.5) === 0.25 ? 2 * komi : komi
}
/**
 * Reads a game of go from SGF: the board, rules, komi, setup and handicap stones, players and the moves of the main line.
 * Explains, as an Error, what keeps it from being played here.
 */
export function readSgf(text: string): SavedGo {
  const tree = sgfTrees(text)[0]
  if (!tree?.nodes.length) throw new Error('This is not a go record (SGF).')
  const nodes: SgfNode[] = []
  for (let t: SgfTree | undefined = tree; t; t = t.children[0]) for (const node of t.nodes) nodes.push(node)
  const root = nodes[0]
  const one = (key: string) => root[key]?.[0]?.trim()
  if (one('GM') && one('GM') !== '1') throw new Error('This record is of another game, not go.')
  const size = Number((one('SZ') ?? '19').split(':')[0]) as GoSize
  if (!SIZES.includes(size)) throw new Error(`This game is on a board of ${size} lines. Only 9×9, 13×13 and 19×19 can be played here.`)
  const rules = (one('RU') ?? '').toLowerCase()
  const komi = komiOf(one('KM'))
  const scoring: Scoring = /japan|korea/.test(rules) ? 'territory' : rules ? 'area' : komi !== undefined && komi % 1 === 0.5 && Math.floor(komi) === 6 ? 'territory' : 'area'
  const point = (v: string) => {
    if (v === '' || (v === 'tt' && size <= 19)) return 'pass'
    const x = v.charCodeAt(0) - 97
    const row = v.charCodeAt(1) - 97
    if (!(x >= 0 && x < size && row >= 0 && row < size)) throw new Error(`The point [${v}] is not on the board.`)
    return LETTERS[x] + (size - row)
  }
  const handicap = Number(one('HA') ?? 0) || 0
  const stone = (v: string) => {
    const p = point(v)
    if (p === 'pass') throw new Error(`The point [${v}] is not on the board.`)
    return p
  }
  // both corners of a rectangle are looked at before it is filled in: damaged ones could span the whole of Unicode
  const stones = (list: string[] = []) => list.flatMap((v) => (v.split(':').forEach(stone), expand(v))).map(stone)
  const setup = { b: stones(root.AB), w: stones(root.AW) }
  const moves: string[] = []
  let first: Stone | undefined = one('PL') === 'W' ? 'w' : one('PL') === 'B' ? 'b' : undefined
  for (const node of nodes) {
    if (node !== root && (node.AB || node.AW || node.AE)) throw new Error('Stones are added to the board in the middle of this game, which cannot be played here.')
    const colour = node.B ? 'b' : node.W ? 'w' : null
    if (!colour) continue
    first ??= colour
    // play went on after both passed, as when the dead stones were disputed: the passes are taken back as
    // `resume` does, both when the side that passed first moves next, the second alone when the other side does
    if (moves.length >= 2 && moves.at(-1) === 'pass' && moves.at(-2) === 'pass') moves.splice(-(colour === (moves.length % 2 === 0 ? first : otherStone(first)) ? 2 : 1))
    const expected = moves.length % 2 === 0 ? first : otherStone(first)
    // two moves in a row by one side: the other passed without it being written down
    if (colour !== expected) moves.push('pass')
    moves.push(point((node.B ?? node.W)![0].trim()))
  }
  first ??= setup.b.length && !setup.w.length ? 'w' : 'b'
  const names = { b: one('PB'), w: one('PW') }
  const settings: GoSettings = {
    size,
    scoring,
    komi: komi ?? (handicap >= 2 ? handicapKomi(scoring, handicap) : KOMI[scoring]),
    ...(setup.b.length || setup.w.length ? { setup } : {}),
    ...(first === 'w' ? { first } : {}),
    ...(handicap >= 2 ? { handicap } : {}),
    ...(names.b || names.w ? { names } : {}),
  }
  const re = /^([BW])\+(R|Resign|T|Time|[\d.]+)/i.exec(one('RE') ?? '')
  const result: GoResult | null = re ? (/^r/i.test(re[2]) ? { winner: re[1].toLowerCase() as Stone, reason: 'resignation' } : /^t/i.test(re[2]) ? { winner: re[1].toLowerCase() as Stone, reason: 'time' } : { winner: re[1].toLowerCase() as Stone, reason: 'points', margin: Number(re[2]) }) : null
  const saved: SavedGo = { settings, moves, dead: [], counting: false, result: null }
  // play it through once, so that an illegal move is found now and named
  const go = new Go(settings)
  moves.forEach((m, i) => {
    if (!go.play(m)) throw new Error(`Move ${i + 1}, ${m}, is not legal here.`)
  })
  // a result by resignation or on time stands; a count needs the dead stones, which the file does not give, so it is shown as a note
  if (result && result.reason !== 'points') saved.result = result
  return { ...saved, recorded: result }
}
/** A rectangle of points written as [aa:cc] stands for all of them. */
function expand(v: string): string[] {
  const [a, b] = v.split(':')
  if (!b) return [a]
  const out: string[] = []
  for (let x = Math.min(a.charCodeAt(0), b.charCodeAt(0)); x <= Math.max(a.charCodeAt(0), b.charCodeAt(0)); x++)
    for (let y = Math.min(a.charCodeAt(1), b.charCodeAt(1)); y <= Math.max(a.charCodeAt(1), b.charCodeAt(1)); y++) out.push(String.fromCharCode(x, y))
  return out
}
