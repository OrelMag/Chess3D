/**
 * The stones of a go board: where each lies on the board, in the bowls and in the lids, and the way they go between
 * them. It knows nothing of how they are drawn: `goban.ts` lays meshes there, `drawn.ts` draws them by hand.
 */
import { type Camera, Matrix4, type Object3D, Quaternion, type Ray, Vector3 } from 'three'
import type { GoSize } from '../go'
import { MM } from './layout'
import { BOWL_H, BOWL_MOST, BOWL_R, bowlScale, inBowl, inLid, LID_R, lidScale, STONE, stonesInSet, TAKEN_SHOWN } from './pile'

export const ACROSS = 22 * MM
export const ALONG = 23.7 * MM
/** wood beyond the outer lines: wide enough that a stone on the edge sits well inside the board */
export const MARGIN = 25 * MM
/** What the board is: a slab for a table, or a thick block on four carved feet for the floor. Settings are built from this list. */
export const GO_STANDS = { table: { name: 'Table board' }, floor: { name: 'Floor board on feet' } }
export type GoStand = keyof typeof GO_STANDS
export const isGoStand = (s: string): s is GoStand => Object.hasOwn(GO_STANDS, s)
/**
 * How thick a board is, and how high its feet hold it. A table board is two sun thick for 19 lines, thinner for the
 * small boards, as they are made; a floor board of the four-sun class is a block of 115 mm standing 220 mm high.
 */
export const BUILD: Record<GoStand, Record<GoSize, { block: number; feet: number }>> = {
  table: { 9: { block: 36, feet: 0 }, 13: { block: 45, feet: 0 }, 19: { block: 60, feet: 0 } },
  floor: { 9: { block: 70, feet: 68 }, 13: { block: 90, feet: 84 }, 19: { block: 115, feet: 105 } },
}

export const gobanSize = (n: GoSize) => ({ w: (n - 1) * ACROSS + 2 * MARGIN, d: (n - 1) * ALONG + 2 * MARGIN })

/** What the page asks the board to show. */
export interface GoView {
  size: GoSize
  /** 0 empty, 1 Black, 2 White, for every point from the bottom left as Black sees it */
  board: ArrayLike<number>
  /** the point just played, or -1 */
  last: number
  /** stones marked dead while counting */
  dead: Set<number>
  /** who each point counts for while counting, or null in play */
  owner: ArrayLike<number> | null
  /** stones each side has taken, which lie in their lid */
  taken: { b: number; w: number }
  /** help for beginners: stones to ring because they can be taken next, and points a ko closes */
  atari?: ReadonlySet<number>
  closed?: readonly number[]
  /** the liberties of a group that was pressed */
  liberties?: readonly number[]
}

/** Deterministic noise, so a board looks the same on every visit. */
const randoms = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647
  return seed / 2147483647
}
export interface Placed {
  colour: 1 | 2
  /** offset from the point, and turn */
  dx: number
  dz: number
  yaw: number
  /** height above the board, for a stone being set down */
  lift: number
  /** where a stone on its way between the board, a bowl and a lid is just now */
  aloft: Pose | null
  /** it is on its way off the board, or about to be */
  leaving: boolean
  /** which stone it is, from 0 to 1: its figure and shade */
  seed: number
}
export interface Pose {
  at: Vector3
  turn: Quaternion
}
interface Motion {
  point: number
  start: number
  length: number
  /** dropped from just above its point, brought from the bowl, or taken away to a bowl or a lid */
  kind: 'drop' | 'come' | 'go'
  from?: Pose
  to?: Pose
  /** for a stone taken away: whose bowl or lid it goes to */
  where?: { in: 'bowl' | 'lid'; of: 'b' | 'w' }
  begun?: boolean
}
/** how high above its point a stone is held before it is set down */
const HELD = 0.28
/** how long a stone is on its way, and how long after one another several are taken, in milliseconds */
const WAY = 440
const NEXT = 70
const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10)
/** Where a stone carried from one place to another is at `t`: lifted out first, carried over, and let down at the end. */
function carried({ from, to }: { from: Pose; to: Pose }, t: number): Pose {
  const travel = Math.min(1, t / 0.82)
  const fall = Math.max(0, (t - 0.82) / 0.18)
  const over = ease(travel)
  const at = from.at.clone().lerp(to.at, over)
  const above = to.at.y + HELD
  // up quickly at first, clear of the bowl's lip, then level; the last of the way straight down
  const rise = ease(Math.min(1, travel * 1.7))
  at.y = from.at.y + (above - from.at.y) * rise + 0.45 * Math.sin(Math.PI * travel) - HELD * fall * fall
  return { at, turn: from.turn.clone().slerp(to.turn, over) }
}
export const other = (c: 'b' | 'w') => (c === 'b' ? 'w' : 'b')


