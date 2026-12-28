/**
 * Whether stones can be caught, read out move by move: ladders, nets, throw-ins and short races, for the exercises of
 * the go teacher (`tools/teacher`). It looks only at moves near the stones chased, and says no where it runs out of
 * patience, so what it calls caught is caught by the moves it tries; the network has the last word on both. No DOM.
 */

export interface Way {
  /** half-moves until the stones are off the board, with the best resistance; Infinity where they get away */
  plies: number
  /** the moves of both sides, the attacker's first */
  line: number[]
}
const OUT = Infinity
/** moves in a line that threaten nothing at once, as the first of a net: more than two are more than a player reads */
const QUIET = 2
/** a number for each stone on each point; a board's sum tells it from every other */
const STONES = Array.from({ length: 3 * 361 }, (_, i) => Math.floor((Math.abs(Math.sin(i * 12.9898 + 4.1414)) * 43758.5453 % 1) * 2 ** 44))

export class Chase {
  board: Int8Array
  /** the point a ko forbids for one move, or -1 */
  private ko = -1
  private left = 0
  /** what was read before: the shortest way, or up to what depth there is none */
  private known = new Map<number, { way: Way } | { none: number }>()
  private sum = 0
  private target = -1
  private around: number[][]

  constructor(board: ArrayLike<number>, readonly size: number, private patience = 60_000, /** looks at positions in all */ private most = Infinity) {
    this.board = Int8Array.from(board)
    for (const [p, v] of this.board.entries()) if (v) this.sum += STONES[3 * p + v]
    this.around = Array.from(this.board, (_, p) => {
      const [x, y] = [p % size, Math.floor(p / size)]
      return [x > 0 ? p - 1 : -1, x < size - 1 ? p + 1 : -1, y > 0 ? p - size : -1, y < size - 1 ? p + size : -1].filter((q) => q >= 0)
    })
  }

  private put(p: number, c: number) {
    this.board[p] = c
    this.sum += STONES[3 * p + c]
  }
  private lift(p: number) {
    this.sum -= STONES[3 * p + this.board[p]]
    this.board[p] = 0
  }
  chain(p: number): { stones: number[]; libs: number[] } {
    const c = this.board[p]
    const stones = [p]
    const libs: number[] = []
    const seen = new Set(stones)
    for (let i = 0; i < stones.length; i++)
      for (const q of this.around[stones[i]]) {
        if (seen.has(q)) continue
        if (!this.board[q]) seen.add(q), libs.push(q)
        else if (this.board[q] === c) seen.add(q), stones.push(q)
      }
    return { stones, libs }
  }

  /** Plays for `c`, and gives what is needed to take it back; null where the rules forbid it. */
  play(p: number, c: number): { taken: number[]; ko: number } | null {
    if (this.board[p] || p === this.ko) return null
    this.put(p, c)
    const taken: number[] = []
    for (const q of this.around[p]) {
      if (this.board[q] !== 3 - c) continue
      const { stones, libs } = this.chain(q)
      if (!libs.length) for (const s of stones) this.lift(s), taken.push(s)
    }
    const own = this.chain(p)
    if (!own.libs.length) {
      this.lift(p)
      return null
    }
    const back = { taken, ko: this.ko }
    this.ko = taken.length === 1 && own.stones.length === 1 && own.libs.length === 1 ? taken[0] : -1
    return back
  }
  undo(p: number, c: number, back: { taken: number[]; ko: number }) {
    this.lift(p)
    for (const s of back.taken) this.put(s, 3 - c)
    this.ko = back.ko
  }

  /** What the attacker may try: the liberties, then the points round them, and stones of his own that must be looked after. */
  attacks(p: number, quiet: boolean): number[] {
    const { stones, libs } = this.chain(p)
    const out = new Set(libs)
    if (!quiet) return [...out]
    for (const l of libs) for (const q of this.around[l]) if (!this.board[q]) out.add(q)
    for (const s of stones)
      for (const q of this.around[s])
        if (this.board[q] === 3 - this.board[p]) {
          const c = this.chain(q)
          if (c.libs.length === 1) for (const l of c.libs) out.add(l)
        }
    return [...out]
  }
  /** What the side chased may try. */
  private defences(p: number, atari: boolean): number[] {
    const { stones, libs } = this.chain(p)
    const out = new Set(libs)
    for (const s of stones)
      for (const q of this.around[s])
        if (this.board[q] === 3 - this.board[p]) {
          const c = this.chain(q)
          if (c.libs.length === 1 || (!atari && c.libs.length === 2)) for (const l of c.libs) out.add(l)
        }
    if (!atari) for (const l of libs) for (const q of this.around[l]) if (!this.board[q]) out.add(q)
    return [...out]
  }

