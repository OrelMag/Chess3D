/** Puzzles from the Lichess collection: choosing one for a level, and judging the moves made in it. No DOM. */
import { Chess } from 'chess.js'

export interface Puzzle {
  id: string
  /** the position before the opponent's first move */
  fen: string
  /** the moves in UCI: the opponent's first, then the solver's and the opponent's answers in turn, the solver's last */
  line: string[]
  rating: number
  /** mate in how many moves, or 0 */
  mate: number
}

/** Reads `public/puzzles.tsv`, which `tools/puzzles/build.mjs` makes. */
export function parsePuzzles(text: string): Puzzle[] {
  return text
    .trim()
    .split('\n')
    .map((row) => {
      const [id, fen, line, rating, mate] = row.split('\t')
      return { id, fen, line: line.split(' '), rating: Number(rating), mate: Number(mate) || 0 }
    })
}

/** A puzzle near the rating, one not met lately when there is one. */
export function pickPuzzle(all: readonly Puzzle[], rating: number, seen: ReadonlySet<string>, random = Math.random): Puzzle {
  const draw = (from: readonly Puzzle[]) => from[Math.floor(random() * from.length)]
  // fresh ones a little further away before old ones close by
  for (let reach = 50; reach <= 300; reach += 50) {
    const fresh = all.filter((p) => Math.abs(p.rating - rating) <= reach && !seen.has(p.id))
    if (fresh.length) return draw(fresh)
  }
  for (let reach = 50; ; reach += 50) {
    const near = all.filter((p) => Math.abs(p.rating - rating) <= reach)
    if (near.length) return draw(near)
  }
}

/**
 * Where a puzzle stands after `played`, the moves made since its position:
 * `wrong` when the solver's last move is not the one wanted,
 * `reply` when the opponent answers next, `yours` when the solver is to move, `solved` at the end.
 * A mate is right even when the collection has another one.
 */
export type Stage = 'reply' | 'yours' | 'wrong' | 'solved'
export function stageOf(p: Puzzle, played: readonly string[]): Stage {
  const n = played.length
  for (let i = 1; i < n; i += 2) {
    if (played[i] === p.line[i]) continue
    if (i === n - 1 && givesMate(p, played)) return 'solved'
    return 'wrong'
  }
  if (n >= p.line.length) return 'solved'
  return n % 2 === 0 ? 'reply' : 'yours'
}

function givesMate(p: Puzzle, played: readonly string[]): boolean {
  const c = new Chess(p.fen)
  try {
    for (const m of played) c.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] })
  } catch {
    return false
  }
  return c.isCheckmate()
}
