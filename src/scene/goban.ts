/**
 * A go board and its stones.
 *
 * The board is a block of pale kaya with the lines drawn in black lacquer: 22 mm between the lines across
 * and 23.7 mm along, so that from the player's seat the squares look square. Smaller boards keep the spacing.
 * The stones are biconvex lenses, 22 mm across and 9 mm thick: matt slate, and shell with its fine growth lines.
 * Each lies a little off the point and turned its own way, as stones put down by hand do.
 */
import {
  type Camera,
  CanvasTexture,
  Color,
  DataTexture,
  DoubleSide,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  LatheGeometry,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  NearestFilter,
  PlaneGeometry,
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
import { LETTERS, starPoints, type GoSize } from '../go'
import { dye, GO_WOODS, slab, type GoWood } from './slab'
import { BOWL_H, BOWL_MOST, BOWL_OUTLINE, BOWL_R, bowlScale, inBowl, inLid, LID_R, lidOutline, lidScale, STONE, stonesInSet, TAKEN_SHOWN } from './pile'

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
const BUILD: Record<GoStand, Record<GoSize, { block: number; feet: number }>> = {
  table: { 9: { block: 36, feet: 0 }, 13: { block: 45, feet: 0 }, 19: { block: 60, feet: 0 } },
  floor: { 9: { block: 70, feet: 68 }, 13: { block: 90, feet: 84 }, 19: { block: 115, feet: 105 } },
}

export { GO_WOODS, isGoWood, type GoWood } from './slab'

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
    { colour: [0.024, 0.025, 0.028], roughness: 0.52, clearcoat: 0 },
    { colour: [0.97, 0.955, 0.915], roughness: 0.24, clearcoat: 0.35 },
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
/** the colours alone, black then white, for the flat board (`flat.ts`) */
export const STONE_COLOURS = Object.fromEntries(Object.entries(FINISH).map(([k, f]) => [k, f.map((x) => x.colour)])) as Record<GoStones, number[][]>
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
vec3 l = vLocal * ${(1 / MM).toFixed(3)};
// each stone was cut from its own place in the block, and no two are quite alike
float ringed = step(1.5, vSeed);
vec3 own = fract((vSeed - 2.0 * ringed) * vec3(1.0, 57.31, 917.7));
vec3 q = l + own * vec3(400.0, 90.0, 400.0);
float stoneRough = 0.0;
if (stoneLook < 0.5) {
  if (stoneWhite > 0.5) {
    // the shell's growth lines run nearly straight across each stone, fine in some and broad in others.
    // Where they are finer than a pixel their average takes over, so that they never shimmer
    float period = mix(1.0, 2.7, own.x * own.x);
    float bow = (own.y - 0.5) * 0.024;
    float u = (l.x + bow * l.z * l.z + 0.9 * noise3(vec3(l.xz * 0.11, own.z * 60.0))) / period;
    float seen = 1.0 - smoothstep(0.3, 0.75, fwidth(u));
    float wave = 0.5 + 0.5 * sin(6.2832 * u);
    float line = mix(0.3, smoothstep(0.45, 0.98, wave), seen) * (0.7 + 0.3 * sin(u * 1.7 + own.y * 6.0));
    diffuseColor.rgb *= 1.0 - vec3(0.12, 0.14, 0.18) * line * mix(0.45, 1.15, own.z);
    // clouds of denser shell, and stones a little warmer or cooler than their neighbours
    diffuseColor.rgb *= 0.965 + 0.05 * fbm(q * 0.15);
    diffuseColor.rgb *= mix(vec3(1.0, 0.975, 0.93), vec3(0.985, 0.995, 1.0), own.y);
  } else {
    // slate is a fine even grain, some stones a shade greyer
    diffuseColor.rgb *= (0.8 + 0.4 * noise3(q * 4.0)) * mix(0.8, 1.45, own.x);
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
float ringAt = length(l.xz), ringEdge = fwidth(ringAt);
// a stone in atari wears a red ring, painted on so that it follows the stone
ringed *= smoothstep(5.3 - ringEdge, 5.3 + ringEdge, ringAt) * (1.0 - smoothstep(7.9 - ringEdge, 7.9 + ringEdge, ringAt)) * step(${((STONE.w.h / MM) / 2).toFixed(2)}, l.y);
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
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.66, 0.02, 0.008), ringed);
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
  /** help for beginners: stones to ring because they can be taken next, and points a ko closes */
  atari?: ReadonlySet<number>
  closed?: readonly number[]
  /** the liberties of a group that was pressed */
  liberties?: readonly number[]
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

/** Room beside a stone's shape for which stone each copy is. */
function seeded(g: LatheGeometry, most: number) {
  g.setAttribute('seed', new InstancedBufferAttribute(new Float32Array(most), 1))
  return g
}

/** Deterministic noise, so a board looks the same on every visit. */
const randoms = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647
  return seed / 2147483647
}

