/**
 * A go board and its stones.
 *
 * The board is a block of pale kaya with the lines drawn in black lacquer: 22 mm between the lines across
 * and 23.7 mm along, so that from the player's seat the squares look square. Smaller boards keep the spacing.
 * The stones are biconvex lenses, 22 mm across and 9 mm thick: matt slate, and shell with its fine growth lines.
 * Each lies a little off the point and turned its own way, as stones put down by hand do.
 */
import {
  CanvasTexture,
  Color,
  DataTexture,
  DoubleSide,
  Group,
  InstancedMesh,
  LatheGeometry,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  NearestFilter,
  Quaternion,
  type Ray,
  RepeatWrapping,
  RingGeometry,
  SRGBColorSpace,
  type Texture,
  Vector2,
  Vector3,
  SplineCurve,
} from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { MM } from './layout'
import { occlusionGLSL, occluders } from './occlusion'
import { starPoints, type GoSize } from '../go'

export const ACROSS = 22 * MM
export const ALONG = 23.7 * MM
/** wood beyond the outer lines: wide enough that a stone on the edge sits well inside the board */
const MARGIN = 25 * MM
/** a table board: two sun thick for 19 lines, thinner for the small boards, as they are made */
export const gobanHeight = (n: GoSize) => ({ 9: 36, 13: 45, 19: 60 })[n] * MM
/**
 * Stones a little narrower than the lines are apart across, so that neighbours in a row just clear each other.
 * White is made a shade smaller, because a white stone looks larger than a black one of the same size.
 */
const STONE = { b: { d: 21.2 * MM, h: 9.0 * MM }, w: { d: 20.9 * MM, h: 8.7 * MM } }

/** The woods a go board can be made of. Settings are built from this list. */
export const GO_WOODS = {
  kaya: { name: 'Kaya', colour: [240, 196, 116], contrast: 1.6, bands: '235, 190, 140', grain: '196, 118, 46', ink: 'rgba(18, 12, 8, 0.9)' },
  red: { name: 'Deep red', colour: [122, 42, 30], contrast: 2.0, bands: '190, 120, 110', grain: '80, 20, 14', ink: 'rgba(10, 4, 2, 0.94)' },
} satisfies Record<string, { name: string; colour: number[]; contrast: number; bands: string; grain: string; ink: string }>
export type GoWood = keyof typeof GO_WOODS
export const isGoWood = (s: string): s is GoWood => Object.hasOwn(GO_WOODS, s)

/** What the stones are made of: black and white. Settings are built from this list. */
export const GO_STONES = {
  shell: { name: 'Slate and shell', look: 0 },
  marble: { name: 'Black and white marble', look: 1 },
  ivory: { name: 'Ebony and ivory', look: 2 },
} satisfies Record<string, { name: string; look: number }>
export type GoStones = keyof typeof GO_STONES
export const isGoStones = (s: string): s is GoStones => Object.hasOwn(GO_STONES, s)

/** Each material's colour and finish, new: black first, then white. */
const FINISH: Record<GoStones, [Finish, Finish]> = {
  shell: [
    { colour: [0.018, 0.018, 0.02], roughness: 0.42, clearcoat: 0 },
    { colour: [0.97, 0.96, 0.92], roughness: 0.22, clearcoat: 0.35 },
  ],
  marble: [
    { colour: [0.03, 0.03, 0.033], roughness: 0.16, clearcoat: 0.7 },
    { colour: [0.9, 0.9, 0.885], roughness: 0.14, clearcoat: 0.7 },
  ],
  ivory: [
    { colour: [0.05, 0.034, 0.026], roughness: 0.3, clearcoat: 0.35 },
    { colour: [0.93, 0.85, 0.7], roughness: 0.3, clearcoat: 0.2 },
  ],
}
interface Finish {
  colour: number[]
  roughness: number
  clearcoat: number
}

