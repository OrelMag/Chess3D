/** Odds at chess: a side that plays without one of its men, or with half the time, so that unequal players have an even game. No DOM. */
import { Chess, type Color, type PieceSymbol, type Square } from 'chess.js'

/** The men a side may leave out, and the square each stands on: the pawn is the one before the king's bishop, as of old. */
const LEFT_OUT = { pawn: ['p', 'f'], knight: ['n', 'b'], rook: ['r', 'a'], queen: ['q', 'd'] } as const satisfies Record<string, readonly [PieceSymbol, string]>
export type ManOdds = keyof typeof LEFT_OUT
export const isManOdds = (s: string): s is ManOdds => Object.hasOwn(LEFT_OUT, s)

/** The position a game at these odds begins from. */
export function oddsStart(what: ManOdds, side: Color): string {
  const [type, file] = LEFT_OUT[what]
  const c = new Chess()
  c.remove(`${file}${side === 'w' ? (type === 'p' ? 2 : 1) : type === 'p' ? 7 : 8}` as Square)
  // chess.js keeps the right to castle with a rook that is gone
  if (what === 'rook') c.setCastlingRights(side, { q: false })
  return c.fen()
}
/** The odds a game began at, read from its first position; null for any other position. */
export function oddsOf(start: string | undefined): { what: ManOdds; side: Color } | null {
  if (!start) return null
  for (const what of Object.keys(LEFT_OUT) as ManOdds[]) for (const side of ['w', 'b'] as const) if (oddsStart(what, side) === start) return { what, side }
  return null
}
