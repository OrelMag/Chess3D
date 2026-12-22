/**
 * Practising endgames: which ones there are, and where one stands in it. The player always moves first and has a goal,
 * to win or to hold the draw; Stockfish plays the other side, and a move that lets the goal slip is taken back.
 * `tools/endgames/check.mjs` holds every position against the tablebases. No DOM.
 */
import type { Move } from 'chess.js'

/** `mate` is played to the end, `promote` until a new queen stands, `draw` until it is drawn or has been held long enough */
export type Goal = 'mate' | 'promote' | 'draw'
export interface Endgame {
  id: string
  name: string
  goal: Goal
  /** the player's side is the one to move */
  fen: string
  /** how it is done, in a sentence or two */
  idea: string
}
const of = (id: string, name: string, goal: Goal, fen: string, idea: string): Endgame => ({ id, name, goal, fen: `${fen} - - 0 1`, idea })
export const ENDGAMES: Endgame[] = [
  of('queen', 'Mate with the queen', 'mate', '8/8/8/4k3/8/8/8/3QK3 w', 'Shut the king in with the queen, a knight’s move away from it, then bring your own king. Leave it a square until you mate.'),
  of('rook', 'Mate with the rook', 'mate', '8/8/8/4k3/8/8/8/R3K3 w', 'The rook cuts the king off along a line. When the kings face each other, a check drives it back one line more.'),
  of('bishops', 'Mate with two bishops', 'mate', '8/8/8/4k3/8/8/8/2B1KB2 w', 'Side by side the bishops make a wall. Your king helps to push the other into a corner, any corner.'),
  of('bishop-knight', 'Mate with bishop and knight', 'mate', '8/8/8/4k3/8/8/8/2B1K1N1 w', 'The hardest of the mates. It works only in a corner of the bishop’s colour, so drive the king along the edge to one.'),
  of('sixth', 'King before the pawn', 'promote', '4k3/8/4K3/4P3/8/8/8/8 w', 'With the king on the sixth rank in front of its pawn, White wins whoever is to move. Step aside and let the pawn through.'),
  of('opposition', 'Winning the opposition', 'promote', '8/8/4k3/8/8/4K3/4P3/8 w', 'The king goes first and the pawn waits. Face the other king with one square between you, and it has to give way.'),
  of('lucena', 'Rook and pawn: building a bridge', 'promote', '1K6/1P1k4/8/8/8/8/r7/2R5 w', 'The Lucena position. Bring the rook to the fourth rank, so that it can shield your king from the checks.'),
  of('queen-pawn', 'Queen against a pawn about to queen', 'mate', '6K1/8/8/8/8/8/3pk3/Q7 w', 'Check and pin until the king has to stand before its pawn. Each time it does, your own king comes a step closer.'),
  of('queen-rook', 'Queen against rook', 'mate', '8/8/8/3k4/3r4/8/8/3QK3 w', 'Hard, even for masters. Drive the king to the edge, then force the rook away from it and win it with a double attack.'),
  of('behind', 'King and pawn: holding the draw', 'draw', '8/4k3/8/3KP3/8/8/8/8 b', 'Stay in front of the pawn. When you have to step back, go straight back, so that you can face the king when it comes up.'),
  of('philidor', 'Rook and pawn: the third-rank defence', 'draw', '4k3/7R/r7/3KP3/8/8/8/8 b', 'The Philidor position. Keep the rook on the sixth rank until the pawn steps there, then check the king from far behind.'),
  of('wrong-bishop', 'The wrong bishop', 'draw', '5k2/8/8/6KP/8/3B4/8/8 b', 'The bishop does not cover the corner where the pawn would queen. Get your king there and nothing drives it out.'),
  of('reti', 'Réti’s king', 'draw', '7K/8/k1P5/7p/8/8/8/8 w', 'Réti’s study of 1921: the king seems too late for both pawns, but on the diagonal it goes after both at once.'),
]
export const endgameBy = (id: string): Endgame => ENDGAMES.find((e) => e.id === id) ?? ENDGAMES[0]
export const sideOf = (e: Endgame): 'w' | 'b' => (e.fen.split(' ')[1] === 'b' ? 'b' : 'w')

/** moves of the player's after which a draw counts as held */
export const HOLD = 15
export interface EndgameSettings {
  id: string
  /** half-moves on the board that stand: a move of the player's counts once it has been looked at */
  settled: number
  /** half-moves that let the goal slip at first, or for which a hint was asked */
  missed: number[]
  /** it has been played through, and counted */
  over?: boolean
}
/** Whose turn it is: `look` when the player's last move is still to be judged. The player makes the odd half-moves. */
export type EndgameStage = 'yours' | 'look' | 'reply' | 'over'
export function endgameStage(s: EndgameSettings, history: readonly Move[], ended: boolean): EndgameStage {
  const e = endgameBy(s.id)
  const ply = history.length
  if (s.over) return 'over'
  if (ply % 2 === 1 && ply > s.settled) return 'look'
  if (ended || (e.goal === 'draw' && ply >= 2 * HOLD - 1)) return 'over'
  if (e.goal === 'promote' && ply % 2 === 1 && 'qr'.includes(history[ply - 1].promotion ?? '-')) return 'over'
  return ply % 2 ? 'reply' : 'yours'
}
/** Whether the goal was reached, once it is over: `winner` is who won on the board, null for a draw, undefined when play stopped before that. */
export function reached(e: Endgame, winner: 'w' | 'b' | null | undefined): boolean {
  if (winner === undefined) return true
  return e.goal === 'draw' ? winner === null : winner === sideOf(e)
}
/** Whether a move let the goal slip, from the engine's scores for the player before and after it, in centipawns. */
export const slipped = (goal: Goal, before: number, after: number): boolean => (goal === 'draw' ? before > -150 && after < -250 : before >= 150 && after < 60)
