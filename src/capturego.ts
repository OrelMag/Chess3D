/**
 * The computer's side of capture go, the beginners' game in which whoever takes a stone (or five) first has won. KataGo
 * plays for territory and knows nothing of this aim, so the player here is a small search of its own. No DOM.
 */
import { Scratch } from './engine/kata'
import type { Go } from './go'

/** How the computer plays it: how many moves it looks ahead, and how far its judgement wavers. */
export const CAPTURE_LEVELS = {
  gentle: { depth: 1, waver: 45 },
  steady: { depth: 2, waver: 12 },
  sharp: { depth: 3, waver: 1 },
}
export type CaptureLevel = keyof typeof CAPTURE_LEVELS
export const isCaptureLevel = (s: string | undefined): s is CaptureLevel => !!s && Object.hasOwn(CAPTURE_LEVELS, s)
/** Four stones that cut one another in the middle, so that the fight is on from the first move. */
export const CROSSCUT = { b: ['D5', 'E4'], w: ['D4', 'E5'] }

const WON = 1e6
/** a chain's worth to its owner by its liberties: one is nearly lost, and beyond five more hardly matter */
const LIBERTIES = [0, -60, -14, 2, 8, 12]
function standing(s: Scratch, me: number): number {
  let sum = 0
  const done = new Uint8Array(s.board.length)
  for (let p = 0; p < done.length; p++) {
    if (!s.board[p] || done[p]) continue
    const c = s.chain(p)
    for (const q of c.stones) done[q] = 1
    const worth = LIBERTIES[Math.min(5, c.libs.length)] * (c.libs.length < 3 ? 1 + 0.3 * c.stones.length : 1)
    sum += s.board[p] === me ? worth : -worth
  }
  return sum
}
/** Points worth a thought: those beside a stone, and the ones a step further where asked. */
function near(s: Scratch, wide: boolean): number[] {
  const out = new Set<number>()
  for (let p = 0; p < s.board.length; p++)
    if (s.board[p])
      for (const q of s.around(p)) {
        if (s.board[q]) continue
        out.add(q)
        if (wide) for (const r of s.around(q)) if (!s.board[r]) out.add(r)
      }
  return [...out]
}

/** The computer's move. `random` gives numbers from 0 to 1, so that tests can fix them. */
export function captureMove(g: Go, level: CaptureLevel, random: () => number = Math.random): number {
  const { depth, waver } = CAPTURE_LEVELS[level]
  const target = g.settings.capture ?? 1
  const s = new Scratch(g.board.slice(), g.size)
  const me = g.turn === 'b' ? 1 : 2
  const need = [0, target - g.taken.b, target - g.taken.w]
  /** what the position is worth to `side`, who is to move, no more than `beta` being of interest */
  const search = (side: number, left: number, alpha: number, beta: number): number => {
    if (!left) return standing(s, side)
    let best = -Infinity
    for (const p of near(s, false)) {
      const v = tried(p, side, left, alpha, beta)
      if (v === null) continue
      if (v > best) best = v
      if (v > alpha) alpha = v
      if (alpha >= beta) break
    }
    return best === -Infinity ? standing(s, side) : best
  }
  const tried = (p: number, side: number, left: number, alpha: number, beta: number): number | null => {
    const taken = s.play(p, side)
    if (!taken) return null
    need[side] -= taken.length
    // sooner is better, for the winner
    const v = need[side] <= 0 ? WON + left : taken.length * 120 - search(3 - side, left - 1, -beta, -alpha)
    need[side] += taken.length
    s.undo(p, side, taken)
    return v
  }
  let best = -1
  let most = -Infinity
  // the rules have the last word: a ko of any kind is the game's to refuse
  const legal = near(s, true).filter((p) => g.legal(p))
  for (const p of legal.length ? legal : [...g.board.keys()].filter((q) => g.legal(q))) {
    const v = tried(p, me, depth, -Infinity, Infinity)
    if (v === null) continue
    const felt = Math.abs(v) >= WON ? v : v + (random() - 0.5) * 2 * waver
    if (felt > most) (most = felt), (best = p)
  }
  return best
}
