/**
 * The go board drawn by hand in perspective on an ordinary canvas, with no 3D engine: the block and its lines, the
 * stones, the bowls and lids with what lies in them, and stones on their way. An iPhone's browser ended the page with a
 * board in WebGL beside the go network in four test runs of six, and with this kind in none of six
 * (docs/iphone-gpu.md). `flat.ts` shows it whenever its photographs do not fit the view, and takes its colours from
 * them; what is where comes from `Arrangement`, as for the board in 3D.
 */
import { Object3D, type PerspectiveCamera, SplineCurve, Vector2, Vector3 } from 'three'
import { LETTERS, starPoints, type GoSize } from '../go'
import { ACROSS, ALONG, Arrangement, BUILD, gobanSize, MARGIN, other, type GoStand, type GoView } from './arrangement'
import { GO_BOWLS, GO_STONES, GO_WOODS, STONE_COLOURS, type GoBowls, type GoStones, type GoWood } from './goban'
import { MM } from './layout'
import { wash } from './wash'
import { BOWL_OUTLINE, bowlScale, inBowl, inLid, lidInside, lidOutside, lidScale, STONE, stonesInSet, TAKEN_SHOWN } from './pile'

type Side = 'b' | 'w'
type Vessel = 'bowl' | 'lid'
type RGB = [number, number, number]
/** the axes and the origin of a flat piece of the board on the page, as `setTransform` takes them */
export type Plane = [number, number, number, number, number, number]

/** The stones and bowls of the board, laid out without meshes. */
export class HandGoban extends Arrangement {
  protected bowls = { b: { bowl: new Object3D(), lid: new Object3D() }, w: { bowl: new Object3D(), lid: new Object3D() } }
  wood: GoWood = 'kaya'
  look: GoStones = 'shell'
  turnedFrom: GoBowls = 'chestnut'
  labels = false
  numbers: ArrayLike<number> | null = null
  advice: { p: number; colour: Side } | null = null
  ghost: { p: number; colour: Side } | null = null
  ringed = false
  /** the position as last shown, a copy, since the game's own board changes in place */
  shown: GoView | null = null
  /** what lies in each bowl and lid: the middle of each stone and the way its flat side faces, from the bottom up */
  readonly loose: Record<Side, Record<Vessel, { at: Vector3; up: Vector3; white: boolean }[]>> = { b: { bowl: [], lid: [] }, w: { bowl: [], lid: [] } }

  setSize(n: GoSize) {
    this.size = n
    this.placed.clear()
    this.motions = []
    this.placeBowls(this.tall)
    this.dirty = true
  }
  setStand(stand: GoStand): boolean {
    if (stand === this.stand) return false
    this.stand = stand
    this.setSize(this.size)
    return true
  }
  /** whose the board is likely to be, as a tint: see `wash.ts` */
  tint: HTMLCanvasElement | null = null
  private leaning: ArrayLike<number> | null = null
  setWash(leaning: ArrayLike<number> | null) {
    if (leaning === this.leaning) return
    this.leaning = leaning
    this.tint = leaning && wash(leaning, this.size)
    this.dirty = true
  }
  setBare(on: boolean) {
    this.bare = on
    this.dirty = true
  }
  protected mark() {}
  protected fill() {
    for (const c of ['b', 'w'] as const) {
      const taker = other(c)
      const lie = (of: Side, vessel: Vessel, stones: ReturnType<typeof inBowl>) => {
        const frame = this.frame({ in: vessel, of })
        this.loose[of][vessel] = stones.map((s) => {
          const m = frame.clone().multiply(s)
          const up = new Vector3(0, 1, 0).transformDirection(m)
          return { at: new Vector3().setFromMatrixPosition(m).addScaledVector(up, STONE[c].h / 2), up, white: c === 'w' }
        })
      }
      lie(c, 'bowl', inBowl(c, this.size, this.left[c] - this.awaited('bowl', c)))
      lie(taker, 'lid', inLid(c, this.size, Math.max(0, Math.min(TAKEN_SHOWN, this.taken[taker] - this.awaited('lid', taker)))))
    }
  }
  show(view: GoView, now: number, animate: boolean, ring: boolean) {
    super.show(view, now, animate, ring)
    this.shown = { ...view, board: Array.from(view.board), dead: new Set(view.dead) }
    this.ringed = ring
  }
  /** Moves the stones on; true while anything moves or changed. */
  update(now: number) {
    return this.advance(now)
  }
  touch() {
    this.dirty = true
  }

