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
} from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { MM } from './layout'
import { occlusionGLSL, occluders } from './occlusion'
import { starPoints, type GoSize } from '../go'

export const ACROSS = 22 * MM
export const ALONG = 23.7 * MM
/** wood beyond the outer lines */
const MARGIN = 15 * MM
/** a table board: two sun thick for 19 lines, thinner for the small boards, as they are made */
export const gobanHeight = (n: GoSize) => ({ 9: 36, 13: 45, 19: 60 })[n] * MM
const STONE = { b: { d: 22.2 * MM, h: 9.4 * MM }, w: { d: 21.9 * MM, h: 9.0 * MM } }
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
}

/** A lens with a softly rounded edge, standing on its lower face. */
function lens(d: number, h: number) {
  const R = d / 2
  const half = h / 2
  const Rs = (R * R + half * half) / (2 * half)
  const cap = (r: number) => half - (Rs - Math.sqrt(Rs * Rs - r * r))
  const e = 1.4 * MM
  const points: Vector2[] = []
  const steps = 22
  // over the top, out to where the edge begins to round
  for (let i = 0; i <= steps; i++) {
    const r = (R - e) * (i / steps) ** 0.8
    points.push(new Vector2(r, cap(r)))
  }
  // round the edge down to the middle and up again on the other side
  const y0 = cap(R - e)
  for (let i = 1; i < 12; i++) {
    const a = (i / 12) * Math.PI
    points.push(new Vector2(R - e + e * Math.sin(a), y0 * Math.cos(a)))
  }
  for (let i = steps; i >= 0; i--) {
    const r = (R - e) * (i / steps) ** 0.8
    points.push(new Vector2(r, -cap(r)))
  }
  // a lathe faces outwards when its outline climbs from the bottom
  const g = new LatheGeometry(
    points.map((p) => new Vector2(Math.max(p.x, 0), p.y + half)).reverse(),
    56,
  )
  g.computeVertexNormals()
  return g
}

/** Deterministic noise, so a board looks the same on every visit. */
const randoms = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647
  return seed / 2147483647
}