const some = (n: number, seed: number) => {
  const rnd = randoms(seed)
  return Array.from({ length: n }, rnd)
}

export abstract class Arrangement {
  size: GoSize = 19
  protected stand: GoStand = 'table'
  protected abstract bowls: Record<'b' | 'w', { bowl: Object3D; lid: Object3D }>
  /** Makes a board of `n` lines; the stones on it go. */
  abstract setSize(n: GoSize): void
  /** The stones in the bowls and lids changed. */
  protected abstract fill(): void
  /** What stands on the points, or what is said of them, changed. */
  protected abstract mark(): void
  protected placed = new Map<number, Placed>()
  protected motions: Motion[] = []
  protected dead = new Set<number>()
  protected last = -1
  protected dirty = true
  /** a stone has just come down, on the board with force 1, softer into a lid */
  onland: (force: number) => void = () => {}
  /** stones only drop onto their points, for a game played fast */
  brisk = false
  protected view: Pick<GoView, 'dead' | 'owner' | 'atari' | 'closed' | 'liberties'> = { dead: new Set(), owner: null }
  /** which stones lie in the bowls and lids, by the stones' colour: see `Placed.seed` */
  protected kept: Record<'bowl' | 'lid', Record<'b' | 'w', number[]>> = {
    bowl: { b: some(BOWL_MOST, 101), w: some(BOWL_MOST, 211) },
    lid: { b: some(TAKEN_SHOWN, 307), w: some(TAKEN_SHOWN, 401) },
  }
  /** stones left in each bowl */
  protected left = { b: 0, w: 0 }
  /** stones each side has taken, shown in their lid */
  protected taken = { b: 0, w: 0 }
  /** the bowls and lids are put away: stones only drop onto their points, and are gone when taken */
  bare = false
  /** the bowls stand before and behind the board on an upright screen, beside it otherwise */
  protected tall = false

  /** Where the bowls and lids stand for this board: beside it, or on an upright screen before and behind it. */
  placeBowls(tall: boolean) {
    this.tall = tall
    const { x: hx, z: hz, h } = this.half
    // a small board's set comes in smaller bowls
    const BOWL_R = this.bowlR
    const LID_R = this.lidR
    // from the seat a board on feet hides the floor beside it, so the bowls stand further out
    const gap = this.stand === 'floor' ? hx * 0.28 : 0.3
    for (const c of ['b', 'w'] as const) {
      // each player's bowl is at their right hand; Black sits at +z
      const s = c === 'b' ? 1 : -1
      const { bowl, lid } = this.bowls[c]
      if (tall) {
        bowl.position.set(s * hx * 0.45, -h, s * (hz + 0.3 + BOWL_R))
        lid.position.set(s * (hx * 0.45 - BOWL_R - LID_R - 0.3), -h, s * (hz + 0.3 + LID_R))
      } else {
        bowl.position.set(s * (hx + gap + BOWL_R), -h, s * hz * 0.4)
        lid.position.set(s * (hx + gap + LID_R), -h, s * (hz * 0.4 - BOWL_R - LID_R - 0.35))
      }
      bowl.rotation.y = lid.rotation.y = c === 'b' ? 0 : 2
      bowl.scale.setScalar(bowlScale(this.size))
      lid.scale.setScalar(lidScale(this.size))
    }
    this.fill()
  }
  /** The corners of what stands beside the board, for the camera to keep in the picture. */
  bowlCorners(): Vector3[] {
    const out: Vector3[] = []
    for (const c of ['b', 'w'] as const)
      for (const m of [this.bowls[c].bowl, this.bowls[c].lid]) {
        const r = m === this.bowls[c].bowl ? this.bowlR : this.lidR
        for (const [dx, dz] of [[r, r], [-r, -r], [r, -r], [-r, r]]) out.push(new Vector3(m.position.x + dx, m.position.y + (m === this.bowls[c].bowl ? BOWL_H * bowlScale(this.size) : 0), m.position.z + dz))
      }
    return out
  }
  /** a bowl's or lid's place on the table: the heaps are worked out in it scaled, with stones of their real size */
  protected frame(where: { in: 'bowl' | 'lid'; of: 'b' | 'w' }) {
    const o = this.bowls[where.of][where.in]
    return new Matrix4().compose(o.position, o.quaternion, new Vector3(1, 1, 1))
  }
  /** Where the n-th stone (from 0) of a bowl or a lid lies. */
  protected bed(where: { in: 'bowl' | 'lid'; of: 'b' | 'w' }, n: number): Pose | null {
    const heap = where.in === 'bowl' ? inBowl(where.of, this.size, n + 1) : inLid(other(where.of), this.size, Math.min(TAKEN_SHOWN, n + 1))
    if (n < 0 || !heap[n]) return null
    const pose = { at: new Vector3(), turn: new Quaternion() }
    this.frame(where).multiply(heap[n]).decompose(pose.at, pose.turn, new Vector3())
    return pose
  }
  /** stones still on their way to a bowl or a lid, which do not lie in it yet */
  protected awaited(where: 'bowl' | 'lid', of: 'b' | 'w') {
    return this.motions.filter((m) => m.where?.in === where && m.where.of === of).length
  }
  protected get bowlR() {
    return BOWL_R * bowlScale(this.size)
  }
  protected get lidR() {
    return LID_R * lidScale(this.size)
  }
  /** the board's footprint, half its width and depth, and its height */
  get half(): { x: number; z: number; h: number } {
    const { w, d } = gobanSize(this.size)
    const { block, feet } = BUILD[this.stand][this.size]
    return { x: w / 2, z: d / 2, h: (block + feet) * MM }
  }

