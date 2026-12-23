/**
 * What a chess position turns on, for the coach With reasons: a man in danger, a fork, a mate. Finds the question to ask
 * before a move that players of the level would likely get wrong, and names the idea behind a move found or missed.
 * Only what stands on the board or in the engine's line is an idea; otherwise there is none. No DOM.
 */
import { Chess, type Move } from 'chess.js'
import type { BookName } from './course'
import type { Candidate } from './engine/encoding'
import { isMate, pastOf, type Line, type Past } from './engine/stockfish'
import { settleIn, toldIn, type Learnt as Kept, type Mastery as Known } from './ideas'
import { forkOf, gainOf, movesOf, pinOf } from './reasons'
import { chance, judge } from './review'
import { inDanger, MAN, winsOn } from './rules'

export type ChessIdea = 'mate' | 'king' | 'danger' | 'fork' | 'loose' | 'win' | 'safe' | 'pin'
export const CHESS_IDEAS: Record<ChessIdea, { name: string; book: BookName; lesson: string; ask: string }> = {
  mate: { name: 'Mates to be found', book: 'tactics', lesson: 'The back rank', ask: 'There is a mate to be found here. Which checks do you have?' },
  king: { name: 'Your king in danger', book: 'strategy', lesson: 'A window for the king', ask: 'Your king is in danger. What does your opponent threaten?' },
  danger: { name: 'Your men in danger', book: 'tactics', lesson: 'What does he threaten?', ask: 'One of your men can be taken. Which, and what do you do about it?' },
  fork: { name: 'Forks and double attacks', book: 'tactics', lesson: 'The royal fork', ask: 'One move here attacks two at once. Can you find it?' },
  loose: { name: 'Men left to be taken', book: 'tactics', lesson: 'Loose men', ask: 'One of your opponent’s men can be taken at a gain. Which?' },
  win: { name: 'Winning a man by force', book: 'tactics', lesson: 'Removing the guard', ask: 'There is something to win here. Look at every check, capture and threat.' },
  safe: { name: 'What your opponent answers', book: 'tactics', lesson: 'What does he threaten?', ask: 'Be careful: a natural move loses something here. What could your opponent answer?' },
  pin: { name: 'Pins', book: 'tactics', lesson: 'The pin', ask: 'One of your opponent’s men could be pinned. Which?' },
}
export type ChessLearnt = Kept<ChessIdea>
export type ChessMastery = Known<ChessIdea>
export const chessTold = (l: ChessLearnt, moves: readonly string[]) => toldIn(CHESS_IDEAS, l, moves)
export const chessSettle = (m: ChessMastery, l: ChessLearnt, moves: readonly string[]) => settleIn(CHESS_IDEAS, m, l, moves)

/** A move with what the engine expects after it, the move itself first; the score is for the side that makes it. */
export interface Tried {
  line: readonly Move[]
  score: number
}
/** What a move wins, if anything plain. */
export function winning({ line, score }: Tried, last?: Move): ChessIdea | null {
  const m = line[0]
  if (!m) return null
  if (new Chess(m.after).isCheckmate() || (isMate(score) && score > 0)) return 'mate'
  // taking back is not a find
  if (last?.captured && last.to === m.to) return null
  if ((gainOf(line, m.color)?.net ?? 0) < 1) return null
  if (forkOf(m).length) return 'fork'
  return m.captured && !m.isEnPassant() && winsOn(new Chess(m.before), m.to) >= 1 ? 'loose' : 'win'
}
/** The man that could be taken already before `m`, and is taken after it. */
function leftBehind({ line: [m, reply] }: Tried) {
  if (!reply?.captured || reply.isEnPassant() || reply.to === m.to) return null
  const c = new Chess(m.before)
  return c.get(reply.to)?.color === m.color && inDanger(c).includes(reply.to) ? reply.to : null
}
/** What sets the better move apart from the worse one; null where nothing can be pointed at. */
export function ideaOf(best: Tried, worse: Tried, last?: Move): ChessIdea | null {
  const [m] = worse.line
  if (!m || !best.line.length) return null
  const wins = winning(best, last)
  if (wins === 'mate') return wins
  if (isMate(worse.score) && worse.score < 0) return 'king'
  const loses = worse.line.length > 1 && (gainOf(worse.line, m.color === 'w' ? 'b' : 'w')?.net ?? 0) >= 1
  // a man in danger that has something to win is best told of what it wins
  return wins ?? (loses ? (leftBehind(worse) ? 'danger' : 'safe') : pinOf(best.line[0]) ? 'pin' : null)
}

