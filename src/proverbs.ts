/**
 * Proverbs of go for the coach: which one a costly move went against, or a position calls for. A proverb is said only
 * where the better move does what it says and the rest bears it out: the reason the coach found, the shape on the board, or
 * the other side's answer. None rather than one that only seems to fit. No DOM.
 */
import type { Go } from './go'
import { nameGoMove } from './gonames'
import { copyGame } from './gosearch'

export const PROVERBS = {
  ladder: { said: 'If you do not know ladders, do not play go', means: 'follow the zigzag to its end before you run, for here it catches you.' },
  head: { said: 'Hane at the head of two stones', means: 'bend round in front of them, and they run short of liberties.' },
  triangle: { said: 'Do not make empty triangles', means: 'three stones bent round an empty point do the work of two.' },
  atari: { said: 'Do not play atari without a reason', means: 'the stone gets away, and comes out stronger than before.' },
  crawl: { said: 'Do not crawl along the second line', means: 'you gain a point a move, and the other side builds a wall above you.' },
  hane: { said: 'There is death in the hane', means: 'take room away from outside, and there is none left for two eyes.' },
  corner: { said: 'Strange things happen at the one-two points', means: 'in a corner fight, look beside the corner point as well.' },
  touch: { said: 'Do not touch the stones you attack', means: 'a stone pressed against them only makes them stronger.' },
  cut: { said: 'Cut first, think afterwards', means: 'stones that are apart are both weak, and only one can be looked after.' },
  jump: { said: 'The one-point jump is never bad', means: 'it is quick, hard to cut, and leads a weak group out.' },
  urgent: { said: 'Urgent points before big points', means: 'look after stones in danger before you take more ground.' },
  key: { said: 'Your opponent’s key point is your key point', means: 'ask where the other side would love to play, and look there yourself.' },
  corners: { said: 'Corners first, then the sides, then the middle', means: 'in a corner the edges do half the work of surrounding.' },
  tenuki: { said: 'If the answer here is small, play elsewhere', means: 'not every move has to be answered.' },
} satisfies Record<string, { said: string; means: string }>
export type ProverbId = keyof typeof PROVERBS
export const saidOf = (id: ProverbId) => `“${PROVERBS[id].said}”: ${PROVERBS[id].means}`

export interface Turn {
  /** the position before the move */
  go: Go
  /** the costly move, or the one players of the level would make */
  move: string
  /** the better one */
  best: string
  /** what the other side would answer to the costly one */
  reply?: string | null
  /** what changes hands between the two, where that is known, and where */
  kind: 'own stones' | 'their stones' | 'area' | null
  points?: readonly number[]
  /** as a hint before the move: only what points to the better one, not what warns of a move nobody has made */
  hint?: boolean
}
export interface Fitting {
  id: ProverbId
  /** stones it speaks of, to be marked on the board; never the better move */
  points: number[]
}
/** how many moves the opening lasts, for the corners */
const OPENING = 16