  /** Where a point is on the table. */
  centre(p: number): [number, number] {
    const n = this.size
    const i = p % n
    const j = Math.floor(p / n)
    return [(i - (n - 1) / 2) * ACROSS, ((n - 1) / 2 - j) * ALONG]
  }
  /**
   * Where the top of a stone on `p` is on the page, a stone's width to the right as the camera sees it, or null behind
   * the camera; with `middle` the middle of the stone, or of the bare point.
   */
  onPage(p: number, where: { stage: { camera: Camera; renderer: { domElement: HTMLCanvasElement } } }, middle = false): { x: number; y: number } | null {
    const [x, z] = this.centre(p)
    const { camera, renderer } = where.stage
    const right = new Vector3().setFromMatrixColumn(camera.matrixWorld, 0).multiplyScalar(middle ? 0 : STONE.b.d / 2)
    const v = new Vector3(x, middle && !this.placed.has(p) ? 0 : STONE.b.h, z).add(right).project(camera)
    if (v.z > 1) return null
    const r = renderer.domElement.getBoundingClientRect()
    return { x: r.left + ((v.x + 1) / 2) * r.width, y: r.top + ((1 - v.y) / 2) * r.height }
  }
  /** The point nearest where a ray meets the board, within half a space, or null. */
  pointAt(ray: Ray): number | null {
    if (Math.abs(ray.direction.y) < 1e-6) return null
    const t = -ray.origin.y / ray.direction.y
    if (t <= 0) return null
    const x = ray.origin.x + ray.direction.x * t
    const z = ray.origin.z + ray.direction.z * t
    const n = this.size
    const i = Math.round(x / ACROSS + (n - 1) / 2)
    const j = Math.round(-z / ALONG + (n - 1) / 2)
    return i >= 0 && i < n && j >= 0 && j < n ? j * n + i : null
  }