/**
 * The top of the board: wood, lines and star points, drawn from above with Black's edge at the bottom, and with
 * `labels` the letters and numbers of the points in the margin, each pair of sides turned to the player who sits there.
 */
function face(wood: HTMLCanvasElement, n: GoSize, px: number, ink: string, labels: boolean): HTMLCanvasElement {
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
  if (labels) {
    // in the outer part of the margin, clear of a stone on the edge, which reaches 11 mm beyond the line
    const edge = 8 * MM * px
    g.font = `600 ${(7.6 * MM * px).toFixed(1)}px Georgia, 'Times New Roman', serif`
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.globalAlpha = 0.92
    const label = (text: string, cx: number, cy: number, turned: boolean) => {
      g.save()
      g.translate(cx, cy)
      if (turned) g.rotate(Math.PI)
      g.fillText(text, 0, 0)
      g.restore()
    }
    for (let i = 0; i < n; i++) {
      // Black reads the near side and the left, White the far side and the right
      label(LETTERS[i], x(i), c.height - edge, false)
      label(LETTERS[i], x(i), edge, true)
      label(String(i + 1), edge, y(i), false)
      label(String(i + 1), c.width - edge, y(i), true)
    }
    g.globalAlpha = 1
  }
  return c
}

/** cells across the picture of the move numbers; the numbers 1 to 1023 each have one */
const ATLAS = 32
/** The move numbers, white on clear, one to a cell; each is tinted for the stone it stands on. */
function numberAtlas(): CanvasTexture {
  const cell = 64
  const c = document.createElement('canvas')
  c.width = c.height = ATLAS * cell
  const g = c.getContext('2d')!
  g.fillStyle = '#fff'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  for (let n = 1; n < ATLAS * ATLAS; n++) {
    // longer numbers smaller, so that every one fits on a stone
    g.font = `600 ${n < 100 ? 40 : n < 1000 ? 31 : 24}px Helvetica, Arial, sans-serif`
    g.fillText(String(n), (n % ATLAS + 0.5) * cell, (Math.floor(n / ATLAS) + 0.54) * cell)
  }
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  t.anisotropy = 8
  return t
}

// ---- bowls -----------------------------------------------------------------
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
 * A foot of a floor board, one unit high and wide, standing on its point: the fruit of the gardenia, as they are
 * carved, a bulb of eight ribs with a deep groove between each two, drawn in under the board and again at the ground.
 */
