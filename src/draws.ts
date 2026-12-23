/**
 * Draws by agreement with the computer: when it takes one it is offered, and when it offers one itself. It goes by
 * `hope`, the score it expects from the game (0 lost, 1 won), as people of its level would see it. No DOM.
 */
import { calculation, winChance, type Minds } from './engine/opponent'
import { ENGINE_LEVEL } from './engine/levels'
import type { Past } from './engine/stockfish'

/** What `side` may hope for in a position, whoever is to move. */
export async function expectation(minds: Minds, fen: string, side: 'w' | 'b', elo: number, otherElo: number, signal?: AbortSignal, past?: Past): Promise<number> {
  const toMove = fen.split(' ')[1] === side
  const mine = (hope: number) => (toMove ? hope : 1 - hope)
  const seen = elo < ENGINE_LEVEL ? await minds.predict(fen, ...((toMove ? [elo, otherElo] : [otherElo, elo]) as [number, number])).catch(() => null) : null
  const felt = seen && mine(seen.value[2] + seen.value[1] / 2)
  // strong players also calculate, as they do for a move
  const weight = felt === null ? 1 : calculation(elo)
  if (!weight) return felt!
  const lines = await minds.search(fen, { depth: 14, movetime: 1500, signal, past }).catch(() => [])
  if (!lines.length) {
    if (felt === null) throw new Error('nothing judged the position')
    return felt
  }
  return (felt ?? 0) * (1 - weight) + mine(winChance(lines[0].score)) * weight
}

/** Seconds left to the computer and to the player, in a timed game. */
export interface Clocks {
  mine: number
  theirs: number
}
/** A clock about to run out is worth something to the other side. */
const SHORT = 20
export function withClocks(hope: number, clocks: Clocks | null): number {
  if (!clocks) return hope
  const { mine, theirs } = clocks
  const swing = mine < SHORT && theirs > 2 * mine ? -0.15 : theirs < SHORT && mine > 2 * theirs ? 0.15 : 0
  return Math.min(1, Math.max(0, hope + swing))
}

/**
 * Whether the computer takes a draw. Early on only to save a bad game; the longer the game, the nearer an even one comes
 * to being enough. `ply` counts from the first move of the game, also for a position that was set up.
 */
export const accepts = (hope: number, ply: number) => hope <= 0.36 + 0.17 * Math.min(1, Math.max(0, (ply - 30) / 50))

/** half-moves until the player may offer again after a refusal */
export const ASK_AGAIN = 10
/** half-moves between two offers of the computer's */
const OFFER_AGAIN = 40
/** Whether the computer's last move left it as even as before: so many in a row make a game that is going nowhere. */
export const isCalm = (hope: number) => Math.abs(hope - 0.5) <= 0.08
/** Whether it is worth asking `expectation` before offering. Beginners play on to the end. */
export const mayOffer = (o: { elo: number; ply: number; calm: number; since: number }) => o.elo >= 1000 && o.ply >= 60 && o.calm >= 6 && o.since >= OFFER_AGAIN
/** An even game, or one a little worse; whoever is better plays on. */
export const offers = (hope: number) => hope >= 0.42 && hope <= 0.53