  /** each point's stone lies the same way whatever its colour, for the photographs that cut stones out (`portrait.ts`) */
  steady = false
  /** a stone's width and height */
  get stone() {
    return STONE.b
  }
  /**
   * Shows a position. Stones that come are set down, those that go are taken up, unless `animate` is false.
   * `lastMark` puts a ring on the stone just played.
   */
  show(view: GoView, now: number, animate: boolean, lastMark: boolean) {
    if (view.size !== this.size) this.setSize(view.size)
    const n = this.size
    const stands = (p: number) => {
      const s = this.placed.get(p)
      return s && !s.leaving ? s.colour : 0
    }
    const [come, gone]: number[][] = [[], []]
    for (let p = 0; p < n * n; p++) {
      const [is, was] = [view.board[p], stands(p)]
      if (is && is !== was) come.push(p)
      else if (!is && was) gone.push(p)
    }
    // a bowl holds what of its set is neither on the board nor in the other side's lid; a long game may empty it
    const left = stonesInSet(n)
    for (let p = 0; p < n * n; p++) if (view.board[p]) left[view.board[p] === 1 ? 'b' : 'w']--
    left.b -= view.taken.w
    left.w -= view.taken.b
    const before = { left: this.left, taken: this.taken }
    this.left = left
    this.taken = { ...view.taken }

    // one move: a stone is brought, and those it takes are carried off; more at once is a jump through the game
    const one = animate && come.length === 1 && come[0] === view.last
    const calm = !this.brisk && !this.still && !this.bare
    for (const p of come) {
      const rnd = this.steady ? randoms(p * 7919 + 11) : Math.random
      const colour = view.board[p] as 1 | 2
      const c = colour === 1 ? 'b' : 'w'
      // a stone lands a little off the point and turned its own way
      const s: Placed = { colour, dx: (rnd() - 0.5) * 1.2 * MM, dz: (rnd() - 0.5) * 1.2 * MM, yaw: rnd() * Math.PI * 2, lift: 0, aloft: null, leaving: false, seed: rnd() }
      this.placed.set(p, s)
      this.motions = this.motions.filter((m) => m.point !== p)
      if (!animate || p !== view.last) continue
      const from = one && calm && before.left[c] > left[c] ? this.bed({ in: 'bowl', of: c }, left[c]) : null
      if (from) {
        s.seed = this.kept.bowl[c][left[c]]
        s.aloft = from
        this.motions.push({ point: p, start: now, length: WAY, kind: 'come', from, to: this.pose(p, s) })
      } else {
        s.lift = 0.3
        this.motions.push({ point: p, start: now, length: 170, kind: 'drop' })
      }
    }
    if (gone.length) {
      const c = stands(gone[0]) === 1 ? 'b' : 'w'
      const taker = other(c)
      const took = one && view.taken[taker] - before.taken[taker] === gone.length
      const back = animate && !come.length && gone.length === 1 && left[c] > before.left[c]
      const [lx, lz] = view.last >= 0 ? this.centre(view.last) : [0, 0]
      const far = (p: number) => Math.hypot(this.centre(p)[0] - lx, this.centre(p)[1] - lz)
      // the nearest first; a great many are taken up faster, so that nobody waits for them
      const next = Math.min(NEXT, 700 / gone.length)
      gone.sort((a, b) => far(a) - far(b)).forEach((p, i) => {
        const s = this.placed.get(p)!
        const where = took ? ({ in: 'lid', of: taker } as const) : ({ in: 'bowl', of: c } as const)
        const n = took ? before.taken[taker] + i : left[c] - 1
        const to = (took || back) && calm ? this.bed(where, n) : null
        this.motions = this.motions.filter((m) => m.point !== p)
        if (!to) return void this.placed.delete(p)
        s.leaving = true
        s.lift = 0
        this.kept[where.in][c][n] = s.seed
        this.motions.push({ point: p, start: now + (took ? WAY + 60 + i * next : 0), length: WAY, kind: 'go', from: s.aloft ?? this.pose(p, s), to, where })
      })
    }
    this.view = view
    this.dead = view.dead
    this.last = lastMark ? view.last : -1
    this.fill()
    this.mark()
    this.dirty = true
  }
  /** where a stone stands on its point */
  protected pose(p: number, s: Placed): Pose {
    const [x, z] = this.centre(p)
    return { at: new Vector3(x + s.dx, s.lift, z + s.dz), turn: new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), s.yaw) }
  }
  /** someone who asked their device for less movement sees stones only set down */
  protected get still() {
    return matchMedia('(prefers-reduced-motion: reduce)').matches
  }

  /** Moves the stones on; false while nothing moves or changed. */
  protected advance(now: number): boolean {
    const active = this.dirty || this.motions.length > 0
    for (const m of [...this.motions]) {
      if (now < m.start) continue
      const s = this.placed.get(m.point)
      const t = Math.min(1, (now - m.start) / m.length)
      if (!m.begun) {
        m.begun = true
        if (m.kind === 'go') this.mark()
      }
      if (s && m.kind === 'drop') s.lift = 0.3 * (1 - t * t)
      else if (s) s.aloft = carried(m as { from: Pose; to: Pose }, t)
      if (t < 1) continue
      this.motions.splice(this.motions.indexOf(m), 1)
      if (m.kind === 'go') {
        this.placed.delete(m.point)
        // it lies in the bowl or the lid from now on
        this.fill()
        if (m.where!.in === 'lid') this.onland(0.3)
      } else {
        if (s) s.aloft = null
        this.mark()
        this.onland(1)
      }
    }
    if (!active) return false
    this.dirty = false
    return true
  }
}
