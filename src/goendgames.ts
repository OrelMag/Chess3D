/**
 * Endgames of go to practise. Each is a 9×9 position in which everything is settled but a few points along the borders,
 * so that the rest can be read to the last point: `Solver` plays every order of moves out and counts the area. Komi is
 * set so that Black, the player, wins by half a point with the best play and with nothing less. The positions come from
 * the computer's games against itself (`tools/goendgames/build.mjs`). No DOM.
 */
import { Go } from './go'
import { ENDGAME_LIST } from './goendgamelist'
import type { Branch, GoProblem } from './goproblems'

export interface GoEndgame {
  id: string
  b: string[]
  w: string[]
  /** how far Black is ahead on the board after the best play of both, without komi */
  best: number
}
export const GO_ENDGAMES: readonly GoEndgame[] = ENDGAME_LIST
export const goEndgameBy = (id: string) => GO_ENDGAMES.find((e) => e.id === id) ?? null
export const endgameKomi = (e: Pick<GoEndgame, 'best'>) => e.best - 0.5
/** Komi in words: where White is ahead on the board it is Black who receives points. */
export const komiSaid = (komi: number) => `${komi > 0 ? 'White' : 'Black'} receives ${Math.abs(komi)} points`
export const endgameKey = (id: string) => `endgame-${id}`

const PASS = -1
/** more positions than this and a page would be kept waiting */
const MOST = 300_000
/** Thrown for a position that this solver is not for. */
export class Unsolvable extends Error {}

/**
 * The empty points where something is still to be played: in regions that both colours touch, no more than two steps
 * from a stone of each. What lies further inside is out of reach until the stones come nearer.
 */
export function openPoints(board: ArrayLike<number>, n: number): number[] {
  const near = neighbours(n)
  const done = new Uint8Array(n * n)
  const out: number[] = []
  const close = (q: number, colour: number) => near[q].some((r) => board[r] === colour || near[r].some((s) => board[s] === colour))
  for (let p = 0; p < n * n; p++) {
    if (board[p] || done[p]) continue
    const region = [p]
    done[p] = 1
    let touches = 0
    for (let i = 0; i < region.length; i++)
      for (const q of near[region[i]])
        if (board[q]) touches |= board[q]
        else if (!done[q]) (done[q] = 1), region.push(q)
    if (touches === 3) out.push(...region.filter((q) => close(q, 1) && close(q, 2)))
  }
  return out.sort((a, b) => a - b)
}
const tables = new Map<number, number[][]>()
function neighbours(n: number): number[][] {
  let t = tables.get(n)
  if (!t) {
    t = Array.from({ length: n * n }, (_, p) => {
      const x = p % n
      return [x > 0 ? p - 1 : -1, x < n - 1 ? p + 1 : -1, p >= n ? p - n : -1, p < n * (n - 1) ? p + n : -1].filter((q) => q >= 0)
    })
    tables.set(n, t)
  }
  return t
}

/** A number for each colour on each point, and for whose turn it is: a board's key is their mixture. The same every time. */
const [HIGH, LOW] = (() => {
  let x = 0x9e3779b9
  const next = () => ((x ^= x << 13), (x ^= x >>> 17), (x ^= x << 5), x >>> 0)
  return [Uint32Array.from({ length: 1100 }, next), Uint32Array.from({ length: 1100 }, next)]
})()
const TURN = 1090
/** how sure a remembered value is: exact, or no less, or no more than it says */
const [EXACT, LEAST, MOSTLY] = [0, 1, 2]

/**
 * Reads a nearly finished board out, by a search that keeps what it has read (alpha-beta with a memory). Stones are played
 * only on the points that were open at first (`openPoints`), and where a chain in atari is taken or saved: to play
 * elsewhere in settled ground is worth no more than a pass under area counting. Throwing a stone in, to be
 * taken at once, is not read.
 */