function foot(): LatheGeometry {
  const outline = new SplineCurve(
    [[0, 0], [0.15, 0], [0.185, 0.02], [0.19, 0.07], [0.25, 0.16], [0.4, 0.32], [0.49, 0.5], [0.47, 0.67], [0.37, 0.8], [0.32, 0.86], [0.36, 0.92], [0.4, 1.001]].map(([r, y]) => new Vector2(r, y)),
  ).getPoints(60)
  const g = new LatheGeometry(outline.map((p) => new Vector2(Math.max(0, p.x), Math.min(1, Math.max(0, p.y)))), 128)
  const p = g.attributes.position
  const uv = g.attributes.uv
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)]
    const rib = Math.abs(Math.sin(4 * Math.atan2(z, x))) ** 0.55
    // the ribs run out into the neck above and the heel below
    const full = Math.sin(Math.PI * Math.min(1, Math.max(0, (y - 0.06) / 0.8))) ** 0.7
    const k = 1 - 0.17 * full * (1 - rib)
    p.setXYZ(i, x * k, y, z * k)
    // the grain of the long side, turned to run up the foot
    uv.setXY(i, y * 0.24, (Math.atan2(z, x) / Math.PI) * 0.5 + 0.5)
  }
  g.computeVertexNormals()
  return g
}

/** What the bowls are turned from. Settings are built from this list. */
export const GO_BOWLS = {
  chestnut: { name: 'Chestnut', colour: [126, 74, 40], contrast: 1.8, grain: '90, 45, 20', lines: 1, roughness: 0.42, clearcoat: 0.45 },
  mulberry: { name: 'Mulberry', colour: [168, 112, 48], contrast: 2.6, grain: '92, 48, 14', lines: 1.7, roughness: 0.38, clearcoat: 0.5 },
  cherry: { name: 'Cherry', colour: [146, 84, 50], contrast: 2.2, grain: '120, 56, 34', lines: 0.7, roughness: 0.45, clearcoat: 0.35 },
  rosewood: { name: 'Rosewood', colour: [74, 34, 28], contrast: 2.4, grain: '20, 8, 8', lines: 2.6, roughness: 0.34, clearcoat: 0.6 },
  lacquer: { name: 'Black lacquer', colour: [13, 11, 11], contrast: 0.2, grain: '0, 0, 0', lines: 0, roughness: 0.3, clearcoat: 1 },
} satisfies Record<string, Turning>
interface Turning {
  name: string
  colour: number[]
  contrast: number
  grain: string
  /** how strongly the grain shows */
  lines: number
  roughness: number
  clearcoat: number
}
export type GoBowls = keyof typeof GO_BOWLS
export const isGoBowls = (s: string): s is GoBowls => Object.hasOwn(GO_BOWLS, s)

/** The wood of the bowls, its grain running up them. */
function turnedWood(maple: HTMLCanvasElement, wood: Turning): HTMLCanvasElement {
  const c = dye(maple, 1024, 1024, wood)
  const g = c.getContext('2d')!
  const rnd = randoms(19)
  g.globalCompositeOperation = 'multiply'
  for (let x = 0; x < 1024; x += 6 + rnd() * 6) {
    g.fillStyle = `rgba(${wood.grain}, ${(0.1 + rnd() * 0.16) * wood.lines})`
    g.fillRect(x, 0, 0.8 + rnd() * 2.2, 1024)
  }
  return c
}
interface Placed {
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
interface Pose {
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
const ONE = new Vector3(1, 1, 1)
const other = (c: 'b' | 'w') => (c === 'b' ? 'w' : 'b')

export class Goban {
  readonly group = new Group()
  size: GoSize = 19
  private block: Mesh
  private top: MeshPhysicalMaterial
  /** the long sides, and the ends that face the players */
  private sides: MeshPhysicalMaterial
  private ends: MeshPhysicalMaterial
  private wood: HTMLCanvasElement
  private stones: Record<'b' | 'w' | 'bd' | 'wd', InstancedMesh>
  private ghost: Mesh
  private advice: Mesh
  /** the move numbers on the stones: one flat label for each, its number picked from the atlas by \`cell\` */
  private numbers: InstancedMesh
  private numberCells = new InstancedBufferAttribute(new Float32Array(CAP * 2), 2)
  private numbered: ArrayLike<number> | null = null
  private numbersTurned = false
  private ring: Mesh
  /** per point: R black stone, G white stone, B what it counts for (64 Black, 192 White), A closed by ko */
  private points = new Uint8Array(CAP * 4)
  private pointsTexture = new DataTexture(this.points, 19, 19)
  /** the shader's hold on the points, which a new size replaces */
  private stoneMap = { value: this.pointsTexture }
  private woodName: GoWood = 'kaya'
  /** letters and numbers in the margin */
  private labels = false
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
  /** a stone has just come down, on the board with force 1, softer into a lid */
  onland: (force: number) => void = () => {}
  /** stones only drop onto their points, for a game played fast */
  brisk = false
  private view: Pick<GoView, 'dead' | 'owner' | 'atari' | 'closed' | 'liberties'> = { dead: new Set(), owner: null }
  /** which stones lie in the bowls and lids, by the stones' colour: see `Placed.seed` */
  private kept: Record<'bowl' | 'lid', Record<'b' | 'w', number[]>>
  private lacquered: MeshPhysicalMaterial
  /** each player's bowl and lid: Black's bowl holds black stones, and Black's lid the white stones Black has taken */
  private bowls: Record<'b' | 'w', { bowl: Mesh; lid: Mesh }>
  /** the stones in the bowls and lids, black and white */
  private loose: Record<'b' | 'w', InstancedMesh>
  /** stones left in each bowl */
  private left = { b: 0, w: 0 }
  /** stones each side has taken, shown in their lid */
  private taken = { b: 0, w: 0 }
  /** the bowls stand before and behind the board on an upright screen, beside it otherwise */
  private tall = false

