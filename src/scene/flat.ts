/**
 * The go board without WebGL, on an ordinary canvas. On an iPhone or iPad with the go network on the graphics card it
 * stands in place of the 3D scene, which had the browser end the page (docs/iphone-gpu.md): from the player's seat the
 * game is laid over photographs of the 3D board (`portrait.ts`), and once the view is turned, or where there are no
 * photographs, the board is drawn by hand in perspective (`drawn.ts`), through the same camera and in the photographs'
 * colours. Elsewhere it is the 2D board of Settings, drawn from above. A page with this board never makes the scene.
 * It answers what `main.ts` asks of `Table`; what belongs to chess is in `GoOnly`.
 */
import { Raycaster, Vector2, Vector3 } from 'three'
import { LETTERS, starPoints, type GoSize } from '../go'
import { gobanSize, MARGIN, type GoStand } from './arrangement'
import { BACKDROPS, type BackdropName } from './backdrop'
import { Eye, Hand, HandGoban, plainPalette, readPalette, type Palette, type Plane } from './drawn'
import { GO_BOWLS, GO_STONES, GO_WOODS, STONE_COLOURS, type GoBowls, type GoStones, type GoWood } from './goban'
import { GoOnly } from './goonly'
import { STONE } from './pile'
import { DENSITY, type Pictures } from './portrait'
import { ROOMS } from './rooms'
import type { Stones, Table } from './table'
import { View } from './view'

const css = (c: number[], light = 1) => `rgb(${c.map((v) => Math.round(255 * Math.min(1, v * light) ** (1 / 2.2))).join(',')})`
/** the same grain on every visit */
const randoms = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647
/** how long the photographs take to come back over the drawing, in milliseconds */
const RETURN = 260

/** The camera and the hand on it, for a board that is drawn: what `main.ts` asks of a `Stage`. */
class FlatStage extends View {
  /** something must be drawn again */
  stale = true
  readonly exposing = false
  shadows = true
  /** where the photographs are taken from, for each side: the seat, with the whole board in view */
  private seat: { at: Vector3; side: 'w' | 'b' } | null = null
  private seen = false
  /** as `Arrangement.onPage` asks for the canvas */
  readonly renderer: { domElement: HTMLCanvasElement }
  constructor(canvas: HTMLCanvasElement) {
    super(canvas)
    this.renderer = { domElement: canvas }
  }
  protected refresh() {
    this.stale = true
  }
  protected page() {
    return { w: this.canvas.clientWidth || 1, h: this.canvas.clientHeight || 1, ratio: 1 }
  }
  resize() {
    const { w, h } = this.page()
    const before = this.camera.aspect
    this.camera.aspect = w / h
    this.aim(0, 0)
    this.reshape(before)
    // the seat is another for another shape
    if (this.seat && Math.abs(before - w / h) > 1e-4) {
      const { side } = this.seat
      const there = this.atSeat
      this.seat = null
      if (there) this.view(side, 'seat', 0, false)
    }
    this.refresh()
  }
  view(side: 'w' | 'b', kind: 'seat' | 'top', now: number, animate = true) {
    // the first view is there at once: nothing was seen before it to come from
    super.view(side, kind, now, animate && this.seen)
    this.seen = true
    if (kind === 'seat') this.seat = { at: (this.glide?.to ?? this.pose()).clone(), side }
    this.refresh()
  }
  private pose() {
    return new Vector3(this.controls.getDistance(), this.controls.getPolarAngle(), this.controls.getAzimuthalAngle())
  }
  /** The view is the one the photographs were taken from. */
  get atSeat() {
    if (!this.seat || this.glide || this.controls.target.lengthSq() > 1e-5) return false
    const [p, q] = [this.pose(), this.seat.at]
    return Math.abs(p.x - q.x) < 0.02 && Math.abs(p.y - q.y) < 0.002 && Math.abs(Math.sin((p.z - q.z) / 2)) < 0.001
  }
  get side() {
    return this.seat?.side ?? 'w'
  }
  step(now: number) {
    this.steer(now)
  }
  // the photographs show the whole board, which a problem is seen on too
  focus() {}
  disturb() {
    this.refresh()
  }
  hold() {}
  thrift() {}
  pack() {}
  setSoft() {}
  setShadows(on: boolean) {
    this.shadows = on
    this.refresh()
  }
  prepare() {
    return Promise.resolve()
  }
  photograph() {
    return Promise.reject(new Error('This board takes no photographs'))
  }
}

