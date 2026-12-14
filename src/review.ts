/** Goes over a finished game and finds the moves that gave something away. No DOM, no pixels. */
import { Chess, type Color, type Move } from 'chess.js'
import { winChance } from './engine/opponent.ts'
import type { Line, SearchOptions } from './engine/stockfish'
import type { Result } from './game'

export type Verdict = 'inaccuracy' | 'mistake' | 'blunder'
export const SIGN: Record<Verdict, string> = { inaccuracy: '?!', mistake: '?', blunder: '??' }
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
}
export interface Review {
  /** centipawns for White after each half-move, the starting position first */
  scores: number[]
  faults: Fault[]
}

const WON = 1e5
/** Beyond ten pawns more is not better, and mate is no more than won. */
const chance = (cp: number) => winChance(Math.max(-1000, Math.min(1000, cp)))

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

/** Null when it was called off. */
export async function reviewGame(
  moves: readonly Move[],
  result: Result | null,
  search: (fen: string, o: SearchOptions) => Promise<Line[]>,
  progress: (share: number) => void,
  signal: AbortSignal,
): Promise<Review | null> {
  const scores: number[] = []
  const best: (string | null)[] = []
  const fens = moves.length ? [moves[0].before, ...moves.map((m) => m.after)] : []
  for (const [i, fen] of fens.entries()) {
    const known = i === moves.length ? ended(result) : null
    if (known !== null) {
      scores.push(known)
      best.push(null)
    } else {
      const [line] = await search(fen, { depth: 14, movetime: 500, signal })
      if (signal.aborted) return null
      if (!line) throw new Error('the engine gave no answer')
      scores.push(fen.split(' ')[1] === 'w' ? line.score : -line.score)
      best.push(line.uci)
    }
    progress((i + 1) / fens.length)
  }
  const faults = moves.flatMap((m, i): Fault[] => {
    const sign = m.color === 'w' ? 1 : -1
    const verdict = judge(scores[i] * sign, scores[i + 1] * sign)
    const uci = best[i]
    if (!verdict || !uci || uci === m.lan) return []
    const better = new Chess(m.before).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
    return [{ ply: i + 1, by: m.color, san: m.san, uci: m.lan, fen: m.before, verdict, better: { uci, san: better.san } }]
  })
  return { scores, faults }
}

/** "1 blunder, 2 mistakes", or that there were none. */
export function tally(faults: Fault[], by: Color): string {
  const parts = (['blunder', 'mistake', 'inaccuracy'] as const).flatMap((v) => {
    const n = faults.filter((f) => f.by === by && f.verdict === v).length
    return n ? [`${n} ${n === 1 ? v : v === 'inaccuracy' ? 'inaccuracies' : `${v}s`}`] : []
  })
  return parts.join(', ') || 'no mistakes'
}