  constructor(private maple: Texture, private px: number, private anisotropy: number) {
    this.sides = new MeshPhysicalMaterial({ roughness: 0.5, sheen: 0.3, sheenRoughness: 0.6 })
    this.ends = new MeshPhysicalMaterial({ roughness: 0.6, sheen: 0.3, sheenRoughness: 0.6 })
    this.wood = this.saw('kaya')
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
            // a liberty of the group that was pressed: a blue spot
            if (m.a > 0.25 && m.a < 0.75 && i == 0 && j == 0) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.03, 0.2, 0.42), 1.0 - smoothstep(0.17 - fw, 0.17 + fw, length(grid - q)));
            // a point closed by ko: the outline of a square, as in diagrams
            if (m.a > 0.75 && i == 0 && j == 0) {
              vec2 a = abs(grid - q);
              float r = max(a.x, a.y);
              float line = smoothstep(0.2 - fw, 0.2 + fw, r) * (1.0 - smoothstep(0.29 - fw, 0.29 + fw, r));
              diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.04, 0.02), line);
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
    this.block = new Mesh(undefined, [this.sides, this.sides, this.top, this.sides, this.ends, this.ends])
    this.block.castShadow = this.block.receiveShadow = true
    this.group.add(this.block)

    const stone = (white: boolean, faint: boolean) => {
      const m = new MeshPhysicalMaterial({ sheen: white ? 0.4 : 0, sheenColor: new Color(1, 0.98, 0.94), clearcoatRoughness: 0.2 })
      const isWhite = { value: white ? 1 : 0 }
      m.onBeforeCompile = (s) => {
        Object.assign(s.uniforms, { stoneLook: this.look, stoneWear: this.wear, stoneWhite: isWhite })
        s.vertexShader = s.vertexShader
          .replace('#include <common>', '#include <common>\nattribute float seed;\nvarying vec3 vLocal;\nvarying float vSeed;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLocal = position;\nvSeed = seed;')
        s.fragmentShader = s.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vLocal;\nvarying float vSeed;\nuniform float stoneLook, stoneWear, stoneWhite;\n' + NOISE)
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
      const i = new InstancedMesh(seeded(lens(STONE[c].d, STONE[c].h), CAP), m, CAP)
      i.count = 0
      i.castShadow = shadow
      i.receiveShadow = true
      i.frustumCulled = false
      this.group.add(i)
      return i
    }
    this.stones = { b: mesh('b', stone(false, false), true), w: mesh('w', stone(true, false), true), bd: mesh('b', stone(false, true), false), wd: mesh('w', stone(true, true), false) }
    this.setStones('shell', false)

    const lacquered = (this.lacquered = new MeshPhysicalMaterial({ clearcoat: 0.45, clearcoatRoughness: 0.3, side: DoubleSide }))
    this.setBowlWood('chestnut')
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
      const i = new InstancedMesh(seeded(lens(STONE[c].d, STONE[c].h), BOWL_MOST + TAKEN_SHOWN), this.stones[c].material, BOWL_MOST + TAKEN_SHOWN)
      i.castShadow = i.receiveShadow = true
      i.frustumCulled = false
      i.count = 0
      this.group.add(i)
      return i
    }
    this.loose = { b: loose('b'), w: loose('w') }
    const some = (n: number, seed: number) => {
      const rnd = randoms(seed)
      return Array.from({ length: n }, rnd)
    }
    this.kept = { bowl: { b: some(BOWL_MOST, 101), w: some(BOWL_MOST, 211) }, lid: { b: some(TAKEN_SHOWN, 307), w: some(TAKEN_SHOWN, 401) } }

