/**
 * The game of pawns, a small game for beginners: kings and pawns only, and whoever brings a pawn to the far side first
 * has won. Stockfish plays for mate and Maia knows whole games, so the computer here is a small search of its own,
 * over a board of its own, as chess.js is too slow to look far. No DOM.
 */
import type { Chess } from 'chess.js'

export const PAWNS_START = '4k3/pppppppp/8/8/8/8/PPPPPPPP/4K3 w - - 0 1'
/** How the computer plays it: how many half-moves it looks ahead, and how far its judgement wavers, in hundredths of a pawn. */
export const PAWN_LEVELS = {
  gentle: { depth: 1, waver: 120 },
  steady: { depth: 3, waver: 35 },
  sharp: { depth: 6, waver: 4 },
}
export type PawnLevel = keyof typeof PAWN_LEVELS
export const isPawnLevel = (s: string | undefined): s is PawnLevel => !!s && Object.hasOwn(PAWN_LEVELS, s)

/** Squares are numbered from a1 to h8. White's pawns are 1 and king 2, Black's -1 and -2. */
interface Board {
  men: Int8Array
  /** where the white and the black king stand */
  kings: [number, number]
  /** the square passed over by a pawn that has just gone two, or -1 */
  passed: number
}
interface Step {
  from: number
  to: number
  passing?: boolean
  /** a pawn reaches the far side */
  across?: boolean
}
const name = (s: number) => String.fromCharCode(97 + (s & 7)) + ((s >> 3) + 1)
export const uciOf = (m: Step) => name(m.from) + name(m.to) + (m.across ? 'q' : '')

export function boardOf(c: Chess): Board {
  const men = new Int8Array(64)
  const kings: [number, number] = [0, 0]
  for (const p of c.board().flat()) {
    if (!p) continue
    const s = p.square.charCodeAt(0) - 97 + 8 * (Number(p.square[1]) - 1)
    const sign = p.color === 'w' ? 1 : -1
    if (p.type === 'k') kings[p.color === 'w' ? 0 : 1] = s
    men[s] = sign * (p.type === 'k' ? 2 : 1)
  }
  const passant = c.fen().split(' ')[3]
  return { men, kings, passed: passant === '-' ? -1 : passant.charCodeAt(0) - 97 + 8 * (Number(passant[1]) - 1) }
}
const apart = (a: number, b: number) => Math.max(Math.abs((a & 7) - (b & 7)), Math.abs((a >> 3) - (b >> 3)))
/** Whether a side's king standing on `s` would be attacked. */
function attacked({ men, kings }: Board, s: number, side: number): boolean {
  if (apart(s, kings[side > 0 ? 1 : 0]) <= 1) return true
  const row = (s >> 3) + side
  if (row < 0 || row > 7) return false
  return ((s & 7) > 0 && men[row * 8 + (s & 7) - 1] === -side) || ((s & 7) < 7 && men[row * 8 + (s & 7) + 1] === -side)
}
/** Makes a move and returns how to take it back. */
function make(b: Board, m: Step, side: number): () => void {
  const { men, passed } = b
  const man = men[m.from]
  const there = men[m.to]
  const beside = m.passing ? m.to - 8 * side : -1
  men[m.from] = 0
  men[m.to] = man
  if (beside >= 0) men[beside] = 0
  if (man === 2 * side) b.kings[side > 0 ? 0 : 1] = m.to
  b.passed = Math.abs(man) === 1 && Math.abs(m.to - m.from) === 16 ? (m.from + m.to) / 2 : -1
  return () => {
    men[m.from] = man
    men[m.to] = there
    if (beside >= 0) men[beside] = -side
    if (man === 2 * side) b.kings[side > 0 ? 0 : 1] = m.from
    b.passed = passed
  }
}
/** Every move the rules allow; pawns that take and pawns far ahead come first, as the search then cuts more. */
export function stepsOf(b: Board, side: number): Step[] {
  const { men } = b
  const out: (Step & { first: number })[] = []
  for (let s = 0; s < 64; s++) {
    const [f, r] = [s & 7, s >> 3]
    if (men[s] === side) {
      const gone = side > 0 ? r : 7 - r
      const on = s + 8 * side
      if (!men[on]) {
        out.push({ from: s, to: on, across: gone === 6, first: gone * 2 })
        if (gone === 1 && !men[on + 8 * side]) out.push({ from: s, to: on + 8 * side, first: 3 })
      }
      for (const df of [-1, 1]) {
        if (f + df < 0 || f + df > 7) continue
        const to = on + df
        if (men[to] === -side) out.push({ from: s, to, across: gone === 6, first: 20 + gone })
        else if (to === b.passed && !men[to]) out.push({ from: s, to, passing: true, first: 20 })
      }
    } else if (men[s] === 2 * side)
      for (let df = -1; df <= 1; df++)
        for (let dr = -1; dr <= 1; dr++) {
          const [ff, rr] = [f + df, r + dr]
          if ((!df && !dr) || ff < 0 || ff > 7 || rr < 0 || rr > 7) continue
          const to = rr * 8 + ff
          const there = men[to]
          if (there === side || Math.abs(there) === 2) continue
          out.push({ from: s, to, first: there ? 15 : 1 })
        }
  }
  return out
    .filter((m) => {
      const back = make(b, m, side)
      const safe = !attacked(b, b.kings[side > 0 ? 0 : 1], side)
      back()
      return safe
    })
    .sort((x, y) => y.first - x.first)
}