/** The go board as `main.ts` knows it: each change is drawn. */
class FlatGoban extends HandGoban {
  setWood(w: GoWood) {
    this.wood = w
    this.touch()
  }
  setStones(s: GoStones) {
    this.look = s in GO_STONES ? s : 'shell'
    this.touch()
  }
  setBowlWood(b: GoBowls) {
    this.turnedFrom = b in GO_BOWLS ? b : 'chestnut'
    this.touch()
  }
  setLabels(on: boolean) {
    this.labels = on
    this.touch()
  }
  showNumbers(numbers: ArrayLike<number> | null) {
    this.numbers = numbers
    this.touch()
  }
  suggest(p: number | null, colour: 'b' | 'w' = 'b') {
    this.advice = p === null ? null : { p, colour }
    this.touch()
  }
  hover(p: number | null, colour: 'b' | 'w') {
    if (p === (this.ghost?.p ?? null) && (p === null || colour === this.ghost?.colour)) return false
    this.ghost = p === null ? null : { p, colour }
    this.touch()
    return true
  }
}

export class FlatTable extends GoOnly {
  readonly stage: FlatStage
  readonly goban = new FlatGoban()
  private stones: Stones | null = null
  onframe: (busy: boolean) => void = () => {}
  private hand: Hand
  private g: CanvasRenderingContext2D
  /** the 2D board of Settings, seen from above; the view cannot be turned */
  private plan = false
  /** the board from above on the page in CSS pixels: its corner, and pixels to a unit of `gobanSize` */
  private at = { x: 0, y: 0, k: 1, w: 1, d: 1 }
  private backdrop: BackdropName = 'blue'
  private tall: boolean | null = null

  private pictures: Pictures | null = null
  private palette: Palette | null = null
  /** the photographs laid over the page, covering it: their corner, and CSS pixels to one of theirs */
  private laid = { x: 0, y: 0, k: 1 }
  /** the side the photographs were taken from; seen from the other, the board is the same but for the letters on it */
  private near: 'w' | 'b' = 'w'
  /** when the photographs came back into view, while they fade in */
  private came = -Infinity
  private wasShown = false
  /** The photographs to draw from, or null where there are none. */
  dress(pictures: Pictures | null, near: 'w' | 'b') {
    this.near = near
    for (const p of [this.pictures?.board, this.pictures?.black, this.pictures?.white]) p?.close()
    this.pictures = pictures
    this.palette = null
    this.goban.touch()
  }
  /** The 2D board, seen from above, or the one that looks 3D. */
  setPlan(on: boolean) {
    this.plan = on
    this.goban.plan = on
    this.stage.controls.enabled = !on
    this.goban.touch()
  }
  private get turned() {
    return this.stage.side !== this.near
  }
  /** the photographs, if they show the board as it is seen now */
  private get pictured() {
    return !this.plan && this.pictures && this.pictures.size === this.goban.size && !(this.turned && this.goban.labels) && this.stage.atSeat ? this.pictures : null
  }
  /** the point of the photographs that stands for point `p` */
  private seen = (p: number) => (this.turned ? this.goban.size ** 2 - 1 - p : p)

  constructor(private canvas: HTMLCanvasElement) {
    super()
    this.g = canvas.getContext('2d')!
    this.hand = new Hand(this.g, this.goban)
    this.stage = new FlatStage(canvas)
    this.listen()
    new ResizeObserver(() => this.stage.resize()).observe(canvas)
    const { goban, stage } = this
    // on the page as it is drawn just now, which the photographs may cover a little more than fill
    const inScene = goban.onPage.bind(goban)
    goban.onPage = (p, where, middle = false) => {
      if (!this.plan && !this.pictured) return inScene(p, where, middle)
      const s = this.place(p)
      const picture = this.pictured
      if (middle) return { x: s.x, y: s.y - (picture && goban.shown?.board[p] ? picture.points[this.seen(p)].up * this.laid.k : 0) }
      const step = picture ? picture.points[this.seen(p)].step * this.laid.k : Math.abs(this.above(1).x - this.above(0).x)
      return { x: s.x + step * 0.4, y: s.y - step * 0.4 }
    }
    const loop = () => {
      requestAnimationFrame(loop)
      const now = performance.now()
      if (!this.plan) stage.step(now)
      const busy = goban.update(now)
      const fading = now - this.came < RETURN + 40
      if (busy || stage.stale || fading) this.paint(now)
      this.onframe(busy)
    }
    requestAnimationFrame(loop)
  }