  /** a bowl's or lid's place, and its size against the ones for 19 lines */
  vessel(of: Side, vessel: Vessel) {
    return { at: this.bowls[of][vessel].position, k: vessel === 'bowl' ? bowlScale(this.size) : lidScale(this.size) }
  }
  /** how far a bowl has emptied, from 0 */
  emptied(of: Side) {
    return 1 - this.left[of] / stonesInSet(this.size)[of]
  }
  /** the stones standing on their points, and those on their way through the air */
  stones() {
    const standing: { p: number; white: boolean; dx: number; dz: number; lift: number }[] = []
    const aloft: { at: Vector3; up: Vector3; white: boolean }[] = []
    for (const [p, s] of this.placed) {
      const white = s.colour === 2
      if (s.aloft) {
        const up = new Vector3(0, 1, 0).applyQuaternion(s.aloft.turn)
        aloft.push({ at: s.aloft.at.clone().addScaledVector(up, STONE.b.h / 2), up, white })
      } else standing.push({ p, white, dx: s.dx, dz: s.dz, lift: s.lift })
    }
    return { standing, aloft }
  }
  /** whether point `p`'s stone is still on its way there */
  moving(p: number) {
    return !!this.placed.get(p)?.aloft
  }
  get build() {
    return BUILD[this.stand][this.size]
  }
}

/** The colours the board is drawn in, as they look in the light of its room. */
export interface Palette {
  /** the wood's top, far and near */
  top: [RGB, RGB]
  /** an upright face of the block that the window shines on */
  end: RGB
  /** the table: at the top, the middle and the bottom of the page as seen from the seat */
  ground: [RGB, RGB, RGB]
  bowl: RGB
  lid: RGB
}
/** What is left of a colour on an upright face turned `to` the window (1) or away from it (-1): far less, and warmer. */
const facing = (to: number): RGB => (to > 0 ? [0.88 + 0.2 * to, 0.88 + 0.2 * to, 0.88 + 0.2 * to] : [0.53 - 0.08 * to, 0.42 - 0.06 * to, 0.27 - 0.04 * to])
const by = (a: RGB, b: readonly number[]) => a.map((v, i) => v * b[i]) as RGB
const css = (c: readonly number[], light = 1, alpha = 1) => `rgba(${c.map((v) => Math.round(Math.max(0, Math.min(255, v * light)))).join(',')},${alpha})`

/** the light of the day room on level wood */
const DAY = [0.966, 1.03, 1.13]
/** The colours without photographs to take them from. */
export function plainPalette(wood: GoWood, bowls: GoBowls, ground: RGB): Palette {
  const w = GO_WOODS[wood].colour as RGB
  const b = GO_BOWLS[bowls].colour as RGB
  const times = (c: RGB, k: number) => by(c, [k, k, k])
  // as the day room lights them
  return { top: [by(w, DAY), by(w, DAY)], end: by(w, [0.83, 0.8, 0.76]), ground: [times(ground, 0.75), ground, times(ground, 0.9)], bowl: by(b, [1.02, 0.92, 0.94]), lid: by(b, [1.2, 1.22, 1.3]) }
}

/** Reads the colours off the photograph of the bare board, whose view `eye` must be; `near` is the side seen now, `photographed` the one it was taken from. */
export function readPalette(picture: ImageBitmap, page: { w: number; h: number }, goban: HandGoban, eye: Eye, near: 1 | -1, photographed: 1 | -1, plain: Palette, light: Vector3): Palette {
  const c = document.createElement('canvas')
  const [w, h] = [(c.width = Math.round(page.w / 2)), (c.height = Math.round(page.h / 2))]
  const g = c.getContext('2d', { willReadFrequently: true })!
  g.drawImage(picture, 0, 0, w, h)
  const data = g.getImageData(0, 0, w, h).data
  c.width = c.height = 0
  const mean = (spots: { x: number; y: number }[], otherwise: RGB): RGB => {
    const sum = [0, 0, 0]
    let n = 0
    for (const s of spots) {
      const [x, y] = [Math.round(s.x / 2), Math.round(s.y / 2)]
      if (x < 0 || y < 0 || x >= w || y >= h) continue
      for (let i = 0; i < 3; i++) sum[i] += data[(y * w + x) * 4 + i]
      n++
    }
    return n ? (sum.map((v) => v / n) as RGB) : otherwise
  }
  const { size } = goban
  const { x: hx, z: hz } = goban.half
  const deep = goban.build.block * MM
  /** the middles of the squares in some rows, clear of the lines */
  const squares = (from: number, to: number) => {
    const out = []
    for (let j = Math.floor((size - 2) * from); j <= (size - 2) * to; j++)
      for (let i = 0; i < size - 1; i++) out.push(eye.see((i - (size - 2) / 2) * ACROSS, 0, near * (j - (size - 2) / 2) * ALONG))
    return out
  }
  const row = [-0.8, -0.6, -0.4, -0.2, 0, 0.2, 0.4, 0.6, 0.8]
  const edge = (y: number) => [0.01, 0.02, 0.03, 0.97, 0.98, 0.99].map((x) => ({ x: x * page.w, y: y * page.h }))
  const top: [RGB, RGB] = [mean(squares(0, 0.25), plain.top[0]), mean(squares(0.75, 1), plain.top[1])]
  // another room's light tints the bowls as it does the board
  const tint = top[1].map((v, i) => v / plain.top[1][i])
  const shade = facing((photographed * light.z) / Math.hypot(light.x, light.z))
  return {
    top,
    end: mean(row.flatMap((u) => [0.35, 0.6].map((v) => eye.see(u * hx, -v * deep, near * hz))), plain.end).map((v, i) => Math.min(255, v / shade[i])) as RGB,
    ground: [mean(edge(0.02), plain.ground[0]), mean(edge(0.5), plain.ground[1]), mean(edge(0.98), plain.ground[2])],
    bowl: by(plain.bowl, tint),
    lid: by(plain.lid, tint),
  }
}

