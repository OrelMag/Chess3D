/**
 * The bowls the stones are kept in, their lids, and the stones lying in them. No DOM: the shapes are in millimetres,
 * and the stones come out as matrices in a bowl's or lid's own frame.
 */
import { Matrix4, Quaternion, Vector3 } from 'three'
import { MM } from './layout'
import type { GoSize } from '../go'

/**
 * Stones a little narrower than the lines are apart across, so that neighbours in a row just clear each other.
 * White is made a shade smaller, because a white stone looks larger than a black one of the same size.
 */
export const STONE = { b: { d: 21.2 * MM, h: 9.0 * MM }, w: { d: 20.9 * MM, h: 8.7 * MM } }

/**
 * The stones a set holds for a board: one for every point, Black's bowl the one more, as 181 and 180 for 19 lines.
 * A bowl empties as its stones are played and fills again as they are taken back.
 */
export const stonesInSet = (n: GoSize) => ({ b: (n * n + 1) / 2, w: (n * n - 1) / 2 })

/** Deterministic noise, so the bowls look the same on every visit. */
const randoms = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647
  return seed / 2147483647
}

/**
 * A goke, the turned bowl the stones are kept in: 140 mm across at its widest and 90 mm high, a flat foot,
 * an opening of 100 mm, and the inside following the outside some 5 mm in. The outline runs from the middle of the foot, up the outside,
 * over the lip and down the inside, so that the lathe faces out on both.
 */
const OUTSIDE: [number, number][] = [
  [0, 0], [38, 0], [42, 1], [50, 4], [57, 11], [61.5, 22], [62.5, 32], [60.5, 43], [55, 53], [49, 59.5], [46.5, 61.5], [45, 62],
]
const INNER: [number, number][] = [[43, 61], [43.5, 58], [50, 51], [55.5, 42], [57.5, 32], [56.5, 22], [52, 13], [44, 8], [30, 6.5], [0, 6]]
/** the outline above is of a squat bowl; a full set of 181 stones needs one as large as real ones are made */
const SX = 1.12
const SY = 1.45
export const BOWL_OUTLINE: [number, number][] = [...OUTSIDE, ...INNER].map(([r, y]) => [r * SX, y * SY])
export const BOWL_R = 62.5 * SX * MM
export const BOWL_H = 62 * SY * MM
/**
 * How large the bowls are for a board, against those for 19 lines: each holds its set about as full,
 * as the small sets made for 9 and 13 lines come in smaller bowls.
 */
export const bowlScale = (n: GoSize) => ({ 9: 0.7, 13: 0.84, 19: 1 })[n]
/** A lid covers its bowl's opening, so it grows with the bowl: one as made for the first, squat bowl is 104 mm across. */
export const lidScale = (n: GoSize) => bowlScale(n) * 1.1
const between = (pts: [number, number][], x: number, from: 0 | 1) => {
  for (let i = 1; i < pts.length; i++) {
    const [a, b] = [pts[i - 1], pts[i]]
    if ((x - a[from]) * (x - b[from]) <= 0 && a[from] !== b[from]) return a[1 - from] + ((b[1 - from] - a[1 - from]) * (x - a[from])) / (b[from] - a[from])
  }
  return NaN
}
/**
 * The inside of a bowl made `k` times as large, in millimetres: `floor` is its height at a distance from the middle,
 * below the widest (beyond it nothing rests); `wall` how far it reaches at a height, less above as the sides turn in.
 */
export function bowlInside(k: number) {
  const inside = BOWL_OUTLINE.slice(OUTSIDE.length).reverse().map(([r, y]) => [r * k, y * k] as [number, number])
  const widest = inside.reduce((a, b) => (b[0] > a[0] ? b : a))
  const at = inside.indexOf(widest)
  const lip = inside.at(-1)!
  return {
    widest: widest[0],
    lip: lip[1],
    floor: (r: number) => (r > widest[0] ? 1000 : between(inside.slice(0, at + 1), r, 0)),
    wall: (y: number) => (y <= widest[1] ? widest[0] : y >= lip[1] ? lip[0] : between(inside.slice(at), y, 1)),
  }
}

