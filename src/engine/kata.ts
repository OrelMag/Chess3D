/**
 * What KataGo's human-like network is told about a position, and how a move is chosen from what it says.
 * No DOM: the network itself runs in `kata.worker.ts`.
 *
 * The inputs follow KataGo's own (python/katago/game/features.py, version 7 of its features, and the version 1 metadata
 * of sgfmetadata.py), on a 19×19 grid: a smaller board takes its corner, with the mask off elsewhere.
 * Rows run from Black's side here, the other way from KataGo's; the network was trained on every reflection of the board,
 * so it sees the same game.
 *
 * Two inputs are simplified. Ladders are read by a search of our own, with the same questions KataGo asks. The area
 * planes, which only area counting uses, give each stone to its owner and each empty region to the one colour that
 * surrounds it; KataGo also hands stones inside territory that can never be lost to the territory's owner.
 */
import { otherStone, type Go, type Stone } from '../go'

export const GRID = 19
export const SPATIAL = 22
export const GLOBAL = 19
export const META = 192
/** the pass, after the 361 points */
export const PASS = GRID * GRID

/**
 * Ranks the network imitates, strongest first: professionals, then 9 dan to 20 kyu on KGS. KataGo numbers them from
 * 1, for 9 dan, to 29, for 20 kyu; professionals are 1 too, and told apart by where their games come from.
 */
export const PRO = 'pro'
/** Above them, not a rank at all: KataGo's own network, which learnt from its own games and plays to win. */
export const KATA = 'kata'
export const RANKS = [KATA, PRO, ...Array.from({ length: 29 }, (_, i) => (i < 9 ? `${9 - i}d` : `${i - 8}k`))]
export const inverseRank = (rank: string) => Math.max(1, RANKS.indexOf(rank) - 1)
/** Those that read deep when given time: the others would play far above their rank. */
export const readsDeep = (rank: string | null | undefined) => rank === PRO || rank === KATA
/** A rank for people: "5 kyu", "2 dan", "professional", "KataGo". */
export const rankName = (rank: string) => (rank === KATA ? 'KataGo' : rank === PRO ? 'professional' : rank.replace(/(\d+)k/, '$1 kyu').replace(/(\d+)d/, '$1 dan'))

export interface Inputs {
  spatial: Float32Array
  global: Float32Array
  meta: Float32Array
}

// ---- reading ladders ------------------------------------------------------------
/** A board for reading ahead: stones are put down and taken back in place. */
export class Scratch {
  readonly n: number
  private near: number[][]
  constructor(
    readonly board: Int8Array,
    n: number,
  ) {
    this.n = n
    this.near = Array.from({ length: n * n }, (_, p) => {
      const x = p % n
      const out: number[] = []
      if (x > 0) out.push(p - 1)
      if (x < n - 1) out.push(p + 1)
      if (p >= n) out.push(p - n)
      if (p < n * (n - 1)) out.push(p + n)
      return out
    })
  }
  around(p: number) {
    return this.near[p]
  }
  /** The stones joined to `p` and their liberties. */
  chain(p: number): { stones: number[]; libs: number[] } {
    const b = this.board
    const colour = b[p]
    const stones = [p]
    const seen = new Set(stones)
    const libs = new Set<number>()
    for (let i = 0; i < stones.length; i++)
      for (const q of this.near[stones[i]]) {
        if (b[q] === 0) libs.add(q)
        else if (b[q] === colour && !seen.has(q)) {
          seen.add(q)
          stones.push(q)
        }
      }
    return { stones, libs: [...libs] }
  }
  /** The point that may not be played next, because it would take back a ko at once; -1 when there is none. */
  private ko = -1
  /** the ko point before each move not yet undone */
  private kos: number[] = []
  /** Puts a stone down and takes what it captures; null when it would be suicide or retake a ko. Returns what `undo` needs. */
  play(p: number, colour: number): number[] | null {
    if (p === this.ko) return null
    const b = this.board
    b[p] = colour
    const taken: number[] = []
    for (const q of this.near[p])
      if (b[q] === 3 - colour) {
        const c = this.chain(q)
        if (!c.libs.length) for (const s of c.stones) if (b[s]) (b[s] = 0), taken.push(s)
      }
    const own = this.chain(p)
    if (!own.libs.length) {
      b[p] = 0
      return null
    }
    // without the ko rule a ladder past a ko is read as taking and retaking for ever, which once ran out of stack
    this.kos.push(this.ko)
    this.ko = taken.length === 1 && own.stones.length === 1 && own.libs.length === 1 ? taken[0] : -1
    return taken
  }
  undo(p: number, colour: number, taken: number[]) {
    this.ko = this.kos.pop() ?? -1
    this.board[p] = 0
    for (const s of taken) this.board[s] = 3 - colour
  }
}

