/**
 * Corner sequences of go (joseki) to practise from either side: the holder's, whose stone stood in the corner first,
 * or the visitor's, who comes to it. Each is a small tree, as a problem's is, laid in one of the four corners and
 * either way round. KataGo's network at 9 dan gives every move here at least a tenth of what it plays near the corner, with
 * the other corners settled (`tools/corners/check.mjs`). No DOM.
 */
import type { Branch, GoProblem } from './goproblems'
import { turned } from './gonames'

/** a move by its distances from the corner's two edges, what it is for, and what may follow */
interface Step {
  at: [number, number]
  why?: string
  then?: Step[]
}
export interface Corner {
  id: string
  name: string
  /** what the sequence is good for, in a sentence */
  idea: string
  /** the stone in the corner, and the move that comes to it */
  held: [number, number]
  then: Step
}
const step = (x: number, y: number, why: string, ...then: Step[]): Step => ({ at: [x, y], why, then })
/** Moves one after the other, the last of which may branch. */
const row = (...steps: Step[]): Step => {
  for (let i = steps.length - 2; i >= 0; i--) steps[i].then = [steps[i + 1]]
  return steps[0]
}
export const CORNERS: Corner[] = [
  {
    id: 'slide',
    name: 'Star point: approach, slide and 3-3',
    idea: 'The calmest answer to an approach: the holder keeps the corner, the visitor settles on the side.',
    held: [4, 4],
    then: row(
      step(6, 3, 'The approach, on the third line.'),
      step(3, 6, 'A knight’s move on the other side: the stone at the star point gets a partner.'),
      step(4, 2, 'The slide takes ground from the corner and begins a base.'),
      step(3, 3, 'The 3-3 point keeps the corner.', step(9, 3, 'The extension completes the base. Both sides are settled.'), step(8, 4, 'The extension completes the base. Both sides are settled.')),
    ),
  },
  {
    id: 'invasion',
    name: 'Star point: 3-3 invasion',
    idea: 'The visitor takes the corner at once, and the holder gets a wall facing the board.',
    held: [4, 4],
    then: row(
      step(3, 3, 'The invasion: a star point does not hold the corner by itself.'),
      step(4, 3, 'The block goes on the side worth building on.'),
      step(
        3, 4, 'Stretching makes room to live.',
        row(step(3, 6, 'One space ahead: the light way to keep the visitor in.'), step(3, 5, 'Pushing up against it.'), step(4, 5, 'Holding the line.'), step(2, 6, 'Out along the second line, and alive. The wall belongs to the holder, who may now play elsewhere.')),
        row(step(4, 5, 'The solid way: nothing in the wall can be cut.'), step(2, 6, 'Out along the second line, and alive. The wall belongs to the holder, who may now play elsewhere.')),
      ),
    ),
  },
  {
    id: 'under',
    name: 'Star point: approach and attachment underneath',
    idea: 'The visitor goes straight for the corner instead of sliding, and gives the holder strength outside for it.',
    held: [4, 4],
    then: row(
      step(6, 3, 'The approach, on the third line.'),
      step(3, 6, 'A knight’s move on the other side.'),
      step(4, 3, 'The attachment under the star point.'),
      step(3, 3, 'Blocking from the corner’s side.'),
      step(3, 2, 'The hane on the second line reaches into the corner.'),
      step(5, 3, 'This cuts the attachment off from the approach.'),
      step(4, 2, 'Connecting, before a stone is lost.'),
      step(5, 4, 'Connecting too: the cutting stone must not be taken.'),
      step(
        5, 2, 'Along the second line, the stones join the approach after all.',
        step(2, 3, 'Guarding the corner that is left.'),
        step(6, 4, 'Pressing the visitor down first.', step(7, 3, 'Stretching along the third line. The visitor has the side, the holder the outside.')),
      ),
    ),
  },
  {
    id: 'kick',
    name: 'Star point: approach and kick',
    idea: 'The holder takes the corner firmly, and pays by making the visitor strong enough to extend far.',
    held: [4, 4],
    then: row(
      step(6, 3, 'The approach, on the third line.'),
      step(5, 3, 'The kick: it takes the corner and leaves the visitor without a base.'),
      step(6, 4, 'Standing up, not to be pressed down.'),
      step(4, 6, 'The one-space jump guards the other side of the corner.', ...([[10, 4], [9, 4], [10, 3]] as const).map(([x, y]) => step(x, y, 'Two stones standing can reach far: a wide extension makes them safe.'))),
    ),
  },
  {
    id: 'pincer',
    name: 'Star point: pincer and 3-3',
    idea: 'The pincer leaves the approach no room on the side, so the visitor changes it for the corner.',
    held: [4, 4],
    then: row(
      step(6, 3, 'The approach, on the third line.'),
      step(8, 3, 'The pincer: no base along this side.'),
      step(3, 3, 'So the visitor takes the corner instead, and gives the first stone up.'),
      step(4, 3, 'The block, on the side of the pincer: it cuts the first stone off.'),
      step(3, 4, 'Stretching makes room to live.'),
      step(4, 5, 'Keeping the visitor in.'),
      step(4, 2, 'The hane on the second line makes the corner larger.'),
      step(5, 2, 'It must be stopped here, or it joins the first stone.'),
      step(3, 2, 'Connecting.'),
      step(6, 2, 'Now the first stone is caught.'),
      step(3, 6, 'Out along the other side, and alive. The corner for the visitor, the side for the holder.'),
    ),
  },
  {
    id: 'diagonal',
    name: '3-4 point: low approach and diagonal move',
    idea: 'The old and solid answer: nobody is weak afterwards.',
    held: [4, 3],
    then: row(
      step(3, 5, 'The low approach stops the corner from being closed.'),
      step(5, 4, 'The diagonal move: it cannot be shut in, and it looks both ways.'),
      step(3, 8, 'The extension gives the visitor a base.'),
    ),
  },
  {
    id: 'attach',
    name: '3-4 point: attach and draw back',
    idea: 'Against the high approach the holder takes the corner’s ground, and the visitor the side.',
    held: [4, 3],
    then: row(
      step(4, 5, 'The high approach.'),
      step(3, 5, 'The attachment underneath, for the corner.'),
      step(3, 6, 'The hane stops it from going on along the side.'),
      step(3, 4, 'Drawing back: the two stones are one again.'),
      step(
        4, 6, 'The solid connection.',
        ...([[6, 3], [6, 4]] as const).map(([x, y]) =>
          step(x, y, 'Out along the other side, so that the corner is not shut in.', ...([[4, 10], [3, 10]] as const).map(([a, b]) => step(a, b, 'The extension from the wall: the side for the visitor, the corner for the holder.'))),
        ),
      ),
    ),
  },
]
export type CornerSide = 'hold' | 'visit'
const LETTERS = 'ABCDEFGHJKLMNOPQRST'