const WON = 1e6
const NEAR = [0, 4, 10, 25, 60, 140, 320, 0]
/** The worth of a position for `side`, who is to move. */
function standing(b: Board, side: number): number {
  let sum = 0
  for (let s = 0; s < 64; s++) {
    const man = b.men[s]
    if (Math.abs(man) !== 1) continue
    const [f, r] = [s & 7, s >> 3]
    const gone = man > 0 ? r : 7 - r
    let free = true
    for (let rr = r + man; rr >= 0 && rr < 8 && free; rr += man) for (let ff = Math.max(0, f - 1); ff <= Math.min(7, f + 1); ff++) if (b.men[rr * 8 + ff] === -man) free = false
    let worth = 100 + NEAR[gone] / 4
    if (free) {
      worth += 20 + NEAR[gone]
      // nobody catches a pawn whose king is outside its square, when nothing stands before it
      const last = (man > 0 ? 56 : 0) + f
      let way = true
      for (let q = s + 8 * man; q >= 0 && q < 64; q += 8 * man) if (b.men[q]) way = false
      const steps = 7 - gone - (gone === 1 ? 1 : 0)
      if (way && apart(b.kings[man > 0 ? 1 : 0], last) - (man === side ? 0 : 1) > steps) worth += 700 - 40 * steps
      worth += 4 * (apart(b.kings[man > 0 ? 1 : 0], last) - apart(b.kings[man > 0 ? 0 : 1], last))
    }
    sum += man * worth
  }
  return sum * side
}
function search(b: Board, side: number, left: number, alpha: number, beta: number): number {
  const steps = stepsOf(b, side)
  // no move is a draw, and so are two bare kings
  if (!steps.length) return attacked(b, b.kings[side > 0 ? 0 : 1], side) ? -WON - left : 0
  if (steps.some((m) => m.across)) return WON + left
  if (!left) return standing(b, side)
  let best = -Infinity
  for (const m of steps) {
    const back = make(b, m, side)
    const v = -search(b, -side, left - 1, -beta, -alpha)
    back()
    if (v > best) best = v
    if (v > alpha) alpha = v
    if (alpha >= beta) break
  }
  return best
}
/** The computer's move. `random` gives numbers from 0 to 1, so that tests can fix them. */
export function pawnMove(c: Chess, level: PawnLevel, random: () => number = Math.random): string {
  const { depth, waver } = PAWN_LEVELS[level]
  const b = boardOf(c)
  const side = c.turn() === 'w' ? 1 : -1
  let best: Step | null = null
  let most = -Infinity
  for (const m of stepsOf(b, side)) {
    if (m.across) return uciOf(m)
    const back = make(b, m, side)
    // moves the waver could still put first are judged in full, so that the search does not favour the first of them
    const v = -search(b, -side, depth - 1, -Infinity, -(most - 2 * waver))
    back()
    const felt = Math.abs(v) >= WON ? v : v + (random() - 0.5) * 2 * waver
    if (felt > most) (most = felt), (best = m)
  }
  if (!best) throw new Error('there is no move to make')
  return uciOf(best)
}
export const pawnsName = (level: string) => `Computer, ${level}`