  /** Reads on, unless this position has been read as far before. */
  private read(who: 'attack' | 'defend', p: number, deep: number, quiet: number): Way {
    // sums stay far below what a number holds exactly, so that these small ones can be told apart in it
    const key = ((this.sum % 2 ** 34) * 362 + this.ko + 1) * 6 + (who === 'attack' ? 3 : 0) + quiet
    const old = this.known.get(key)
    if (old && 'way' in old && old.way.plies <= deep) return old.way
    if (old && 'none' in old && old.none >= deep) return { plies: OUT, line: [] }
    const w = who === 'attack' ? this.attack(p, deep, quiet) : this.defend(p, deep, quiet)
    // what was given up is not known
    if (w.plies < OUT) this.known.set(key, { way: w })
    else if (this.left >= 0) this.known.set(key, { none: deep })
    return w
  }
  private attack(p: number, deep: number, quiet: number): Way {
    const d = this.board[p]
    const { libs } = this.chain(p)
    if (--this.left < 0 || deep <= 0) return { plies: OUT, line: [] }
    if (libs.length === 1 && libs[0] !== this.ko) return { plies: 1, line: libs }
    if (libs.length > 4) return { plies: OUT, line: [] }
    let best: Way = { plies: OUT, line: [] }
    for (const m of this.attacks(p, quiet > 0)) {
      const back = this.play(m, 3 - d)
      if (!back) continue
      const calm = this.chain(p).libs.length > 1
      if (!calm || quiet > 0) {
        const w = this.read('defend', p, Math.min(deep, best.plies) - 1, quiet - (calm ? 1 : 0))
        if (w.plies + 1 < best.plies) best = { plies: w.plies + 1, line: [m, ...w.line] }
      }
      this.undo(m, 3 - d, back)
    }
    return best
  }
  private defend(p: number, deep: number, quiet: number): Way {
    const d = this.board[p]
    const { libs } = this.chain(p)
    if (--this.left < 0 || deep <= 0 || libs.length > 4) return { plies: OUT, line: [] }
    let longest: Way = { plies: 0, line: [] }
    for (const m of this.defences(p, libs.length === 1)) {
      const back = this.play(m, d)
      if (!back) continue
      const w = this.read('attack', p, deep - 1, quiet)
      this.undo(m, d, back)
      if (w.plies === OUT) return { plies: OUT, line: [m] }
      if (w.plies + 1 > longest.plies) longest = { plies: w.plies + 1, line: [m, ...w.line] }
    }
    // it may also be best to leave things as they are, as in a seki
    if (libs.length > 1) {
      const ko = this.ko
      this.ko = -1
      const w = this.read('attack', p, deep - 1, quiet)
      this.ko = ko
      if (w.plies === OUT) return w
      if (!longest.plies) longest = { plies: w.plies + 1, line: [] }
    } else if (!longest.plies) longest = { plies: 1, line: [] }
    return longest
  }

  /** How the stones at `p` are caught with the attacker to move, or with their owner to move. */
  caught(p: number, first: 'attacker' | 'owner', deep = 23): Way {
    if (p !== this.target) this.known.clear()
    this.target = p
    // the shortest way is looked for first: it is the one to show, and most are short
    for (let d = first === 'attacker' ? 1 : 2; d <= deep; d += 2) {
      this.left = Math.min(this.patience, this.most)
      const had = this.left
      const w = this.read(first === 'attacker' ? 'attack' : 'defend', p, d, QUIET)
      this.most -= had - Math.max(0, this.left)
      if (w.plies < OUT) return w
      if (this.left < 0) break
    }
    return { plies: OUT, line: [] }
  }
  /** nothing more is read, and what was not found is not known to be missing */
  get spent() {
    return this.most <= 0
  }
  /** Every first move that catches the stones at `p`, with how it goes on. */
  catches(p: number, tries: Iterable<number>, deep = 23): { move: number; way: Way }[] {
    const d = this.board[p]
    const out: { move: number; way: Way }[] = []
    for (const m of tries) {
      const back = this.play(m, 3 - d)
      if (!back) continue
      const gone = this.board[p] !== d
      const way = gone ? { plies: 0, line: [] } : this.caught(p, 'owner', deep - 1)
      this.undo(m, 3 - d, back)
      if (way.plies < OUT) out.push({ move: m, way })
    }
    return out
  }
  /** Every move with which their owner saves the stones at `p`. */
  saves(p: number, tries: Iterable<number>, deep = 23): number[] {
    const d = this.board[p]
    return [...tries].filter((m) => {
      const back = this.play(m, d)
      if (!back) return false
      const w = this.caught(p, 'attacker', deep)
      this.undo(m, d, back)
      return w.plies === OUT
    })
  }
  /** The empty points at most this many lines from the chain at `p`, and the last liberties of its neighbours. */
  near(p: number, far = 2): Set<number> {
    const { stones } = this.chain(p)
    const out = new Set<number>()
    for (const [q, v] of this.board.entries()) {
      if (v) continue
      if (stones.some((s) => Math.max(Math.abs((s % this.size) - (q % this.size)), Math.abs(Math.floor(s / this.size) - Math.floor(q / this.size))) <= far)) out.add(q)
    }
    for (const s of stones)
      for (const q of this.around[s])
        if (this.board[q] === 3 - this.board[p]) {
          const c = this.chain(q)
          if (c.libs.length <= 2) for (const l of c.libs) out.add(l)
        }
    return out
  }
}