/** Value noise and its sum over octaves, for the figure of stone, shell and ivory. */
const NOISE = /* glsl */ `
float hash3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise3(vec3 x) {
  vec3 i = floor(x), f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash3(i), hash3(i + vec3(1, 0, 0)), f.x), mix(hash3(i + vec3(0, 1, 0)), hash3(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(hash3(i + vec3(0, 0, 1)), hash3(i + vec3(1, 0, 1)), f.x), mix(hash3(i + vec3(0, 1, 1)), hash3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
float fbm(vec3 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * noise3(p); p *= 2.03; a *= 0.5; } return s; }
/** a scratch: a long thin line along dir, here and there */
float scratch(vec2 q, vec2 dir, float seed) {
  vec2 n = vec2(-dir.y, dir.x);
  float line = noise3(vec3(dot(q, dir) * 0.12, dot(q, n) * 2.2, seed));
  float some = smoothstep(0.55, 0.75, noise3(vec3(q * 0.35, seed + 7.0)));
  return (1.0 - smoothstep(0.0, 0.035, abs(line - 0.5))) * some;
}
`
/** The figure of each kind of stone, worked out in millimetres across the stone. */
const FIGURE = /* glsl */ `
vec3 q = vLocal * ${(1 / MM).toFixed(3)} + vSeed;
float stoneRough = 0.0;
if (stoneLook < 0.5) {
  if (stoneWhite > 0.5) {
    // the shell's growth lines run straight across each stone, with clouds of denser shell between
    float band = vLocal.x * 210.0 + sin(vLocal.z * 40.0) * 0.6 + fbm(q * 0.2) * 1.5;
    float rings = 0.5 + 0.5 * sin(band) * sin(band * 0.37 + 1.3);
    diffuseColor.rgb *= (1.0 - 0.05 * smoothstep(0.55, 1.0, rings)) * (0.97 + 0.03 * fbm(q * 0.15));
  } else {
    // slate is a fine even grain
    diffuseColor.rgb *= 0.8 + 0.4 * noise3(q * 4.0);
    stoneRough += 0.08 * (noise3(q * 1.5) - 0.5);
  }
} else if (stoneLook < 1.5) {
  // veins that wander through the block, a broad one and fine ones, and cloudy figure between them
  float warp = fbm(q * 0.16 + 3.0);
  float vein = 1.0 - smoothstep(0.0, 0.09, abs(sin(q.x * 0.21 + q.z * 0.13 + q.y * 0.3 + warp * 7.0)));
  float fine = 1.0 - smoothstep(0.0, 0.05, abs(sin(q.z * 0.5 - q.x * 0.17 + fbm(q * 0.3) * 9.0)));
  float cloud = fbm(q * 0.08);
  if (stoneWhite > 0.5) {
    diffuseColor.rgb *= 0.94 + 0.08 * cloud;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.42, 0.44), vein * 0.65 + fine * 0.3);
  } else {
    diffuseColor.rgb *= 0.7 + 0.6 * cloud;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.7, 0.69, 0.66), vein * 0.5 + fine * 0.22);
  }
} else {
  if (stoneWhite > 0.5) {
    // ivory: a fine grain along the tusk, and a creamier tone in places
    float grain = sin(q.x * 2.6 + fbm(q * 0.35) * 5.0);
    diffuseColor.rgb *= 1.0 - 0.07 * smoothstep(0.2, 1.0, grain);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9, 0.78, 0.58), 0.35 * smoothstep(0.4, 0.8, fbm(q * 0.12)));
  } else {
    // ebony: streaks of brown in the black
    float streak = smoothstep(0.55, 0.9, fbm(vec3(q.x * 0.8, q.y * 0.8, q.z * 0.07)));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.1, 0.06), streak * 0.8);
  }
}
if (stoneWear > 0.5) {
  // years of play: fine scratches, a dulled polish, and white stones gone towards yellow
  float marks = max(max(scratch(q.xz, vec2(0.8, 0.6), 1.0), scratch(q.xz, vec2(-0.3, 0.95), 2.0)), scratch(q.xz, vec2(0.99, -0.1), 3.0));
  float dull = fbm(q * 0.3);
  stoneRough += 0.12 + 0.15 * dull + 0.3 * marks;
  if (stoneWhite > 0.5) {
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.97, 0.9, 0.74), 0.35 + 0.4 * fbm(q * 0.1));
    diffuseColor.rgb *= 1.0 - 0.12 * marks;
  } else diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.2, 0.21), marks * 0.45);
}
`
const CAP = 361

/** how wide and deep a board of this many lines is */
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
}

/**
 * A go stone, standing on its lower face: two shallow spherical faces meeting in an edge rounded over 2 mm,
 * as a stone is ground. It is a sharp-edged lens 2 mm smaller all round, swollen by 2 mm, so the curve has no seam.
 */
function lens(d: number, h: number) {
  const e = 2 * MM
  const ri = d / 2 - e
  const hi = h / 2 - e
  const rs = (ri * ri + hi * hi) / (2 * hi)
  const top = Math.asin(ri / rs)
  const points: Vector2[] = []
  // the outline from the bottom up, so that the lathe faces outwards
  const face = (phi: number, up: number) => new Vector2((rs + e) * Math.sin(phi), h / 2 + up * ((hi - rs) + (rs + e) * Math.cos(phi)))
  for (let i = 0; i <= 24; i++) points.push(face(top * (i / 24) ** 0.7, -1))
  points.reverse()
  for (let i = 1; i < 16; i++) {
    const a = top + (Math.PI - 2 * top) * (i / 16)
    points.push(new Vector2(ri + e * Math.sin(a), h / 2 - e * Math.cos(a)))
  }
  for (let i = 24; i >= 0; i--) points.push(face(top * (i / 24) ** 0.7, 1))
  const g = new LatheGeometry(points, 64)
  g.computeVertexNormals()
  return g
}

/** Deterministic noise, so a board looks the same on every visit. */
const randoms = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647
  return seed / 2147483647
}

