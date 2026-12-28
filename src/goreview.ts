/**
 * Goes over a finished game of go with KataGo's human-like network, as strong players see it: what each move cost
 * the side that played it, what they would have played instead, and why in a sentence. No DOM, no pixels.
 *
 * It is one look of the network at each position, without reading ahead, so it judges as a strong player does at a
 * glance: the sentences say "about" and "likely", and a small loss or gain is not taken seriously.
 */
import { Go, otherStone, type GoSettings, type Stone } from './go'
import type { Reading } from './engine/kata'
import { copyGame, lookAhead } from './gosearch'

/** What a move is called, from the best kind to the worst: the same signs as in the chess review */
export type GoLabel = 'best' | 'good' | 'inaccuracy' | 'mistake' | 'blunder'
export const GO_LABELS: readonly GoLabel[] = ['best', 'good', 'inaccuracy', 'mistake', 'blunder']
export const isGoFault = (l: GoLabel) => l === 'inaccuracy' || l === 'mistake' || l === 'blunder'
/** the rank whose eyes the review looks through */
export const REVIEW_RANK = '9d'

export interface GoMoveReview {
  colour: Stone
  /** the point's name, or 'pass' */
  move: string
  label: GoLabel
  /** points the move cost the side that played it; less than nothing when it did better than expected */
  lost: number
  /** that side's winning chances before the move and after it */
  before: number
  after: number
  /** what strong players would play instead, when it is another move */
  better: string | null
  /** a sentence or two on the move */
  why: string
}
export interface GoReview {
  /** White's winning chances in each position, the first before any move */
  white: number[]
  moves: GoMoveReview[]
}

/** Names a move by the points and the winning chances it gave away: either is enough to make it worse. */
export function judgeGo(lost: number, chancesLost: number): Exclude<GoLabel, 'best'> {
  if (lost >= 10 || chancesLost >= 0.2) return 'blunder'
  if (lost >= 4 || chancesLost >= 0.1) return 'mistake'
  if (lost >= 1.5 || chancesLost >= 0.05) return 'inaccuracy'
  return 'good'
}

/**
 * What a move cost, from the readings of the positions before and after it. Each reading is for the side to move,
 * and after the move that is the other side: its lead is the mover's lead with the sign turned.
 */
export function cost(before: Pick<Reading, 'win' | 'lead'>, after: Pick<Reading, 'win' | 'lead'>) {
  const win = 1 - after.win
  return { lost: before.lead + after.lead, before: before.win, after: win, chancesLost: before.win - win }
}

/** A part of the board that changed hands with a move, as the reason for what it cost. */
export interface Swing {
  /** stones of the side that moved, now likely to be taken; of the other side, now likely to live; or empty points */
  kind: 'own stones' | 'their stones' | 'area'
  /** the point that changed most, by name */
  at: string
  /** how many points changed hands */
  size: number
  /** stones in it, for the kinds that are about stones */
  stones: number
}

/**
 * The largest connected part of the board that the move lost: where the network's expected owner moved away from
 * the side that played. `before` is from that side's view, `after` from the other side's, as the network gives them.
 */
export function swing(go: Go, board: Int8Array, mover: Stone, before: Float32Array, after: Float32Array): Swing | null {
  const me = mover === 'b' ? 1 : 2
  const n = board.length
  // the mover's expected share of each point, lost: 2 is a point that went from surely theirs to surely not
  const lost = new Float32Array(n)
  for (let p = 0; p < n; p++) lost[p] = before[p] + after[p]
  const seen = new Uint8Array(n)
  let best: { points: number[]; sum: number } | null = null
  for (let p = 0; p < n; p++) {
    if (seen[p] || lost[p] < 0.6) continue
    const points = [p]
    seen[p] = 1
    for (let i = 0; i < points.length; i++)
      for (const q of go.around(points[i]))
        if (!seen[q] && lost[q] >= 0.6) {
          seen[q] = 1
          points.push(q)
        }
    const sum = points.reduce((s, q) => s + lost[q], 0)
    if (!best || sum > best.sum) best = { points, sum }
  }
  // less than a few points' worth is the balance of the whole board, not one place
  if (!best || best.sum < 3) return null
  const at = best.points.reduce((a, b) => (lost[b] > lost[a] ? b : a))
  const own = best.points.filter((p) => board[p] === me).length
  const theirs = best.points.filter((p) => board[p] === 3 - me).length
  const kind = own >= 2 && own >= theirs ? 'own stones' : theirs >= 2 ? 'their stones' : 'area'
  return { kind, at: go.name(at), size: best.points.length, stones: kind === 'own stones' ? own : kind === 'their stones' ? theirs : 0 }
}

