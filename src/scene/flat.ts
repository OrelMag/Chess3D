/**
 * The go board drawn flat on an ordinary canvas, for iPhones and iPads with the go network on the graphics card: with
 * the 3D scene in the page Safari and Brave ended it in 13 test runs of 16, and in none of 4 without it
 * (docs/iphone-gpu.md). A page with this board never makes the scene. It answers what `main.ts` asks of `Table`; what
 * belongs to chess or to the scene does nothing here, as chess loads the page again with its own table.
 */
import { gobanSize, GO_STONES, GO_WOODS, MARGIN, STONE_COLOURS, type GoStones, type GoView, type GoWood } from './goban'
import { LETTERS, starPoints, type GoSize } from '../go'
import { DESIGNS } from './layout'
import type { Stones, Table } from './table'

const css = (c: number[], light = 1) => `rgb(${c.map((v) => Math.round(255 * Math.min(1, v * light) ** (1 / 2.2))).join(',')})`
/** the same grain on every visit */
const randoms = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647

export class FlatTable {
  private size: GoSize = 19
  private view: GoView | null = null
  private wood: GoWood = 'kaya'
  private stoneLook: GoStones = 'shell'
  private labels = false
  private numbers: ArrayLike<number> | null = null
  private advice: { p: number; colour: 'b' | 'w' } | null = null
  private ring = false
  private side: 'w' | 'b' = 'w'
  private stones: Stones | null = null
  private asked = false
  /** the board on the page in CSS pixels: its corner, and pixels to a unit of `gobanSize` */
  private at = { x: 0, y: 0, k: 1, w: 1, d: 1 }
  onframe: (busy: boolean) => void = () => {}

  constructor(private canvas: HTMLCanvasElement) {
    let press: { x: number; y: number; id: number } | null = null
    canvas.addEventListener('pointerdown', (e) => {
      // a second finger is a pinch of the page, not a stone
      press = press || e.button !== 0 ? null : { x: e.clientX, y: e.clientY, id: e.pointerId }
    })
    canvas.addEventListener('pointercancel', () => (press = null))
    canvas.addEventListener('pointerup', (e) => {
      const p = press
      press = null
      if (!p || p.id !== e.pointerId || Math.hypot(e.clientX - p.x, e.clientY - p.y) > 12) return
      const point = this.pointAt(e.clientX, e.clientY)
      if (point !== null && this.stones?.touch(point)) this.stones.place(point)
    })
    new ResizeObserver(() => this.draw()).observe(canvas)
  }

  /** Where point `p` is on the page, in CSS pixels. */
  private place(p: number) {
    const n = this.size
    const { x, y, k, w, d } = this.at
    const { w: W } = gobanSize(n)
    const step = { x: (W - 2 * MARGIN) / (n - 1), y: (d / k - 2 * MARGIN) / (n - 1) }
    const px = (MARGIN + (p % n) * step.x) * k
    const py = d - (MARGIN + Math.floor(p / n) * step.y) * k
    // White's side near: the board turned half round
    return this.side === 'w' ? { x: x + px, y: y + py } : { x: x + w - px, y: y + d - py }
  }
  private pointAt(cx: number, cy: number): number | null {
    const r = this.canvas.getBoundingClientRect()
    let best: number | null = null
    const a = this.place(0)
    let near = (Math.abs(this.place(1).x - a.x) * 0.62) ** 2
    for (let p = 0; p < this.size ** 2; p++) {
      const s = this.place(p)
      const far = (s.x - cx + r.left) ** 2 + (s.y - cy + r.top) ** 2
      if (far < near) [best, near] = [p, far]
    }
    return best
  }

