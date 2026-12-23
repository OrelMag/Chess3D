/** Goes over a finished game, names every move and finds the ones that gave something away. No DOM, no pixels. */
import { Chess, type Color, type Move, type PieceSymbol, type Square } from 'chess.js'
import { winChance } from './engine/opponent.ts'
import { pastOf, type Line, type Past, type SearchOptions } from './engine/stockfish.ts'
import type { Result } from './game'
import { whyFault, type Why } from './reasons.ts'

export type Verdict = 'inaccuracy' | 'mistake' | 'blunder' | 'miss'
/** What a move is called, from the best kind to the worst */
export type Label = 'book' | 'brilliant' | 'great' | 'best' | 'excellent' | 'good' | Verdict
export const LABELS: readonly Label[] = ['brilliant', 'great', 'best', 'excellent', 'good', 'book', 'inaccuracy', 'mistake', 'blunder', 'miss']
export const SIGN: Record<Verdict, string> = { inaccuracy: '?!', mistake: '?', blunder: '??', miss: '✕' }
export const NAME: Record<Label, string> = {
  book: 'Book',
  brilliant: 'Brilliant',
  great: 'Great',
  best: 'Best',
  excellent: 'Excellent',
  good: 'Good',
  inaccuracy: 'Inaccuracy',
  mistake: 'Mistake',
  blunder: 'Blunder',
  miss: 'Missed win',
}
export const isFault = (l: Label): l is Verdict => l === 'inaccuracy' || l === 'mistake' || l === 'blunder' || l === 'miss'
export interface Fault {
  /** half-moves played once this move is on the board */
  ply: number
  by: Color
  san: string
  uci: string
  /** position before the move */
  fen: string
  verdict: Verdict
  better: { uci: string; san: string }
  /** what was wrong with it, and what the better move does; older reviews lack it */
  why?: Why
}
export interface Review {
  /** centipawns for White after each half-move, the starting position first */
  scores: number[]
  faults: Fault[]
  /** what each move is called, the first move first */
  labels: Label[]
}

const WON = 1e5
/** how far the review looks: about a minute for a game of forty moves on a computer */
const DEPTH = 17
/**
 * A slow phone stops here instead.  A computer needed at most 4.5 s for a position, so there
 * the depth decides and the names stay the same from one review to the next.
 */
const CEILING = 8000
/** Beyond ten pawns more is not better, and mate is no more than won. */
export const chance = (cp: number) => winChance(Math.max(-1000, Math.min(1000, cp)))

/** Judges a move by the winning chances it cost. Scores are for the side that moved. */
export function judge(before: number, after: number): Verdict | null {
  const lost = chance(before) - chance(after)
  return lost >= 0.15 ? 'blunder' : lost >= 0.1 ? 'mistake' : lost >= 0.05 ? 'inaccuracy' : null
}

/** What the last position is worth if the game ended on the board; a resigned or timed-out one is searched like any other. */
function ended(result: Result | null): number | null {
  if (!result) return null
  if (result.reason === 'checkmate') return result.winner === 'w' ? WON : -WON
  return result.winner === null && !['time', 'agreement', 'unrecorded'].includes(result.reason) ? 0 : null
}

const WORTH: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }

/**
 * Whether a move leaves a knight, bishop, rook or queen where the other side can win it:
 * attacked and not defended, or attacked by something cheaper, and not paid for by what it took.
 * A knight given for two pawns counts.
 */
export function sacrifice(m: Move): boolean {
  const piece = m.promotion ?? m.piece
  if (WORTH[piece] < 3) return false
  const after = new Chess(m.after)
  const them: Color = m.color === 'w' ? 'b' : 'w'
  const defended = after.attackers(m.to as Square, m.color).length > 0
  // a king cannot take a defended man
  const attackers = after.attackers(m.to as Square, them).map((s) => after.get(s)!.type).filter((t) => !defended || t !== 'k')
  if (!attackers.length) return false
  const taken = m.captured ? WORTH[m.captured] : 0
  const back = defended ? Math.min(...attackers.map((t) => WORTH[t])) : 0
  return WORTH[piece] - back - taken >= 1
}

