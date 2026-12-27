/** The thirty-two (or more) men: instanced meshes plus the hand that moves them. */
import {
  BufferAttribute,
  Color as Color3,
  Euler,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  PlaneGeometry,
  Quaternion,
  Vector3,
  type BufferGeometry,
  type Mesh,
  type MeshPhysicalMaterial,
  type MeshStandardMaterial,
  type Object3D,
} from 'three'
import type { Chess, Color, PieceSymbol } from 'chess.js'
import { centre, DESIGNS, MM, flatSpot, thickness, traySpot, type Design } from './layout'
import { occluders } from './occlusion'
import type { Figures } from './figures'
import { sharpen } from './fine'
import { ivoryMaterial } from './ivory'
import { setTimber, woodMaterial, type TimberName } from './wood'

const CAPACITY = 10
/** how many of each a set has for one side */
const USUAL: Record<PieceSymbol, number> = { p: 8, n: 2, b: 2, r: 2, q: 1, k: 1 }
const TYPES: PieceSymbol[] = ['p', 'n', 'b', 'r', 'q', 'k']

export interface Piece {
  type: PieceSymbol
  color: Color
  /** null while in the tray */
  square: string | null
  position: Vector3
  yaw: number
  /** small turn that keeps the set from looking machine-placed */
  loose: number
  /** a knight's way to the kings: 1 towards the h-file, -1 towards the a-file */
  inward: number
  /** 0 upright .. 1 lying down */
  fallen: number
  /** heading of the crown when lying, radians about the vertical */
  direction: number
  /** made for an underpromotion or a second queen; leaves when no longer needed */
  extra: boolean
  slot: number
}

interface Motion {
  piece: Piece
  from: Vector3
  to: Vector3
  start: number
  length: number
  arc: number
  hard: boolean
}

/** a figure's share of its square, and its height over the board, clear of the lacquer */
const FIGURE = 0.94
const OVER = 0.012
/** Black's captured figures lie on the table, which is often dark: they are paler there */
const PALER = 3.4
/** how large a captured figure is against one on the board */
const SMALL = 0.62
/** what the men are worth, by which the captured ones are laid out */
const WORTH: Record<PieceSymbol, number> = { q: 9, r: 5, b: 3.1, n: 3, p: 1, k: 0 }
/** the figures are not lit by the room, and the picture's tones would grey White's: so much brighter they come out white; Black's are deeper than drawn, to stand out from walnut */
const BRIGHT: Record<string, number> = { w: 2.1, b: 0.5 }

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)

export class Pieces {
  readonly group = new Group()
  readonly all: Piece[] = []
  /** called when a piece comes to rest; hard is true on the board, false in the tray */
  onland: (piece: Piece, hard: boolean) => void = () => {}
  /** upright screen: captured men stand before the players, not beside the board */
  tall = false
  /** the colour whose captured men stand beside the chess clock, and how far the clock reaches from the middle */
  clock: { color: Color; reach: number } | null = null
  private meshes = new Map<string, InstancedMesh>()
  private materials: Record<Color, MeshPhysicalMaterial>
  /** a scanned set's own materials, one for each man of each side */
  private photographed: MeshPhysicalMaterial[] = []
  private motions: Motion[] = []
  private tray: Record<Color, Piece[]> = { w: [], b: [] }
  private falling: { piece: Piece; start: number } | null = null
  private dirty = true
  private last = 0

  /** measures of the set on the board */
  design: Design = DESIGNS.staunton

  constructor(design: Design, model: Object3D, white: TimberName, black: TimberName) {
    this.materials = { w: woodMaterial(white, black), b: woodMaterial(black, white) }
    for (const type of TYPES) {
      for (const color of ['w', 'b'] as const) {
        const mesh = new InstancedMesh(undefined, this.materials[color], CAPACITY)
        mesh.count = 0
        mesh.castShadow = mesh.receiveShadow = true
        mesh.frustumCulled = false
        this.meshes.set(color + type, mesh)
        this.group.add(mesh)
      }
    }
    this.setDesign(design, model)
  }

