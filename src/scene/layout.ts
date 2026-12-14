/** Shared dimensions. One unit is one square: 55 mm, right for a 95 mm king. */
import type { PieceSymbol } from 'chess.js'

export const MM = 1 / 55
export const FRAME = 0.8
export const BOARD = 8 + FRAME * 2
export const BOARD_H = 0.42
export const TABLE_R = 15

/** Base radius and height of each piece, for picking and contact shading. */
export const SIZE: Record<PieceSymbol, { r: number; h: number }> = {
  p: { r: 15 * MM, h: 45.9 * MM },
  r: { r: 18.5 * MM, h: 53.8 * MM },
  n: { r: 18.3 * MM, h: 60.3 * MM },
  b: { r: 17.3 * MM, h: 68.2 * MM },
  q: { r: 19.2 * MM, h: 74.7 * MM },
  k: { r: 21.4 * MM, h: 95 * MM },
}

export const squareAt = (x: number, z: number): string | null => {
  const f = Math.floor(x + 4)
  const r = Math.floor(4 - z)
  return f >= 0 && f < 8 && r >= 0 && r < 8 ? String.fromCharCode(97 + f) + (r + 1) : null
}
export const centre = (square: string): [number, number] => [square.charCodeAt(0) - 97 - 3.5, 3.5 - (Number(square[1]) - 1)]

/** Where the n-th captured piece of a colour stands on the table beside the board. */
export const traySpot = (color: 'w' | 'b', n: number, tall: boolean): [number, number] => {
  const side = color === 'b' ? 1 : -1
  // on an upright phone there is only room in front of the players
  if (tall) return [side * (-3.5 + (n % 8) * 0.95), side * (BOARD / 2 + 0.75 + Math.floor(n / 8) * 0.95)]
  return [side * (BOARD / 2 + 0.75 + Math.floor(n / 8) * 0.95), side * (3.5 - (n % 8) * 0.95)]
}