/** The camera as the drawing needs it: where a place in the scene is on the page, and how large. */
export class Eye {
  private e: number[]
  private zoom: number
  readonly at: Vector3
  /** 1 when White's side is at the bottom of the page, and -1 when Black's is */
  readonly behind: number
  /** from above the page's own bottom, level with the table, where each thing's way to the camera would tell nothing */
  private down: Vector3 | null
  constructor(camera: PerspectiveCamera, private w: number, private h: number) {
    camera.updateMatrixWorld()
    this.e = camera.projectionMatrix.clone().multiply(camera.matrixWorldInverse).elements
    this.zoom = (camera.projectionMatrix.elements[5] * h) / 2
    this.at = camera.position
    // not by the camera's place, which from above may be past the middle of the board
    const m = camera.matrixWorld.elements
    this.behind = m[0] >= 0 ? 1 : -1
    this.down = m[9] > 0.97 ? new Vector3(-m[4], 0, -m[6]).normalize() : null
  }
  see(x: number, y: number, z: number): { x: number; y: number; k: number; deep: number } {
    const { e } = this
    const deep = e[3] * x + e[7] * y + e[11] * z + e[15]
    const d = Math.max(0.05, deep)
    return {
      x: (((e[0] * x + e[4] * y + e[8] * z + e[12]) / d + 1) / 2) * this.w,
      y: ((1 - (e[1] * x + e[5] * y + e[9] * z + e[13]) / d) / 2) * this.h,
      k: this.zoom / d,
      deep,
    }
  }
  /** the way from a place to the camera */
  way(x: number, y: number, z: number) {
    return new Vector3(this.at.x - x, this.at.y - y, this.at.z - z).normalize()
  }
  /** seen from above, or nearly */
  get above() {
    return this.down !== null
  }
  /** The level way from a place towards the reader. */
  toward(x: number, z: number) {
    return this.down ?? new Vector3(this.at.x - x, 0, this.at.z - z).normalize()
  }
  /** A level piece of the scene at a place, `unit` wide and deep, facing the reader. */
  plane(x: number, y: number, z: number, unit: number): Plane {
    const o = this.see(x, y, z)
    const s = this.behind * 0.5 * unit
    const [r, l] = [this.see(x + s, y, z), this.see(x - s, y, z)]
    const [n, f] = [this.see(x, y, z + s), this.see(x, y, z - s)]
    return [r.x - l.x, r.y - l.y, n.x - f.x, n.y - f.y, o.x, o.y]
  }
}

/** the side of a stone's picture, in pixels, and of the one for a stone seen from close by */
const STAMP = 160
const LARGE = 640
/** A stone lit from the window, drawn once and laid down many times. */
function stamp(colour: readonly number[], white: boolean, size: number) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  const g = c.getContext('2d')!
  const r = size / 2
  const lit = colour.map((v) => 255 * v ** (1 / 2.2))
  // a lens is nearly flat: evenly lit but for a broad soft light, and turning away only at its edge
  const shine = g.createRadialGradient(r * 0.8, r * 0.7, r * 0.05, r, r, r)
  const stops: [number, number, number][] = white
    ? [[0, 0.99, 0], [0.5, 0.94, 0], [0.82, 0.9, 0], [0.94, 0.8, 0], [1, 0.6, 0]]
    : [[0, 1, 34], [0.4, 0.95, 14], [0.8, 0.85, 4], [0.93, 0.75, 0], [1, 0.35, 0]]
  for (const [at, k, more] of stops) shine.addColorStop(at, css(by(lit.map((v) => v * k + more) as RGB, [1, 0.985, 0.95])))
  g.fillStyle = shine
  g.beginPath()
  g.arc(r, r, r - 1, 0, 7)
  g.fill()
  return c
}

const FOOT = new SplineCurve([[0.15, 0], [0.19, 0.07], [0.25, 0.16], [0.4, 0.32], [0.49, 0.5], [0.47, 0.67], [0.37, 0.8], [0.32, 0.86], [0.4, 1]].map(([r, y]) => new Vector2(r, y))).getPoints(22)
/** the outside of a bowl and of a lid from the table up, in millimetres */
const LIP = BOWL_OUTLINE.reduce((best, [, y], i) => (y > BOWL_OUTLINE[best][1] ? i : best), 0)
const BOWL_SIDE = new SplineCurve(BOWL_OUTLINE.slice(1, LIP + 1).map(([r, y]) => new Vector2(r, y))).getPoints(34)
const BOWL_MOUTH = BOWL_OUTLINE[LIP + 1][0]
const LID_SIDE = Array.from({ length: 12 }, (_, i) => new Vector2(8 + (43 * i) / 11, lidOutside(8 + (43 * i) / 11)))