export class Solver {
  readonly size: number
  private near: number[][]
  /** by a board's key: the value, times 4, and how sure it is */
  private known = new Map<number, number>()
  /** the boards on the way to the one being read: none may come back, as area counting has it here */
  private way = new Map<number, number>()
  private board: Uint8Array
  private high = 0
  private low = 0
  private read = 0
  private open: number[]
  /** `begun` is the board the open points are taken from; `before`, boards the game has seen, which may not come back either */
  constructor(begun: ArrayLike<number>, before: readonly ArrayLike<number>[] = []) {
    this.size = Math.sqrt(begun.length)
    this.open = openPoints(begun, this.size)
    this.near = neighbours(this.size)
    this.board = new Uint8Array(begun.length)
    for (const b of before) {
      this.lay(b)
      this.way.set(this.key(), 1)
    }
  }
  get positions() {
    return this.read
  }
  private lay(b: ArrayLike<number>) {
    this.board = Uint8Array.from(b)
    this.high = this.low = 0
    for (let p = 0; p < b.length; p++) if (b[p]) this.mix(p * 2 + b[p])
  }
  private mix(i: number) {
    this.high ^= HIGH[i]
    this.low ^= LOW[i]
  }
  /** 53 bits, as many as a number holds */
  private key() {
    return (this.high >>> 11) * 4294967296 + (this.low >>> 0)
  }
  private set(p: number, colour: number) {
    if (this.board[p]) this.mix(p * 2 + this.board[p])
    this.board[p] = colour
    if (colour) this.mix(p * 2 + colour)
  }
  /** Puts a stone down and takes off what it takes; the stones taken, or null, with nothing changed, where the rules forbid it. */
  private put(p: number, side: 1 | 2): number[] | null {
    if (this.board[p]) return null
    this.set(p, side)
    const took: number[] = []
    for (const q of this.near[p])
      if (this.board[q] === 3 - side) {
        const c = this.dead(q)
        if (c) for (const s of c) this.set(s, 0), took.push(s)
      }
    if (!took.length && this.dead(p)) {
      this.set(p, 0)
      return null
    }
    return took
  }
  private lift(p: number, side: 1 | 2, took: number[]) {
    this.set(p, 0)
    for (const s of took) this.set(s, 3 - side)
  }
  /** the stones of a chain without liberties, or null when it has one */
  private dead(p: number): number[] | null {
    const { board, near } = this
    const c = [p]
    const seen = new Uint8Array(board.length)
    seen[p] = 1
    for (let i = 0; i < c.length; i++)
      for (const q of near[c[i]]) {
        if (!board[q]) return null
        if (board[q] === board[p] && !seen[q]) (seen[q] = 1), c.push(q)
      }
    return c
  }
  /** The board after a stone, or null where the rules forbid it. */
  after(board: ArrayLike<number>, p: number, side: 1 | 2): Uint8Array | null {
    this.lay(board)
    return this.put(p, side) ? this.board.slice() : null
  }
  /** Whether a stone on `p` takes a single one that could be taken back at once, but for the rule of ko. */
  ko(board: ArrayLike<number>, p: number, side: 1 | 2): boolean {
    this.lay(board)
    return this.put(p, side)?.length === 1 && this.near[p].every((q) => this.board[q] !== side) && this.near[p].filter((q) => !this.board[q]).length === 1
  }
  /** the points worth a stone: the last liberty of any chain first, then what is open */
  worth(board: ArrayLike<number>): number[] {
    const out = new Set<number>()
    const done = new Uint8Array(board.length)
    for (let p = 0; p < board.length; p++) {
      if (!board[p] || done[p]) continue
      const chain = [p]
      done[p] = 1
      const libs = new Set<number>()
      for (let i = 0; i < chain.length; i++)
        for (const q of this.near[chain[i]])
          if (!board[q]) libs.add(q)
          else if (board[q] === board[p] && !done[q]) (done[q] = 1), chain.push(q)
      if (libs.size === 1) for (const q of libs) out.add(q)
    }
    for (const p of this.open) if (!board[p]) out.add(p)
    return [...out]
  }
  /** Whether the chain at `p` has one liberty only. */
  private atari(p: number): boolean {
    const { board, near } = this
    const c = [p]
    const seen = new Uint8Array(board.length)
    seen[p] = 1
    let libs = 0
    for (let i = 0; i < c.length; i++)
      for (const q of near[c[i]]) {
        if (seen[q]) continue
        if (!board[q]) {
          seen[q] = 1
          if (++libs > 1) return false
        } else if (board[q] === board[p]) (seen[q] = 1), c.push(q)
      }
    return true
  }
  /** Black's area less White's, as the board stands. */
  count(board: ArrayLike<number>): number {
    const done = new Uint8Array(board.length)
    let sum = 0
    for (let p = 0; p < board.length; p++) {
      if (board[p]) {
        sum += board[p] === 1 ? 1 : -1
        continue
      }
      if (done[p]) continue
      const region = [p]
      done[p] = 1
      let touches = 0
      for (let i = 0; i < region.length; i++)
        for (const q of this.near[region[i]])
          if (board[q]) touches |= board[q]
          else if (!done[q]) (done[q] = 1), region.push(q)
      sum += touches === 1 ? region.length : touches === 2 ? -region.length : 0
    }
    return sum
  }
  /** Black's area less White's once both have played their best, `side` moving next. */
  value(board: ArrayLike<number>, side: 1 | 2, passed = false): number {
    this.lay(board)
    const sign = side === 1 ? 1 : -1
    return sign * this.search(side, passed, -100, 100)
  }
  /** what the board is worth to `side`, who moves next, as far as it lies between `low` and `high` */
  private search(side: 1 | 2, passed: boolean, low: number, high: number): number {
    const here = this.key()
    this.mix(TURN + side + (passed ? 2 : 0))
    const key = this.key()
    this.mix(TURN + side + (passed ? 2 : 0))
    const old = this.known.get(key)
    if (old !== undefined) {
      const how = old & 3
      const v = old >> 2
      if (how === EXACT || (how === LEAST && v >= high) || (how === MOSTLY && v <= low)) return v
    }
    if (++this.read > MOST) throw new Unsolvable('too much is open')
    const [from, most] = [low, high]
    this.way.set(here, (this.way.get(here) ?? 0) + 1)
    let best = -Infinity
    const other: 1 | 2 = side === 1 ? 2 : 1
    for (const p of this.worth(this.board)) {
      const took = this.put(p, side)
      if (!took) continue
      // nobody puts stones where they are taken at once, unless they take some first
      if ((took.length || !this.atari(p)) && !this.way.has(this.key())) {
        const v = -this.search(other, false, -most, -low)
        if (v > best) best = v
        if (v > low) low = v
      }
      this.lift(p, side, took)
      if (low >= most) break
    }
    if (low < most) {
      const v = passed ? (side === 1 ? 1 : -1) * this.count(this.board) : -this.search(other, true, -most, -low)
      if (v > best) best = v
    }
    const n = this.way.get(here)! - 1
    if (n) this.way.set(here, n)
    else this.way.delete(here)
    this.known.set(key, best * 4 + (best <= from ? MOSTLY : best >= most ? LEAST : EXACT))
    return best
  }
  /**
   * Whether the reading holds together: every move of the next `deep` half-moves, read afresh, is worth what its position
   * says, and none that is right begins a ko. A board that may not come back makes a value depend on the way to it, and
   * where that matters this fails; what a ko is worth depends on it always.
   */
  static holds(begun: ArrayLike<number>, board: ArrayLike<number>, side: 1 | 2, deep: number): boolean {
    const all = new Solver(begun).moves(board, side)
    if (all[0].value !== new Solver(begun).value(board, side)) return false
    if (!deep) return true
    return all.every(({ p, value }) => {
      const next = p < 0 ? board : new Solver(begun).after(board, p, side)!
      if (p >= 0 && new Solver(begun).value(next, other(side)) !== value) return false
      // only play that is right on both sides goes on
      if (p < 0 || value !== all[0].value) return true
      return !new Solver(begun).ko(board, p, side) && Solver.holds(begun, next, other(side), deep - 1)
    })
  }
  /** What each move leads to, passing (-1) among them, the best for `side` first. */
  moves(board: ArrayLike<number>, side: 1 | 2): { p: number; value: number }[] {
    const out = [{ p: PASS, value: this.value(board, other(side), true) }]
    this.lay(board)
    const here = this.key()
    this.way.set(here, (this.way.get(here) ?? 0) + 1)
    for (const p of this.worth(board)) {
      const next = this.after(board, p, side)
      if (next && (next.some((v, q) => !v && board[q]) || !this.atari(p)) && !this.way.has(this.key())) out.push({ p, value: this.value(next, other(side)) })
    }
    const n = this.way.get(here)! - 1
    if (n) this.way.set(here, n)
    else this.way.delete(here)
    const sign = side === 1 ? -1 : 1
    return out.sort((a, b) => sign * (a.value - b.value))
  }
}
const other = (side: 1 | 2): 1 | 2 => (side === 1 ? 2 : 1)