  private listen() {
    const c = this.canvas
    let press: { x: number; y: number; id: number } | null = null
    c.addEventListener(
      'pointerdown',
      (e) => {
        // a second finger is for the view, not a stone
        press = press || e.button !== 0 ? null : { x: e.clientX, y: e.clientY, id: e.pointerId }
      },
      { capture: true },
    )
    c.addEventListener('pointercancel', () => (press = null))
    // with a mouse, a faint stone shows where the next would go
    c.addEventListener('pointermove', (e) => {
      if (press || e.pointerType !== 'mouse') return
      const p = this.pointAt(e.clientX, e.clientY)
      const can = p === null ? null : this.stones?.touch(p)
      c.style.cursor = can ? 'pointer' : ''
      this.goban.hover(can === 'b' || can === 'w' ? p : null, can === 'w' ? 'w' : 'b')
    })
    c.addEventListener('pointerleave', () => this.goban.hover(null, 'b'))
    c.addEventListener('pointerup', (e) => {
      const p = press
      if (!p || p.id !== e.pointerId) return
      press = null
      if (Math.hypot(e.clientX - p.x, e.clientY - p.y) > (this.plan ? 12 : 8)) return // the view was turned
      const point = this.pointAt(e.clientX, e.clientY)
      if (point === null || !this.stones?.touch(point)) return
      this.goban.hover(null, 'b')
      this.stones.place(point)
    })
  }

  /** Where point `p` of the board from above is on the page, in CSS pixels. */
  private above(p: number) {
    const n = this.goban.size
    const { x, y, k, w, d } = this.at
    const { w: W } = gobanSize(n)
    const step = { x: (W - 2 * MARGIN) / (n - 1), y: (d / k - 2 * MARGIN) / (n - 1) }
    const px = (MARGIN + (p % n) * step.x) * k
    const py = d - (MARGIN + Math.floor(p / n) * step.y) * k
    // White's side near: the board turned half round
    return this.stage.side === 'w' ? { x: x + px, y: y + py } : { x: x + w - px, y: y + d - py }
  }
  /** Where point `p` is on the page, in CSS pixels. */
  place(p: number): { x: number; y: number } {
    if (this.plan) return this.above(p)
    const pictures = this.pictured
    if (pictures) {
      const q = pictures.points[this.seen(p)]
      return { x: this.laid.x + q.x * this.laid.k, y: this.laid.y + q.y * this.laid.k }
    }
    const [x, z] = this.goban.centre(p)
    return this.eye().see(x, 0, z)
  }
  private ray = new Raycaster()
  private pointAt(cx: number, cy: number): number | null {
    const r = this.canvas.getBoundingClientRect()
    if (!this.plan && !this.pictured) {
      this.ray.setFromCamera(new Vector2(((cx - r.left) / r.width) * 2 - 1, 1 - ((cy - r.top) / r.height) * 2), this.stage.camera)
      return this.goban.pointAt(this.ray.ray)
    }
    let best: number | null = null
    const a = this.place(0)
    let near = (Math.hypot(this.place(1).x - a.x, this.place(1).y - a.y) * 0.72) ** 2
    for (let p = 0; p < this.goban.size ** 2; p++) {
      const s = this.place(p)
      const far = (s.x - cx + r.left) ** 2 + (s.y - cy + r.top) ** 2
      if (far < near) [best, near] = [p, far]
    }
    return best
  }
  private eye() {
    return new Eye(this.stage.camera, this.canvas.clientWidth, this.canvas.clientHeight)
  }