export const NAME: Record<Stone, string> = { b: 'Black', w: 'White' }
const percent = (x: number) => `${Math.round(x * 100)}%`
const about = (x: number) => {
  const n = Math.max(1, Math.round(x))
  return `about ${n} point${n === 1 ? '' : 's'}`
}
const stones = (n: number) => `${n} stone${n === 1 ? '' : 's'}`

export interface Facts {
  colour: Stone
  move: string
  label: GoLabel
  lost: number
  before: number
  after: number
  better: string | null
  /** stones the better move would have taken at once */
  betterTakes: number
  /** stones the move itself took */
  takes: number
  /** whether the stone played can be taken at once */
  selfAtari: boolean
  swing: Swing | null
  /** the mover's largest group that can be taken at once */
  atari?: { at: string; stones: number } | null
  /** for the coach: the move lies on the edge early in the game, and how far the better one is, in lines */
  edge?: boolean
  apart?: number | null
  /** for the coach: what the other side would answer */
  reply?: string | null
}

/** The sentences on a move, from what is known of it. With `tell` false they keep the better move to themselves. */
export function explain(f: Facts, tell = true): string {
  const them = NAME[otherStone(f.colour)]
  // without the better move it is said to the player, during the game
  const [whose, theirs] = tell ? [`${NAME[f.colour]}'s`, `${NAME[f.colour]}'s`] : ['your', 'Your']
  // in a game already decided the chances barely move, or even rise by chance, and only the points say anything
  const chances = Math.round(f.after * 100) < Math.round(f.before * 100) ? ` (${whose} chances ${percent(f.before)} → ${percent(f.after)})` : ''
  if (f.move === 'pass') {
    if (!f.better || f.label === 'good' || f.label === 'best') return 'Passing was right: nothing worth a move was left.'
    return `Passing left ${about(f.lost)} on the board${chances}${tell ? `: ${f.better} was still worth playing` : ''}.`
  }
  if (f.label === 'best') return f.takes ? `The move strong players choose, taking ${stones(f.takes)}.` : 'The move strong players choose.'
  if (f.label === 'good') return f.better === 'pass' ? 'A sound move. Strong players might pass here.' : f.better ? `A sound move. Strong players might prefer ${f.better}.` : 'A sound move.'
  // a move is faulted for its points or for its chances: when only the chances fell, the points are not given as a cost
  const out = [f.lost >= 0.5 ? `This cost ${about(f.lost)}${chances}.` : `This lowered ${whose} chances of winning, ${percent(f.before)} → ${percent(f.after)}.`]
  const instead = f.better === 'pass' ? 'Strong players would pass here' : `Strong players would play ${f.better}`
  if (!tell) {
    if (f.betterTakes) out.push(`${stones(f.betterTakes)} of ${them}'s could be taken.`)
    // the stone just played is spoken of below
    if (f.atari && !(f.selfAtari && f.atari.stones === 1)) out.push(`${theirs} ${stones(f.atari.stones)} at ${f.atari.at} ${f.atari.stones === 1 ? 'is' : 'are'} in atari.`)
  } else out.push(f.betterTakes ? `${instead}, taking ${stones(f.betterTakes)}.` : `${instead}.`)
  if (f.selfAtari) out.push('The stone played can be taken at once.')
  const s = f.swing
  if (s?.kind === 'own stones') out.push(`It leaves ${whose} ${stones(s.stones)} around ${s.at} likely to be taken.`)
  else if (s?.kind === 'their stones') out.push(`It lets ${them}'s ${stones(s.stones)} around ${s.at}, which could have been taken, live.`)
  else if (s && s.size >= 3) out.push(`It lets ${them} have the area around ${s.at}, some ${s.size} points.`)
  if (!tell && f.edge) out.push('A stone on the very edge gains next to nothing so early.')
  if (!tell && f.apart) out.push(f.apart <= 3 ? 'The better move is close by.' : 'The better move is in another part of the board.')
  return out.join(' ')
}