  /** Exchanges every piece for the same one of another set, where it stands. */
  setDesign(design: Design, model: Object3D) {
    this.design = design
    for (const m of this.photographed) m.dispose()
    this.photographed = []
    for (const type of TYPES) {
      const source = model.getObjectByName(type.toUpperCase()) as Mesh
      source.updateWorldMatrix(true, false)
      const geometry = unpack(source.geometry, source.matrixWorld)
      // a scanned man wears the photograph of his original; a turned one is shaded as solid wood
      const photo = (source.material as MeshStandardMaterial).map
      for (const color of ['w', 'b'] as const) {
        const mesh = this.meshes.get(color + type)!
        if (photo) this.photographed.push((mesh.material = ivoryMaterial(photo, color === 'b')))
        else mesh.material = this.materials[color]
        const g = geometry.clone()
        // each man keeps his own piece of wood
        const seeds = mesh.geometry.getAttribute('seed')?.array ?? new Float32Array(CAPACITY * 3).map(() => Math.random())
        g.setAttribute('seed', new InstancedBufferAttribute(seeds, 3))
        mesh.geometry.dispose()
        mesh.geometry = g
      }
    }
    this.dirty = true
  }

  // ---- the men in 2D ---------------------------------------------------------
  private figures = new Map<string, InstancedMesh>()
  /** the men lie on the board as flat figures */
  flat = false
  /** the way that is up on the page, about the vertical: the figures stand upright for the reader from either side */
  private up = 0
  /** Lays flat figures in place of the men, or stands the men up again with null. */
  setFlat(figures: Figures | null) {
    if (figures && !this.figures.size) {
      const square = new PlaneGeometry(FIGURE, FIGURE).rotateX(-Math.PI / 2)
      for (const [name, map] of figures) {
        const mesh = new InstancedMesh(square, new MeshBasicMaterial({ map, transparent: true, alphaTest: 0.02 }), CAPACITY)
        mesh.material.onBeforeCompile = sharpen
        mesh.material.color.setScalar(BRIGHT[name[0]])
        mesh.frustumCulled = false
        this.figures.set(name, mesh)
        this.group.add(mesh)
      }
    }
    // another set of figures
    if (figures) for (const [name, map] of figures) (this.figures.get(name)!.material as MeshBasicMaterial).map = map
    this.flat = !!figures
    for (const mesh of this.meshes.values()) mesh.visible = !this.flat
    for (const mesh of this.figures.values()) mesh.visible = this.flat
    this.retray(performance.now(), false)
  }
  /** Turns the figures with the view, which looks from `azimuth`. */
  face(azimuth: number) {
    if (!this.flat || Math.abs(azimuth - this.up) < 1e-3) return
    this.up = azimuth
    this.dirty = true
  }

  setWear(worn: boolean) {
    for (const m of Object.values(this.materials)) m.userData.uniforms.woodWear.value = worn ? 1 : 0
  }
  setTimbers(white: TimberName, black: TimberName) {
    setTimber(this.materials.w, white, black)
    setTimber(this.materials.b, black, white)
  }

  get moving(): boolean {
    return this.motions.length > 0 || this.falling !== null
  }

  at(square: string): Piece | undefined {
    return this.all.find((p) => p.square === square)
  }

  private spawn(type: PieceSymbol, color: Color): Piece | null {
    const mesh = this.meshes.get(color + type)!
    if (mesh.count >= CAPACITY) return null
    const loose = type === 'k' || type === 'q' ? 0.05 : 0.12
    const [x, z] = traySpot(color, 8, this.tall)
    const p: Piece = {
      type,
      color,
      square: null,
      position: new Vector3(x, -thickness.value, z),
      yaw: 0,
      loose: (Math.random() - 0.5) * 2 * loose,
      inward: 0,
      fallen: 0,
      direction: 0,
      extra: mesh.count >= USUAL[type],
      slot: mesh.count++,
    }
    p.yaw = this.heading(p)
    this.all.push(p)
    return p
  }