type Search = (fen: string, o: SearchOptions) => Promise<Line[]>
/** What the review finds of one position: its score for White, the engine's move, and the second line's score for the side to move. */
interface Looked {
  score: number
  best: string | null
  second: number | null
  /** the moves it expects from here */
  line: string[]
}
/** Searches one position as the review does, or takes the known end of the game; null when called off. */
async function look(fen: string, known: number | null, search: Search, signal: AbortSignal, past?: Past): Promise<Looked | null> {
  if (known !== null) return { score: known, best: null, second: null, line: [] }
  // a fixed depth from a clean slate: the same game always gets the same names
  const [line, next] = await search(fen, { depth: DEPTH, movetime: CEILING, lines: 2, fresh: true, signal, past })
  if (signal.aborted) return null
  if (!line) throw new Error('the engine gave no answer')
  return { score: fen.split(' ')[1] === 'w' ? line.score : -line.score, best: line.uci, second: next ? next.score : null, line: line.pv }
}
/** The fault in a move named `verdict`, with the engine's better move; none when the move was the engine's own. */
function faultOf(m: Move, ply: number, verdict: Label, before: Looked, after: Looked, last?: Move): Fault | null {
  const uci = before.best
  if (!isFault(verdict) || !uci || uci === m.lan) return null
  const sign = m.color === 'w' ? 1 : -1
  const better = new Chess(m.before).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
  return { ply, by: m.color, san: m.san, uci: m.lan, fen: m.before, verdict, better: { uci, san: better.san }, why: whyFault(m, { line: before.line, score: before.score * sign }, { line: after.line, score: after.score * sign }, last) }
}

/**
 * Null when it was called off.  `inBook` says whether a position is a known opening.  `hands` is how many positions
 * `search` may be given at once.
 */
export async function reviewGame(
  moves: readonly Move[],
  result: Result | null,
  search: (fen: string, o: SearchOptions) => Promise<Line[]>,
  progress: (share: number) => void,
  signal: AbortSignal,
  inBook: (fen: string) => boolean = () => false,
  hands = 1,
): Promise<Review | null> {
  const seen: Looked[] = []
  const fens = moves.length ? [moves[0].before, ...moves.map((m) => m.after)] : []
  let next = 0
  let done = 0
  let off = false
  const work = async () => {
    while (!off && next < fens.length) {
      const i = next++
      try {
        const found = await look(fens[i], i === moves.length ? ended(result) : null, search, signal, pastOf(moves.slice(0, i)))
        if (!found) off = true
        if (off) return
        seen[i] = found!
      } catch (e) {
        // the others stop too
        off = true
        throw e
      }
      progress(++done / fens.length)
    }
  }
  await Promise.all(Array.from({ length: hands }, work))
  if (off) return null
  const scores = seen.map((f) => f.score)
  const labels = name(moves, scores, seen.map((f) => f.best), seen.map((f) => f.second), inBook)
  const faults = moves.flatMap((m, i) => faultOf(m, i + 1, labels[i], seen[i], seen[i + 1], moves[i - 1]) ?? [])
  return { scores, faults, labels }
}

/** What one move is called, as the review would call it, and its fault if it is one. */
export interface Named {
  label: Label
  fault: Fault | null
  /** the scores for White before the move and after it */
  before: number
  after: number
}
/**
 * Names the move that brought the game to `ply` half-moves, during play or after, without going over the whole
 * game: the review's names need only the positions before the move before it, before it and after it (a missed
 * win is judged by the error it failed to punish). The same searches give the same names as the review. Null
 * when it was called off.
 */
export async function nameMove(
  moves: readonly Move[],
  ply: number,
  result: Result | null,
  search: Search,
  signal: AbortSignal,
  inBook: (fen: string) => boolean = () => false,
): Promise<Named | null> {
  const i = ply - 1
  const from = Math.max(0, i - 1)
  const around = moves.slice(from, i + 1)
  const fens = [around[0].before, ...around.map((m) => m.after)]
  const found: Looked[] = []
  for (const [k, fen] of fens.entries()) {
    const f = await look(fen, from + k === moves.length ? ended(result) : null, search, signal, pastOf(moves.slice(0, from + k)))
    if (!f) return null
    found.push(f)
  }
  // the book holds only while every move before stayed in it
  const stayed = moves.slice(0, from).every((m) => inBook(m.after))
  const labels = name(around, found.map((f) => f.score), found.map((f) => f.best), found.map((f) => f.second), stayed ? inBook : () => false)
  const label = labels[labels.length - 1]
  const at = found.length - 2
  return { label, fault: faultOf(moves[i], ply, label, found[at], found[at + 1], moves[i - 1]), before: found[at].score, after: found[at + 1].score }
}

