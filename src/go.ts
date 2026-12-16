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
}
export interface GoResult {
  winner: Stone
  reason: 'points' | 'resignation'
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
}

export const otherStone = (s: Stone): Stone => (s === 'b' ? 'w' : 'b')
const code = (s: Stone) => (s === 'b' ? 1 : 2)
/** The columns are lettered A to T without I, as on every go board, and the rows numbered from Black's side. */
const LETTERS = 'ABCDEFGHJKLMNOPQRST'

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

interface Ply {
  board: Int8Array
  /** stones each side has taken so far */
  taken: { b: number; w: number }
  /** the point just played, or -1 for a pass or the start */
  last: number
  /** the stones this move took off the board */
  captured: number[]
}

export class Go {
  readonly size: GoSize
  readonly moves: string[] = []
  /** points whose stones are marked dead, while counting and once counted */
  readonly dead = new Set<number>()
  counting = false
  result: GoResult | null = null
  private plies: Ply[]
  /** every whole-board position seen, for positional superko */
  private seen = new Map<string, number>()

  constructor(readonly settings: GoSettings) {
    this.size = settings.size
    const empty = new Int8Array(this.size * this.size)
    this.plies = [{ board: empty, taken: { b: 0, w: 0 }, last: -1, captured: [] }]
    this.remember(empty)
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
  /** stones the last move took */
  get captured(): number[] {
    return this.plies[this.plies.length - 1].captured
  }
  /** Black moves first */
  get turn(): Stone {
    return this.moves.length % 2 === 0 ? 'b' : 'w'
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
  }
  private forget(board: Int8Array) {
    const k = this.key(board)
    const n = (this.seen.get(k) ?? 1) - 1
    if (n) this.seen.set(k, n)
    else this.seen.delete(k)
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
      if (this.seen.has(this.key(board))) return 'ko'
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
      const { board, taken } = this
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
    const taken = { ...this.taken }
    taken[this.turn] += a.captured.length
    this.plies.push({ board: a.board, taken, last: p, captured: a.captured })
    this.moves.push(this.name(p))
    this.remember(a.board)
    return true
  }
  /** Takes back the last move; from the counting it goes back to play first, and past the end of a resigned game. */
  undo(): boolean {
    if (this.result?.reason === 'resignation') {
      this.result = null
      return true
    }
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
    this.result = { winner: s.b.total > s.w.total ? 'b' : 'w', reason: 'points', margin }
    return this.result
  }

  // ---- keeping -----------------------------------------------------------
  save(): SavedGo {
    return { settings: this.settings, moves: [...this.moves], dead: [...this.dead].map((p) => this.name(p)), counting: this.counting, result: this.result }
  }
  static restore(s: SavedGo): Go {
    if (!SIZES.includes(s.settings.size)) throw new Error(`No go board is ${s.settings.size} lines wide`)
    const go = new Go(s.settings)
    for (const m of s.moves) if (!go.play(m)) throw new Error(`The move ${m} is not legal here`)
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
    const re = this.result ? `RE[${this.result.winner.toUpperCase()}+${this.result.reason === 'resignation' ? 'R' : this.result.margin}]` : ''
    const moves = this.moves.map((m, i) => `;${i % 2 ? 'W' : 'B'}[${m === 'pass' ? '' : sgfPoint(m)}]`).join('')
    return `(;GM[1]FF[4]CA[UTF-8]SZ[${this.size}]KM[${this.settings.komi}]RU[${rules}]${re}${moves})`
  }
}
