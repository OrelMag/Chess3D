/**
 * "Why not this move?" at chess: a move the player thinks of is weighed without being made. What it is worth, what the
 * other side would answer, and the better move with what follows that. In `main.ts` the lines are played out on the board. No DOM.
 */
import { Chess, type Move } from 'chess.js'
import { isMate, pastOf, type Line, type SearchOptions } from './engine/stockfish'
import { endingOf } from './game'
import { gainOf, goodOf, movesOf } from './reasons'
import { chance, isFault, nameMove, type Label } from './review'

export interface ChessTrial {
  move: Move
  label: Label
  said: string
  /** the move, and what would follow it */
  line: Move[]
  /** the better move and what would follow that, where this one is not as good; or nothing */
  better: Move[]
}

/** As much of the engine's line as there is something to see in: until the taking is over, or the mate. Later moves are guesses. */
export function telling(line: readonly Move[], score: number): Move[] {
  if (!line.length) return []
  const mates = new Chess(line[line.length - 1].after).isCheckmate()
  if (isMate(score) && mates && line.length <= 9) return [...line]
  const rest = (['w', 'b'] as const).map((side) => gainOf(line, side)).map((g) => (g && Math.abs(g.net) >= 1 ? g.line.length : 0))
  return line.slice(0, Math.max(3, ...rest))
}

/** Weighs a move not made, from the position after `moves`; null when it was called off. */
export async function weighMove(moves: readonly Move[], m: Move, search: (fen: string, o: SearchOptions) => Promise<Line[]>, signal: AbortSignal, inBook?: (fen: string) => boolean): Promise<ChessTrial | null> {
  const after = new Chess(m.after)
  const end = endingOf(after)
  const all = [...moves, m]
  const named = await nameMove(all, all.length, end, search, signal, inBook)
  if (!named) return null
  // these looks were taken for the name already
  const [top] = await search(m.before, { past: pastOf(moves) })
  const [reply] = end ? [] : await search(m.after, { past: pastOf(all) })
  if (signal.aborted) return null
  const { label, fault } = named
  const sign = m.color === 'w' ? 1 : -1
  const [was, is] = [named.before, named.after].map((s) => Math.round(chance(s * sign) * 100))
  const line = [m, ...movesOf(m.after, reply?.pv ?? [])]
  const score = reply ? -reply.score : named.after * sign
  const bad = isFault(label) && !!fault
  const good = () => goodOf(m, line, score, moves.at(-1)) ?? (label === 'book' ? 'It is a known move of the opening.' : label === 'best' ? 'The engine would play it too.' : 'Nothing speaks against it.')
  const said = after.isCheckmate()
    ? 'It is checkmate.'
    : end
      ? `It ends the game in a draw${bad ? `, and your winning chances were ${was}%` : ''}.`
      : bad
        ? `${fault.why?.told ?? 'There is something better.'} Your winning chances would go from ${was}% to ${is}%.`
        : `${good()} Your winning chances would be about ${is}%.`
  return { move: m, label, said, line: telling(line, score), better: bad && top ? telling(movesOf(m.before, top.pv), top.score) : [] }
}
/** A line with its numbers: "14. Qxe8+ Rxe8 15. Bb5". */
export const lineSaid = (line: readonly Move[]): string =>
  line
    .map((m, i) => {
      const n = new Chess(m.before).moveNumber()
      return `${m.color === 'w' ? `${n}. ` : i ? '' : `${n}… `}${m.san}`
    })
    .join(' ')