/** Nodes a ladder may cost before it is taken to be no ladder. */
const LADDER_BUDGET = 3000
/** Moves the defender may make before it is taken to be no ladder. One running corner to corner on 19×19 takes 36. */
const LADDER_DEPTH = 100

/**
 * Whether the chain at `p` dies in a ladder: the attacker keeps it in atari, and it cannot reach three liberties
 * by running or by taking stones. With `defenderFirst` the chain has one liberty and is to move; otherwise it has two
 * and the attacker moves, and the moves that work are returned.
 */
function ladder(s: Scratch, p: number, defenderFirst: boolean): { captured: boolean; working: number[] } {
  const d = s.board[p]
  const a = 3 - d
  let budget = LADDER_BUDGET
  let depth = 0
  const defend = (): boolean => {
    if (--budget < 0 || depth >= LADDER_DEPTH) return false
    const { stones, libs } = s.chain(p)
    if (libs.length !== 1) return libs.length === 0
    // run out at the liberty, or take a neighbouring chain in atari
    const tries = new Set<number>(libs)
    for (const st of stones)
      for (const q of s.around(st))
        if (s.board[q] === a) {
          const c = s.chain(q)
          if (c.libs.length === 1) tries.add(c.libs[0])
        }
    for (const t of tries) {
      const taken = s.play(t, d)
      if (!taken) continue
      const after = s.chain(p).libs.length
      depth++
      const dies = after >= 3 ? false : after === 2 ? attack() : true
      depth--
      s.undo(t, d, taken)
      if (!dies) return false
    }
    return true
  }
  const attack = (): boolean => {
    if (--budget < 0) return false
    for (const t of s.chain(p).libs) if (atari(t)) return true
    return false
  }
  const atari = (t: number): boolean => {
    const taken = s.play(t, a)
    if (!taken) return false
    const dies = s.chain(p).libs.length === 1 && defend()
    s.undo(t, a, taken)
    return dies
  }
  if (defenderFirst) return { captured: defend(), working: [] }
  const working = s.chain(p).libs.filter((t) => {
    budget = LADDER_BUDGET
    return atari(t)
  })
  return { captured: working.length > 0, working }
}

/**
 * The ladder against the chain at `p` written out: with two liberties the attacker begins, with one its owner does.
 * `line` is the points played in turn, to the capture or to where it gets out. Unlike `ladder`, which the network's
 * inputs need as KataGo has them, it says when it gave up reading instead of taking that for an escape.
 */
export function ladderLine(board: Int8Array, n: number, p: number): { outcome: 'caught' | 'escapes' | 'unknown'; line: number[] } {
  const s = new Scratch(board.slice(), n)
  const d = board[p]
  const a = 3 - d
  let budget = LADDER_BUDGET
  type Way = { dies: boolean; line: number[] }
  const longer = (x: Way | null, y: Way) => (!x || y.line.length > x.line.length ? y : x)
  const defend = (): Way => {
    const { stones, libs } = s.chain(p)
    const tries = new Set<number>(libs)
    for (const st of stones)
      for (const q of s.around(st))
        if (s.board[q] === a) {
          const c = s.chain(q)
          if (c.libs.length === 1) tries.add(c.libs[0])
        }
    let last: Way | null = null
    for (const t of tries) {
      if (--budget < 0) break
      const taken = s.play(t, d)
      if (!taken) continue
      const now = s.chain(p).libs
      const w: Way = now.length > 2 ? { dies: false, line: [] } : now.length === 2 ? attack() : { dies: true, line: now }
      s.undo(t, d, taken)
      const way = { dies: w.dies, line: [t, ...w.line] }
      if (!w.dies) return way
      last = longer(last, way)
    }
    // it cannot move at all: the next stone takes it
    return last ?? { dies: true, line: libs }
  }
  const attack = (): Way => {
    let last: Way | null = null
    for (const t of s.chain(p).libs) {
      if (--budget < 0) break
      const taken = s.play(t, a)
      if (!taken) continue
      const w: Way = s.chain(p).libs.length === 1 ? defend() : { dies: false, line: [] }
      s.undo(t, a, taken)
      const way = { dies: w.dies, line: [t, ...w.line] }
      if (w.dies) return way
      last = longer(last, way)
    }
    return last ?? { dies: false, line: [] }
  }
  const libs = s.chain(p).libs.length
  if (libs !== 1 && libs !== 2) return { outcome: 'escapes', line: [] }
  const w = libs === 1 ? defend() : attack()
  return budget < 0 ? { outcome: 'unknown', line: [] } : { outcome: w.dies ? 'caught' : 'escapes', line: w.line }
}

