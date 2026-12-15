/** Shared dimensions. One unit is one square: 55 mm, right for a 95 mm king. */
import type { PieceSymbol } from 'chess.js'

export const MM = 1 / 55
export const FRAME = 0.8
export const BOARD = 8 + FRAME * 2
export const BOARD_H = 0.42
export const TABLE_R = 15

type Sizes = Record<PieceSymbol, { r: number; h: number }>
export interface Design {
  name: string
  file: string
  /** base radius and height of each piece, for picking and contact shading */
  size: Sizes
  /** rim of the king's crown, which meets the board when he falls */
  crown: { r: number; h: number }
}
const sizes = (mm: Record<PieceSymbol, [r: number, h: number]>) => Object.fromEntries(Object.entries(mm).map(([k, [r, h]]) => [k, { r: r * MM, h: h * MM }])) as Sizes

/** The sets to choose from.  Settings are built from this list. */
export const DESIGNS = {
  staunton: {
    name: 'Staunton',
    file: 'staunton.glb',
    size: sizes({ p: [15, 45.9], r: [18.5, 53.8], n: [18.3, 60.3], b: [17.3, 68.2], q: [19.2, 74.7], k: [21.4, 95] }),
    crown: { r: 12.5 * MM, h: 80.3 * MM },
  },
  dubrovnik: {
    name: 'Dubrovnik',
    file: 'dubrovnik.glb',
    size: sizes({ p: [16.4, 46.9], r: [18.4, 52], n: [18.4, 65.8], b: [18, 73.8], q: [20, 84.9], k: [21, 95] }),
    crown: { r: 13.4 * MM, h: 80.8 * MM },
  },
} satisfies Record<string, Design>
export type DesignName = keyof typeof DESIGNS
export const isDesign = (s: string): s is DesignName => Object.hasOwn(DESIGNS, s)

export const squareAt = (x: number, z: number): string | null => {
  const f = Math.floor(x + 4)
  const r = Math.floor(4 - z)
  return f >= 0 && f < 8 && r >= 0 && r < 8 ? String.fromCharCode(97 + f) + (r + 1) : null
}
export const centre = (square: string): [number, number] => [square.charCodeAt(0) - 97 - 3.5, 3.5 - (Number(square[1]) - 1)]

/**
 * Where the n-th captured piece of a colour stands on the table beside the board.
 * `clock` is how far the chess clock reaches each way from the middle, when it stands on this side:
 * the men then stand before and after it, six to a row.
 */
export const traySpot = (color: 'w' | 'b', n: number, tall: boolean, clock = 0): [number, number] => {
  const side = color === 'b' ? 1 : -1
  // on an upright phone there is only room in front of the players
  if (tall) return [side * (-3.5 + (n % 8) * 0.95), side * (BOARD / 2 + 0.75 + Math.floor(n / 8) * 0.95)]
  if (!clock) return [side * (BOARD / 2 + 0.75 + Math.floor(n / 8) * 0.95), side * (3.5 - (n % 8) * 0.95)]
  // from the end of the player who took them, three before the clock and three after it
  const k = n % 6
  const along = k < 3 ? clock + 0.45 + (2 - k) * 0.95 : -(clock + 0.45 + (k - 3) * 0.95)
  return [side * (BOARD / 2 + 0.75 + Math.floor(n / 6) * 0.95), side * along]
}
