/** A position as a clean picture, flat and without a table, with the arrows and rings drawn over it. */
import { LETTERS, starPoints, type GoSize } from './go'
import { arrow, EDGE, INK, RING, type Shape } from './sketch'

interface Common {
  /** the side at the bottom: White's or Black's at chess, and at go `turned` has White there */
  turned: boolean
  shapes: readonly Shape[]
  /** letters and numbers around it */
  lettered: boolean
}
export interface ChessDiagram extends Common {
  /** the men by their places, as `wn` */
  men: Map<number, string>
  last: number[]
  figures: Map<string, CanvasImageSource>
  colours: { dark: string; light: string }
}
export interface GoDiagram extends Common {
  size: GoSize
  board: ArrayLike<number>
  last: number
  numbers: ArrayLike<number> | null
}
const SIDE = 1600
const FONT = '"Palatino Linotype", Palatino, Georgia, serif'

/** A page of `n` places a side within a margin of `rim` places; `at` gives the middle of a place on it. */
function sheet(n: number, rim: number, turned: boolean, paper: string) {
  const c = document.createElement('canvas')
  c.width = c.height = SIDE
  const g = c.getContext('2d')!
  g.fillStyle = paper
  g.fillRect(0, 0, SIDE, SIDE)
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  const k = SIDE / (n + 2 * rim)
  const at = (x: number, y: number): [number, number] => {
    const [i, j] = turned ? [n - 1 - x, n - 1 - y] : [x, y]
    return [(rim + i + 0.5) * k, SIDE - (rim + j + 0.5) * k]
  }
  return { c, g, k, at }
}
type Sheet = ReturnType<typeof sheet>

function shapes({ g, k, at }: Sheet, all: readonly Shape[], n: number) {
  g.globalAlpha = 0.88
  g.lineJoin = 'round'
  for (const s of all) {
    g.beginPath()
    if (s.from === s.to) {
      g.arc(...at(s.from % n, Math.floor(s.from / n)), RING.r * k, 0, 7)
      g.strokeStyle = INK
      g.lineWidth = RING.width * k
      g.stroke()
      continue
    }
    for (const p of arrow(s, n)) g.lineTo(...at(...p))
    g.closePath()
    g.fillStyle = INK
    g.fill()
    g.strokeStyle = EDGE
    g.lineWidth = 0.025 * k
    g.stroke()
  }
  g.globalAlpha = 1
}

export function drawChess(d: ChessDiagram): HTMLCanvasElement {
  const rim = d.lettered ? 0.42 : 0.06
  const s = sheet(8, rim, d.turned, d.lettered ? '#ffffff' : '#3b2a20')
  const { g, k, at } = s
  for (let p = 0; p < 64; p++) {
    const [i, j] = [p % 8, Math.floor(p / 8)]
    const [x, y] = at(i, j)
    g.fillStyle = (i + j) % 2 ? d.colours.light : d.colours.dark
    g.fillRect(x - k / 2, y - k / 2, k + 0.5, k + 0.5)
    if (d.last.includes(p)) {
      g.fillStyle = 'rgba(240, 200, 40, 0.42)'
      g.fillRect(x - k / 2, y - k / 2, k + 0.5, k + 0.5)
    }
  }
  g.strokeStyle = '#3b2a20'
  g.lineWidth = 3
  g.strokeRect(rim * k, rim * k, 8 * k, 8 * k)
  for (const [p, man] of d.men) {
    const [x, y] = at(p % 8, Math.floor(p / 8))
    const figure = d.figures.get(man)
    if (figure) g.drawImage(figure, x - k * 0.47, y - k * 0.47, k * 0.94, k * 0.94)
  }
  if (d.lettered) {
    g.fillStyle = '#3b2a20'
    g.font = `600 ${0.26 * k}px ${FONT}`
    for (let i = 0; i < 8; i++) {
      g.fillText('abcdefgh'[i], at(i, 0)[0], SIDE - (rim / 2) * k)
      g.fillText(String(i + 1), (rim / 2) * k, at(0, i)[1])
    }
  }
  shapes(s, d.shapes, 8)
  return s.c
}

export function drawGo(d: GoDiagram): HTMLCanvasElement {
  const n = d.size
  const s = sheet(n, d.lettered ? 0.95 : 0.35, d.turned, '#edcd8c')
  const { g, k, at } = s
  g.strokeStyle = g.fillStyle = '#33200c'
  for (let i = 0; i < n; i++) {
    g.lineWidth = k * (i === 0 || i === n - 1 ? 0.05 : 0.025)
    for (const [a, b] of [[at(i, 0), at(i, n - 1)], [at(0, i), at(n - 1, i)]]) {
      g.beginPath()
      g.moveTo(...a)
      g.lineTo(...b)
      g.stroke()
    }
  }
  const dot = (x: number, y: number, r: number) => {
    g.beginPath()
    g.arc(...at(x, y), r * k, 0, 7)
  }
  for (const [i, j] of starPoints(n)) dot(i, j, 0.1), g.fill()
  if (d.lettered) {
    g.font = `600 ${0.42 * k}px ${FONT}`
    for (let i = 0; i < n; i++)
      for (const far of [-1.05, n + 0.05]) {
        g.fillText(LETTERS[i], ...at(i, far))
        g.fillText(String(i + 1), ...at(far, i))
      }
  }
  for (let p = 0; p < n * n; p++) {
    const c = d.board[p]
    if (!c) continue
    const [i, j] = [p % n, Math.floor(p / n)]
    dot(i, j, 0.47)
    g.fillStyle = c === 1 ? '#161616' : '#fdfdfb'
    g.fill()
    g.strokeStyle = '#161616'
    g.lineWidth = k * 0.035
    g.stroke()
    const number = d.numbers?.[p]
    g.fillStyle = g.strokeStyle = c === 1 ? '#fff' : '#161616'
    if (number) {
      g.font = `600 ${k * (number < 10 ? 0.58 : number < 100 ? 0.5 : 0.38)}px Helvetica, Arial, sans-serif`
      const [x, y] = at(i, j)
      g.fillText(String(number), x, y + k * 0.03)
    } else if (p === d.last) {
      dot(i, j, 0.2)
      g.lineWidth = k * 0.06
      g.stroke()
    }
  }
  shapes(s, d.shapes, n)
  return s.c
}