    this.ghost = new Mesh(lens(STONE.b.d, STONE.b.h), new MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.4, depthWrite: false }))
    this.ghost.visible = false
    this.group.add(this.ghost)
    // a move suggested: a faint stone in a brass ring on the wood, wide enough to be seen around the stone from the seat
    this.advice = new Mesh(lens(STONE.b.d, STONE.b.h), new MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.5, depthWrite: false }))
    const halo = new Mesh(new RingGeometry(12 * MM, 15 * MM, 48), new MeshBasicMaterial({ color: 0xc98a1e, side: DoubleSide }))
    halo.rotation.x = -Math.PI / 2
    halo.position.y = 0.3 * MM
    this.advice.add(halo)
    this.advice.visible = false
    this.group.add(this.advice)
    const label = new PlaneGeometry(13 * MM, 13 * MM)
    // lying on the stone, its top away from Black's edge
    label.rotateX(-Math.PI / 2)
    label.setAttribute('cell', this.numberCells)
    const ink = new MeshBasicMaterial({ map: numberAtlas(), transparent: true, depthWrite: false })
    ink.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec2 cell;')
        .replace('#include <uv_vertex>', `#include <uv_vertex>\nvMapUv = vMapUv / ${ATLAS.toFixed(1)} + cell;`)
    }
    this.numbers = new InstancedMesh(label, ink, CAP)
    this.numbers.count = 0
    this.numbers.frustumCulled = false
    this.numbers.setColorAt(0, new Color(1, 1, 1))
    this.group.add(this.numbers)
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
  /** The bowls' and lids' shade on the table. Written every frame: the chessmen share the list and may have cleared it. */
  shade() {
    let n = 0
    for (const c of ['b', 'w'] as const) {
      const { bowl, lid } = this.bowls[c]
      occluders.list.value[n++].set(bowl.position.x, bowl.position.z, -this.bowlR * 0.9, BOWL_H * bowlScale(this.size))
      occluders.list.value[n++].set(lid.position.x, lid.position.z, -this.lidR * 0.85, 23 * MM * lidScale(this.size))
    }
    occluders.count.value = n
  }
  /** a bowl's or lid's place on the table: the heaps are worked out in it scaled, with stones of their real size */
  private frame(where: { in: 'bowl' | 'lid'; of: 'b' | 'w' }) {
    const o = this.bowls[where.of][where.in]
    return new Matrix4().compose(o.position, o.quaternion, new Vector3(1, 1, 1))
  }
  /** Where the n-th stone (from 0) of a bowl or a lid lies. */
  private bed(where: { in: 'bowl' | 'lid'; of: 'b' | 'w' }, n: number): Pose | null {
    const heap = where.in === 'bowl' ? inBowl(where.of, this.size, n + 1) : inLid(other(where.of), this.size, Math.min(TAKEN_SHOWN, n + 1))
    if (n < 0 || !heap[n]) return null
    const pose = { at: new Vector3(), turn: new Quaternion() }
    this.frame(where).multiply(heap[n]).decompose(pose.at, pose.turn, new Vector3())
    return pose
  }
  /** stones still on their way to a bowl or a lid, which do not lie in it yet */
  private awaited(where: 'bowl' | 'lid', of: 'b' | 'w') {
    return this.motions.filter((m) => m.where?.in === where && m.where.of === of).length
  }
  /** Lays the stones in the bowls, and those taken in the lids. */
  private fill() {
    const m = new Matrix4()
    for (const c of ['b', 'w'] as const) {
      const mesh = this.loose[c]
      const seed = mesh.geometry.attributes.seed
      let k = 0
      const lay = (where: { in: 'bowl' | 'lid'; of: 'b' | 'w' }, stones: Matrix4[]) => {
        const frame = this.frame(where)
        stones.forEach((s, i) => {
          seed.setX(k, this.kept[where.in][c][i])
          mesh.setMatrixAt(k++, m.multiplyMatrices(frame, s))
        })
      }
      lay({ in: 'bowl', of: c }, inBowl(c, this.size, this.left[c] - this.awaited('bowl', c)))
      // the stones of this colour that the other side has taken lie in the other side's lid
      const taker = other(c)
      lay({ in: 'lid', of: taker }, inLid(c, this.size, Math.max(0, Math.min(TAKEN_SHOWN, this.taken[taker] - this.awaited('lid', taker)))))
      mesh.count = k
      mesh.instanceMatrix.needsUpdate = true
      seed.needsUpdate = true
    }
  }

  /** Paints the sides of a block of this wood, and gives back the picture of its top. */
  private saw(name: GoWood): HTMLCanvasElement {
    const { top, end, side } = slab(this.maple.image as HTMLCanvasElement, GO_WOODS[name])
    for (const [m, c] of [[this.ends, end], [this.sides, side]] as const) {
      m.map?.dispose()
      m.map = new CanvasTexture(c)
      m.map.colorSpace = SRGBColorSpace
      m.map.anisotropy = this.anisotropy
      m.needsUpdate = true
    }
    return top
  }
  /** Makes the board of another wood; the stones stay. */
  setWood(name: GoWood) {
    if (name === this.woodName) return
    this.woodName = name
    this.wood = this.saw(name)
    this.paint()
  }
  /** Turns the bowls from another wood; what lies in them stays. */
  setBowlWood(name: GoBowls) {
    if (name === this.bowlName) return
    this.bowlName = name
    const wood = GO_BOWLS[name]
    const m = this.lacquered
    m.map?.dispose()
    m.map = new CanvasTexture(turnedWood(this.maple.image as HTMLCanvasElement, wood))
    m.map.colorSpace = SRGBColorSpace
    m.map.wrapS = m.map.wrapT = RepeatWrapping
    m.map.repeat.set(3, 1)
    m.roughness = wood.roughness
    m.clearcoat = wood.clearcoat
    m.clearcoatRoughness = name === 'lacquer' ? 0.08 : 0.3
    m.needsUpdate = true
  }
  private bowlName: GoBowls | null = null
  /** Letters and numbers around the board, or none. */
  setLabels(on: boolean) {
    if (on === this.labels) return
    this.labels = on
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
    const picture = new CanvasTexture(face(this.wood, this.size, Math.min(this.px, 4096 / Math.max(w, d)), GO_WOODS[this.woodName].ink, this.labels))
    picture.colorSpace = SRGBColorSpace
    picture.anisotropy = 16
    picture.flipY = false
    this.top.map = picture
    this.top.needsUpdate = true
  }

  private get bowlR() {
    return BOWL_R * bowlScale(this.size)
  }
  private get lidR() {
    return LID_R * lidScale(this.size)
  }
  /** Makes a new board of `n` lines; the stones on it go. */
  setSize(n: GoSize) {
    if (this.block.geometry.attributes.position && n === this.size) return
    this.build(n)
  }
  private build(n: GoSize) {
    this.size = n
    const { w, d } = gobanSize(n)
    this.block.geometry.dispose()
    const h = BUILD[this.stand][n].block * MM
    const box = new RoundedBoxGeometry(w, h, d, 4, 2.5 * MM)
    // each face shows its own picture whole; the ends take up the top's years where the edge meets them
    const p = box.attributes.position
    const uv = box.attributes.uv
    for (const { start, count, materialIndex } of box.groups)
      for (let i = start; i < start + count; i++) {
        const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)]
        if (materialIndex! < 2) uv.setXY(i, z / d + 0.5, y / h + 0.5)
        else if (materialIndex! < 4) uv.setXY(i, x / w + 0.5, z / d + 0.5)
        else uv.setXY(i, x / w + 0.5, y / h + 0.5)
      }
    this.block.geometry = box
    this.block.position.y = -h / 2
    this.shoe()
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

  /** Makes the board for a table or for the floor; says whether that changed it. Stones on it go. */
  setStand(stand: GoStand): boolean {
    if (stand === this.stand) return false
    this.stand = stand
    this.build(this.size)
    return true
  }
  private stand: GoStand = 'table'
  /** Puts the feet under a board that has them. */
  private shoe() {
    const { block, feet } = BUILD[this.stand][this.size]
    for (const f of this.feet) f.visible = feet > 0
    if (!feet) return
    const { w, d } = gobanSize(this.size)
    if (!this.feet.length) {
      const g = foot()
      for (let i = 0; i < 4; i++) {
        const f = new Mesh(g, this.sides)
        f.castShadow = f.receiveShadow = true
        this.feet.push(f)
        this.group.add(f)
      }
    }
    // a foot is as wide as it is high, and stands a little in from the corner
    const wide = feet * 1.06 * MM
    this.feet.forEach((f, i) => {
      f.scale.set(wide, feet * MM, wide)
      f.position.set((i % 2 ? 1 : -1) * (w / 2 - wide * 0.62), -(block + feet) * MM, (i < 2 ? 1 : -1) * (d / 2 - wide * 0.62))
    })
  }
  private feet: Mesh[] = []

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
    const v = this.group.localToWorld(new Vector3(x, middle && !this.placed.has(p) ? 0 : STONE.b.h, z)).add(right).project(camera)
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
  /**
   * Prints on each stone the move it was played at (0 for none, as for handicap stones), or nothing. `turned`
   * turns them to be read from White's side.
   */
  showNumbers(numbers: ArrayLike<number> | null, turned: boolean) {
    this.numbered = numbers
    this.numbersTurned = turned
    this.dirty = true
  }
  /** Marks the move suggested to `colour`, or nothing. */
  suggest(p: number | null, colour: 'b' | 'w' = 'b') {
    this.advice.visible = p !== null
    if (p === null) return
    const [x, z] = this.centre(p)
    this.advice.position.set(x, 0, z)
    const m = this.advice.material as MeshBasicMaterial
    m.color.set(colour === 'b' ? 0x000000 : 0xffffff)
    m.opacity = colour === 'b' ? 0.5 : 0.65
  }
  /** each point's stone lies the same way whatever its colour, for the photographs that cut stones out (`portrait.ts`) */
  steady = false
  /** a stone's width and height */
  get stone() {
    return STONE.b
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
    const calm = !this.brisk && !this.still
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
  private pose(p: number, s: Placed): Pose {
    const [x, z] = this.centre(p)
    return { at: new Vector3(x + s.dx, s.lift, z + s.dz), turn: new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), s.yaw) }
  }
  /** someone who asked their device for less movement sees stones only set down */
  private get still() {
    return matchMedia('(prefers-reduced-motion: reduce)').matches
  }
  /** Tells the board's shader where stones stand, whose shade is on the wood, and what each point counts for. */
  private mark() {
    const { dead, owner } = this.view
    const aloft = new Set(this.motions.filter((m) => m.kind !== 'go' || m.begun).map((m) => m.point))
    for (let p = 0; p < this.size ** 2; p++) {
      const s = this.placed.get(p)
      const c = s && !aloft.has(p) ? s.colour : 0
      this.points[p * 4] = c === 1 && !dead.has(p) ? 255 : 0
      this.points[p * 4 + 1] = c === 2 && !dead.has(p) ? 255 : 0
      const o = owner?.[p] ?? 0
      // a living stone needs no mark; empty points and dead stones show whom they count for
      this.points[p * 4 + 3] = this.view.closed?.includes(p) ? 255 : this.view.liberties?.includes(p) ? 128 : 0
      this.points[p * 4 + 2] = owner && (!s || s.leaving || dead.has(p)) ? (o === 1 ? 64 : o === 2 ? 192 : 0) : 0
    }
    this.pointsTexture.needsUpdate = true
  }

  /** Advances the stones' motion; true while anything moves or changed. */
  update(now: number): boolean {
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
    const counts = { b: 0, w: 0, bd: 0, wd: 0 }
    const m = new Matrix4()
    const up = new Vector3(0, 1, 0)
    for (const [p, s] of this.placed) {
      const key = ((s.colour === 1 ? 'b' : 'w') + (this.dead.has(p) && !s.leaving ? 'd' : '')) as keyof typeof counts
      const { at, turn } = s.aloft ?? this.pose(p, s)
      m.compose(at, turn, ONE)
      this.stones[key].geometry.attributes.seed.setX(counts[key], s.seed + (this.view.atari?.has(p) && !s.leaving ? 2 : 0))
      this.stones[key].setMatrixAt(counts[key]++, m)
    }
    for (const k of Object.keys(counts) as (keyof typeof counts)[]) {
      this.stones[k].count = counts[k]
      this.stones[k].instanceMatrix.needsUpdate = true
      this.stones[k].geometry.attributes.seed.needsUpdate = true
    }
    let labels = 0
    if (this.numbered) {
      const turn = new Quaternion().setFromAxisAngle(up, this.numbersTurned ? Math.PI : 0)
      const tint = new Color()
      for (const [p, s] of this.placed) {
        const n = this.numbered[p] ?? 0
        if (!n || n >= ATLAS * ATLAS || this.dead.has(p) || s.aloft || s.leaving) continue
        const [x, z] = this.centre(p)
        const h = STONE[s.colour === 1 ? 'b' : 'w'].h
        m.compose(new Vector3(x + s.dx, h + s.lift + 0.3 * MM, z + s.dz), turn, ONE)
        this.numbers.setMatrixAt(labels, m)
        this.numberCells.setXY(labels, (n % ATLAS) / ATLAS, 1 - (Math.floor(n / ATLAS) + 1) / ATLAS)
        // the last move in colour, which the ring would otherwise mark: brass on black, red on white, where brass is faint
        const last = p === this.last
        this.numbers.setColorAt(labels, s.colour === 1 ? (last ? tint.set(0xe0a030) : tint.setRGB(0.92, 0.9, 0.86)) : last ? tint.set(0xc0301c) : tint.setRGB(0.06, 0.06, 0.06))
        labels++
      }
    }
    this.numbers.count = labels
    this.numbers.instanceMatrix.needsUpdate = true
    this.numberCells.needsUpdate = true
    if (this.numbers.instanceColor) this.numbers.instanceColor.needsUpdate = true
    const ring = this.last >= 0 ? this.placed.get(this.last) : undefined
    this.ring.visible = !!ring && !ring.aloft && !this.dead.has(this.last) && !this.numbered
    if (ring) {
      const [x, z] = this.centre(this.last)
      const h = STONE[ring.colour === 1 ? 'b' : 'w'].h
      this.ring.position.set(x + ring.dx, h + ring.lift + 0.002, z + ring.dz)
      ;(this.ring.material as MeshBasicMaterial).color.set(ring.colour === 1 ? 0xd8d4cc : 0x202020)
    }
    return true
  }
}