// ---- as a problem ------------------------------------------------------------------
/**
 * An endgame as a go problem (`goproblems.ts`), whose lines are read out as they are asked for: Black may play whatever
 * loses nothing, White answers with the best there is, and it is solved once nothing is left that Black could gain.
 */
export function endgameProblem(e: GoEndgame): GoProblem {
  const go = new Go({ size: 9, scoring: 'area', komi: 0, setup: { b: e.b, w: e.w } })
  const solver = new Solver(go.board)
  const komi = endgameKomi(e)
  const branches = (board: ArrayLike<number>, side: 1 | 2): Branch[] => {
    const all = solver.moves(board, side)
    const right = all.filter((m) => m.p !== PASS && m.value === all[0].value)
    // White does not begin a ko where something else is as good
    const plain = right.filter((m) => !solver.ko(board, m.p, side))
    const these = plain.length ? plain : right
    if (!these.length) return [branch('pass', board, other(side))]
    return these.map((m) => branch(go.name(m.p), solver.after(board, m.p, side)!, other(side)))
  }
  const branch = (m: string, board: ArrayLike<number>, next: 1 | 2): Branch => {
    const now = solver.count(board)
    // over once Black gains nothing by going on, and White neither where it is White's move
    const over = next === 1 ? solver.moves(board, 1).every((q) => q.value <= now) && solver.value(board, 2) === now : solver.value(board, 2) === now && solver.value(board, 1) === now
    if (over) {
      return { m, ok: 1, c: `Nothing is left to gain. On the board ${now > 0 ? `Black is ahead by ${now}` : now ? `White is ahead by ${-now}` : 'both have the same'}, and ${komiSaid(komi)}: Black wins by half a point.` }
    }
    let k: Branch[] | undefined
    return {
      m,
      get k() {
        return (k ??= branches(board, next))
      },
    }
  }
  let k: Branch[] | undefined
  return {
    id: endgameKey(e.id),
    level: 'easy',
    b: e.b,
    w: e.w,
    get k() {
      return (k ??= branches(go.board, 1))
    },
  }
}
/** Points given up by Black's last move in a game of this endgame, for a move that is none of its lines'. */
export function givenUp(e: GoEndgame, before: ArrayLike<number>, after: ArrayLike<number>): number {
  const go = new Go({ size: 9, scoring: 'area', komi: 0, setup: { b: e.b, w: e.w } })
  const solver = new Solver(go.board)
  return solver.value(before, 1) - solver.value(after, 2)
}
/** The one asked for, or the first not solved yet. */
export const pickGoEndgame = (id: string, solved: ReadonlySet<string>, last?: string): GoEndgame =>
  goEndgameBy(id) ?? GO_ENDGAMES.find((e) => !solved.has(endgameKey(e.id)) && e.id !== last) ?? GO_ENDGAMES[(GO_ENDGAMES.findIndex((e) => e.id === last) + 1) % GO_ENDGAMES.length]
