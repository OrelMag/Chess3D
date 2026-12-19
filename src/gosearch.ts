/**
 * Reading ahead at go, for a computer that may take longer over a move, and for a suggested move. No DOM.
 *
 * One look of the network costs about half a second in the browser, whatever the size of the board, so a search
 * of thousands of positions, as KataGo makes on a graphics card, is out of reach. What fits is one step: play each
 * move the network thinks likely, the likeliest first, ask the network about the position it leaves, and keep the
 * one that leaves the mover best placed. It still plays the moves people of the rank play, but no longer the one
 * of them that loses a group outright.
 */
import { Go } from './go'
import { passes, type Reading } from './engine/kata'

/** How long the computer may think over a move: at once, as a person of the rank plays by feel, or reading ahead */
export type Thinking = 'instinct' | 'short' | 'long' | 'longest'
export const THINKING: Record<Thinking, { name: string; seconds: number }> = {
  instinct: { name: 'At once', seconds: 0 },
  short: { name: '5 seconds', seconds: 5 },
  long: { name: '15 seconds', seconds: 15 },
  longest: { name: '30 seconds', seconds: 30 },
}
export const isThinking = (s: string): s is Thinking => Object.hasOwn(THINKING, s)

/** The moves of a reading worth a look: those the network gives at least a twentieth of the best one's chance */
export function candidates(r: Reading, most = 40): { move: number; p: number }[] {
  const best = r.moves[0]?.p ?? 0
  return r.moves.filter((m): m is { move: number; p: number } => m.move !== 'pass' && m.p >= best * 0.05).slice(0, most)
}

/** A copy of a game in play, to try moves on without touching the one on the table. */
export const copyGame = (g: Go) => Go.restore({ settings: g.settings, moves: [...g.moves], dead: [], counting: false, result: null })

/** A move tried, and how the mover stands after it: winning chances and points ahead. */
export interface Tried {
  move: number
  p: number
  win: number
  lead: number
  /** the network's reading of the position the move leaves, for the other side, who is then to move */
  after: Reading
}

/**
 * How good a move looks once played, for the side that played it. Chances first; in a game already decided they
 * barely move, and the points tell. A little goes to the moves people would play, so that one look's noise does not
 * pick a move nobody would choose over a natural one that is as good.
 */
export const worth = (t: Pick<Tried, 'win' | 'lead' | 'p'>, bestP: number) => t.win + 0.005 * t.lead + 0.03 * (t.p / bestP)

/**
 * Looks one move ahead from `g`, whose reading is `root`: tries the likely moves, the likeliest first, while
 * `more()` allows (always at least two, when there are two), and returns the best and every move tried.
 * Passing is not read: when the reading says to pass, it passes, as `choose` does.
 */
export async function lookAhead(
  g: Go,
  root: Reading,
  think: (g: Go) => Promise<Reading>,
  more: (tried: number) => boolean,
): Promise<{ move: number | 'pass'; tried: Tried[] }> {
  if (passes(g, root)) return { move: 'pass', tried: [] }
  const pool = candidates(root)
  if (!pool.length) return { move: 'pass', tried: [] }
  const tried: Tried[] = []
  for (const c of pool) {
    if (tried.length >= 2 && !more(tried.length)) break
    const next = copyGame(g)
    if (!next.play(c.move)) continue
    const after = await think(next)
    tried.push({ move: c.move, p: c.p, win: 1 - after.win, lead: -after.lead, after })
  }
  if (!tried.length) return { move: pool[0].move, tried }
  const best = tried.reduce((a, b) => (worth(b, pool[0].p) > worth(a, pool[0].p) ? b : a))
  return { move: best.move, tried }
}