/** Stones a stone of `colour` at `p` would take at once on `board`. */
function takes(go: Go, board: Int8Array, p: number, colour: Stone): number {
  const them = colour === 'b' ? 2 : 1
  const done = new Set<number>()
  let n = 0
  for (const q of go.around(p)) {
    if (board[q] !== them || done.has(q)) continue
    const c = go.chainAt(board, q)
    for (const s of c.stones) done.add(s)
    if (c.liberties === 1) n += c.stones.length
  }
  return n
}

/** Plays a move of a record, going back to play first when it was resumed after both passed. */
function step(go: Go, move: string, i: number) {
  if (go.counting && !go.result) go.resume()
  if (!go.play(move)) throw new Error(`Move ${i + 1}, ${move}, could not be played`)
}

/**
 * Plays the `i`-th move of a record on `g` and says what it was worth, from the readings of the positions
 * before and after it. With `rival`, the reading after the better move, the two moves are weighed against each other:
 * the position before a move is often read as better than it is after any move, and the best one seemed to cost points.
 */
function judgeMove(g: Go, move: string, i: number, r: Reading, next: Reading, facing?: (f: Facts) => void, rival?: Reading): GoMoveReview {
  const colour = g.turn
  const top = r.moves[0]?.move ?? 'pass'
  const best = top === 'pass' ? 'pass' : g.name(top)
  const p = move === 'pass' ? -1 : g.parse(move)!
  const betterTakes = top === 'pass' ? 0 : takes(g, g.board, top, colour)
  step(g, move, i)
  const c = cost(rival ? { win: 1 - rival.win, lead: -rival.lead } : r, next)
  const played = move === best
  // strong players' first choice is the best move, whatever one look at the next position makes of it
  const label: GoLabel = played ? 'best' : judgeGo(c.lost, c.chancesLost)
  const facts: Facts = {
    colour,
    move,
    label,
    lost: c.lost,
    before: c.before,
    after: c.after,
    better: played ? null : best,
    betterTakes,
    takes: p < 0 ? 0 : g.captured.length,
    selfAtari: p >= 0 && g.chainAt(g.board, p).liberties === 1 && g.captured.length === 0,
    swing: isGoFault(label) ? swing(g, g.board, colour, rival ? rival.ownership.map((x) => -x) : r.ownership, next.ownership) : null,
  }
  if (facing) {
    // stones given up long ago may stand in atari all game, and are not what the move cost
    const own = [...g.inAtari()].filter((q) => g.at(q) === colour && r.ownership[q] > -0.5).map((q) => ({ at: g.name(q), stones: g.chainAt(g.board, q).stones.length }))
    const [x, y] = p < 0 ? [0, 0] : g.xy(p)
    const [bx, by] = top === 'pass' ? [0, 0] : g.xy(top)
    const edge = p >= 0 && i < g.size * 2 && Math.min(x, y, g.size - 1 - x, g.size - 1 - y) === 0
    const apart = p < 0 || top === 'pass' ? null : Math.max(Math.abs(x - bx), Math.abs(y - by))
    const answer = next.moves[0]?.move
    facing({ ...facts, edge, apart, reply: answer === undefined ? null : answer === 'pass' ? 'pass' : g.name(answer), atari: own.sort((a, b) => b.stones - a.stones)[0] ?? null })
  }
  return { colour, move, label, lost: c.lost, before: c.before, after: c.after, better: facts.better, why: explain(facts) }
}

/**
 * What the last move of a game in progress was worth, for a player who asks: readings of the position before it, after
 * it and after the move strong players would have played. The game is replayed from its settings, so the one on the table is left alone.
 */