/** Names every move.  Scores are for White, before each move and after the last; `second` is for the side to move. */
function name(moves: readonly Move[], scores: number[], best: (string | null)[], second: (number | null)[], inBook: (fen: string) => boolean): Label[] {
  let book = true
  const raw: (Verdict | null)[] = []
  return moves.map((m, i): Label => {
    const sign = m.color === 'w' ? 1 : -1
    const before = chance(scores[i] * sign)
    const after = chance(scores[i + 1] * sign)
    const played = m.lan === best[i]
    // the engine's own move cannot have lost anything: a difference is only the next search seeing further
    const lost = played ? 0 : Math.max(0, before - after)
    const verdict = played ? null : judge(scores[i] * sign, scores[i + 1] * sign)
    raw.push(verdict)
    book &&= inBook(m.after)
    if (book && lost < 0.1) return 'book'
    if (verdict) {
      // the opponent's error is given back: what it offered is mostly gone again, but no more than that
      const offered = i > 0 && (raw[i - 1] === 'mistake' || raw[i - 1] === 'blunder') ? before - chance(scores[i - 1] * sign) : 0
      if (verdict !== 'inaccuracy' && offered >= 0.1 && lost >= offered / 2 && lost <= offered + 0.05) return 'miss'
      return verdict
    }
    const legal = new Chess(m.before).moves().length
    if (legal === 1) return 'best'
    // in a won game every sacrifice would count, unless it forces mate
    const mating = scores[i + 1] * sign > WON - 1000
    const open = (before < 0.95 || mating) && after >= 0.4
    if (lost < 0.02 && open && sacrifice(m)) return 'brilliant'
    const recapture = !!m.captured && i > 0 && moves[i - 1].to === m.to && !!moves[i - 1].captured
    const gap = second[i] === null ? 0 : before - chance(second[i]!)
    if (played && gap >= 0.15 && before < 0.9 && after >= 0.3 && legal > 2 && !recapture) return 'great'
    return lost < 0.01 ? 'best' : lost < 0.025 ? 'excellent' : 'good'
  })
}

/**
 * How well each side played, 0 to 100, after the formula Lichess uses for a move: a move that keeps
 * the winning chances scores 100, and the score falls off quickly with what it gives away.
 * A game is the mean of the plain and the harmonic mean of its moves, so a few bad moves weigh more.
 */
export function accuracy(scores: number[], first: Color): Record<Color, number | null> {
  const per: Record<Color, number[]> = { w: [], b: [] }
  for (let i = 0; i + 1 < scores.length; i++) {
    const by: Color = (i % 2 === 0) === (first === 'w') ? 'w' : 'b'
    const sign = by === 'w' ? 1 : -1
    const lost = Math.max(0, 100 * (chance(scores[i] * sign) - chance(scores[i + 1] * sign)))
    // the last 1 is Lichess's allowance for an analysis that is not perfect
    per[by].push(Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * lost) - 3.1669 + 1)))
  }
  const mean = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length
  const game = (a: number[]) => (a.length ? (mean(a) + a.length / a.reduce((s, x) => s + 1 / Math.max(x, 1), 0)) / 2 : null)
  return { w: game(per.w), b: game(per.b) }
}

/** When the coach speaks up. `why` also asks before a move that is easily missed (`chessideas.ts`). */
export const COACHING = { off: [], big: ['blunder', 'miss'], all: ['blunder', 'miss', 'mistake'], why: ['blunder', 'miss', 'mistake'] } satisfies Record<string, Label[]>
export type Coaching = keyof typeof COACHING
export const isCoaching = (s: string): s is Coaching => Object.hasOwn(COACHING, s)
/** The coach need not agree with the review to the last name, and nobody waits long for a word during play. */
export const COACH_LOOK: SearchOptions = { depth: 14, movetime: 1500, lines: 2 }

/** How many moves of each kind a side played. */
export function counts(labels: Label[], first: Color, by: Color): Record<Label, number> {
  const n = Object.fromEntries(LABELS.map((l) => [l, 0])) as Record<Label, number>
  labels.forEach((l, i) => ((i % 2 === 0) === (first === by) ? n[l]++ : undefined))
  return n
}

/**
 * The turning points: errors, missed wins, and brilliant and great moves, at most `most` of them,
 * the biggest swings in White's winning chances first chosen, then put back in the order of the game.
 * Gives the half-moves played once each is on the board.
 */
export function moments(review: Review, most = 6): number[] {
  const { scores, labels } = review
  const swing = (i: number) => Math.abs(chance(scores[i + 1]) - chance(scores[i]))
  return labels
    .flatMap((l, i) => (isFault(l) && l !== 'inaccuracy') || l === 'brilliant' || l === 'great' ? [i] : [])
    .sort((a, b) => swing(b) - swing(a))
    .slice(0, most)
    .sort((a, b) => a - b)
    .map((i) => i + 1)
}

/** "1 blunder, 2 mistakes", or that there were none. */
export function tally(faults: Fault[], by: Color): string {
  const parts = (['blunder', 'miss', 'mistake', 'inaccuracy'] as const).flatMap((v) => {
    const n = faults.filter((f) => f.by === by && f.verdict === v).length
    const word = v === 'miss' ? 'missed win' : v
    return n ? [`${n} ${n === 1 ? word : v === 'inaccuracy' ? 'inaccuracies' : `${word}s`}`] : []
  })
  return parts.join(', ') || 'no mistakes'
}