/** The board's wood: the maple veneer re-dyed, its figure deepened, and turned so the grain runs from player to player. */
function timber(maple: CanvasImageSource & { width: number; height: number }, w: number, h: number, wood: (typeof GO_WOODS)[GoWood]): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d', { willReadFrequently: true })!
  g.save()
  g.translate(w / 2, h / 2)
  g.rotate(Math.PI / 2)
  g.drawImage(maple, -h / 2, -w / 2, h, w)
  g.restore()
  const picture = g.getImageData(0, 0, w, h)
  const d = picture.data
  let mean = 0
  for (let i = 0; i < d.length; i += 4) mean += d[i] + d[i + 1] + d[i + 2]
  mean /= (d.length / 4) * 3
  const [R, G, B] = wood.colour
  for (let i = 0; i < d.length; i += 4) {
    const v = Math.max(0.5, 1 + wood.contrast * ((d[i] + d[i + 1] + d[i + 2]) / 3 / mean - 1))
    d[i] = R * v ** 0.8
    d[i + 1] = G * v
    d[i + 2] = B * v ** 1.25
  }
  g.putImageData(picture, 0, 0)
  // fine straight grain, the mark of a quarter-sawn board: a darker line of late wood every year or so,
  // closer together in some years than others, over broad bands of slightly deeper colour
  const rnd = randoms(19)
  g.globalCompositeOperation = 'multiply'
  for (let x = 0, band = 0; x < w; x += band) {
    band = 30 + rnd() * 120
    g.fillStyle = `rgba(${wood.bands}, ${rnd() * 0.35})`
    g.fillRect(x, 0, band, h)
  }
  for (let x = 0, year = 8; x < w; x += year) {
    if (rnd() < 0.08) year = 4 + rnd() * 12
    const wide = 0.8 + rnd() * 2.2
    g.fillStyle = `rgba(${wood.grain}, ${0.1 + rnd() * 0.16})`
    // a line drifts a little along its length, as grain does
    g.beginPath()
    const drift = (rnd() - 0.5) * 6
    g.moveTo(x, 0)
    g.lineTo(x + drift, h)
    g.lineTo(x + drift + wide, h)
    g.lineTo(x + wide, 0)
    g.fill()
  }
  g.globalCompositeOperation = 'source-over'
  return c
}

/** The top of the board: wood, lines and star points, drawn from above with Black's edge at the bottom. */
function face(wood: HTMLCanvasElement, n: GoSize, px: number, ink: string): HTMLCanvasElement {
  const { w, d } = gobanSize(n)
  const c = document.createElement('canvas')
  c.width = Math.round(w * px)
  c.height = Math.round(d * px)
  const g = c.getContext('2d')!
  g.drawImage(wood, 0, 0, c.width, c.height)
  const x = (i: number) => (MARGIN + i * ACROSS) * px
  const y = (j: number) => c.height - (MARGIN + j * ALONG) * px
  // lacquer lines about a millimetre wide, the outer ones a little heavier
  g.strokeStyle = ink
  g.lineCap = 'square'
  for (let i = 0; i < n; i++) {
    g.lineWidth = (i === 0 || i === n - 1 ? 1.3 : 0.75) * MM * px
    g.beginPath()
    g.moveTo(x(i), y(0))
    g.lineTo(x(i), y(n - 1))
    g.moveTo(x(0), y(i))
    g.lineTo(x(n - 1), y(i))
    g.stroke()
  }
  g.fillStyle = ink
  for (const [i, j] of starPoints(n)) {
    g.beginPath()
    g.arc(x(i), y(j), 2.1 * MM * px, 0, Math.PI * 2)
    g.fill()
  }
  return c
}

// ---- bowls -----------------------------------------------------------------
/**
 * A goke, the turned bowl the stones are kept in: 125 mm across at its widest, a flat foot, an opening of 90 mm,
 * and the inside following the outside 5 mm in. The outline runs from the middle of the foot, up the outside,
 * over the lip and down the inside, so that the lathe faces out on both.
 */
const BOWL_OUTLINE: [number, number][] = [
  [0, 0], [38, 0], [42, 1], [50, 4], [57, 11], [61.5, 22], [62.5, 32], [60.5, 43], [55, 53], [49, 59.5], [46.5, 61.5], [45, 62],
  [43, 61], [43.5, 58], [50, 51], [55.5, 42], [57.5, 32], [56.5, 22], [52, 13], [44, 8], [30, 6.5], [0, 6],
]
const BOWL_R = 62.5 * MM
const BOWL_H = 62 * MM
/** where the stones in a bowl come up to */
const BOWL_FULL = 50 * MM
/** The lid, turned over on the table: a shallow dish standing on the top of its dome. */
const LID_R = 52 * MM
const lidOutside = (r: number) => 21 * (r / 51) ** 2
const lidInside = (r: number) => 4 + 17 * (r / 48) ** 2
function lidOutline(): [number, number][] {
  const out: [number, number][] = []
  for (let i = 0; i <= 12; i++) out.push([(51 * i) / 12, lidOutside((51 * i) / 12)])
  out.push([52, 22.5], [51, 23.5], [49, 23])
  for (let i = 12; i >= 0; i--) out.push([(48 * i) / 12, lidInside((48 * i) / 12)])
  return out
}
/** A turned shape from an outline in millimetres, smoothed through its points. */
function turned(outline: [number, number][], sharp = false): LatheGeometry {
  const points = outline.map(([r, y]) => new Vector2(r * MM, y * MM))
  const smooth = sharp ? points : new SplineCurve(points).getPoints(outline.length * 6)
  const g = new LatheGeometry(
    smooth.map((p) => new Vector2(Math.max(0, p.x), p.y)),
    72,
  )
  g.computeVertexNormals()
  return g
}
/**
 * Stones let fall one at a time into a turned dish, each coming to rest on what is under it: a height field in
 * millimetres, which a fallen stone raises by its upper face. Each stone tries a few places and settles in the lowest,
 * as stones run into the hollows, and leans with the surface it lies on. Nothing passes through anything.
 * The n-th stone depends only on those before it, so a lid gains stones without the earlier ones moving.
 */