  private paint(now: number) {
    const { canvas: c, g } = this
    this.stage.stale = false
    const { clientWidth: cw, clientHeight: ch } = c
    if (!cw || !ch) return
    // the photographs' own pixels, so that they are not drawn at another size
    const dpr = this.plan ? Math.min(devicePixelRatio, 2) : DENSITY
    const [w, h] = [Math.round(cw * dpr), Math.round(ch * dpr)]
    // a canvas given its size anew gets new memory each time
    if (c.width !== w || c.height !== h) [c.width, c.height] = [w, h]
    g.setTransform(dpr, 0, 0, dpr, 0, 0)
    g.clearRect(0, 0, cw, ch)
    if (!this.goban.shown) return
    if (this.plan) return this.paintAbove(g, cw, ch)
    const eye = this.eye()
    const pictures = this.pictured
    const light = ROOMS[BACKDROPS[this.backdrop].room].from
    const plain = plainPalette(this.goban.wood, this.goban.turnedFrom, this.tableColour())
    // the drawing takes its colours from the photographs, once they are seen from where they were taken
    if (pictures && !this.palette) this.palette = readPalette(pictures.board, pictures, this.goban, eye, eye.behind as 1 | -1, this.near === 'w' ? 1 : -1, plain, light)
    const palette = this.palette ?? plain
    if (pictures && !this.wasShown) this.came = now
    this.wasShown = !!pictures
    const alpha = Math.min(1, Math.max(0, (now - this.came) / RETURN))
    if (!pictures || alpha < 1) {
      const plane = (p: number, high: boolean): Plane => {
        const [x, z] = this.goban.centre(p)
        return eye.plane(x, high ? STONE.b.h : 0, z, STONE.b.d * 1.04)
      }
      const upright = new Vector3(0, 1, 0)
      const faint = (p: number, colour: 'b' | 'w', a: number) => {
        const [x, z] = this.goban.centre(p)
        this.hand.stone(eye, new Vector3(x, STONE.b.h / 2, z), upright, colour === 'w', a)
      }
      this.hand.paint(eye, palette, cw, ch, light, this.stage.shadows, (p) => this.say(g, p, plane, faint))
    }
    if (pictures) this.paintPictures(g, pictures, cw, ch, eye, palette, light, alpha)
  }
  private tableColour(): [number, number, number] {
    const { colour } = BACKDROPS[this.backdrop]
    if (!colour) return [70, 42, 28]
    const { r, g, b } = colour.clone().convertLinearToSRGB()
    return [r * 215, g * 215, b * 215]
  }