/** The kaya: the maple veneer re-dyed golden, its figure softened, and turned so the grain runs from player to player. */
function kaya(maple: CanvasImageSource & { width: number; height: number }, w: number, h: number): HTMLCanvasElement {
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
  const [R, G, B] = [240, 196, 116]
  for (let i = 0; i < d.length; i += 4) {
    const v = Math.max(0.5, 1 + 1.6 * ((d[i] + d[i + 1] + d[i + 2]) / 3 / mean - 1))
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
    g.fillStyle = `rgba(235, 190, 140, ${rnd() * 0.35})`
    g.fillRect(x, 0, band, h)
  }
  for (let x = 0, year = 8; x < w; x += year) {
    if (rnd() < 0.08) year = 4 + rnd() * 12
    const wide = 0.8 + rnd() * 2.2
    g.fillStyle = `rgba(196, 118, 46, ${0.1 + rnd() * 0.16})`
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
function face(wood: HTMLCanvasElement, n: GoSize, px: number): HTMLCanvasElement {
  const { w, d } = gobanSize(n)
  const c = document.createElement('canvas')
  c.width = Math.round(w * px)
  c.height = Math.round(d * px)
  const g = c.getContext('2d')!
  g.drawImage(wood, 0, 0, c.width, c.height)
  const x = (i: number) => (MARGIN + i * ACROSS) * px
  const y = (j: number) => c.height - (MARGIN + j * ALONG) * px
  // lacquer lines about a millimetre wide, the outer ones a little heavier
  g.strokeStyle = 'rgba(18, 12, 8, 0.9)'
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
  g.fillStyle = 'rgba(18, 12, 8, 0.92)'
  for (const [i, j] of starPoints(n)) {
    g.beginPath()
    g.arc(x(i), y(j), 2.1 * MM * px, 0, Math.PI * 2)
    g.fill()
  }
  return c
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
  private lines = { value: new Vector2(19, 19) }
  private spacing = { value: new Vector2(ACROSS, ALONG) }
  private placed = new Map<number, Placed>()
  private motions: Motion[] = []
  private dead = new Set<number>()
  private last = -1
  private dirty = true
  /** a stone has just come down */
  onland: () => void = () => {}

  constructor(maple: Texture, private px: number, anisotropy: number) {
    this.wood = kaya(maple.image as HTMLCanvasElement, 2048, 2048)
    const side = new CanvasTexture(this.wood)
    side.colorSpace = SRGBColorSpace
    side.wrapS = side.wrapT = RepeatWrapping
    side.anisotropy = anisotropy
    this.sides = new MeshPhysicalMaterial({ map: side, roughness: 0.55, sheen: 0.3, sheenRoughness: 0.6, color: new Color(0.92, 0.88, 0.84) })
    this.top = new MeshPhysicalMaterial({ roughness: 0.38, specularIntensity: 0.55 })
    this.pointsTexture.magFilter = this.pointsTexture.minFilter = NearestFilter
    this.top.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { stoneMap: { value: this.pointsTexture }, lines: this.lines, spacing: this.spacing, occluderList: occluders.list, occluderCount: occluders.count })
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

    const slate = new MeshPhysicalMaterial({ color: new Color(0.018, 0.018, 0.02), roughness: 0.42, specularIntensity: 0.7 })
    const shell = new MeshPhysicalMaterial({ color: new Color(0.97, 0.96, 0.92), roughness: 0.22, clearcoat: 0.35, clearcoatRoughness: 0.25, sheen: 0.4, sheenColor: new Color(1, 0.98, 0.94) })
    shell.onBeforeCompile = (s) => {
      // the shell's growth lines run straight across each stone
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vShell;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvShell = position;')
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vShell;')
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>
          float band = vShell.x * 210.0 + sin(vShell.z * 40.0) * 0.6;
          float rings = 0.5 + 0.5 * sin(band) * sin(band * 0.37 + 1.3);
          diffuseColor.rgb *= 1.0 - 0.05 * smoothstep(0.55, 1.0, rings);`,
        )
    }
    const faint = (m: MeshPhysicalMaterial) => {
      const c = m.clone()
      c.transparent = true
      c.opacity = 0.45
      c.depthWrite = false
      c.onBeforeCompile = m.onBeforeCompile
      return c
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
    this.stones = { b: mesh('b', slate, true), w: mesh('w', shell, true), bd: mesh('b', faint(slate), false), wd: mesh('w', faint(shell), false) }

    this.ghost = new Mesh(lens(STONE.b.d, STONE.b.h), new MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.4, depthWrite: false }))
    this.ghost.visible = false
    this.group.add(this.ghost)
    this.ring = new Mesh(new RingGeometry(3.2 * MM, 4.4 * MM, 40), new MeshBasicMaterial({ color: 0xffffff, side: DoubleSide }))
    this.ring.rotation.x = -Math.PI / 2
    this.ring.visible = false
    this.group.add(this.ring)
    this.setSize(19)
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
    this.top.map?.dispose()
    // no larger than any screen can take as one picture
    const picture = new CanvasTexture(face(this.wood, n, Math.min(this.px, 4096 / Math.max(w, d))))
    picture.colorSpace = SRGBColorSpace
    picture.anisotropy = 16
    picture.flipY = false
    this.top.map = picture
    this.top.needsUpdate = true
    this.lines.value.set(n, n)
    this.points.fill(0)
    this.pointsTexture.dispose()
    this.pointsTexture = new DataTexture(this.points, n, n)
    this.pointsTexture.magFilter = this.pointsTexture.minFilter = NearestFilter
    this.pointsTexture.needsUpdate = true
    this.top.needsUpdate = true
    this.placed.clear()
    this.motions = []
    this.dirty = true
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