  /** Where a piece faces: across the board, or a knight sideways to its king (never a rider of a set of figures). */
  private heading({ type, color, loose, inward }: Piece): number {
    const ahead = color === 'b' ? Math.PI : 0
    if (type !== 'n' || !this.sideways || this.design.figures || !inward) return ahead + loose
    const aside = -inward * (Math.PI / 2)
    // the same direction, written so that the turn is a quarter and not three
    return (color === 'b' && aside < 0 ? aside + 2 * Math.PI : aside) + loose
  }
  private sideways = false
  setKnights(sideways: boolean, animate = true) {
    this.sideways = sideways
    if (!animate) for (const p of this.all) p.yaw = this.heading(p)
    this.dirty = true
  }

  private remove(p: Piece) {
    const mesh = this.meshes.get(p.color + p.type)!
    const last = this.all.find((q) => q.color === p.color && q.type === p.type && q.slot === mesh.count - 1)!
    last.slot = p.slot
    mesh.count--
    this.all.splice(this.all.indexOf(p), 1)
    this.motions = this.motions.filter((m) => m.piece !== p)
  }

  /**
   * Brings the men into line with a position.  Every change goes through here, be it
   * a move, castling, a promotion, a take-back or a new game: men already in place
   * stay put, the rest walk, and those without a square go to the tray.  `setUp` says that
   * no move has been made.
   */
  arrange(chess: Chess, now: number, setUp: boolean, animate = true, lastFrom?: string) {
    this.falling = null
    for (const p of this.all) p.fallen = 0
    const complete = this.all.length >= 32
    const free = new Set(this.all)
    const pending = chess
      .board()
      .flat()
      .filter((s) => s !== null)
      .filter((w) => {
        const p = this.all.find((q) => q.square === w.square && q.type === w.type && q.color === w.color)
        if (p) free.delete(p)
        return !p
      })
    const moved: Piece[] = []
    for (const w of pending) {
      const same = [...free].filter((p) => p.type === w.type && p.color === w.color)
      const p = same.find((q) => q.square !== null && q.square === lastFrom) ?? same.find((q) => q.square) ?? same[0] ?? this.spawn(w.type, w.color)
      if (!p) continue
      free.delete(p)
      const home = /^[bg][18]$/.test(w.square)
      // a knight keeps its direction through the game, and gets a new one when it is set up again
      if (w.type === 'n' && (!p.inward || (home && setUp))) {
        p.inward = w.square < 'e' ? 1 : -1
        if (!complete) p.yaw = this.heading(p)
      }
      p.square = w.square
      moved.push(p)
    }
    const captured: Piece[] = []
    for (const p of free) {
      if (p.extra) {
        this.remove(p)
        continue
      }
      if (p.square) captured.push(p)
      p.square = null
    }
    for (const c of ['w', 'b'] as const) {
      this.tray[c] = this.tray[c].filter((p) => p.square === null && this.all.includes(p))
      this.tray[c].push(...captured.filter((p) => p.color === c))
    }

    const bulk = moved.length > 3
    moved.forEach((p, i) => {
      const [x, z] = centre(p.square!)
      const loose = () => (Math.random() - 0.5) * 0.05
      this.travel(p, new Vector3(x + loose(), 0, z + loose()), now + (captured.length ? 130 : 0) + (bulk ? i * 28 : 0), animate, true)
    })
    this.retray(now, animate)
  }

  /** Stands the captured men in their places, after a move or when the clock comes or goes. */
  retray(now: number, animate = true) {
    for (const c of ['w', 'b'] as const)
      (this.flat ? [...this.tray[c]].sort((a, b) => WORTH[b.type] - WORTH[a.type]) : this.tray[c]).forEach((p, i) => {
        const [x, z] = this.flat ? flatSpot(c, i, this.tall) : traySpot(c, i, this.tall, this.clock?.color === c ? this.clock.reach : 0)
        // the table may have come up or down under them, when the board changed
        if (Math.hypot(p.position.x - x, p.position.z - z) > 0.2) this.travel(p, new Vector3(x, -thickness.value, z), now, animate, false)
        else if (p.position.y !== -thickness.value) p.position.y = -thickness.value
      })
    this.dirty = true
  }