/** The lid, turned over on the table: a shallow dish standing on the top of its dome. */
export const LID_R = 52 * MM
export const lidOutside = (r: number) => 21 * (r / 51) ** 2
export const lidInside = (r: number) => 4 + 17 * (r / 48) ** 2
export function lidOutline(): [number, number][] {
  const out: [number, number][] = []
  for (let i = 0; i <= 12; i++) out.push([(51 * i) / 12, lidOutside((51 * i) / 12)])
  out.push([52, 22.5], [51, 23.5], [49, 23])
  for (let i = 12; i >= 0; i--) out.push([(48 * i) / 12, lidInside((48 * i) / 12)])
  return out
}

/**
 * Stones let fall one at a time into a turned dish, each coming to rest on what is under it: a height field in
 * millimetres, which a fallen stone raises by its upper face. Each stone tries a few places and settles in the lowest,
 * as stones run into the hollows, and leans with the surface it lies on. Nothing passes through anything.
 * The n-th stone depends only on those before it, so a lid gains stones without the earlier ones moving.
 */
export class Pile {
  private static CELL = 1
  private static HALF = 64
  private field: Float32Array
  private rnd: () => number
  readonly placed: Matrix4[] = []
  private readonly size: number
  constructor(
    floor: (r: number) => number,
    /** how far from the middle a stone's centre may fall */
    private reach: number,
    seed: number,
    private stone: { d: number; h: number },
    /** how far from the middle the dish reaches at a height, where its sides lean in over the stones */
    private wall: (y: number) => number = () => Infinity,
  ) {
    this.size = Pile.HALF * 2 + 1
    this.field = new Float32Array(this.size * this.size)
    for (let j = 0; j < this.size; j++)
      for (let i = 0; i < this.size; i++) this.field[j * this.size + i] = floor(Math.hypot(i - Pile.HALF, j - Pile.HALF) * Pile.CELL)
    this.rnd = randoms(seed)
    const r = stone.d / 2
    for (let v = -r; v <= r; v += Pile.CELL)
      for (let u = -r; u <= r; u += Pile.CELL) if (u * u + v * v <= r * r) this.under.push(u, v)
    for (let v = -r; v <= r; v += Pile.CELL)
      for (let u = -r; u <= r; u += Pile.CELL) {
        const rho = Math.hypot(u, v)
        if (rho <= r) this.rim.push(u, v, this.face(rho))
      }
  }
  /** the cells beneath a stone, by how far they lie from its axis, and with the height of its face there: found once, as a heap tries thousands of places */
  private under: number[] = []
  private rim: number[] = []
  /** the height of a stone's lower face above its lowest point, `rho` mm from its axis, and of its upper face below its top */
  private face(rho: number) {
    const { d, h } = this.stone
    const e = 2
    const ri = d / 2 - e
    const hi = h / 2 - e
    const R = (ri * ri + hi * hi) / (2 * hi) + e
    return rho >= d / 2 ? h / 2 : Math.min(h / 2, R - Math.sqrt(Math.max(0, R * R - rho * rho)))
  }
  /** Where a stone falling at (x, z) comes to rest: the height of its lowest point and its lean. */
  private rest(x: number, z: number) {
    const { size, field, under, rim } = this
    const at = (u: number, v: number) => field[Math.round(v + Pile.HALF) * size + Math.round(u + Pile.HALF)]
    // the lean of what lies under it: a plane through the surface beneath the whole stone, kept to what a stone lies at
    let su = 0
    let sv = 0
    let uu = 0
    let vv = 0
    let mean = 0
    for (let i = 0; i < under.length; i += 2) mean += at(x + under[i], z + under[i + 1])
    mean /= under.length / 2
    for (let i = 0; i < under.length; i += 2) {
      const u = under[i]
      const v = under[i + 1]
      const f = at(x + u, z + v) - mean
      su += f * u
      sv += f * v
      uu += u * u
      vv += v * v
    }
    const limit = 0.4
    const sx = Math.max(-limit, Math.min(limit, su / uu))
    const sz = Math.max(-limit, Math.min(limit, sv / vv))
    let y = -Infinity
    for (let i = 0; i < rim.length; i += 3) y = Math.max(y, at(x + rim[i], z + rim[i + 1]) - rim[i + 2] - sx * rim[i] - sz * rim[i + 1])
    return { y, sx, sz }
  }
  /** Lets the next stone fall: it lands at the lowest of a few places, then slides down into the hollow beside it. */
  drop(tries = 14) {
    const rnd = this.rnd
    // a stone settles where it lies lowest and flattest
    const r = this.stone.d / 2
    // a stone must not pass into a side that leans in: its rim, halfway up, keeps clear of it
    const cost = (p: { x: number; z: number; y: number; sx: number; sz: number }) =>
      Math.hypot(p.x, p.z) + r + 0.5 > this.wall(p.y + this.stone.h / 2) ? Infinity : p.y + 2 * Math.hypot(p.sx, p.sz)
    const reach2 = this.reach * this.reach
    let best: { x: number; z: number; y: number; sx: number; sz: number } | null = null
    for (let t = 0; t < tries; t++) {
      const rr = Math.sqrt(rnd()) * this.reach
      const a = rnd() * Math.PI * 2
      const x = Math.cos(a) * rr
      const z = Math.sin(a) * rr
      const p = { x, z, ...this.rest(x, z) }
      if (!best || cost(p) < cost(best)) best = p
    }
    for (const step of [3, 1.5, 0.75])
      for (let moved = true, n = 0; moved && n < 8; n++) {
        moved = false
        for (let k = 0; k < 8; k++) {
          const a = (k * Math.PI) / 4
          const x = best!.x + Math.cos(a) * step
          const z = best!.z + Math.sin(a) * step
          if (x * x + z * z > reach2) continue
          const p = { x, z, ...this.rest(x, z) }
          if (cost(p) < cost(best!) - 0.01) {
            best = p
            moved = true
          }
        }
      }
    const { x, z, y, sx, sz } = best!
    const { size, field } = this
    for (let v = -r; v <= r; v += Pile.CELL)
      for (let u = -r; u <= r; u += Pile.CELL) {
        const rho = Math.hypot(u, v)
        if (rho > r) continue
        const i = Math.round(v + z + Pile.HALF) * size + Math.round(u + x + Pile.HALF)
        field[i] = Math.max(field[i], y + this.stone.h - this.face(rho) + sx * u + sz * v)
      }
    const up = new Vector3(-sx, 1, -sz).normalize()
    const q = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), up).multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), rnd() * Math.PI * 2))
    // the stone's own origin is the middle of its lower face, which the lean carries with it
    this.placed.push(new Matrix4().compose(new Vector3(x * MM, y * MM, z * MM), q, new Vector3(1, 1, 1)))
  }
  /** the mean height of the top of the pile within `r` mm of the middle */
  top(r: number) {
    let sum = 0
    let n = 0
    for (let j = 0; j < this.size; j++)
      for (let i = 0; i < this.size; i++)
        if (Math.hypot(i - Pile.HALF, j - Pile.HALF) < r) {
          sum += this.field[j * this.size + i]
          n++
        }
    return sum / n
  }
}