export async function explainLast(settings: GoSettings, moves: readonly string[], think: (go: Go) => Promise<Reading>, facing?: (f: Facts) => void): Promise<GoMoveReview> {
  if (!moves.length) throw new Error('No move has been played yet')
  const go = new Go(settings)
  for (let i = 0; i < moves.length - 1; i++) step(go, moves[i], i)
  const before = await think(go)
  const after = new Go(settings)
  for (let i = 0; i < moves.length; i++) step(after, moves[i], i)
  const next = await think(after)
  const top = before.moves[0]?.move ?? 'pass'
  const other = copyGame(go)
  // a second pass would end the game: there is nothing to read after it
  const rival = (top === 'pass' ? 'pass' : go.name(top)) !== moves.at(-1) && !(top === 'pass' && moves.at(-2) === 'pass') && other.play(top) ? await think(other) : undefined
  return judgeMove(go, moves.at(-1)!, moves.length - 1, before, next, facing, rival)
}

/** When the coach speaks up. `why`, at go, also gives reasons, for good moves too (`gowhy.ts`). */
export const COACHING = { off: [], big: ['blunder'], all: ['blunder', 'mistake'], why: ['blunder', 'mistake'] } satisfies Record<string, GoLabel[]>
export type Coaching = keyof typeof COACHING
export const isCoaching = (s: string): s is Coaching => Object.hasOwn(COACHING, s)
/** The last move as a coach sees it: what it was worth, and what went wrong without the answer. */
export async function coachLast(settings: GoSettings, moves: readonly string[], think: (go: Go) => Promise<Reading>): Promise<{ m: GoMoveReview; said: string; swing: Swing | null; reply: string | null }> {
  let said = ''
  let facts: Facts | null = null
  const m = await explainLast(settings, moves, think, (f) => (said = explain((facts = f), false)))
  const { swing = null, reply = null } = (facts as Facts | null) ?? {}
  return { m, said, swing, reply }
}

/** the costliest moves a review reads through, at most, and how costly one must look for that */
const CLOSELY = { most: 24, lost: 1, chances: 0.03 }
/**
 * Positions read for each position looked at closely: a few, which settle most moves, and all of them where the verdict
 * would be another were the move a little better or worse than they say (by `points`, or by `chances`).
 */
const LOOKS = { few: 14, all: 40, points: 1, chances: 0.04 }
/** the share of a review's time that the first pass takes, when there is a second */
const FIRST = 0.35
/**
 * Goes over the game: one look at every position, the first before any move and the last after it. Given `deep`, a second
 * pass reads through what looks costly, since one look may be wrong about a fight: the position before the move, for the
 * better one, and then what each of the two leaves. Those readings judge that move alone: beside a neighbour that had one
 * look, the difference between the two ways of reading would pass for a mistake.
 * `progress` hears how much is done; it stops, throwing, when `signal` is aborted.
 */