  private travel(piece: Piece, to: Vector3, start: number, animate: boolean, hard: boolean) {
    this.motions = this.motions.filter((m) => m.piece !== piece)
    const from = piece.position.clone()
    const d = from.distanceTo(to)
    if (!animate || d < 0.01) {
      piece.position.copy(to)
      return
    }
    if (this.flat) {
      // a figure slides, just clear of those it passes over
      this.motions.push({ piece, from, to, start, length: 130 + Math.min(d, 9) * 16, arc: 0.03, hard })
      return
    }
    const hop = piece.type === 'n' || !hard || from.y < -0.1
    this.motions.push({ piece, from, to, start, length: 300 + Math.min(d, 9) * 55 + (hop ? 90 : 0), arc: hop ? 1.15 : 0.22 + d * 0.03, hard })
  }

  /** Holds a piece above the board while it is dragged. */
  hold(piece: Piece, x: number, z: number) {
    this.motions = this.motions.filter((m) => m.piece !== piece)
    piece.position.set(x, 0.32, z)
    this.dirty = true
  }

  /** Returns a dragged piece to its square. */
  release(piece: Piece, now: number) {
    const [x, z] = centre(piece.square!)
    this.travel(piece, new Vector3(x, 0, z), now, true, true)
  }

  topple(color: Color, now: number) {
    const piece = this.all.find((p) => p.type === 'k' && p.color === color && p.square)
    if (!piece) return
    // it falls where there is room for it, preferably sideways; hemmed in, it stays up
    const { x, z } = piece.position
    const room = (a: number) => {
      const [dx, dz] = [Math.cos(a), -Math.sin(a)]
      if (Math.max(Math.abs(x + dx * 1.75), Math.abs(z + dz * 1.75)) > 4.7) return 0 // over the edge
      let gap = 1
      for (const p of this.all) {
        if (p === piece || !p.square) continue
        const [px, pz] = centre(p.square) // the mating piece may still be on its way
        const [ox, oz] = [px - x, pz - z]
        const along = Math.max(0, Math.min(1.9, ox * dx + oz * dz))
        gap = Math.min(gap, Math.hypot(ox - dx * along, oz - dz * along) - this.design.size[p.type].r - 0.3)
      }
      return gap
    }
    const best = Array.from({ length: 48 }, (_, i) => (i * Math.PI) / 24)
      .map((angle) => ({ angle, gap: room(angle) }))
      .filter((c) => c.gap > 0)
      .sort((a, b) => Math.min(b.gap, 0.15) - Math.min(a.gap, 0.15) || Math.abs(Math.sin(a.angle)) - Math.abs(Math.sin(b.angle)))[0]
    if (!best) return
    piece.direction = best.angle
    this.falling = { piece, start: now }
  }

  /** Advances animation; true while anything changed. */
  update(now: number): boolean {
    const active = this.moving || this.dirty
    for (const m of [...this.motions]) {
      const t = Math.min(1, (now - m.start) / m.length)
      if (t < 0) continue
      m.piece.position.lerpVectors(m.from, m.to, ease(t))
      m.piece.position.y += Math.sin(Math.PI * t ** 0.85) * m.arc
      if (t === 1) {
        m.piece.position.copy(m.to)
        this.motions.splice(this.motions.indexOf(m), 1)
        this.onland(m.piece, m.hard)
      }
    }
    if (this.falling) {
      const t = Math.min(1, (now - this.falling.start - 500) / 620)
      if (t > 0) this.falling.piece.fallen = t < 0.72 ? (t / 0.72) ** 2.4 : 1 - Math.sin(((t - 0.72) / 0.28) * Math.PI) * 0.045
      if (t === 1) {
        this.onland(this.falling.piece, true)
        this.falling = null
      }
    }
    const step = Math.min(50, now - this.last) / 1000
    this.last = now
    let turning = false
    if (active)
      for (const p of this.all) {
        const rest = this.heading(p) - p.yaw
        if (Math.abs(rest) < 1e-4) continue
        p.yaw += Math.abs(rest) < 0.003 ? rest : rest * (1 - Math.exp(-9 * step))
        turning = true
      }
    if (active) this.write()
    this.dirty = turning
    return active
  }