  /** Once for all that is asked in one go. */
  private draw() {
    if (this.asked) return
    this.asked = true
    queueMicrotask(() => {
      this.asked = false
      this.paint()
      this.onframe(false)
    })
  }
  private paint() {
    const c = this.canvas
    const { clientWidth: cw, clientHeight: ch } = c
    if (!cw || !ch) return
    const dpr = Math.min(devicePixelRatio, 2)
    c.width = Math.round(cw * dpr)
    c.height = Math.round(ch * dpr)
    const g = c.getContext('2d')!
    g.scale(dpr, dpr)
    if (!this.view) return
    const n = this.size
    const size = gobanSize(n)
    const inset = this.stage.inset()
    const [top, bottom] = this.free(ch)
    const k = Math.min((cw - inset - 12) / size.w, (bottom - top - 12) / size.d)
    const [w, d] = [size.w * k, size.d * k]
    this.at = { x: (cw - inset - w) / 2, y: top + (bottom - top - d) / 2, k, w, d }
    const { x, y } = this.at
    const wood = GO_WOODS[this.wood]
    g.save()
    g.shadowColor = 'rgba(0,0,0,.5)'
    g.shadowBlur = 18
    g.shadowOffsetY = 6
    g.fillStyle = `rgb(${wood.colour})`
    g.fillRect(x, y, w, d)
    g.restore()
    // straight grain from player to player, as on the 3D board
    g.save()
    g.beginPath()
    g.rect(x, y, w, d)
    g.clip()
    const rnd = randoms(19)
    for (let i = 0; i < w; i += 3 + rnd() * 5) {
      g.fillStyle = `rgba(${wood.grain}, ${0.05 + rnd() * 0.13})`
      g.fillRect(x + i, y, 0.6 + rnd() * 1.4, d)
    }
    g.restore()
    const step = Math.abs(this.place(1).x - this.place(0).x)
    g.strokeStyle = g.fillStyle = wood.ink
    for (let i = 0; i < n; i++) {
      g.lineWidth = i === 0 || i === n - 1 ? 1.4 : 0.8
      for (const [a, b] of [[i, i + n * (n - 1)], [i * n, i * n + n - 1]]) {
        const [s, e] = [this.place(a), this.place(b)]
        g.beginPath()
        g.moveTo(s.x, s.y)
        g.lineTo(e.x, e.y)
        g.stroke()
      }
    }
    for (const [i, j] of starPoints(n)) this.disc(g, this.place(j * n + i), Math.max(1.6, step * 0.1))
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    if (this.labels) {
      g.font = `600 ${Math.max(7, step * 0.36)}px Georgia, serif`
      const out = step * 0.78
      for (let i = 0; i < n; i++) {
        for (const p of [i, i + n * (n - 1)]) {
          const s = this.place(p)
          g.fillText(LETTERS[i], s.x, s.y + (s.y > y + d / 2 ? out : -out))
        }
        for (const p of [i * n, i * n + n - 1]) {
          const s = this.place(p)
          g.fillText(String(i + 1), s.x + (s.x > x + w / 2 ? out : -out), s.y)
        }
      }
    }
    this.paintStones(g, step)
  }
  /** The height left between the plates above and below the board on a phone. */
  private free(ch: number): [number, number] {
    let [top, bottom] = [0, ch]
    // on a screen on its side the plates stand clear of the board, in the corners
    if (this.stage.inset() || this.canvas.clientWidth > ch * 1.2) return [top, bottom]
    for (const plate of document.querySelectorAll('#app .plate')) {
      const r = plate.getBoundingClientRect()
      if (!r.width || !r.height || r.height > ch * 0.45) continue
      if (r.top + r.height / 2 < ch / 2) top = Math.max(top, r.bottom)
      else bottom = Math.min(bottom, r.top)
    }
    return bottom - top > ch * 0.3 ? [top, bottom] : [0, ch]
  }
  private disc(g: CanvasRenderingContext2D, { x, y }: { x: number; y: number }, r: number) {
    g.beginPath()
    g.arc(x, y, r, 0, Math.PI * 2)
    g.fill()
  }
  private paintStones(g: CanvasRenderingContext2D, step: number) {
    const v = this.view!
    const r = step * 0.485
    const stone = (p: number, white: boolean, alpha: number) => {
      const s = this.place(p)
      const colour = STONE_COLOURS[this.stoneLook][white ? 1 : 0]
      const shine = g.createRadialGradient(s.x - r * 0.35, s.y - r * 0.4, r * 0.05, s.x, s.y, r)
      shine.addColorStop(0, white ? '#fff' : css(colour.map((x) => x + 0.12)))
      shine.addColorStop(white ? 0.6 : 0.7, css(colour))
      shine.addColorStop(1, css(colour, white ? 0.62 : 0.5))
      g.save()
      g.globalAlpha = alpha
      if (alpha === 1) {
        g.shadowColor = 'rgba(0,0,0,.45)'
        g.shadowBlur = r * 0.35
        g.shadowOffsetY = r * 0.16
      }
      g.fillStyle = shine
      this.disc(g, s, r)
      g.restore()
    }
    for (let p = 0; p < this.size ** 2; p++) {
      const c = v.board[p]
      const dead = v.dead.has(p)
      if (c) stone(p, c === 2, dead ? 0.4 : 1)
      const s = this.place(p)
      const owner = v.owner && (!c || dead) ? v.owner[p] : 0
      if (owner) {
        const q = step * 0.15
        g.fillStyle = owner === 1 ? '#111' : '#fff'
        g.strokeStyle = owner === 1 ? 'rgba(255,255,255,.5)' : 'rgba(0,0,0,.6)'
        g.lineWidth = 0.7
        g.fillRect(s.x - q, s.y - q, 2 * q, 2 * q)
        g.strokeRect(s.x - q, s.y - q, 2 * q, 2 * q)
      }
      const number = c && this.numbers?.[p]
      if (number) {
        g.fillStyle = c === 2 ? '#111' : '#fff'
        g.font = `600 ${step * (number < 10 ? 0.58 : number < 100 ? 0.5 : 0.38)}px Helvetica, Arial, sans-serif`
        g.fillText(String(number), s.x, s.y + step * 0.02)
      } else if (c && this.ring && p === v.last) {
        g.strokeStyle = c === 2 ? '#222' : '#fff'
        g.lineWidth = Math.max(1.2, step * 0.08)
        g.beginPath()
        g.arc(s.x, s.y, r * 0.5, 0, Math.PI * 2)
        g.stroke()
      }
    }
    if (this.advice) {
      stone(this.advice.p, this.advice.colour === 'w', 0.55)
      const s = this.place(this.advice.p)
      g.strokeStyle = '#2f7d4f'
      g.lineWidth = Math.max(1.5, step * 0.1)
      g.beginPath()
      g.arc(s.x, s.y, r, 0, Math.PI * 2)
      g.stroke()
    }
  }