export async function reviewGo(
  settings: GoSettings,
  moves: readonly string[],
  think: (go: Go) => Promise<Reading>,
  progress: (share: number) => void = () => {},
  signal?: AbortSignal,
  deep?: (go: Go, looks: number) => Promise<Reading>,
): Promise<GoReview> {
  const go = new Go(settings)
  const readings: Reading[] = []
  // after the better move, where a move seems to be a fault: the two are weighed against each other, as the coach does
  const rivals: (Reading | undefined)[] = []
  let before = go
  const rivalOf = async (i: number) => {
    const top = readings[i].moves[0]?.move ?? 'pass'
    const c = cost(readings[i], readings[i + 1])
    if ((top === 'pass' ? 'pass' : before.name(top)) === moves[i] || !isGoFault(judgeGo(c.lost, c.chancesLost))) return
    // a second pass would end the game: there is nothing to read after it
    if (top === 'pass' && moves[i - 1] === 'pass') return
    return before.play(top) ? think(before) : undefined
  }
  for (let i = 0; ; i++) {
    signal?.throwIfAborted()
    readings.push(await think(go))
    if (i) rivals.push(await rivalOf(i - 1))
    progress(((i + 1) / (moves.length + 1)) * (deep ? FIRST : 1))
    if (i === moves.length) break
    before = copyGame(go)
    step(go, moves[i], i)
  }
  const closely = new Map<number, [Reading, Reading, undefined, Reading | undefined]>()
  if (deep) {
    const doubted = moves
      .map((_, i) => ({ i, ...cost(readings[i], readings[i + 1]) }))
      .filter((c) => c.lost >= CLOSELY.lost || c.chancesLost >= CLOSELY.chances)
      .sort((a, b) => b.lost + 40 * b.chancesLost - (a.lost + 40 * a.chancesLost))
      .slice(0, CLOSELY.most)
      .map((c) => c.i)
      .sort((a, b) => a - b)
    const g = new Go(settings)
    const read = async (i: number, before: Go, after: Go, looks: number): Promise<[Reading, Reading, undefined, Reading | undefined]> => {
      const look = (at: Go) => (signal?.throwIfAborted(), deep(at, looks))
      const r = await look(before)
      const top = r.moves[0]?.move ?? 'pass'
      const other = copyGame(before)
      const same = (top === 'pass' ? 'pass' : before.name(top)) === moves[i]
      const rival = !same && !(top === 'pass' && moves[i - 1] === 'pass') && other.play(top) ? await look(other) : undefined
      return [r, await look(after), undefined, rival]
    }
    const settled = ([r, played, , rival]: [Reading, Reading, undefined, Reading | undefined]) => {
      const c = cost(rival ? { win: 1 - rival.win, lead: -rival.lead } : r, played)
      return judgeGo(c.lost - LOOKS.points, c.chancesLost - LOOKS.chances) === judgeGo(c.lost + LOOKS.points, c.chancesLost + LOOKS.chances)
    }
    for (const [k, i] of doubted.entries()) {
      while (g.moves.length < i) step(g, moves[g.moves.length], g.moves.length)
      const before = copyGame(g)
      step(g, moves[i], i)
      const few = await read(i, before, g, LOOKS.few)
      closely.set(i, settled(few) ? few : await read(i, before, g, LOOKS.all))
      progress(FIRST + ((k + 1) / doubted.length) * (1 - FIRST))
    }
    if (!doubted.length) progress(1)
  }
  // the facts of each move are read from a second replay, now that every reading is known
  const g = new Go(settings)
  const white: number[] = []
  const out: GoMoveReview[] = []
  for (let i = 0; i <= moves.length; i++) {
    white.push(g.turn === 'w' ? readings[i].win : 1 - readings[i].win)
    if (i === moves.length) break
    out.push(judgeMove(g, moves[i], i, ...(closely.get(i) ?? ([readings[i], readings[i + 1], undefined, rivals[i]] as const))))
  }
  return { white, moves: out }
}

/** Per side, how many moves of each kind. */
export function goCounts(review: GoReview, colour: Stone): Record<GoLabel, number> {
  const out = Object.fromEntries(GO_LABELS.map((l) => [l, 0])) as Record<GoLabel, number>
  for (const m of review.moves) if (m.colour === colour) out[m.label]++
  return out
}

/** Per side, the points lost a move on average, counting a move that did better than expected as losing nothing. */
export function pointsLost(review: GoReview, colour: Stone): number | null {
  const mine = review.moves.filter((m) => m.colour === colour)
  return mine.length ? mine.reduce((s, m) => s + Math.max(0, m.lost), 0) / mine.length : null
}

/** The turning points: the worst faults of the game, at most `most`, in the order they were played. */
export function goMoments(review: GoReview, most = 6): number[] {
  return review.moves
    .map((m, i) => ({ m, i }))
    .filter(({ m }) => m.label === 'mistake' || m.label === 'blunder')
    .sort((a, b) => b.m.lost - a.m.lost)
    .slice(0, most)
    .map(({ i }) => i)
    .sort((a, b) => a - b)
}

// ---- a move suggested ------------------------------------------------------------
/** A move suggested to the side to move, and why. */
export interface GoAdvice {
  colour: Stone
  /** the point's name, or 'pass' */
  move: string
  /** the point, or -1 for a pass */
  point: number
  why: string
}
export interface AdviceFacts {
  colour: Stone
  move: string
  /** stones it takes at once */
  takes: number
  /** the mover's stones in atari that it gives liberties enough */
  saves: number
  /** the other side's stones it leaves with one liberty */
  atari: number
  /** the largest part of the board that came the mover's way */
  gain: Swing | null
  /** points the mover is ahead once it is played, komi counted */
  lead: number
}