  private write() {
    const m = new Matrix4()
    const q = new Quaternion()
    const tilt = new Quaternion()
    const one = new Vector3(1, 1, 1)
    const at = new Vector3()
    let n = 0
    if (this.flat) {
      const size = new Vector3()
      const shade = new Color3()
      for (const p of this.all) {
        // a king who lost is laid on his side
        q.setFromEuler(new Euler(0, this.up - (p.fallen * Math.PI) / 2, 0))
        at.copy(p.position).y += OVER
        size.setScalar(p.square ? 1 : SMALL)
        if (p.square) {
          // a man stands a little off the middle, as set down by hand; a drawn one is in it
          const [x, z] = centre(p.square)
          if (Math.hypot(at.x - x, at.z - z) < 0.04) at.set(x, at.y, z)
        }
        const mesh = this.figures.get(p.color + p.type)!
        mesh.setMatrixAt(p.slot, m.compose(at, q, size))
        mesh.setColorAt(p.slot, shade.setScalar(!p.square && p.color === 'b' ? PALER : 1))
      }
      for (const [name, mesh] of this.figures) {
        mesh.count = this.meshes.get(name)!.count
        mesh.instanceMatrix.needsUpdate = true
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
      }
      // they lie on the board, and shade nothing
      occluders.count.value = 0
      return
    }
    for (const p of this.all) {
      q.setFromEuler(new Euler(0, p.yaw, 0))
      at.copy(p.position)
      const { r, h } = this.design.size[p.type]
      if (p.fallen > 0) {
        // the king rolls over the rim of its base until the crown meets the board
        const { crown, base, fall } = this.design
        // a square base reaches further towards its corners, and so does the figure on it
        const turn = p.direction - p.yaw
        const reach = base ? base.x * Math.abs(Math.cos(turn)) + base.z * Math.abs(Math.sin(turn)) : r
        const angle = p.fallen * (fall ? lying(fall, turn) : Math.PI / 2 + Math.atan((reach - (crown.r * reach) / r) / crown.h))
        const heading = new Vector3(Math.cos(p.direction), 0, -Math.sin(p.direction))
        tilt.setFromAxisAngle(new Vector3(0, 1, 0).cross(heading), angle)
        const rim = heading.multiplyScalar(reach)
        at.add(rim).sub(rim.clone().applyQuaternion(tilt))
        q.premultiply(tilt)
      }
      m.compose(at, q, one)
      this.meshes.get(p.color + p.type)!.setMatrixAt(p.slot, m)
      const onTable = Math.max(Math.abs(p.position.x), Math.abs(p.position.z)) > 4.9
      const lift = Math.max(0, p.position.y + (onTable ? thickness.value : 0))
      const contact = Math.exp(-lift * 2.2) * (1 - p.fallen * 0.8)
      if (n < occluders.list.value.length && contact > 0.02)
        occluders.list.value[n++].set(p.position.x, p.position.z, (onTable ? -1 : 1) * r * Math.sqrt(contact), h * contact)
    }
    // put away while go is played, the men leave no shade on the go board
    occluders.count.value = this.group.visible ? n : 0
    for (const mesh of this.meshes.values()) mesh.instanceMatrix.needsUpdate = true
  }
}

/**
 * The measured turn of a falling king for a heading, in radians. Between two headings of the table it takes the
 * smaller: where his base turns from an edge to a corner the turn jumps, and he must not sink into the board.
 */
function lying(fall: number[], turn: number): number {
  const at = (((((turn * 180) / Math.PI) % 360) + 360) % 360) / (360 / fall.length)
  const i = Math.floor(at) % fall.length
  return (Math.min(fall[i], fall[(i + 1) % fall.length]) * Math.PI) / 180
}

/** Undoes the download's quantisation and converts millimetres to board units. */
function unpack(source: BufferGeometry, world: Matrix4): BufferGeometry {
  const g = source.clone()
  for (const [name, size] of [['position', 3], ['normal', 3], ['color', 4]] as const) {
    const a = source.getAttribute(name)
    const out = new Float32Array(a.count * size)
    for (let i = 0; i < a.count; i++) for (let k = 0; k < size; k++) out[i * size + k] = a.getComponent(i, k)
    g.setAttribute(name, new BufferAttribute(out, size))
  }
  g.applyMatrix4(world)
  g.scale(MM, MM, MM)
  g.setAttribute('bake', g.getAttribute('color'))
  g.deleteAttribute('color')
  return g
}
