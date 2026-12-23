/** Shared dimensions. One unit is one square: 55 mm, right for a 95 mm king. */
import type { PieceSymbol } from 'chess.js'

export const MM = 1 / 55
export const FRAME = 0.8
export const BOARD = 8 + FRAME * 2
export const BOARD_H = 0.42
/**
 * How thick the board on the table is now: a roll-up board is thin and raises the table to just below the squares.
 * The table top is at `-thickness.value`; read it, never `BOARD_H`, for anything that stands on the table.
 * It is shaped as a uniform so shaders share it.
 */
export const thickness = { value: BOARD_H }
export const TABLE_R = 15

type Sizes = Record<PieceSymbol, { r: number; h: number }>
export interface Design {
  name: string
  file: string
  /** base radius and height of each piece, for picking and contact shading */
  size: Sizes
  /** rim of the king's crown, which meets the board when he falls */
  crown: { r: number; h: number }
  /** half the width and depth of the king's base when it is oblong, not round: he falls over its edge */
  base?: { x: number; z: number }
  /**
   * how far the king turns, in degrees, before he lies on the board, measured off the model for headings every 5 degrees
   * from +x towards -z: a figure's sword, throne and shoulders meet the board at angles no single crown describes
   */
  fall?: number[]
  /** carved figures, who all look across the board at the other side: a knight is a rider, never turned to his king */
  figures?: boolean
  /** scanned from the originals: each man wears their photograph, so the woods and their wear do not apply */
  photographed?: boolean
  /** how the pieces may be shared, where that is not the site's own GPL: the line for a file's title and the note that goes with it */
  licence?: { name: string; note: string }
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
  german: {
    name: 'German Knight',
    file: 'german.glb',
    size: sizes({ p: [14.3, 48.4], r: [15.6, 53], n: [16.1, 69.8], b: [15.9, 69.7], q: [17.8, 80.8], k: [17.9, 95] }),
    crown: { r: 12.95 * MM, h: 73.4 * MM },
  },
  lewis: {
    name: 'Lewis',
    file: 'lewis.glb',
    // the bases are oblong: r is half their mean width
    size: sizes({ p: [11.3, 50.1], r: [15.9, 85.4], n: [16.7, 76.3], b: [18.7, 84.6], q: [16.8, 85.5], k: [19.9, 87.3] }),
    // unused while `fall` is given
    crown: { r: 18 * MM, h: 30 * MM },
    base: { x: 24.2 * MM, z: 15.7 * MM },
    fall: [84.2, 94.0, 96.4, 98.8, 100.1, 100.8, 101.4, 101.8, 102.1, 102.3, 102.4, 102.4, 101.5, 100.5, 99.4, 98.1, 96.9, 95.4, 81.7, 95.0, 96.2, 97.2, 98.1, 98.9, 99.6, 100.3, 100.8, 101.3, 101.7, 101.7, 100.9, 99.9, 98.9, 97.7, 96.0, 93.2, 84.3, 91.4, 91.8, 92.1, 92.5, 92.8, 93.0, 93.1, 93.2, 93.2, 93.2, 93.1, 93.0, 92.7, 92.5, 92.1, 91.7, 90.9, 85.5, 90.1, 90.9, 91.5, 92.0, 92.5, 93.0, 93.4, 93.7, 94.0, 94.1, 94.2, 94.2, 94.2, 94.1, 94.0, 93.6, 93.1],
    figures: true,
    photographed: true,
    licence: {
      name: 'CC BY-NC-SA 4.0',
      note: `Made from the 3D scans of the Lewis chessmen by The British Museum, https://sketchfab.com/britishmuseum
Free to share and adapt for non-commercial use, with credit and under the same licence:
Creative Commons BY-NC-SA 4.0, https://creativecommons.org/licenses/by-nc-sa/4.0/`,
    },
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

/** Where the n-th captured man of a colour lies in 2D: in one close row by the player who took him. */
export const flatSpot = (color: 'w' | 'b', n: number, tall: boolean): [number, number] => {
  const side = color === 'b' ? 1 : -1
  const [out, along] = [side * (BOARD / 2 + 0.45), side * (3.7 - n * 0.52)]
  return tall ? [-along, out] : [out, along]
}

/**
 * Where the n-th captured piece of a colour stands on the table beside the board.
 * `clock` is how far the chess clock reaches each way from the middle, when it stands on this side:
 * the men then stand before and after it. The first row has four at the end of the player who took them,
 * reaching a little past the board, and two at the near end, no nearer the camera than a row of eight
 * would come. Further rows stand only at the far end, five to a row, where the picture has room for them.
 */
export const traySpot = (color: 'w' | 'b', n: number, tall: boolean, clock = 0): [number, number] => {
  const side = color === 'b' ? 1 : -1
  // on an upright phone there is only room in front of the players
  if (tall) return [side * (-3.5 + (n % 8) * 0.95), side * (BOARD / 2 + 0.75 + Math.floor(n / 8) * 0.95)]
  if (!clock) return [side * (BOARD / 2 + 0.75 + Math.floor(n / 8) * 0.95), side * (3.5 - (n % 8) * 0.95)]
  const out = (row: number) => side * (BOARD / 2 + 0.75 + row * 0.95)
  const far = (k: number, of: number) => side * (clock + 0.45 + (of - 1 - k) * 0.95)
  if (n < 4) return [out(0), far(n, 4)]
  if (n < 6) return [out(0), -side * (clock + 0.4 + (n - 4) * 0.9)]
  return [out(1 + Math.floor((n - 6) / 5)), far((n - 6) % 5, 5)]
}