  // ---- what the page asks of a table ----------------------------------------------
  playGo(size: GoSize | null, stones: Stones | null = null) {
    this.stones = size ? stones : null
    if (size) this.size = size
    else this.view = null
    this.draw()
  }
  readonly goban = {
    onland: () => {},
    setWood: (w: GoWood) => ((this.wood = w), this.draw()),
    setStones: (s: GoStones) => ((this.stoneLook = s in GO_STONES ? s : 'shell'), this.draw()),
    setLabels: (on: boolean) => ((this.labels = on), this.draw()),
    showNumbers: (numbers: ArrayLike<number> | null) => ((this.numbers = numbers), this.draw()),
    suggest: (p: number | null, colour: 'b' | 'w' = 'b') => ((this.advice = p === null ? null : { p, colour }), this.draw()),
    hover: () => false,
    onPage: (p: number) => {
      const s = this.place(p)
      const step = Math.abs(this.place(1).x - this.place(0).x)
      return { x: s.x + step * 0.4, y: s.y - step * 0.4 }
    },
    show: (view: GoView, _now: number, animate: boolean, ring: boolean) => {
      const fresh = animate && view.last >= 0 && this.view && !this.view.board[view.last] && view.board[view.last]
      // the game's own board changes in place: a copy tells the next move from this one
      this.view = { ...view, board: Array.from(view.board), dead: new Set(view.dead) }
      this.size = view.size
      this.ring = ring
      this.draw()
      if (fresh) this.goban.onland()
    },
  }
  readonly stage: Record<string, unknown> & { inset: () => number } = {
    inset: () => 0,
    exposing: false,
    controls: { enabled: true },
    view: (side: 'w' | 'b') => ((this.side = side), this.draw()),
    resize: () => this.draw(),
    disturb: () => this.draw(),
    hold: () => {},
    thrift: () => {},
    setSoft: () => {},
    setShadows: () => {},
    photograph: () => Promise.reject(new Error('The flat board takes no photographs')),
  }
  readonly pieces = { design: DESIGNS.staunton, onland: () => {}, at: () => undefined, release: () => {}, setKnights: () => {} }
  setBowls = () => false
  setClock = () => false
  onPage = () => null
  arrange = () => {}
  mark = () => {}
  select = () => {}
  topple = () => {}
  pose = () => {}
  setBoard = () => {}
  setTimbers = () => {}
  setWear = () => {}
  setDesign = () => Promise.resolve()
  setBackdrop = () => Promise.resolve()
  setSurface = () => Promise.resolve()

  /** As the page's table: the parts of `Table` it asks for are all above. */
  static open(canvas: HTMLCanvasElement): Table {
    return new FlatTable(canvas) as unknown as Table
  }
}