class Pile {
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
  ) {
    this.size = Pile.HALF * 2 + 1
    this.field = new Float32Array(this.size * this.size)
    for (let j = 0; j < this.size; j++)
      for (let i = 0; i < this.size; i++) this.field[j * this.size + i] = floor(Math.hypot(i - Pile.HALF, j - Pile.HALF) * Pile.CELL)
    this.rnd = randoms(seed)
  }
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
    const r = this.stone.d / 2
    const { size, field } = this
    const at = (u: number, v: number) => field[Math.round(v + Pile.HALF) * size + Math.round(u + Pile.HALF)]
    // the lean of what lies under it: a plane through the surface beneath the whole stone, kept to what a stone lies at
    let su = 0
    let sv = 0
    let uu = 0
    let vv = 0
    let mean = 0
    let n = 0
    for (let v = -r; v <= r; v += Pile.CELL)
      for (let u = -r; u <= r; u += Pile.CELL)
        if (u * u + v * v <= r * r) {
          mean += at(x + u, z + v)
          n++
        }
    mean /= n
    for (let v = -r; v <= r; v += Pile.CELL)
      for (let u = -r; u <= r; u += Pile.CELL)
        if (u * u + v * v <= r * r) {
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
    for (let v = -r; v <= r; v += Pile.CELL)
      for (let u = -r; u <= r; u += Pile.CELL) {
        const rho = Math.hypot(u, v)
        if (rho > r) continue
        y = Math.max(y, at(x + u, z + v) - this.face(rho) - sx * u - sz * v)
      }
    return { y, sx, sz }
  }
  /** Lets the next stone fall: it lands at the lowest of a few places, then slides down into the hollow beside it. */
  drop(tries = 14) {
    const rnd = this.rnd
    // a stone settles where it lies lowest and flattest
    const cost = (p: { y: number; sx: number; sz: number }) => p.y + 2 * Math.hypot(p.sx, p.sz)
    const reach2 = this.reach * this.reach
    let best: { x: number; z: number; y: number; sx: number; sz: number } | null = null
    for (let t = 0; t < tries; t++) {
      const rr = Math.sqrt(rnd()) * this.reach
      const a = rnd() * Math.PI * 2
      const x = Math.cos(a) * rr
      const z = Math.sin(a) * rr
      const p = this.rest(x, z)
      if (!best || cost(p) < cost(best)) best = { x, z, ...p }
    }
    for (const step of [3, 1.5, 0.75])
      for (let moved = true, n = 0; moved && n < 8; n++) {
        moved = false
        for (let k = 0; k < 8; k++) {
          const a = (k * Math.PI) / 4
          const x = best!.x + Math.cos(a) * step
          const z = best!.z + Math.sin(a) * step
          if (x * x + z * z > reach2) continue
          const p = this.rest(x, z)
          if (cost(p) < cost(best!) - 0.01) {
            best = { x, z, ...p }
            moved = true
          }
        }
      }
    const { x, z, y, sx, sz } = best!
    const r = this.stone.d / 2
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

/** stones in a bowl: enough layers that no wood shows between them */
const IN_BOWL = 70
/** stones taken that are laid in a lid; more than this would not fit */
const TAKEN_SHOWN = 160
/** The stones heaped in a bowl, in its own frame, their top at about BOWL_FULL. */
const heaps = new Map<string, { stones: Matrix4[]; bed: number }>()
function heap(c: 'b' | 'w') {
  const kept = heaps.get(c)
  if (kept) return kept
  // they fall onto a low mound of stone colour, which hides beneath them, so the heap rises to the middle as a real one does
  const pile = new Pile((r) => (r < 50 ? mound(r) : 1000), 50 - 7, c === 'b' ? 3 : 4, { d: STONE[c].d / MM, h: STONE[c].h / MM })
  for (let i = 0; i < IN_BOWL; i++) pile.drop()
  const bed = BOWL_FULL - pile.top(40) * MM
  const lift = new Matrix4().makeTranslation(0, bed, 0)
  const out = { stones: pile.placed.map((m) => new Matrix4().multiplyMatrices(lift, m)), bed }
  heaps.set(c, out)
  return out
}
/** the mound the heap lies on, in millimetres, so that a chink between stones shows stone colour, not wood */
const BED_R = 50
const mound = (r: number) => 10 * (1 - (Math.min(r, BED_R) / BED_R) ** 2)
/** The stones taken, lying in an upturned lid, in its frame. Grown as more are taken; earlier ones stay where they lie. */
const lids = new Map<string, Pile>()
function inLid(c: 'b' | 'w', n: number): Matrix4[] {
  let pile = lids.get(c)
  if (!pile) {
    pile = new Pile((r) => (r < 48 ? lidInside(r) : 1000), 48 - 9, c === 'b' ? 11 : 12, { d: STONE[c].d / MM, h: STONE[c].h / MM })
    lids.set(c, pile)
  }
  while (pile.placed.length < n) pile.drop(8)
  return pile.placed.slice(0, n)
}

interface Placed {
  colour: 1 | 2
  /** offset from the point, and turn */
  dx: number
  dz: number
  yaw: number
  /** height above the board, for a stone being set down or taken up */
  lift: number
  /** 1 standing, 0 gone */
  scale: number
}
interface Motion {
  point: number
  start: number
  length: number
  kind: 'down' | 'up'
}

export class Goban {
  readonly group = new Group()
  size: GoSize = 19
  private block: Mesh
  private top: MeshPhysicalMaterial
  private sides: MeshPhysicalMaterial
  private wood: HTMLCanvasElement
  private stones: Record<'b' | 'w' | 'bd' | 'wd', InstancedMesh>
  private ghost: Mesh
  private ring: Mesh
  /** per point: R black stone, G white stone, B what it counts for (64 Black, 192 White) */
  private points = new Uint8Array(CAP * 4)
  private pointsTexture = new DataTexture(this.points, 19, 19)
  /** the shader's hold on the points, which a new size replaces */
  private stoneMap = { value: this.pointsTexture }
  private woodName: GoWood = 'kaya'
  private sideMap: CanvasTexture
  /** shared by the stones' shaders: which kind of stone, and whether worn */
  private look = { value: 0 }
  private wear = { value: 0 }
  private materials: { b: MeshPhysicalMaterial[]; w: MeshPhysicalMaterial[] } = { b: [], w: [] }
  private lines = { value: new Vector2(19, 19) }
  private spacing = { value: new Vector2(ACROSS, ALONG) }
  private placed = new Map<number, Placed>()
  private motions: Motion[] = []
  private dead = new Set<number>()
  private last = -1
  private dirty = true
  /** a stone has just come down */
  onland: () => void = () => {}
  /** each player's bowl and lid: Black's bowl holds black stones, and Black's lid the white stones Black has taken */
  private bowls: Record<'b' | 'w', { bowl: Mesh; lid: Mesh }>
  /** the stones in the bowls and lids, black and white */
  private loose: Record<'b' | 'w', InstancedMesh>
  /** the stone-coloured bed under each heap */
  private beds: Record<'b' | 'w', Mesh>
  /** stones each side has taken, shown in their lid */
  private taken = { b: 0, w: 0 }
  /** the bowls stand before and behind the board on an upright screen, beside it otherwise */
  private tall = false

  constructor(private maple: Texture, private px: number, anisotropy: number) {
    this.wood = timber(maple.image as HTMLCanvasElement, 2048, 2048, GO_WOODS.kaya)
    const side = (this.sideMap = new CanvasTexture(this.wood))
    side.colorSpace = SRGBColorSpace
    side.wrapS = side.wrapT = RepeatWrapping
    side.anisotropy = anisotropy
    this.sides = new MeshPhysicalMaterial({ map: side, roughness: 0.55, sheen: 0.3, sheenRoughness: 0.6, color: new Color(0.92, 0.88, 0.84) })
    this.top = new MeshPhysicalMaterial({ roughness: 0.38, specularIntensity: 0.55 })
    this.pointsTexture.magFilter = this.pointsTexture.minFilter = NearestFilter
    this.top.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { stoneMap: this.stoneMap, lines: this.lines, spacing: this.spacing, occluderList: occluders.list, occluderCount: occluders.count })
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vPlace;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPlace = (modelMatrix * vec4(position, 1.0)).xyz;')
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vPlace;\nuniform sampler2D stoneMap;\nuniform vec2 lines, spacing;\n' + occlusionGLSL)
        .replace(
          '#include <map_fragment>',
          /* glsl */ `#include <map_fragment>
          // the point nearest this pixel, counted from Black's left
          vec2 grid = vec2(vPlace.x, -vPlace.z) / spacing + (lines - 1.0) * 0.5;
          vec2 near = floor(grid + 0.5);
          float shade = 1.0;
          float fw = fwidth(grid.x) * 0.7;
          for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) {
            vec2 q = near + vec2(i, j);
            if (any(lessThan(q, vec2(0.0))) || any(greaterThan(q, lines - 1.0))) continue;
            vec4 m = texelFetch(stoneMap, ivec2(q), 0);
            vec2 off = (grid - q) * spacing;
            float d = length(off) / ${(11 * MM).toFixed(5)};
            // a stone darkens the wood where its rounded underside nearly meets it
            if (m.r + m.g > 0.5) shade *= mix(0.42, 1.0, smoothstep(0.55, 1.3, d));
            // what each point counts for: a small square of the owner's colour
            if (m.b > 0.1 && i == 0 && j == 0) {
              vec2 a = abs(grid - q);
              float inSquare = 1.0 - smoothstep(0.2 - fw, 0.2 + fw, max(a.x, a.y));
              vec3 ink = m.b < 0.5 ? vec3(0.03) : vec3(0.93, 0.92, 0.88);
              diffuseColor.rgb = mix(diffuseColor.rgb, ink, inSquare * 0.92);
            }
          }
          float stoneShade = shade;`,
        )
        .replace(
          '#include <aomap_fragment>',
          /* glsl */ `
          float sky = skyVisible(vPlace.xz, 1.0) * stoneShade;
          reflectedLight.indirectDiffuse *= sky;
          reflectedLight.indirectSpecular *= mix(1.0, sky, 0.7);`,
        )
    }
    this.block = new Mesh(undefined, [this.sides, this.sides, this.top, this.sides, this.sides, this.sides])
    this.block.castShadow = this.block.receiveShadow = true
    this.group.add(this.block)

    const stone = (white: boolean, faint: boolean) => {
      const m = new MeshPhysicalMaterial({ sheen: white ? 0.4 : 0, sheenColor: new Color(1, 0.98, 0.94), clearcoatRoughness: 0.2 })
      const isWhite = { value: white ? 1 : 0 }
      m.onBeforeCompile = (s) => {
        Object.assign(s.uniforms, { stoneLook: this.look, stoneWear: this.wear, stoneWhite: isWhite })
        s.vertexShader = s.vertexShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vLocal, vSeed;')
          // each stone is its own piece of shell or marble: where it lies picks the part of the block it was cut from
          .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLocal = position;\nvSeed = vec3(instanceMatrix[3].x, 0.0, instanceMatrix[3].z) * 400.0;')
        s.fragmentShader = s.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vLocal, vSeed;\nuniform float stoneLook, stoneWear, stoneWhite;\n' + NOISE)
          .replace('#include <map_fragment>', '#include <map_fragment>\n' + FIGURE)
          .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + stoneRough, 0.04, 1.0);')
      }
      if (faint) {
        // a stone marked dead shows faintly, so the point beneath it can be seen
        m.transparent = true
        m.opacity = 0.45
        m.depthWrite = false
      }
      this.materials[white ? 'w' : 'b'].push(m)
      return m
    }
    const mesh = (c: 'b' | 'w', m: MeshPhysicalMaterial, shadow: boolean) => {
      const i = new InstancedMesh(lens(STONE[c].d, STONE[c].h), m, CAP)
      i.count = 0
      i.castShadow = shadow
      i.receiveShadow = true
      i.frustumCulled = false
      this.group.add(i)
      return i
    }
    this.stones = { b: mesh('b', stone(false, false), true), w: mesh('w', stone(true, false), true), bd: mesh('b', stone(false, true), false), wd: mesh('w', stone(true, true), false) }
    this.setStones('shell', false)

    const bowlWood = new CanvasTexture(timber(maple.image as HTMLCanvasElement, 1024, 1024, { name: 'Chestnut', colour: [126, 74, 40], contrast: 1.8, bands: '200, 150, 120', grain: '90, 45, 20', ink: '' }))
    bowlWood.colorSpace = SRGBColorSpace
    bowlWood.wrapS = bowlWood.wrapT = RepeatWrapping
    bowlWood.repeat.set(3, 1)
    const lacquered = new MeshPhysicalMaterial({ map: bowlWood, roughness: 0.42, clearcoat: 0.45, clearcoatRoughness: 0.3, side: DoubleSide })
    const bowlShape = turned(BOWL_OUTLINE)
    const lidShape = turned(lidOutline(), true)
    const part = (g: LatheGeometry) => {
      const m = new Mesh(g, lacquered)
      m.castShadow = m.receiveShadow = true
      this.group.add(m)
      return m
    }
    this.bowls = { b: { bowl: part(bowlShape), lid: part(lidShape) }, w: { bowl: part(bowlShape), lid: part(lidShape) } }
    const loose = (c: 'b' | 'w') => {
      const i = new InstancedMesh(lens(STONE[c].d, STONE[c].h), this.stones[c].material, IN_BOWL + TAKEN_SHOWN)
      i.castShadow = i.receiveShadow = true
      i.frustumCulled = false
      i.count = 0
      this.group.add(i)
      return i
    }
    this.loose = { b: loose('b'), w: loose('w') }
    const bed = (colour: number) => {
      const outline: [number, number][] = []
      for (let i = 0; i <= 10; i++) outline.push([(BED_R * i) / 10, mound((BED_R * i) / 10)])
      outline.push([BED_R, -8])
      const disc = new Mesh(turned(outline.reverse(), true), new MeshPhysicalMaterial({ color: colour, roughness: 0.6 }))
      disc.receiveShadow = true
      this.group.add(disc)
      return disc
    }
    this.beds = { b: bed(0x141414), w: bed(0xcfcabd) }

    this.ghost = new Mesh(lens(STONE.b.d, STONE.b.h), new MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.4, depthWrite: false }))
    this.ghost.visible = false
    this.group.add(this.ghost)
    this.ring = new Mesh(new RingGeometry(3.2 * MM, 4.4 * MM, 40), new MeshBasicMaterial({ color: 0xffffff, side: DoubleSide }))
    this.ring.rotation.x = -Math.PI / 2
    this.ring.visible = false
    this.group.add(this.ring)
    this.setSize(19)
  }

  /** Where the bowls and lids stand for this board: beside it, or on an upright screen before and behind it. */
  placeBowls(tall: boolean) {
    this.tall = tall
    const { x: hx, z: hz, h } = this.half
    for (const c of ['b', 'w'] as const) {
      // each player's bowl is at their right hand; Black sits at +z
      const s = c === 'b' ? 1 : -1
      const { bowl, lid } = this.bowls[c]
      if (tall) {
        bowl.position.set(s * hx * 0.45, -h, s * (hz + 0.3 + BOWL_R))
        lid.position.set(s * (hx * 0.45 - BOWL_R - LID_R - 0.3), -h, s * (hz + 0.3 + LID_R))
      } else {
        bowl.position.set(s * (hx + 0.3 + BOWL_R), -h, s * hz * 0.4)
        lid.position.set(s * (hx + 0.3 + LID_R), -h, s * (hz * 0.4 - BOWL_R - LID_R - 0.35))
      }
      bowl.rotation.y = lid.rotation.y = c === 'b' ? 0 : 2
    }
    this.fill()
  }
  /** The corners of what stands beside the board, for the camera to keep in the picture. */
  bowlCorners(): Vector3[] {
    const out: Vector3[] = []
    for (const c of ['b', 'w'] as const)
      for (const m of [this.bowls[c].bowl, this.bowls[c].lid]) {
        const r = m === this.bowls[c].bowl ? BOWL_R : LID_R
        for (const [dx, dz] of [[r, r], [-r, -r], [r, -r], [-r, r]]) out.push(new Vector3(m.position.x + dx, m.position.y + (m === this.bowls[c].bowl ? BOWL_H : 0), m.position.z + dz))
      }
    return out
  }
  /** The bowls' and lids' shade on the table. Written every frame: the chessmen share the list and may have cleared it. */
  shade() {
    let n = 0
    for (const c of ['b', 'w'] as const) {
      const { bowl, lid } = this.bowls[c]
      occluders.list.value[n++].set(bowl.position.x, bowl.position.z, -BOWL_R * 0.9, BOWL_H)
      occluders.list.value[n++].set(lid.position.x, lid.position.z, -LID_R * 0.85, 23 * MM)
    }
    occluders.count.value = n
  }
  /** Lays the stones in the bowls, and those taken in the lids. */
  private fill() {
    const m = new Matrix4()
    for (const c of ['b', 'w'] as const) {
      const mesh = this.loose[c]
      const bowl = this.bowls[c].bowl
      let k = 0
      bowl.updateMatrix()
      const { stones, bed } = heap(c)
      for (const s of stones) mesh.setMatrixAt(k++, m.multiplyMatrices(bowl.matrix, s))
      const disc = this.beds[c]
      disc.position.copy(bowl.position).y += bed

      // the stones of this colour that the other side has taken lie in the other side's lid
      const other = c === 'b' ? 'w' : 'b'
      const lid = this.bowls[other].lid
      lid.updateMatrix()
      for (const s of inLid(c, Math.min(TAKEN_SHOWN, this.taken[other]))) mesh.setMatrixAt(k++, m.multiplyMatrices(lid.matrix, s))
      mesh.count = k
      mesh.instanceMatrix.needsUpdate = true
    }
  }

  /** Makes the board of another wood; the stones stay. */
  setWood(name: GoWood) {
    if (name === this.woodName) return
    this.woodName = name
    this.wood = timber(this.maple.image as HTMLCanvasElement, 2048, 2048, GO_WOODS[name])
    this.sideMap.image = this.wood
    this.sideMap.needsUpdate = true
    this.paint()
  }
  /** Gives the stones another material, new or worn. */
  setStones(name: GoStones, worn: boolean) {
    this.look.value = GO_STONES[name].look
    this.wear.value = worn ? 1 : 0
    FINISH[name].forEach((f, i) => {
      for (const m of this.materials[i ? 'w' : 'b']) {
        m.color.setRGB(f.colour[0], f.colour[1], f.colour[2])
        m.roughness = f.roughness
        // three compiles a shader with a clearcoat only for a material that has one
        if (!!m.clearcoat !== !!f.clearcoat) m.needsUpdate = true
        m.clearcoat = f.clearcoat
      }
    })
  }
  /** Draws the top again: the lines on the wood. */
  private paint() {
    const { w, d } = gobanSize(this.size)
    this.top.map?.dispose()
    // no larger than any screen can take as one picture
    const picture = new CanvasTexture(face(this.wood, this.size, Math.min(this.px, 4096 / Math.max(w, d)), GO_WOODS[this.woodName].ink))
    picture.colorSpace = SRGBColorSpace
    picture.anisotropy = 16
    picture.flipY = false
    this.top.map = picture
    this.top.needsUpdate = true
  }

  /** Makes a new board of `n` lines; the stones on it go. */
  setSize(n: GoSize) {
    if (this.block.geometry.attributes.position && n === this.size) return
    this.size = n
    const { w, d } = gobanSize(n)
    this.block.geometry.dispose()
    const h = gobanHeight(n)
    const box = new RoundedBoxGeometry(w, h, d, 4, 2.5 * MM)
    // the sides show the wood at its own scale, not the picture of the top stretched down them
    const p = box.attributes.position
    const nrm = box.attributes.normal
    const uv = box.attributes.uv
    for (let i = 0; i < p.count; i++) {
      const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)]
      if (nrm.getY(i) > 0.7) uv.setXY(i, x / w + 0.5, z / d + 0.5)
      else if (Math.abs(nrm.getX(i)) > 0.5) uv.setXY(i, (z + d / 2) / 6, (y + h) / 6)
      else uv.setXY(i, (x + w / 2) / 6, (y + h) / 6)
    }
    this.block.geometry = box
    this.block.position.y = -h / 2
    this.paint()
    this.lines.value.set(n, n)
    this.points.fill(0)
    this.pointsTexture.dispose()
    this.pointsTexture = new DataTexture(this.points, n, n)
    this.pointsTexture.magFilter = this.pointsTexture.minFilter = NearestFilter
    this.pointsTexture.needsUpdate = true
    this.stoneMap.value = this.pointsTexture
    this.placed.clear()
    this.motions = []
    this.dirty = true
    if (this.bowls) this.placeBowls(this.tall)
  }

  /** the board's footprint, half its width and depth, and its height */
  get half(): { x: number; z: number; h: number } {
    const { w, d } = gobanSize(this.size)
    return { x: w / 2, z: d / 2, h: gobanHeight(this.size) }
  }

  /** Where a point is on the table. */
  centre(p: number): [number, number] {
    const n = this.size
    const i = p % n
    const j = Math.floor(p / n)
    return [(i - (n - 1) / 2) * ACROSS, ((n - 1) / 2 - j) * ALONG]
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

  /** Shows a stone that would go here, or none. */
  hover(p: number | null, colour: 'b' | 'w') {
    const show = p !== null
    const moved = show !== this.ghost.visible || (show && this.ghostAt !== p) || this.ghostColour !== colour
    if (!moved) return false
    this.ghost.visible = show
    this.ghostAt = p
    this.ghostColour = colour
    if (show) {
      const [x, z] = this.centre(p)
      this.ghost.position.set(x, 0, z)
      ;(this.ghost.material as MeshBasicMaterial).color.set(colour === 'b' ? 0x000000 : 0xffffff)
      ;(this.ghost.material as MeshBasicMaterial).opacity = colour === 'b' ? 0.45 : 0.6
    }
    return true
  }
  private ghostAt: number | null = null
  private ghostColour: 'b' | 'w' = 'b'

  /**
   * Shows a position. Stones that come are set down, those that go are taken up, unless `animate` is false.
   * `lastMark` puts a ring on the stone just played.
   */
  show(view: GoView, now: number, animate: boolean, lastMark: boolean) {
    if (view.size !== this.size) this.setSize(view.size)
    const n = this.size
    const rnd = Math.random
    for (let p = 0; p < n * n; p++) {
      const c = view.board[p] as 0 | 1 | 2
      const was = this.placed.get(p)
      if (c && (!was || was.colour !== c || was.scale < 1)) {
        // a stone lands a little off the point and turned its own way
        const s: Placed = { colour: c as 1 | 2, dx: (rnd() - 0.5) * 1.2 * MM, dz: (rnd() - 0.5) * 1.2 * MM, yaw: rnd() * Math.PI * 2, lift: 0, scale: 1 }
        this.placed.set(p, s)
        this.motions = this.motions.filter((m) => m.point !== p)
        if (animate && p === view.last) {
          s.lift = 0.3
          this.motions.push({ point: p, start: now, length: 170, kind: 'down' })
        }
      } else if (!c && was && !this.motions.some((m) => m.point === p && m.kind === 'up')) {
        if (animate) this.motions.push({ point: p, start: now + 120, length: 300, kind: 'up' })
        else this.placed.delete(p)
      }
    }
    this.dead = view.dead
    this.last = lastMark ? view.last : -1
    if (view.taken.b !== this.taken.b || view.taken.w !== this.taken.w) {
      this.taken = { ...view.taken }
      this.fill()
    }
    for (let p = 0; p < n * n; p++) {
      const c = view.board[p]
      this.points[p * 4] = c === 1 && !view.dead.has(p) ? 255 : 0
      this.points[p * 4 + 1] = c === 2 && !view.dead.has(p) ? 255 : 0
      const o = view.owner?.[p] ?? 0
      // a living stone needs no mark; empty points and dead stones show whom they count for
      this.points[p * 4 + 2] = view.owner && (!c || view.dead.has(p)) ? (o === 1 ? 64 : o === 2 ? 192 : 0) : 0
    }
    this.pointsTexture.needsUpdate = true
    this.dirty = true
  }

  /** Advances the stones' motion; true while anything moves or changed. */
  update(now: number): boolean {
    const active = this.dirty || this.motions.length > 0
    for (const m of [...this.motions]) {
      const s = this.placed.get(m.point)
      const t = Math.min(1, Math.max(0, (now - m.start) / m.length))
      if (!s) {
        this.motions.splice(this.motions.indexOf(m), 1)
        continue
      }
      if (m.kind === 'down') s.lift = 0.3 * (1 - t * t)
      else {
        s.lift = 0.25 * t
        s.scale = 1 - t
      }
      if (t === 1) {
        this.motions.splice(this.motions.indexOf(m), 1)
        if (m.kind === 'down') this.onland()
        else this.placed.delete(m.point)
      }
    }
    if (!active) return false
    this.dirty = false
    const counts = { b: 0, w: 0, bd: 0, wd: 0 }
    const m = new Matrix4()
    const q = new Quaternion()
    const up = new Vector3(0, 1, 0)
    for (const [p, s] of this.placed) {
      const key = ((s.colour === 1 ? 'b' : 'w') + (this.dead.has(p) && s.scale === 1 ? 'd' : '')) as keyof typeof counts
      const [x, z] = this.centre(p)
      q.setFromAxisAngle(up, s.yaw)
      m.compose(new Vector3(x + s.dx, s.lift, z + s.dz), q, new Vector3(s.scale, s.scale, s.scale))
      this.stones[key].setMatrixAt(counts[key]++, m)
    }
    for (const k of Object.keys(counts) as (keyof typeof counts)[]) {
      this.stones[k].count = counts[k]
      this.stones[k].instanceMatrix.needsUpdate = true
    }
    const ring = this.last >= 0 ? this.placed.get(this.last) : undefined
    this.ring.visible = !!ring && !this.dead.has(this.last)
    if (ring) {
      const [x, z] = this.centre(this.last)
      const h = STONE[ring.colour === 1 ? 'b' : 'w'].h
      this.ring.position.set(x + ring.dx, h + ring.lift + 0.002, z + ring.dz)
      ;(this.ring.material as MeshBasicMaterial).color.set(ring.colour === 1 ? 0xd8d4cc : 0x202020)
    }
    return true
  }
}