/** the most stones a bowl is ever filled with: Black's for 19 lines */
export const BOWL_MOST = stonesInSet(19).b
/** stones taken that are laid in a lid; more than this would not fit */
export const TAKEN_SHOWN = 160
const mm = (c: 'b' | 'w') => ({ d: STONE[c].d / MM, h: STONE[c].h / MM })

/**
 * The stones in a bowl, in its own frame. A full bowl is let fall once, onto the bowl's own floor; a bowl with fewer
 * holds the first of them, so that stones are taken off the top and those beneath stay where they lie.
 */
const heaps = new Map<string, Matrix4[]>()
export function inBowl(c: 'b' | 'w', size: GoSize, n: number): Matrix4[] {
  // an empty bowl needs no heap, which takes a moment to let fall
  if (n <= 0) return []
  let all = heaps.get(c + size)
  if (!all) {
    const s = mm(c)
    const inside = bowlInside(bowlScale(size))
    const pile = new Pile(inside.floor, inside.widest - s.d / 2 - 0.5, c === 'b' ? 3 : 4, s, inside.wall)
    for (let i = stonesInSet(size)[c]; i > 0; i--) pile.drop()
    heaps.set(c + size, (all = pile.placed))
  }
  return all.slice(0, Math.max(0, Math.min(n, all.length)))
}

/** The stones taken, lying in an upturned lid, in its frame. Grown as more are taken; earlier ones stay where they lie. */
const lids = new Map<string, Pile>()
export function inLid(c: 'b' | 'w', size: GoSize, n: number): Matrix4[] {
  let pile = lids.get(c + size)
  if (!pile) {
    const k = lidScale(size)
    pile = new Pile((r) => (r < 48 * k ? lidInside(r / k) * k : 1000), 48 * k - 9, c === 'b' ? 11 : 12, mm(c))
    lids.set(c + size, pile)
  }
  while (pile.placed.length < n) pile.drop(8)
  return pile.placed.slice(0, n)
}