export interface ChessQuestion {
  idea: ChessIdea
  /** the engine's move, in UCI */
  best: string
  text: string
  hint: string
}
function hintOf(idea: ChessIdea, best: Tried, worse: Tried): string {
  const [m] = best.line
  const board = new Chess(m.before)
  if (idea === 'king' || idea === 'safe') return worse.line[1] ? `After ${worse.line[0].san}, your opponent would play ${worse.line[1].san}.` : `${worse.line[0].san} would be a mistake.`
  const at = idea === 'danger' ? leftBehind(worse)! : idea === 'loose' ? m.to : null
  return at ? `It is the ${MAN[board.get(at)!.type]} on ${at}.` : `Look at what your ${MAN[m.piece]} on ${m.from} can do.`
}

/** The better move is seldom found by players of the level. */
const RARE = 0.25
export interface Eyes {
  /** the engine's look at a position, the same as the coach judges by */
  look: (fen: string, past?: Past) => Promise<Line[]>
  /** a longer one, to be sure; it may be called off and then finds nothing */
  deeper: (fen: string, past?: Past) => Promise<Line[]>
  /** what players of the level would play, the likeliest first */
  level: (fen: string) => Promise<Candidate[]>
}
const tried = (fen: string, line: Line): Tried => ({ line: movesOf(fen, line.pv), score: line.score })

/** What to ask before the next move, or null where it is easily found, matters little or has no plain idea. */
export async function askChess(fen: string, moves: readonly Move[], { look, deeper, level }: Eyes): Promise<ChessQuestion | null> {
  const past = pastOf(moves)
  const [top] = await look(fen, past)
  if (!top) return null
  const policy = await level(fen)
  const usual = policy[0]?.uci
  if (!usual || usual === top.uci || (policy.find((c) => c.uci === top.uci)?.p ?? 0) >= RARE) return null
  const [m] = movesOf(fen, [usual])
  if (!m || new Chess(m.after).isGameOver()) return null
  const then = pastOf([...moves, m])
  const [reply] = await look(m.after, then)
  const costly = (before: Line | undefined, after: Line | undefined) => {
    const v = before && after ? judge(before.score, -after.score) : null
    return v === 'mistake' || v === 'blunder'
  }
  if (!costly(top, reply)) return null
  const best = tried(fen, top)
  const worse = { line: [m, ...movesOf(m.after, reply.pv)], score: -reply.score }
  const idea = ideaOf(best, worse, moves.at(-1))
  if (!idea) return null
  // one in ten of these is gone when the engine looks further
  const [before] = await deeper(fen, past)
  const [after] = before ? await deeper(m.after, then) : []
  // another move may turn out as good, but the usual one must still be bad
  if (!costly(before, after)) return null
  return { idea, best: top.uci, text: CHESS_IDEAS[idea].ask, hint: hintOf(idea, best, worse) }
}
/** The idea behind a move just made: of a costly one what was missed, of the engine's own what it wins. */
export function ideaBehind(m: Move, before: Line, after: Line | undefined, costly: boolean, last?: Move): ChessIdea | null {
  const best = tried(m.before, before)
  if (!costly) return m.lan === before.uci && chance(before.score) > 0.3 ? winning(best, last) : null
  return after ? ideaOf(best, { line: [m, ...movesOf(m.after, after.pv)], score: -after.score }, last) : null
}