/** Every chain of one or two liberties that dies in a ladder, with the moves that start the ladder against a chain of two. */
export function ladders(board: Int8Array, n: number): { laddered: Set<number>; working: Map<number, number[]> } {
  const s = new Scratch(board.slice(), n)
  const laddered = new Set<number>()
  const working = new Map<number, number[]>()
  const done = new Set<number>()
  for (let p = 0; p < n * n; p++) {
    if (!board[p] || done.has(p)) continue
    const c = s.chain(p)
    for (const st of c.stones) done.add(st)
    if (c.libs.length !== 1 && c.libs.length !== 2) continue
    const r = ladder(s, p, c.libs.length === 1)
    if (!r.captured) continue
    for (const st of c.stones) {
      laddered.add(st)
      working.set(st, r.working)
    }
  }
  return { laddered, working }
}

/** Who each point is counted for, simply: stones are their owner's, empty regions the one colour's that surrounds them. */
function area(board: Int8Array, n: number): Int8Array {
  const s = new Scratch(board, n)
  const owner = new Int8Array(n * n)
  const done = new Uint8Array(n * n)
  for (let p = 0; p < n * n; p++) {
    if (board[p]) owner[p] = board[p]
    if (board[p] || done[p]) continue
    const region = [p]
    done[p] = 1
    let touches = 0
    for (let i = 0; i < region.length; i++)
      for (const q of s.around(region[i])) {
        if (board[q]) touches |= board[q]
        else if (!done[q]) {
          done[q] = 1
          region.push(q)
        }
      }
    if (touches === 1 || touches === 2) for (const q of region) owner[q] = touches
  }
  return owner
}

// ---- the board's own size -------------------------------------------------------
/**
 * The network takes a grid of any size (`tools/goai/export.py`), and a look costs about the points it is given, so it
 * is shown only the board's corner of the grid: a 9×9 look then costs half a 19×19 one. Its answers are put back in
 * their places on the grid, where everything else reads them, and are the same, as the mask hides the rest anyway.
 */
/** The board's size, from the mask (plane 0), which covers the corner the board takes. */
export function boardIn(spatial: Float32Array) {
  let n = 0
  while (n < GRID && spatial[n] === 1) n++
  return n
}
/** The planes cut to the `n`×`n` corner. */
export function cut(spatial: Float32Array, n: number) {
  if (n === GRID) return spatial
  const out = new Float32Array(SPATIAL * n * n)
  for (let c = 0; c < SPATIAL; c++)
    for (let y = 0; y < n; y++)
      out.set(spatial.subarray(c * GRID * GRID + y * GRID, c * GRID * GRID + y * GRID + n), c * n * n + y * n)
  return out
}
/** An answer for the `n`×`n` corner put back on the grid: off the board nothing may be played, and nobody owns it. */
export function widen(policy: Float32Array, ownership: Float32Array, n: number) {
  if (n === GRID) return { policy, ownership }
  const p = new Float32Array(PASS + 1).fill(-1e9)
  const o = new Float32Array(GRID * GRID)
  for (let q = 0; q < n * n; q++) {
    p[toGrid(q, n)] = policy[q]
    o[toGrid(q, n)] = ownership[q]
  }
  p[PASS] = policy[n * n]
  return { policy: p, ownership: o }
}
/** An answer for the whole grid, the board in its corner, cleared off the board: nothing may be played there, and nobody owns it. */
export function offBoard(policy: Float32Array, ownership: Float32Array, n: number) {
  if (n === GRID) return
  for (let g = 0; g < GRID * GRID; g++)
    if (g % GRID >= n || Math.floor(g / GRID) >= n) {
      policy[g] = -1e9
      ownership[g] = 0
    }
}

// ---- the inputs -----------------------------------------------------------------
/** Where a point of the game lies on the network's grid, and back. */
export const toGrid = (p: number, n: number) => Math.floor(p / n) * GRID + (p % n)
export const fromGrid = (g: number, n: number) => {
  const x = g % GRID
  const y = Math.floor(g / GRID)
  return x < n && y < n ? y * n + x : -1
}

/** The days from 1970 to a date, which KataGo gives the network as waves of many lengths. */
const daysTo = (y: number, m: number, d: number) => (Date.UTC(y, m - 1, d) - Date.UTC(1970, 0, 1)) / 86_400_000