export class Hand {
  private stamps: Record<string, [HTMLCanvasElement, HTMLCanvasElement]> = {}
  constructor(private g: CanvasRenderingContext2D, private goban: HandGoban) {}

  /** `r` is the stone's radius on the page, in CSS pixels. */
  private stampOf(white: boolean, r: number) {
    const { look } = this.goban
    const size = 2 * r * this.g.getTransform().a > STAMP * 1.2 ? LARGE : STAMP
    const colours = STONE_COLOURS[look in GO_STONES ? look : 'shell']
    const pair = (this.stamps[look + size] ??= [stamp(colours[0], false, size), stamp(colours[1], true, size)])
    return pair[white ? 1 : 0]
  }
  private face(points: { x: number; y: number }[], colour: string | CanvasGradient) {
    const { g } = this
    g.fillStyle = colour
    g.beginPath()
    for (const p of points) g.lineTo(p.x, p.y)
    g.fill()
  }
  private oval(x: number, y: number, rx: number, ry: number, colour: string | CanvasGradient) {
    const { g } = this
    g.fillStyle = colour
    g.beginPath()
    g.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, 7)
    g.fill()
  }
  /** A stone whose middle is at `at` and whose flat side faces `up`. */
  stone(eye: Eye, at: Vector3, up: Vector3, white: boolean, alpha = 1) {
    const { g } = this
    const { d, h } = STONE[white ? 'w' : 'b']
    const s = eye.see(at.x, at.y, at.z)
    const c = Math.min(1, Math.abs(up.dot(eye.way(at.x, at.y, at.z))))
    const r = (d / 2) * s.k
    // a lens: as broad as it is seen from above, and never thinner than its edge
    const high = Math.hypot(r * c, (h / 2) * s.k * Math.sqrt(1 - c * c))
    const picture = this.stampOf(white, r)
    g.globalAlpha = alpha
    if (up.y > 0.999) g.drawImage(picture, s.x - r, s.y - high, 2 * r, 2 * high)
    else {
      const t = eye.see(at.x + up.x * 0.1, at.y + up.y * 0.1, at.z + up.z * 0.1)
      g.save()
      g.translate(s.x, s.y)
      g.rotate(Math.atan2(t.x - s.x, s.y - t.y))
      g.drawImage(picture, -r, -high, 2 * r, 2 * high)
      g.restore()
    }
    g.globalAlpha = 1
  }

  /** The table, darker under and beside what stands on it, on the side away from the light. */
  ground(eye: Eye, palette: Palette, w: number, h: number, light: Vector3, shadows: boolean) {
    const { g, goban } = this
    const back = g.createLinearGradient(0, 0, 0, h)
    palette.ground.forEach((c, i) => back.addColorStop(i / 2, css(c)))
    g.fillStyle = back
    g.fillRect(0, 0, w, h)
    if (!shadows) return
    const { x, z, h: tall } = goban.half
    const [sx, sz] = [-light.x / light.y, -light.z / light.y]
    // from above, in 2D, where the shadow lies open, in finer steps
    const steps = eye.above ? 28 : 8
    const dark = 1 - (1 - 0.125) ** (8 / steps)
    for (let k = 0; k < steps; k++) {
      const i = (k * 7) / (steps - 1)
      // the shadow of a window: dark by the board and softer further out
      const [reach, wide] = [tall * (0.66 + i * 0.11), -0.02 + i * 0.055]
      const [dx, dz] = [sx * reach, sz * reach]
      const corners = [-1, 1].flatMap((a) => [-1, 1].flatMap((b) => [[a * (x + wide), b * (z + wide)], [a * (x + wide) + dx, b * (z + wide) + dz]]))
      this.face(hull(corners).map(([u, v]) => eye.see(u, -tall, v)), `rgba(4, 6, 12, ${dark.toFixed(4)})`)
    }
    if (goban.bare) return
    for (const of of ['b', 'w'] as const)
      for (const kind of ['bowl', 'lid'] as const) {
        const { at, k } = goban.vessel(of, kind)
        const [r, up] = kind === 'bowl' ? [1.26 * k, 1.5 * k] : [0.8 * k, 0.4 * k]
        for (let i = 0; i < 6; i++) {
          const far = (i / 5) * up
          const s = eye.see(at.x + sx * far, at.y, at.z + sz * far)
          const rr = r * (0.95 - 0.05 * i) * s.k
          for (const [wide, dark] of [[0.98, 0.09], [1.06, 0.06], [1.15, 0.04]] as const) this.oval(s.x, s.y, rr * wide, rr * wide * eye.way(at.x, at.y, at.z).y, `rgba(4, 6, 12, ${dark})`)
        }
      }
  }

  /** The block, its feet and the lines on it. */
  board(eye: Eye, palette: Palette, light: Vector3) {
    const { g, goban } = this
    const n = goban.size
    const { x, z, h } = goban.half
    const { block, feet } = goban.build
    const deep = block * MM
    if (feet) {
      const wide = feet * 1.06 * MM
      const places = [-1, 1].flatMap((a) => [-1, 1].map((b) => [a * (x - wide * 0.62), b * (z - wide * 0.62)]))
      for (const [u, v] of places.sort((p, q) => eye.see(q[0], -h, q[1]).deep - eye.see(p[0], -h, p[1]).deep))
        this.turned(eye, u, -h, v, FOOT.map((p) => new Vector2((p.x * wide) / MM, p.y * feet)), 1, palette.end, light)
    }
    const at = (a: number, y: number, b: number) => eye.see(a * x, y, b * z)
    const level = Math.hypot(light.x, light.z)
    const faces: [boolean, number, number, [number, number], [number, number]][] = [
      [eye.at.x > x, 1, 0, [1, -1], [1, 1]],
      [eye.at.x < -x, -1, 0, [-1, -1], [-1, 1]],
      [eye.at.z > z, 0, 1, [-1, 1], [1, 1]],
      [eye.at.z < -z, 0, -1, [-1, -1], [1, -1]],
    ]
    for (const [seen, nx, nz, p, q] of faces) {
      if (!seen) continue
      const shade = facing((nx * light.x + nz * light.z) / level)
      this.face([at(p[0], 0, p[1]), at(q[0], 0, q[1]), at(q[0], -deep, q[1]), at(p[0], -deep, p[1])], css(by(palette.end, shade)))
      // the years run across the face
      g.strokeStyle = `rgba(${GO_WOODS[goban.wood].grain}, 0.16)`
      g.lineWidth = 0.8
      for (const v of [0.18, 0.31, 0.47, 0.6, 0.78, 0.9]) {
        const [a, b] = [at(p[0], -deep * v, p[1]), at(q[0], -deep * (v + 0.03), q[1])]
        g.beginPath()
        g.moveTo(a.x, a.y)
        g.lineTo(b.x, b.y)
        g.stroke()
      }
    }
    const top = [at(-1, 0, -1), at(1, 0, -1), at(1, 0, 1), at(-1, 0, 1)]
    const [far, near] = eye.behind === 1 ? [at(0, 0, -1), at(0, 0, 1)] : [at(0, 0, 1), at(0, 0, -1)]
    const wood = g.createLinearGradient(far.x, far.y, near.x, near.y)
    wood.addColorStop(0, css(palette.top[0]))
    wood.addColorStop(1, css(palette.top[1]))
    this.face(top, wood)
    const line = (x1: number, z1: number, x2: number, z2: number) => {
      const [a, b] = [eye.see(x1, 0, z1), eye.see(x2, 0, z2)]
      g.moveTo(a.x, a.y)
      g.lineTo(b.x, b.y)
    }
    const { w } = gobanSize(n)
    // broad bands of paler and darker wood, the same on every visit
    const bands = eye.above ? g.createLinearGradient(top[0].x, top[0].y, top[1].x, top[1].y) : null
    for (let i = 0, k = 3; i < w; k++) {
      const wide = Math.min(w - i, 0.25 + ((k * 7919) % 101) / 120)
      const tone = ((k * 4513) % 97) / 97 - 0.5
      const colour = tone > 0 ? `rgba(255, 236, 178, ${(tone * 0.3).toFixed(3)})` : `rgba(214, 138, 48, ${(-tone * 0.34).toFixed(3)})`
      // from above, where nothing hides their edges, they run into one another as in the wood
      if (bands) bands.addColorStop(Math.min(1, (i + wide / 2) / w), colour)
      else this.face([eye.see(-x + i, 0, -z), eye.see(-x + i + wide, 0, -z), eye.see(-x + i + wide, 0, z), eye.see(-x + i, 0, z)], colour)
      i += wide
    }
    if (bands) this.face(top, bands)
    // straight grain from player to player: a few strengths, each drawn in one go
    for (const [every, strength, width] of [[0.07, 0.07, 0.7], [0.173, 0.07, 1.2], [0.61, 0.05, 3]] as const) {
      g.strokeStyle = `rgba(${GO_WOODS[goban.wood].grain}, ${strength})`
      g.lineWidth = width
      g.beginPath()
      for (let i = every * 0.6, k = 1; i < w; i += every * (0.6 + ((k++ * 7919) % 97) / 97)) line(-x + i, -z, -x + i, z)
      g.stroke()
    }
    if (eye.above) this.years(eye, x, z)
    // the edge catches the light
    g.strokeStyle = 'rgba(255, 240, 210, 0.35)'
    g.lineWidth = 1
    g.beginPath()
    for (const p of [...top, top[0]]) g.lineTo(p.x, p.y)
    g.stroke()
    if (goban.tint && eye.above) {
      const [wide, long] = [n * ACROSS, n * ALONG]
      g.save()
      g.transform(...eye.plane(0, 0, 0, 1))
      // the picture is the board's, whichever side is near
      g.scale(eye.behind, eye.behind)
      g.drawImage(goban.tint, -wide / 2, -long / 2, wide, long)
      g.restore()
    }
    const end = (n - 1) / 2
    g.strokeStyle = g.fillStyle = GO_WOODS[goban.wood].ink
    // by how near the board is, not by a step across the page, which from the side comes to nothing
    const step = eye.see(0, 0, 0).k * ACROSS
    // lacquer lines are a millimetre wide: from afar they look thin and pale, not thin and black
    const wide = step * 0.042
    g.lineWidth = Math.max(0.75, wide)
    for (const outer of [false, true]) {
      g.globalAlpha = Math.min(1, wide / 0.75) * (outer ? 1 : 0.72)
      g.beginPath()
      for (let i = -end; i <= end; i++) {
        if ((Math.abs(i) === end) !== outer) continue
        line(i * ACROSS, -end * ALONG, i * ACROSS, end * ALONG)
        line(-end * ACROSS, i * ALONG, end * ACROSS, i * ALONG)
      }
      g.stroke()
    }
    g.globalAlpha = 1
    const flat = (u: number, v: number, draw: () => void) => {
      g.save()
      g.transform(...eye.plane(u, 0, v, 1))
      draw()
      g.restore()
    }
    for (const [i, j] of starPoints(n))
      flat((i - end) * ACROSS, (end - j) * ALONG, () => {
        g.beginPath()
        g.arc(0, 0, 0.045, 0, 7)
        g.fill()
      })
    if (!goban.labels) return
    const write = (text: string, u: number, v: number) =>
      flat(u, v, () => {
        g.scale(0.01, 0.01)
        g.font = '600 17px Georgia, serif'
        g.textAlign = 'center'
        g.textBaseline = 'middle'
        g.fillText(text, 0, 0)
      })
    const out = MARGIN * 0.62
    for (let i = 0; i < n; i++)
      for (const s of [-1, 1]) {
        write(LETTERS[i], (i - end) * ACROSS, s * (end * ALONG + out))
        write(String(i + 1), s * (end * ACROSS + out), (end - i) * ALONG)
      }
  }

  /** Long years that wander a little, neighbours alike, so that they never cross. */
  private years(eye: Eye, x: number, z: number) {
    const { g, goban } = this
    g.save()
    g.beginPath()
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const p = eye.see(a * x, 0, b * z)
      g.lineTo(p.x, p.y)
    }
    g.clip()
    g.strokeStyle = `rgba(${GO_WOODS[goban.wood].grain}, 0.1)`
    g.lineWidth = Math.max(0.8, eye.see(0, 0, 0).k * 0.012)
    g.beginPath()
    for (let i = 0; i < 26; i++) {
      const at = -x + ((i * 0.618) % 1) * 2 * x
      for (let s = 0; s <= 12; s++) {
        const p = eye.see(at + Math.sin(at * 0.7 + s * 0.42) * 0.09, 0, -z + (s / 12) * 2 * z)
        if (s) g.lineTo(p.x, p.y)
        else g.moveTo(p.x, p.y)
      }
    }
    g.stroke()
    g.restore()
  }

  /** A turned thing from its outline in millimetres: rings laid one on another from the table up. */
  private turned(eye: Eye, x: number, y: number, z: number, side: Vector2[], k: number, colour: RGB, light: Vector3) {
    const { g } = this
    const near = eye.toward(x, z)
    const right = new Vector3(near.z, 0, -near.x)
    // from which side of the page the light comes
    const from = Math.sign(right.dot(light)) || -1
    // seen against the light, a turned thing shows its shaded side
    const front = (near.dot(light) / Math.hypot(light.x, light.z) + 1) / 2
    const lit = by(colour, facing(1).map((v, i) => (0.3 + 0.7 * Math.min(1, front * 1.5)) * v + 0.7 * (1 - Math.min(1, front * 1.5)) * facing(-0.5)[i] * 1.25))
    side.forEach((p, i) => {
      const [r, up] = [p.x * k * MM, y + p.y * k * MM]
      const s = eye.see(x, up, z)
      const last = side[Math.max(0, i - 1)]
      const next = side[Math.min(side.length - 1, i + 1)]
      // a side that leans out towards the top is turned to the ground, and darker
      const lean = Math.atan2(last.x - next.x, next.y - last.y + 0.001)
      const shade = 0.98 + 0.34 * Math.sin(Math.max(-1.2, Math.min(1.2, lean)))
      const rx = r * s.k
      const body = g.createLinearGradient(s.x - rx, 0, s.x + rx, 0)
      const stops: [number, number][] = [[0, 0.62], [0.3, 1.2], [0.58, 1.02], [0.85, 0.7], [1, 0.45]]
      for (const [at, v] of stops) body.addColorStop(from > 0 ? 1 - at : at, css(lit, shade * v))
      this.oval(s.x, s.y, rx, rx * eye.way(x, up, z).y, body)
    })
  }
  /** What is seen within the mouth of a bowl, or in a lid: its inside and the stones. `over` a photograph the lid is there. */
  inside(eye: Eye, of: Side, vessel: Vessel, palette: Palette, light: Vector3, over = false) {
    const { g, goban } = this
    const { at, k } = goban.vessel(of, vessel)
    const bowl = vessel === 'bowl'
    const [r, up] = bowl ? [(BOWL_MOUTH + (over ? 1.6 : 0)) * k * MM, at.y + BOWL_OUTLINE[LIP][1] * k * MM] : [49 * k * MM, at.y + 22 * k * MM]
    const s = eye.see(at.x, up, at.z)
    const flat = eye.way(at.x, up, at.z).y
    g.save()
    if (bowl || !over) {
      g.beginPath()
      g.ellipse(s.x, s.y, r * s.k, r * s.k * flat, 0, 0, 7)
      if (bowl) g.clip()
      const hollow = g.createLinearGradient(s.x, s.y - r * s.k * flat, s.x, s.y + r * s.k * flat)
      if (bowl) {
        hollow.addColorStop(0, css(palette.bowl, 0.22))
        hollow.addColorStop(1, css(palette.bowl, 0.6))
      } else {
        hollow.addColorStop(0, css(palette.lid, 0.84))
        hollow.addColorStop(0.5, css(palette.lid, 1))
        hollow.addColorStop(1, css(palette.lid, 0.92))
      }
      g.fillStyle = hollow
      g.fill()
      if (!bowl) {
        // hollow: the side by the light lies in its own shade, and the light glances off the far one
        const [lx, lz] = [light.x / Math.hypot(light.x, light.z), light.z / Math.hypot(light.x, light.z)]
        const y = at.y + lidInside(30) * k * MM
        const dim = eye.see(at.x + lx * 0.72 * k, y, at.z + lz * 0.72 * k)
        const dark = g.createRadialGradient(dim.x, dim.y, 0, dim.x, dim.y, r * s.k)
        dark.addColorStop(0, css(palette.lid, 0.42, 0.55))
        dark.addColorStop(1, css(palette.lid, 0.6, 0))
        g.fillStyle = dark
        g.beginPath()
        g.ellipse(s.x, s.y, r * s.k, r * s.k * flat, 0, 0, 7)
        g.fill()
        const m = eye.see(at.x - lx * 0.5 * k, y, at.z - lz * 0.5 * k)
        const glow = g.createRadialGradient(m.x, m.y, 0, m.x, m.y, r * s.k * 0.4)
        glow.addColorStop(0, 'rgba(255, 232, 205, 0.5)')
        glow.addColorStop(0.3, 'rgba(255, 220, 190, 0.2)')
        glow.addColorStop(1, 'rgba(255, 210, 180, 0)')
        this.oval(m.x, m.y, r * s.k * 0.4, r * s.k * 0.4 * flat, glow)
      }
    }
    // the lowest of a full bowl are never seen
    const lying = goban.loose[of][vessel].slice(bowl ? -90 : 0)
    for (const q of lying.map((l) => ({ ...l, deep: eye.see(l.at.x, l.at.y, l.at.z).deep })).sort((a, b) => a.at.y - b.at.y + (b.deep - a.deep) * 0.25)) {
      const o = eye.see(q.at.x, q.at.y, q.at.z)
      this.oval(o.x, o.y + 0.03 * o.k, STONE.b.d * 0.53 * o.k, STONE.b.d * 0.53 * o.k * flat, 'rgba(8, 4, 2, 0.3)')
      this.stone(eye, q.at, q.up, q.white)
    }
    if (bowl) {
      // the wall keeps the light from what lies deep
      const shade = g.createLinearGradient(s.x - r * s.k, 0, s.x + r * s.k, 0)
      shade.addColorStop(0, 'rgba(6, 3, 1, 0.26)')
      shade.addColorStop(0.4, 'rgba(6, 3, 1, 0.03)')
      shade.addColorStop(1, 'rgba(6, 3, 1, 0)')
      g.fillStyle = shade
      g.fillRect(s.x - r * s.k, s.y - r * s.k, 2 * r * s.k, 2 * r * s.k)
    }
    g.restore()
  }
  /** A bowl or a lid with what lies in it. */
  vessel(eye: Eye, of: Side, vessel: Vessel, palette: Palette, light: Vector3) {
    const { at, k } = this.goban.vessel(of, vessel)
    this.turned(eye, at.x, at.y, at.z, vessel === 'bowl' ? BOWL_SIDE : LID_SIDE, k, vessel === 'bowl' ? palette.bowl : palette.lid, light)
    const { g } = this
    // the lip
    const [r, up] = vessel === 'bowl' ? [(BOWL_MOUTH + 3) * k * MM, at.y + BOWL_OUTLINE[LIP][1] * k * MM] : [51.5 * k * MM, at.y + 23 * k * MM]
    const s = eye.see(at.x, up, at.z)
    this.oval(s.x, s.y, r * s.k, r * s.k * eye.way(at.x, up, at.z).y, css(vessel === 'bowl' ? palette.bowl : palette.lid, vessel === 'bowl' ? 1.25 : 1.08))
    g.globalAlpha = 1
    // the window in the lacquer, on the side it is seen from; from above it would hang over the rim
    if (vessel === 'bowl' && !eye.above) {
      const near = eye.toward(at.x, at.z)
      const [dx, dz] = [light.x / 11 + near.x, light.z / 11 + near.z]
      const far = Math.max(0.3, Math.hypot(dx, dz))
      const m = eye.see(at.x + (dx / far) * 1.08 * k, at.y + 1.12 * k, at.z + (dz / far) * 1.08 * k)
      const glow = g.createRadialGradient(m.x, m.y, 0, m.x, m.y, 0.42 * k * m.k)
      glow.addColorStop(0, 'rgba(255, 225, 205, 0.2)')
      glow.addColorStop(1, 'rgba(255, 225, 205, 0)')
      this.oval(m.x, m.y, 0.3 * k * m.k, 0.42 * k * m.k, glow)
    }
    this.inside(eye, of, vessel, palette, light)
  }

  /** The whole scene but what is said of the points, which `marks` writes for each stone as it is laid. */
  paint(eye: Eye, palette: Palette, w: number, h: number, light: Vector3, shadows: boolean, marks: (p: number) => void) {
    const { g, goban } = this
    this.ground(eye, palette, w, h, light, shadows)
    const vessels = (goban.bare ? [] : (['b', 'w'] as const)).flatMap((of) => (['bowl', 'lid'] as const).map((kind) => ({ of, kind, at: goban.vessel(of, kind).at })))
    const deep = (v: Vector3) => eye.see(v.x, v.y, v.z).deep
    const middle = eye.see(0, -goban.half.h, 0).deep
    vessels.sort((a, b) => deep(b.at) - deep(a.at))
    for (const v of vessels) if (deep(v.at) >= middle) this.vessel(eye, v.of, v.kind, palette, light)
    this.board(eye, palette, light)
    const { standing, aloft } = goban.stones()
    const dead = goban.shown?.dead
    const [sx, sz] = [-light.x / light.y, -light.z / light.y]
    const flat = eye.way(0, 0, 0).y
    const set = standing.map((s) => {
      const [x, z] = goban.centre(s.p)
      return { ...s, x: x + s.dx, z: z + s.dz, deep: eye.see(x, 0, z).deep }
    })
    const shade = (x: number, y: number, z: number, wide: number, dark: number) => {
      const s = eye.see(x + sx * y, 0, z + sz * y)
      const r = (STONE.b.d / 2) * wide * s.k
      if (!eye.above || r < 12) return this.oval(s.x, s.y, r, r * flat, `rgba(40, 20, 4, ${dark})`)
      // seen from close by, a shadow has a soft edge
      const soft = g.createRadialGradient(s.x, s.y, r * 0.75, s.x, s.y, r * 1.15)
      soft.addColorStop(0, `rgba(40, 20, 4, ${dark})`)
      soft.addColorStop(1, 'rgba(40, 20, 4, 0)')
      this.oval(s.x, s.y, r * 1.15, r * 1.15 * flat, soft)
    }
    for (const s of set) {
      if (dead?.has(s.p)) continue
      shade(s.x, 0.02 + s.lift, s.z, 1.16, 0.2)
      if (shadows) shade(s.x, 0.1 + s.lift, s.z, 1.02, 0.32)
    }
    const at = new Vector3()
    const up = new Vector3(0, 1, 0)
    const taken = new Map(set.map((s) => [s.p, s]))
    // the far ones first: a near stone hides what is behind it
    const order = Array.from({ length: goban.size ** 2 }, (_, p) => ({ p, deep: taken.get(p)?.deep ?? eye.see(goban.centre(p)[0], 0, goban.centre(p)[1]).deep }))
    for (const { p } of order.sort((a, b) => b.deep - a.deep)) {
      const s = taken.get(p)
      if (s) this.stone(eye, at.set(s.x, STONE.b.h / 2 + s.lift, s.z), up, s.white, dead?.has(p) ? 0.4 : 1)
      marks(p)
    }
    for (const v of vessels) if (deep(v.at) < middle) this.vessel(eye, v.of, v.kind, palette, light)
    for (const s of aloft) {
      if (Math.abs(s.at.x) < goban.half.x && Math.abs(s.at.z) < goban.half.z) shade(s.at.x, s.at.y, s.at.z, 1, 0.22)
      this.stone(eye, s.at, s.up, s.white)
    }
    g.globalAlpha = 1
  }
}

/** The outline around some points, for the shadow of a block. */
function hull(points: number[][]): number[][] {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const half = (list: number[][]) => {
    const out: number[][] = []
    for (const p of list) {
      while (out.length > 1 && (out.at(-1)![0] - out.at(-2)![0]) * (p[1] - out.at(-2)![1]) - (out.at(-1)![1] - out.at(-2)![1]) * (p[0] - out.at(-2)![0]) <= 0) out.pop()
      out.push(p)
    }
    return out.slice(0, -1)
  }
  return [...half(sorted), ...half(sorted.reverse())]
}