/** The sentences on a suggested move: what it does, and where the game stands after it. */
export function advise(f: AdviceFacts): string {
  const me = NAME[f.colour]
  const them = NAME[otherStone(f.colour)]
  const lead = Math.abs(f.lead) < 0.5 ? 'the game is even' : `${me} ${f.lead > 0 ? 'leads' : 'trails'} by ${about(Math.abs(f.lead))}`
  const standing = `After it, ${lead}, komi counted.`
  if (f.move === 'pass') return `Nothing left on the board is worth a move. ${standing}`
  const out: string[] = []
  const few = (n: number) => (n === 1 ? 'stone' : `${n} stones`)
  if (f.takes) out.push(f.takes === 1 ? 'It takes a stone.' : `It takes ${f.takes} stones.`)
  if (f.saves) out.push(`It saves ${me}'s ${few(f.saves)} in atari.`)
  if (f.atari) out.push(`It puts ${them}'s ${few(f.atari)} in atari.`)
  const g = f.gain
  // what the network sees changing hands, unless it only says again what the stones already said
  if (g?.kind === 'own stones' && !f.saves) out.push(`It makes ${me}'s ${stones(g.stones)} around ${g.at} safe.`)
  else if (g?.kind === 'their stones' && !f.takes && !f.atari) out.push(`It leaves ${them}'s ${stones(g.stones)} around ${g.at} likely to be taken.`)
  else if (g?.kind === 'area') out.push(`It claims the area around ${g.at}, some ${g.size} points.`)
  if (!out.length) out.push('It is the move strong players choose here.')
  out.push(standing)
  return out.join(' ')
}

/** What a stone of the side to move at `p` does to the stones around it: those it saves from atari, and those it puts in atari. */
function contact(before: Go, after: Go, p: number): { saves: number; atari: number } {
  const me = before.turn === 'b' ? 1 : 2
  const seen = new Set<number>()
  let saves = 0
  let atari = 0
  for (const q of before.around(p)) {
    if (!before.board[q] || seen.has(q)) continue
    const was = before.chainAt(before.board, q)
    for (const s of was.stones) seen.add(s)
    if (before.board[q] === me) {
      if (was.liberties === 1 && after.chainAt(after.board, p).liberties >= 2) saves += was.stones.length
    } else if (after.board[q] && was.liberties >= 2 && after.chainAt(after.board, q).liberties === 1) atari += was.stones.length
  }
  return { saves, atari }
}

/**
 * The move strong players would play in `g` and why: the network's likely moves looked at one step ahead, for as
 * long as `more` allows, through the eyes of `think`; or, given `deep`, the move a longer reading comes to. The game on
 * the table is left alone.
 */
export async function suggestMove(g: Go, think: (go: Go) => Promise<Reading>, more: (tried: number) => boolean, deep?: (go: Go) => Promise<Reading>): Promise<GoAdvice> {
  const go = copyGame(g)
  const colour = go.turn
  const root = await (deep ?? think)(go)
  const { move, tried } = deep ? { move: root.moves[0]?.move ?? 'pass', tried: [] } : await lookAhead(go, root, think, more)
  if (move === 'pass') {
    const why = advise({ colour, move: 'pass', takes: 0, saves: 0, atari: 0, gain: null, lead: root.lead })
    return { colour, move: 'pass', point: -1, why }
  }
  const next = copyGame(go)
  next.play(move)
  const after = tried.find((t) => t.move === move)?.after ?? (await think(next))
  const negate = (a: Float32Array) => a.map((x) => -x)
  // a gain is a loss turned round: the mover's share of each point, before and after, with the signs reversed
  const gain = swing(next, next.board, colour, negate(root.ownership), negate(after.ownership))
  const facts: AdviceFacts = { colour, move: go.name(move), takes: next.captured.length, ...contact(go, next, move), gain, lead: -after.lead }
  return { colour, move: facts.move, point: move, why: advise(facts) }
}
