/**
 * Maia-3's board and move encoding.
 *
 * The network always looks from the side to move: with Black to play the board is
 * mirrored top to bottom and the colours swapped, and its moves are mirrored back.
 * Layout follows CSSLab/maia-platform-frontend (GPL-3.0).
 */
import { Chess } from 'chess.js'

export const MOVE_COUNT = 64 * 64 + 8 * 8 * 4
export const TOKEN_COUNT = 64 * 12
const PIECES = 'PNBRQKpnbrqk'
const PROMOTIONS = 'qrbn'

const square = (s: string, mirror: boolean) => {
  const rank = s.charCodeAt(1) - 49
  return (mirror ? 7 - rank : rank) * 8 + s.charCodeAt(0) - 97
}

/** Index of a UCI move in the policy vector. */
export function moveIndex(uci: string, blackToMove: boolean): number {
  const from = square(uci.slice(0, 2), blackToMove)
  const to = square(uci.slice(2, 4), blackToMove)
  if (uci.length < 5) return from * 64 + to
  return 4096 + (from % 8) * 32 + (to % 8) * 4 + PROMOTIONS.indexOf(uci[4])
}

/** 64 squares x 12 one-hot piece planes, side to move drawn as White. */
export function encodeBoard(fen: string): Float32Array {
  const [placement, turn] = fen.split(' ')
  const black = turn === 'b'
  const out = new Float32Array(TOKEN_COUNT)
  placement.split('/').forEach((row, i) => {
    const rank = black ? i : 7 - i
    let file = 0
    for (const c of row) {
      const gap = Number(c)
      if (gap) {
        file += gap
        continue
      }
      const piece = black ? (c === c.toLowerCase() ? c.toUpperCase() : c.toLowerCase()) : c
      out[(rank * 8 + file) * 12 + PIECES.indexOf(piece)] = 1
      file++
    }
  })
  return out
}

export interface Candidate {
  uci: string
  p: number
}

/** Softmax over the legal moves only, most likely first. */
export function legalPolicy(logits: ArrayLike<number>, fen: string): Candidate[] {
  const black = fen.split(' ')[1] === 'b'
  const moves = new Chess(fen).moves({ verbose: true }).map((m) => m.from + m.to + (m.promotion ?? ''))
  const raw = moves.map((m) => logits[moveIndex(m, black)])
  const top = Math.max(...raw)
  const e = raw.map((x) => Math.exp(x - top))
  const sum = e.reduce((a, b) => a + b, 0)
  return moves.map((uci, i) => ({ uci, p: e[i] / sum })).sort((a, b) => b.p - a.p)
}

/** Loss, draw, win probabilities for the side to move. */
export function outcome(logits: ArrayLike<number>): [number, number, number] {
  const top = Math.max(logits[0], logits[1], logits[2])
  const e = [0, 1, 2].map((i) => Math.exp(logits[i] - top))
  const s = e[0] + e[1] + e[2]
  return [e[0] / s, e[1] / s, e[2] / s]
}
