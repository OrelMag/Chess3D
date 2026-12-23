/**
 * Arrows and rings drawn over a board in 2D by the player. A place is a number, row by row from the bottom left as
 * White sees a chess board and Black a go board, for a board of `n` places a side. No DOM but for `SketchLayer`.
 */
/** an arrow, or a ring where both ends are the same */
export interface Shape {
  from: number
  to: number
}
/** Adds a shape, or takes it away if it is there already. */
export function toggled(shapes: readonly Shape[], s: Shape): Shape[] {
  const rest = shapes.filter((q) => q.from !== s.from || q.to !== s.to)
  return rest.length < shapes.length ? rest : [...shapes, s]
}
export const INK = '#17803f'
export const EDGE = 'rgba(244, 255, 240, 0.85)'
/** a ring's radius and the width of its line, in places */
export const RING = { r: 0.43, width: 0.075 }

/** The outline of an arrow between the middles of two places, `n` places to a row. */
export function arrow({ from, to }: Shape, n: number): [number, number][] {
  const [x, y] = [from % n, Math.floor(from / n)]
  const [dx, dy] = [(to % n) - x, Math.floor(to / n) - y]
  const long = Math.hypot(dx, dy)
  const [u, v] = [dx / long, dy / long]
  const at = (along: number, off: number): [number, number] => [x + u * along - v * off, y + v * along + u * off]
  const neck = long - 0.42
  return [at(0.3, 0.08), at(neck, 0.08), at(neck, 0.24), at(long + 0.06, 0), at(neck, -0.24), at(neck, -0.08), at(0.3, -0.08)]
}

type Point = { x: number; y: number }
/** The shapes laid over the board on the page. */
export class SketchLayer {
  shapes: Shape[] = []
  /** the one being drawn */
  private next: Shape | null = null
  private n = 8
  /** the page's place of the first point, and the steps to the next one along and up */
  private o: Point = { x: 0, y: 0 }
  private a: Point = { x: 1, y: 0 }
  private b: Point = { x: 0, y: -1 }
  private g = document.createElementNS('http://www.w3.org/2000/svg', 'g')
  constructor(svg: SVGSVGElement) {
    svg.append(this.g)
  }
  /** Lays the layer over a board: where its first place, the last of the first row and the first of the last row are on the page. */
  lay(n: number, first: Point, right: Point, up: Point) {
    this.n = n
    this.o = first
    this.a = { x: (right.x - first.x) / (n - 1), y: (right.y - first.y) / (n - 1) }
    this.b = { x: (up.x - first.x) / (n - 1), y: (up.y - first.y) / (n - 1) }
    const m = `matrix(${[this.a.x, this.a.y, this.b.x, this.b.y, first.x, first.y].map((v) => v.toFixed(3)).join()})`
    if (this.g.getAttribute('transform') !== m) this.g.setAttribute('transform', m)
  }
  /** The place under a point of the page, or null beside the board. */
  at(x: number, y: number): number | null {
    const { o, a, b, n } = this
    const d = a.x * b.y - a.y * b.x
    const i = Math.round(((x - o.x) * b.y - (y - o.y) * b.x) / d)
    const j = Math.round(((y - o.y) * a.x - (x - o.x) * a.y) / d)
    return i >= 0 && j >= 0 && i < n && j < n ? j * n + i : null
  }
  show(shapes: Shape[], next: Shape | null = null) {
    this.shapes = shapes
    this.next = next
    const line = (s: Shape, faint: boolean) => {
      const ring = s.from === s.to
      const e = document.createElementNS('http://www.w3.org/2000/svg', ring ? 'circle' : 'polygon')
      const set = (o: Record<string, string | number>) => Object.entries(o).forEach(([k, v]) => e.setAttribute(k, String(v)))
      if (ring) set({ cx: s.from % this.n, cy: Math.floor(s.from / this.n), r: RING.r, fill: 'none', stroke: INK, 'stroke-width': RING.width })
      else set({ points: arrow(s, this.n).map((p) => p.join()).join(' '), fill: INK, stroke: EDGE, 'stroke-width': 0.025, 'stroke-linejoin': 'round' })
      set({ opacity: faint ? 0.55 : 0.88 })
      return e
    }
    this.g.replaceChildren(...this.shapes.map((s) => line(s, false)), ...(this.next ? [line(this.next, true)] : []))
  }
}
