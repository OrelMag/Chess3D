/**
 * A go board that turns, without any 3D engine: worked out in perspective here and drawn by hand on one ordinary
 * canvas, so that the page has no WebGL at all. Drawn beside the network by the site's test (`&drawn`), to find out on
 * an iPhone whether a board of this kind could stand where those in WebGL had the page ended (docs/iphone-gpu.md).
 */
import { starPoints, type Go } from '../go'
import { ACROSS, ALONG, gobanSize } from './goban'
import { every, type Drawn } from './light'
import { STONE } from './pile'

const N = 19
/** the board's thickness, in units of the board */
const DEEP = 0.9
/** how far the view comes down from straight above, in radians */
const TILT = 0.6
/** the view turns for this long, then stands still for as long, in milliseconds */
const TURNING = 10_000
/** the side of a stone's picture, in pixels */
const STAMP = 128

/** A stone lit from the upper left, drawn once and laid down many times. */
function stamp(white: boolean) {
  const c = document.createElement('canvas')
  c.width = c.height = STAMP
  const g = c.getContext('2d')!
  const r = STAMP / 2
  const shine = g.createRadialGradient(r * 0.68, r * 0.6, r * 0.05, r, r, r)
  for (const [at, colour] of white ? ([[0, '#ffffff'], [0.55, '#ece8de'], [1, '#a9a498']] as const) : ([[0, '#8b8d92'], [0.3, '#3a3b3f'], [1, '#0c0c0e']] as const)) shine.addColorStop(at, colour)
  g.fillStyle = shine
  g.beginPath()
  g.arc(r, r, r - 1, 0, 7)
  g.fill()
  return c
}

export class DrawnBoard implements Drawn {
  readonly canvas = document.createElement('canvas')
  private board: ArrayLike<number> = []
  private changed = true
  private count: { frames: number }
  get frames() {
    return this.count.frames
  }

  constructor() {
    this.canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%'
    document.body.append(this.canvas)
    const [w, h] = [innerWidth, innerHeight]
    const dpr = Math.min(devicePixelRatio, 1.75)
    this.canvas.width = Math.round(w * dpr)
    this.canvas.height = Math.round(h * dpr)
    const g = this.canvas.getContext('2d')!
    g.scale(dpr, dpr)
    const stamps = [stamp(false), stamp(true)]
    const { w: W, d: D } = gobanSize(N)
    const far = 26
    const reach = Math.hypot(W, D) / 2
    // the corners stay in the picture however the board is turned
    const zoom = (Math.min(w, h) / 2 / reach) * (far - reach * Math.sin(TILT)) * 0.97
    let turned = 0
    let last = 0

    this.count = every((ms) => {
      const turning = Math.floor(ms / TURNING) % 2 === 0
      if (turning) turned += Math.min(50, ms - last)
      last = ms
      if (!turning && !this.changed) return false
      this.changed = false
      const a = 0.6 * Math.sin(turned / 2500)
      const [sa, ca, st, ct] = [Math.sin(a), Math.cos(a), Math.sin(TILT), Math.cos(TILT)]
      /** where a point of the board is on the page, and how large a unit is there */
      const see = (x: number, y: number, z: number) => {
        const [u, v] = [x * ca - z * sa, x * sa + z * ca]
        const k = zoom / (far - v * st - y * ct)
        return { x: w / 2 + u * k, y: h / 2 + (v * ct - y * st) * k, k }
      }
      const face = (points: [number, number, number][], colour: string) => {
        g.fillStyle = colour
        g.beginPath()
        for (const p of points) {
          const s = see(...p)
          g.lineTo(s.x, s.y)
        }
        g.fill()
      }
      const [x, z] = [W / 2, D / 2]
      g.fillStyle = '#22344f'
      g.fillRect(0, 0, w, h)
      face([[-x + 0.5, -DEEP, -z + 0.6], [x + 0.9, -DEEP, -z + 0.6], [x + 0.9, -DEEP, z + 0.7], [-x + 0.5, -DEEP, z + 0.7]], 'rgba(6, 10, 18, 0.55)')
      // the near end, and the long side that is turned to the player
      face([[-x, 0, z], [x, 0, z], [x, -DEEP, z], [-x, -DEEP, z]], '#b98a48')
      const side = a > 0 ? x : -x
      face([[side, 0, -z], [side, 0, z], [side, -DEEP, z], [side, -DEEP, -z]], '#a67a3e')
      face([[-x, 0, -z], [x, 0, -z], [x, 0, z], [-x, 0, z]], '#e3b970')
      const line = (p: [number, number, number], q: [number, number, number], width: number, colour: string) => {
        const [s, e] = [see(...p), see(...q)]
        g.strokeStyle = colour
        g.lineWidth = width
        g.beginPath()
        g.moveTo(s.x, s.y)
        g.lineTo(e.x, e.y)
        g.stroke()
      }
      for (let i = 0.06; i < W; i += 0.13) line([-x + i, 0, -z], [-x + i, 0, z], 1.2, `rgba(140, 84, 34, ${(0.05 + 0.09 * Math.abs(Math.sin(i * 129.898))).toFixed(3)})`)
      const at = (i: number, step: number) => (i - (N - 1) / 2) * step
      const end = (N - 1) / 2
      for (let i = 0; i < N; i++) {
        line([at(i, ACROSS), 0, -end * ALONG], [at(i, ACROSS), 0, end * ALONG], 0.9, 'rgba(18, 12, 8, 0.85)')
        line([-end * ACROSS, 0, at(i, ALONG)], [end * ACROSS, 0, at(i, ALONG)], 0.9, 'rgba(18, 12, 8, 0.85)')
      }
      const oval = (p: { x: number; y: number }, rx: number, ry: number, colour: string) => {
        g.fillStyle = colour
        g.beginPath()
        g.ellipse(p.x, p.y, rx, ry, 0, 0, 7)
        g.fill()
      }
      for (const [i, j] of starPoints(N)) {
        const s = see(at(i, ACROSS), 0, -at(j, ALONG))
        oval(s, 0.05 * s.k, 0.05 * s.k * ct, '#120c08')
      }
      const stones: { x: number; z: number; deep: number; white: boolean }[] = []
      for (let p = 0; p < N * N; p++) {
        if (!this.board[p]) continue
        const [sx, sz] = [at(p % N, ACROSS), -at(Math.floor(p / N), ALONG)]
        stones.push({ x: sx, z: sz, deep: sx * sa + sz * ca, white: this.board[p] === 2 })
      }
      const r = STONE.b.d / 2
      for (const s of stones) {
        const p = see(s.x + 0.07, 0, s.z + 0.05)
        oval(p, r * p.k * 1.04, r * p.k * 1.04 * ct, 'rgba(30, 16, 4, 0.4)')
      }
      // the far ones first: a near stone hides what is behind it
      const high = Math.hypot(r * ct, (STONE.b.h / 2) * st)
      for (const s of stones.sort((p, q) => p.deep - q.deep)) {
        const p = see(s.x, STONE.b.h / 2, s.z)
        g.drawImage(stamps[s.white ? 1 : 0], p.x - r * p.k, p.y - high * p.k, 2 * r * p.k, 2 * high * p.k)
      }
    })
  }

  show({ board }: Go) {
    this.board = Array.from(board)
    this.changed = true
  }
}