/**
 * KataGo's description of a game between two players of `rank`, in its version 1 encoding: for a rank, a game on
 * KGS in 2020, after AlphaGo changed the openings people play (its profile `rank_9d`); for professionals, a game of
 * 2023 from Go4Go's records of professional games (its profile `proyear_2023`).
 */
export function metadata(rank: string, area: number): Float32Array {
  const m = new Float32Array(META)
  // KataGo's own network passes over all this
  const pro = readsDeep(rank)
  const inv = inverseRank(rank)
  // both players are people, ranked, of the same rank
  m[0] = m[1] = 1
  for (let i = 0; i < Math.min(inv, 34); i++) m[6 + i] = m[6 + 34 + i] = 1
  // KGS does not say whether a game was rated; a professional game is
  m[74] = pro ? 0 : 0.5
  // professional records give no time control; on KGS, 20 minutes, then five periods of 30 seconds
  const [main, period, periods] = pro ? [0, 0, 0] : [1200, 30, 5]
  m[pro ? 75 : 79] = 1
  m[82] = 0.4 * (Math.log(main + 60) - 6.5)
  m[83] = 0.3 * (Math.log(period + 1) - 3)
  m[84] = 0.5 * (Math.log(periods + 2) - 1.5)
  m[85] = 0.25 * (Math.log(0 + 2) - 1.5)
  m[86] = 0.5 * Math.log(area / 361)
  const days = pro ? daysTo(2023, 6, 1) : daysTo(2020, 3, 1)
  let wave = 7
  const factor = Math.pow(80000, 1 / 31)
  for (let i = 0; i < 32; i++) {
    const turns = days / wave
    m[87 + i * 2] = Math.cos(turns * 2 * Math.PI)
    m[87 + i * 2 + 1] = Math.sin(turns * 2 * Math.PI)
    wave *= factor
  }
  // the source: KGS is 2, Go4Go 6
  m[151 + (pro ? 6 : 2)] = 1
  return m
}

/** The network's inputs for the side to move in `go`, imitating players of `rank`. */
export function encode(go: Go, rank: string): Inputs {
  const n = go.size
  const spatial = new Float32Array(SPATIAL * GRID * GRID)
  const global = new Float32Array(GLOBAL)
  const plane = (c: number, p: number) => (spatial[c * GRID * GRID + toGrid(p, n)] = 1)
  const me: Stone = go.turn
  const pla = me === 'b' ? 1 : 2
  const opp = 3 - pla
  const board = go.board
  const seen = new Map<number, number>()
  for (let p = 0; p < n * n; p++) {
    plane(0, p)
    if (!board[p]) continue
    plane(board[p] === pla ? 1 : 2, p)
    let libs = seen.get(p)
    if (libs === undefined) {
      const c = go.chainAt(board, p)
      for (const s of c.stones) seen.set(s, c.liberties)
      libs = c.liberties
    }
    if (libs >= 1 && libs <= 3) plane(2 + libs, p)
  }
  if (go.koPoint >= 0) plane(6, go.koPoint)
  // the last five moves, as long as they alternate back from the opponent's
  const moves = go.moves
  for (let k = 1; k <= 5 && k <= moves.length; k++) {
    const i = moves.length - k
    if (go.colourOf(i) !== (k % 2 ? otherStone(me) : me)) break
    if (moves[i] === 'pass') global[k - 1] = 1
    else plane(8 + k, go.parse(moves[i])!)
  }
  // ladders now, a move ago and two moves ago
  const now = ladders(board, n)
  for (const p of now.laddered) {
    plane(14, p)
    if (board[p] === opp && go.chainAt(board, p).liberties > 1) for (const w of now.working.get(p) ?? []) plane(17, w)
  }
  for (const p of ladders(go.boardAgo(1), n).laddered) plane(15, p)
  for (const p of ladders(go.boardAgo(2), n).laddered) plane(16, p)

  const isArea = go.settings.scoring === 'area'
  if (isArea) {
    const owner = area(board, n)
    for (let p = 0; p < n * n; p++) if (owner[p]) plane(owner[p] === pla ? 18 : 19, p)
  }
  // komi as the side to move sees it; under territory counting KataGo counts stones too, so moves made are added back
  let whiteKomi = go.settings.komi
  if (!isArea) {
    const made = { b: 0, w: 0 }
    moves.forEach((m, i) => m !== 'pass' && made[go.colourOf(i)]++)
    whiteKomi += made.b - made.w
  }
  const limit = n * n + 20
  const selfKomi = Math.max(-limit, Math.min(limit, me === 'w' ? whiteKomi : -whiteKomi))
  global[5] = selfKomi / 20
  if (isArea) {
    // positional superko
    global[6] = 1
    global[7] = 0.5
  } else {
    // Japanese rules: territory, and no points for the eyes of a seki
    global[9] = 1
    global[10] = 1
  }
  global[14] = moves.at(-1) === 'pass' ? 1 : 0
  if (isArea) {
    // where komi falls between the scores that can be drawn
    const floor = n % 2 === 0 ? Math.floor(selfKomi / 2) * 2 : Math.floor((selfKomi - 1) / 2) * 2 + 1
    const delta = Math.max(0, Math.min(2, selfKomi - floor))
    global[18] = delta < 0.5 ? delta : delta < 1.5 ? 1 - delta : delta - 2
  }
  return { spatial, global, meta: metadata(rank, n * n) }
}