/** The proverb that fits best, or null. The ones about a shape on the board come before the general ones. */
export function proverbFor({ go: g, move, best, reply, kind, points = [], hint = false }: Turn): Fitting | null {
  if (move === 'pass' || best === 'pass' || move === best) return null
  const n = g.size
  const [p, b] = [g.parse(move), g.parse(best)]
  if (p === null || b === null || g.why(p) || g.why(b)) return null
  const them = g.turn === 'b' ? 2 : 1
  const after = (m: number) => {
    const c = copyGame(g)
    c.play(m)
    return c
  }
  const [played, better] = [after(p), after(b)]
  const [name, bettersName] = [played, better].map((c) => nameGoMove(c, c.moves.length - 1)?.name ?? '')
  const line = (q: number) => Math.min(...g.xy(q).flatMap((v) => [v, n - 1 - v])) + 1
  const apart = (a: number, q: number) => Math.max(...g.xy(a).map((v, i) => Math.abs(v - g.xy(q)[i])))
  const near = (q: number) => Math.min(Infinity, ...points.map((o) => apart(q, o)))
  const last = g.last
  const fits = (id: ProverbId, marked: number[] = []): Fitting => ({ id, points: marked })

  if (!hint && name === 'Runs in a ladder') return fits('ladder')
  const head = bettersName === 'Hane' && line(b) >= 2 && twoStones(g, b, them)
  if (head) return fits('head', head)
  if (!hint && name === 'Empty triangle' && apart(p, b) <= 2) return fits('triangle', triangle(played, p))
  if (!hint && name === 'Atari' && !bettersName.toLowerCase().includes('atari') && reply && reply !== 'pass') {
    // it did get away: with the answer the stones have three liberties or more
    const hit = g.around(p).filter((q) => played.board[q] === them && played.chainAt(played.board, q).liberties === 1)
    if (hit.length && played.play(reply)) {
      const free = hit.every((q) => played.board[q] === them && played.chainAt(played.board, q).liberties >= 3)
      if (free) return fits('atari', hit.flatMap((q) => g.chainAt(g.board, q).stones))
    }
  }
  if (!hint && name === 'Stretch' && line(p) === 2 && line(b) > 2 && g.around(p).some((q) => line(q) === 3 && g.board[q] === them)) return fits('crawl')
  // what is to be killed or saved
  if (kind === 'their stones' && bettersName === 'Hane' && line(b) === 1 && near(b) <= 3) return fits('hane')
  const [x, y] = g.xy(b).map((v) => Math.min(v, n - 1 - v)).sort((a, c) => a - c)
  if ((kind === 'own stones' || kind === 'their stones') && x === 0 && y === 1 && near(b) <= 4) return fits('corner')
  if (!hint && kind === 'their stones' && name === 'Attachment' && g.around(p).some((q) => points.includes(q))) return fits('touch')
  if (bettersName === 'Cut' && kind) return fits('cut')
  if (kind === 'own stones' && /^One-space jump/i.test(bettersName) && line(b) >= 3 && near(b) <= 3) return fits('jump')
  if (kind === 'own stones' && near(p) > 4 && near(b) <= 2) return fits('urgent')
  // both sides want the same point: the other side would play there next
  if (reply === best) return fits('key')
  if (n > 9 && g.moves.length < OPENING && emptyCorner(g, b) && !emptyCorner(g, p)) return fits('corners')
  // as a hint it would only repeat the question, which is whether to answer at all
  if (!hint && kind !== 'own stones' && last >= 0 && apart(p, last) <= 2 && apart(b, last) > 4) return fits('tenuki')
  return null
}

const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]]
/** Two stones of theirs in a row, no more, with the point at their head and two of the mover's beside them. */
function twoStones(g: Go, at: number, them: number): number[] | null {
  const [x, y] = g.xy(at)
  const point = (a: number, b: number) => (a >= 0 && b >= 0 && a < g.size && b < g.size ? g.point(a, b) : -1)
  for (const [dx, dy] of SIDES) {
    const two = [1, 2].map((i) => point(x + i * dx, y + i * dy))
    if (two.some((q) => q < 0 || g.board[q] !== them) || g.chainAt(g.board, two[0]).stones.length !== 2) continue
    for (const s of [1, -1]) if ([1, 2].map((i) => point(x + i * dx + s * dy, y + i * dy + s * dx)).every((q) => q >= 0 && g.board[q] === 3 - them)) return two
  }
  return null
}
/** The three stones of an empty triangle, the one just played among them. */
function triangle(g: Go, p: number): number[] {
  const me = g.board[p]
  const [x, y] = g.xy(p)
  for (const a of [x - 1, x])
    for (const b of [y - 1, y]) {
      if (a < 0 || b < 0 || a + 1 >= g.size || b + 1 >= g.size) continue
      const four = [g.point(a, b), g.point(a + 1, b), g.point(a, b + 1), g.point(a + 1, b + 1)]
      const own = four.filter((q) => g.board[q] === me)
      if (own.length === 3 && four.some((q) => !g.board[q])) return own
    }
  return []
}
/** Whether the point lies on the third line or higher of a corner without a stone. */
function emptyCorner(g: Go, p: number): boolean {
  const reach = 6
  const [x, y] = g.xy(p)
  const far = g.size - reach
  const [left, right, low, high] = [x < reach, x >= far, y < reach, y >= far]
  if (!(left || right) || !(low || high)) return false
  if (Math.min(x, y, g.size - 1 - x, g.size - 1 - y) < 2) return false
  return [...g.board.keys()].every((q) => {
    const [a, b] = g.xy(q)
    return !g.board[q] || (left ? a >= reach : a < far) || (low ? b >= reach : b < far)
  })
}