/** A sequence as a problem for Black, the player: `way` is one of the eight ways a corner can lie. */
export function cornerProblem(id: string, side: CornerSide, way: number): GoProblem | null {
  const c = CORNERS.find((q) => q.id === id)
  if (!c) return null
  const name = ([x, y]: [number, number]) => {
    const [a, b] = turned(x - 1, y - 1, 19, way)
    return LETTERS[a] + (b + 1)
  }
  const branch = (s: Step): Branch => ({ m: name(s.at), ...(s.why ? { c: s.why } : {}), ...(s.then?.length ? { k: s.then.map(branch) } : { ok: 1 }) })
  const first = branch(c.then)
  return side === 'visit'
    ? { id, level: 'easy', b: [], w: [name(c.held)], k: [first] }
    : { id, level: 'easy', b: [name(c.held)], w: [first.m], k: first.k! }
}
/** The key a sequence is remembered by once it was found from this side. */
export const cornerKey = (id: string, side: CornerSide) => `corner-${id}-${side}`
/** The next to practise: the one chosen, or any, one not found yet first; from the side chosen or either; not the one just played while there is another. */
export function pickCorner(id: string, side: string, known: ReadonlySet<string>, last?: string, random = Math.random): { id: string; side: CornerSide; way: number } {
  const sides: CornerSide[] = side === 'hold' || side === 'visit' ? [side] : ['hold', 'visit']
  const all = CORNERS.filter((c) => id === 'any' || c.id === id).flatMap((c) => sides.map((s) => ({ id: c.id, side: s })))
  const others = all.filter((c) => cornerKey(c.id, c.side) !== last)
  const these = others.length ? others : all
  const fresh = these.filter((c) => !known.has(cornerKey(c.id, c.side)))
  const from = fresh.length ? fresh : these
  return { ...from[Math.floor(random() * from.length)], way: Math.floor(random() * 8) }
}