// ---- choosing ---------------------------------------------------------------------
/** What the network says about a position, read for the side to move. */
export interface Reading {
  /** chances of each legal move, and of passing: point (or 'pass') and probability, best first */
  moves: { move: number | 'pass'; p: number }[]
  /** chance the side to move wins */
  win: number
  /** points the side to move is expected to lead by */
  lead: number
  /** for each point, from -1 (the opponent's) to 1 (the side to move's) */
  ownership: Float32Array
}

/** Turns the network's outputs into a reading of `go`, with moves the rules forbid left out. */
export function read(go: Go, policy: Float32Array, value: Float32Array, lead: number, ownership: Float32Array): Reading {
  const n = go.size
  const options: { move: number | 'pass'; logit: number }[] = [{ move: 'pass', logit: policy[PASS] }]
  for (let p = 0; p < n * n; p++) if (go.legal(p)) options.push({ move: p, logit: policy[toGrid(p, n)] })
  const top = Math.max(...options.map((o) => o.logit))
  const sum = options.reduce((s, o) => s + Math.exp(o.logit - top), 0)
  const moves = options.map((o) => ({ move: o.move, p: Math.exp(o.logit - top) / sum })).sort((a, b) => b.p - a.p)
  const v = [Math.exp(value[0]), Math.exp(value[1]), Math.exp(value[2])]
  const own = new Float32Array(n * n)
  for (let p = 0; p < n * n; p++) own[p] = Math.tanh(ownership[toGrid(p, n)])
  return { moves, win: v[0] / (v[0] + v[1] + v[2]), lead, ownership: own }
}

/** Whether a person of the rank would pass: when passing is the likeliest move, or the other side passed and many would */
export const passes = (go: Go, r: Reading) =>
  r.moves[0]?.move === 'pass' || (go.moves.at(-1) === 'pass' && r.moves.some((m) => m.move === 'pass' && m.p > 0.25))

/**
 * A move as a person of the rank would choose it: drawn from the network's chances, leaving out the long tail of
 * moves nobody would play. Once the other side has passed, it passes too when passing is what most would do.
 */
export function choose(go: Go, r: Reading, random = Math.random): number | 'pass' {
  const best = r.moves[0]
  if (passes(go, r)) return 'pass'
  const pool = r.moves.filter((m) => m.p >= best.p * 0.05 && m.move !== 'pass')
  const total = pool.reduce((s, m) => s + m.p, 0)
  let x = random() * total
  for (const m of pool) if ((x -= m.p) <= 0) return m.move
  return pool[0].move
}

/**
 * A professional's first thought: the move the network gives most professionals. In the first moves of a game,
 * where several are as good, one of those it gives nearly as much, so that two games do not open the same way.
 */
export function firstThought(go: Go, r: Reading, random = Math.random): number | 'pass' {
  if (passes(go, r)) return 'pass'
  const pool = r.moves.filter((m) => m.move !== 'pass')
  if (!pool.length) return 'pass'
  const close = go.moves.length < go.size ? pool.filter((m) => m.p >= pool[0].p * 0.5) : [pool[0]]
  let x = random() * close.reduce((s, m) => s + m.p, 0)
  return (close.find((m) => (x -= m.p) <= 0) ?? close[0]).move
}

/** Stones the network thinks dead when play stops: those it gives firmly to the other side. */
export function deadStones(go: Go, r: Reading): number[] {
  const me = go.turn === 'b' ? 1 : 2
  const out: number[] = []
  for (let p = 0; p < go.board.length; p++) {
    const c = go.board[p]
    if (!c) continue
    const mine = c === me ? r.ownership[p] : -r.ownership[p]
    if (mine < -0.5) out.push(p)
  }
  return out
}