  private paintAbove(g: CanvasRenderingContext2D, cw: number, ch: number) {
    const n = this.goban.size
    const size = gobanSize(n)
    const inset = this.stage.inset()
    const [top, bottom] = this.free(ch)
    const k = Math.min((cw - inset - 12) / size.w, (bottom - top - 12) / size.d)
    const [w, d] = [size.w * k, size.d * k]
    this.at = { x: (cw - inset - w) / 2, y: top + (bottom - top - d) / 2, k, w, d }
    const { x, y } = this.at
    const wood = GO_WOODS[this.goban.wood]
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
    const step = Math.abs(this.above(1).x - this.above(0).x)
    g.strokeStyle = g.fillStyle = wood.ink
    for (let i = 0; i < n; i++) {
      g.lineWidth = i === 0 || i === n - 1 ? 1.4 : 0.8
      for (const [a, b] of [[i, i + n * (n - 1)], [i * n, i * n + n - 1]]) {
        const [s, e] = [this.above(a), this.above(b)]
        g.beginPath()
        g.moveTo(s.x, s.y)
        g.lineTo(e.x, e.y)
        g.stroke()
      }
    }
    for (const [i, j] of starPoints(n)) this.disc(g, this.above(j * n + i), Math.max(1.6, step * 0.1))
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    if (this.goban.labels) {
      g.font = `600 ${Math.max(7, step * 0.36)}px Georgia, serif`
      const out = step * 0.78
      for (let i = 0; i < n; i++) {
        for (const p of [i, i + n * (n - 1)]) {
          const s = this.above(p)
          g.fillText(LETTERS[i], s.x, s.y + (s.y > y + d / 2 ? out : -out))
        }
        for (const p of [i * n, i * n + n - 1]) {
          const s = this.above(p)
          g.fillText(String(i + 1), s.x + (s.x > x + w / 2 ? out : -out), s.y)
        }
      }
    }
    this.paintStones(g, step)
  }
  /** The game laid over the photograph of the bare board, stone by stone from the far edge to the near one. */
  private paintPictures(g: CanvasRenderingContext2D, pictures: Pictures, cw: number, ch: number, eye: Eye, palette: Palette, light: Vector3, alpha: number) {
    const { w, h, points, cell, board, black, white, tilt } = pictures
    const { goban } = this
    const n = goban.size
    const k = Math.max(cw / w, ch / h)
    this.laid = { x: (cw - w * k) / 2, y: (ch - h * k) / 2, k }
    g.globalAlpha = alpha
    g.drawImage(board, this.laid.x, this.laid.y, w * k, h * k)
    const scale = board.width / w
    // the photographs show both bowls full, Black's near, and the lids empty: what has changed is drawn over them
    if (alpha === 1)
      for (const of of ['b', 'w'] as const) {
        if (this.turned || goban.emptied(of) > 0.12) this.hand.inside(eye, of, 'bowl', palette, light, true)
        if (goban.loose[of].lid.length) this.hand.inside(eye, of, 'lid', palette, light, true)
      }
    const { standing, aloft } = goban.stones()
    const lifted = new Map(standing.map((s) => [s.p, s.lift]))
    const stone = (p: number, colour: 'b' | 'w', a: number) => {
      const s = this.seen(p)
      const q = points[s]
      // the very pixels it was cut from
      const left = Math.round(q.x * scale) - cell / 2
      const top = Math.round((q.y - q.up / 2) * scale) - cell / 2
      const u = k / scale
      const up = ((lifted.get(p) ?? 0) / STONE.b.h) * q.up * k
      g.globalAlpha = a * alpha
      g.drawImage(colour === 'b' ? black : white, (s % n) * cell, Math.floor(s / n) * cell, cell, cell, this.laid.x + left * u, this.laid.y + top * u - up, cell * u, cell * u)
      g.globalAlpha = 1
    }
    const plane = (p: number, high: boolean): Plane => {
      const q = points[this.seen(p)]
      return [q.step * k, 0, 0, q.step * k * tilt, this.laid.x + q.x * k, this.laid.y + (q.y - (high ? q.up : 0)) * k]
    }
    const board2 = goban.shown!.board
    const order = points.map((_, p) => p).sort((a, b) => points[this.seen(a)].y - points[this.seen(b)].y)
    for (const p of order) {
      if (lifted.has(p)) stone(p, board2[p] === 2 ? 'w' : 'b', goban.shown!.dead.has(p) ? 0.4 : 1)
      this.say(g, p, plane, stone)
    }
    if (alpha === 1) for (const s of aloft) this.hand.stone(eye, s.at, s.up, s.white)
  }
  /** What is said of a point: a stone that could go there, and the marks on the wood and on its stone. */
  private say(g: CanvasRenderingContext2D, p: number, plane: (p: number, high: boolean) => Plane, stone: (p: number, colour: 'b' | 'w', alpha: number) => void) {
    const { goban } = this
    const v = goban.shown!
    const c = v.board[p]
    const dead = v.dead.has(p)
    /** on the board's surface at a point, or on top of its stone, in units of a step and as flat as the board looks */
    const on = (high: boolean, draw: () => void) => {
      g.save()
      g.transform(...plane(p, high))
      draw()
      g.restore()
    }
    const ring = (r: number, width: number, colour: string) => {
      g.strokeStyle = colour
      g.lineWidth = width
      g.beginPath()
      g.arc(0, 0, r, 0, Math.PI * 2)
      g.stroke()
    }
    if (goban.ghost?.p === p && !c) stone(p, goban.ghost.colour, 0.45)
    if (goban.advice?.p === p) {
      stone(p, goban.advice.colour, 0.55)
      on(true, () => ring(0.45, 0.09, '#3f9d67'))
    }
    const owner = v.owner && (!c || dead) ? v.owner[p] : 0
    if (v.liberties?.includes(p))
      on(false, () => {
        g.fillStyle = '#1d5a94'
        g.beginPath()
        g.arc(0, 0, 0.17, 0, Math.PI * 2)
        g.fill()
      })
    if (v.closed?.includes(p))
      on(false, () => {
        g.strokeStyle = '#b3261a'
        g.lineWidth = 0.09
        g.strokeRect(-0.24, -0.24, 0.48, 0.48)
      })
    if (c && v.atari?.has(p)) on(true, () => ring(0.3, 0.075, '#c8321f'))
    if (owner)
      on(false, () => {
        g.fillStyle = owner === 1 ? '#111' : '#fff'
        g.strokeStyle = owner === 1 ? 'rgba(255,255,255,.5)' : 'rgba(0,0,0,.6)'
        g.lineWidth = 0.03
        g.fillRect(-0.15, -0.15, 0.3, 0.3)
        g.strokeRect(-0.15, -0.15, 0.3, 0.3)
      })
    // a stone on its way carries no mark until it is there
    if (!c || goban.moving(p)) return
    const number = goban.numbers?.[p]
    if (number)
      on(true, () => {
        g.fillStyle = c === 2 ? '#111' : '#f4f4f4'
        g.textAlign = 'center'
        g.textBaseline = 'middle'
        // a font has no size below a pixel: written large, and shrunk
        g.scale(0.01, 0.01)
        g.font = `600 ${number < 10 ? 58 : number < 100 ? 50 : 38}px Helvetica, Arial, sans-serif`
        g.fillText(String(number), 0, 3)
      })
    else if (goban.ringed && p === v.last) on(true, () => ring(0.17, 0.035, c === 2 ? 'rgba(25,25,25,.85)' : 'rgba(240,240,240,.85)'))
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
    const v = this.goban.shown!
    const r = step * 0.485
    const stone = (p: number, white: boolean, alpha: number) => {
      const s = this.above(p)
      const colour = STONE_COLOURS[this.goban.look][white ? 1 : 0]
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
    for (let p = 0; p < this.goban.size ** 2; p++) {
      const c = v.board[p]
      const dead = v.dead.has(p)
      if (c) stone(p, c === 2, dead ? 0.4 : 1)
      const s = this.above(p)
      const owner = v.owner && (!c || dead) ? v.owner[p] : 0
      if (owner) {
        const q = step * 0.15
        g.fillStyle = owner === 1 ? '#111' : '#fff'
        g.strokeStyle = owner === 1 ? 'rgba(255,255,255,.5)' : 'rgba(0,0,0,.6)'
        g.lineWidth = 0.7
        g.fillRect(s.x - q, s.y - q, 2 * q, 2 * q)
        g.strokeRect(s.x - q, s.y - q, 2 * q, 2 * q)
      }
      if (v.liberties?.includes(p)) {
        g.fillStyle = '#1d5a94'
        g.beginPath()
        g.arc(s.x, s.y, step * 0.17, 0, Math.PI * 2)
        g.fill()
      }
      if (v.closed?.includes(p)) {
        g.strokeStyle = '#b3261a'
        g.lineWidth = Math.max(1.4, step * 0.09)
        g.strokeRect(s.x - step * 0.24, s.y - step * 0.24, step * 0.48, step * 0.48)
      }
      if (c && v.atari?.has(p)) {
        g.strokeStyle = '#c8321f'
        g.lineWidth = Math.max(1.4, step * 0.08)
        g.beginPath()
        g.arc(s.x, s.y, step * 0.33, 0, Math.PI * 2)
        g.stroke()
      }
      const number = c && this.goban.numbers?.[p]
      if (number) {
        g.fillStyle = c === 2 ? '#111' : '#fff'
        g.font = `600 ${step * (number < 10 ? 0.58 : number < 100 ? 0.5 : 0.38)}px Helvetica, Arial, sans-serif`
        g.fillText(String(number), s.x, s.y + step * 0.02)
      } else if (c && this.goban.ringed && p === v.last) {
        g.strokeStyle = c === 2 ? '#222' : '#fff'
        g.lineWidth = Math.max(1.2, step * 0.08)
        g.beginPath()
        g.arc(s.x, s.y, r * 0.5, 0, Math.PI * 2)
        g.stroke()
      }
    }
    if (this.goban.ghost && !v.board[this.goban.ghost.p]) stone(this.goban.ghost.p, this.goban.ghost.colour === 'w', 0.45)
    if (this.goban.advice) {
      stone(this.goban.advice.p, this.goban.advice.colour === 'w', 0.55)
      const s = this.above(this.goban.advice.p)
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
    if (!size) {
      this.goban.shown = null
      return this.goban.touch()
    }
    this.goban.setSize(size)
    this.stage.frameBoard(this.goban.half)
    this.tall = null
    this.setBowls()
  }
  /** As `Table.setBowls`: the photographs were taken with the bowls so. */
  setBowls = () => {
    const tall = this.stage.camera.aspect < 0.8
    if (!this.stones || this.tall === tall) return false
    this.tall = tall
    this.goban.placeBowls(tall)
    this.stage.frameAlso(tall ? [] : this.goban.bowlCorners())
    this.goban.touch()
    return true
  }
  setGoStand = (stand: GoStand) => {
    const { size } = this.goban
    if (!this.goban.setStand(stand)) return false
    if (this.stones) this.playGo(size, this.stones)
    return true
  }
  setBackdrop = (name: BackdropName) => {
    this.backdrop = name
    this.goban.touch()
    return Promise.resolve()
  }
  // only the photographs show it
  setSurface = () => Promise.resolve()

  /** As the page's table: it answers all that is asked of one while go is played. */
  static open(canvas: HTMLCanvasElement, backdrop: BackdropName, plan: boolean): Table {
    const table = new FlatTable(canvas)
    table.backdrop = backdrop
    table.setPlan(plan)
    return table as unknown as Table
  }
}
