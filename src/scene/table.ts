/** Loads the set, puts it on the table and turns pointer gestures into moves. */
import { Plane, Raycaster, TextureLoader, SRGBColorSpace, Vector2, Vector3, type Object3D, type Texture } from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import type { Chess, Color, Move } from 'chess.js'
import { BACKDROPS, type BackdropName } from './backdrop'
import { Board, type BoardLook, type Marks, type PlainName } from './board'
import { SURFACES, lay, type Surface, type SurfaceName } from './surfaces'
import { Clock, CLOCK_REACH, type ClockState } from './clock'
import { figures, type FigureSet } from './figures'
import { Goban, type GoStand } from './goban'
import type { Planks } from './ground'
import { occluders } from './occlusion'
import type { GoSize } from '../go'
import { centre, DESIGNS, squareAt, thickness, type DesignName } from './layout'
import { Pieces, type Piece } from './pieces'
import { Rim } from './rim'
import { ROOMS, type RoomName } from './rooms'
import { Stage } from './stage'
import type { TimberName } from './wood'
import { appleMobile } from '../engine/graphics'

export interface Hand {
  /** legal moves from a square, empty when the player may not move it */
  movesFrom(square: string): Move[]
  play(move: { from: string; to: string }, dragged: boolean): void
  /** a man was taken to a square it may not go to, or, with null, pressed though it has no move */
  refused(from: string, to: string | null): void
}

/** What a go player may do with a point: put a stone of that colour there, mark the stones on it (while counting) or read them (in play), or nothing. */
export interface Stones {
  touch(point: number): 'b' | 'w' | 'mark' | null
  place(point: number): void
  /** a point was tapped with a finger: says whether that only showed where the stone would go */
  aim(point: number): boolean
}

/** What the boards in 2D look like: the chess figures and, if chosen, a plain board; whether the go bowls are put away. */
export interface Plan {
  figures: FigureSet
  plain: PlainName | undefined
  bare: boolean
}

const base = import.meta.env.BASE_URL

/** Downloads each thing once, when it is first asked for; a failed download is tried again the next time. */
function shelf<K, V>(fetch: (name: K) => Promise<V>): (name: K) => Promise<V> {
  const kept = new Map<K, Promise<V>>()
  return (name) => {
    let item = kept.get(name)
    if (!item) {
      item = fetch(name)
      kept.set(name, item)
      item.catch(() => kept.delete(name))
    }
    return item
  }
}
export const enter = shelf((name: RoomName): Promise<Texture> => new HDRLoader().loadAsync(`${base}textures/${ROOMS[name].file}`))
export const picture = async (file: string, colour: boolean): Promise<Texture> => {
  const t = await new TextureLoader().loadAsync(`${base}textures/${file}`)
  if (colour) t.colorSpace = SRGBColorSpace
  return t
}
/** The rooms' own table of wood, nearly a megabyte: not downloaded before a plain colour, which hides all of it. */
const planksOnce = shelf(async (_: 'wood'): Promise<Planks> => {
  const [table, tableNormal, tableRough] = await Promise.all([picture('wood_table_001_color.webp', true), picture('wood_table_001_normal.webp', false), picture('wood_table_001_rough.webp', false)])
  return { table, tableNormal, tableRough }
})
export const plankTable = () => planksOnce('wood')
const unbox = shelf((name: DesignName): Promise<Object3D> =>
  new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .loadAsync(`${base}models/${DESIGNS[name].file}`)
    .then((m) => m.scene),
)

export class Table {
  readonly stage: Stage
  private constructor(
    private canvas: HTMLCanvasElement,
    stage: Stage,
    readonly board: Board,
    readonly pieces: Pieces,
    private hand: Hand,
    readonly clock: Clock,
    /** the maple veneer, which the go board's wood is dyed from */
    private maple: Texture,
  ) {
    this.stage = stage
    this.look = board.chosen
    stage.scene.add(this.rim.group)
    this.listen()
    let then = performance.now()
    const loop = () => {
      requestAnimationFrame(loop)
      if (stage.exposing) return // nothing moves while the shutter is open
      const now = performance.now()
      const pressing = clock.update(now - then)
      then = now
      pieces.face(stage.controls.getAzimuthalAngle())
      this.letter()
      const moving = pieces.update(now)
      const stones = this.made?.update(now) ?? false
      if (this.made?.group.visible) this.made.shade()
      const busy = moving || stones || this.drag !== null || pressing
      stage.tick(now, busy)
      this.onframe(busy)
    }
    requestAnimationFrame(loop)
  }

  /** called after every frame, so what the page lays over the board can follow the camera; busy while men move */
  onframe: (busy: boolean) => void = () => {}
  /**
   * Where a point above a square is on the page, in CSS pixels; null when it is behind the camera.
   * `aside` moves it that far to the right as the camera sees it, so from above it is beside a man, not on him.
   */
  onPage(square: string, height: number, aside = 0): { x: number; y: number } | null {
    const [x, z] = centre(square)
    const { camera } = this.stage
    const right = new Vector3().setFromMatrixColumn(camera.matrixWorld, 0).multiplyScalar(aside)
    // a flat figure has no height: the place is a corner of its square
    if (this.pieces.flat) right.setLength(0.36).add(new Vector3().setFromMatrixColumn(camera.matrixWorld, 1).multiplyScalar(0.36))
    const p = new Vector3(x, this.pieces.flat ? 0 : height, z).add(right).project(camera)
    if (p.z > 1) return null
    const r = this.stage.renderer.domElement.getBoundingClientRect()
    return { x: r.left + ((p.x + 1) / 2) * r.width, y: r.top + ((1 - p.y) / 2) * r.height }
  }

  /** Where the middle of a square is on the page, in CSS pixels. */
  middle(square: string): { x: number; y: number } {
    const [x, z] = centre(square)
    const p = new Vector3(x, 0, z).project(this.stage.camera)
    const r = this.canvas.getBoundingClientRect()
    return { x: r.left + ((p.x + 1) / 2) * r.width, y: r.top + ((1 - p.y) / 2) * r.height }
  }

  static async open(canvas: HTMLCanvasElement, hand: Hand, design: DesignName, timbers: [TimberName, TimberName], look: BoardLook, backdrop: BackdropName, progress: (f: number) => void): Promise<Table> {
    let done = 0
    const step = <T>(p: Promise<T>) => p.then((v) => (progress(++done / 4), v))
    // What was chosen may be out of reach, as offline when it was never downloaded. The set and the room every visitor has
    // then stand in, or a choice in Settings would keep every game away until there is a connection
    const furnished = async (name: BackdropName) => {
      const { colour, room } = BACKDROPS[name]
      const [planks, light] = await Promise.all([colour ? null : plankTable(), enter(room)])
      return { name, planks, light }
    }
    const boxed = async (name: DesignName) => ({ name, model: await unbox(name) })
    const orElse = <K, T>(make: (name: K) => Promise<T>, name: K, usual: K) => make(name).catch((e) => (name === usual ? Promise.reject(e) : (console.warn(e), make(usual))))
    const [dark, light, room, set] = await Promise.all([
      step(picture('walnut_veneer_02_color.webp', true)),
      step(picture('white_maple_veneer_color.webp', true)),
      step(orElse(furnished, backdrop, 'blue')),
      step(orElse(boxed, design, 'staunton')),
    ])
    // only once all of it is there: a stage left behind by a download that failed would draw over the next one's
    const stage = new Stage(canvas)
    // the page answers in between: the main menu may stand in front of all this
    const breath = () => new Promise((done) => setTimeout(done))
    stage.setRoom(ROOMS[BACKDROPS[room.name].room], room.light)
    await breath()
    const board = new Board({ dark, light }, room.planks, stage.modest ? 2048 : 4096, stage.renderer.capabilities.getMaxAnisotropy(), look)
    stage.setBoard(board)
    if (room.name !== backdrop) stage.setBackdrop(BACKDROPS[room.name])
    await breath()
    const pieces = new Pieces(DESIGNS[set.name], set.model, ...timbers)
    stage.scene.add(pieces.group)
    const clock = new Clock(dark, board.plain)
    stage.scene.add(clock.group)
    const table = new Table(canvas, stage, board, pieces, hand, clock, light)
    // not on an iPhone or iPad, where it would take memory for shaders that may never be needed
    if (!appleMobile()) await stage.warm()
    return table
  }

  // ---- go --------------------------------------------------------------------
  private made?: Goban
  /** The go board, made the first time it is asked for: a chess player never pays for its pictures. */
  get goban(): Goban {
    if (!this.made) {
      const { stage } = this
      this.made = new Goban(this.maple, stage.modest ? 300 : 520, stage.renderer.capabilities.getMaxAnisotropy(), appleMobile())
      this.made.group.visible = false
      stage.scene.add(this.made.group)
    }
    return this.made
  }
  /** set while the go board is on the table */
  private stones: Stones | null = null
  get playingGo(): boolean {
    return this.stones !== null
  }
  /**
   * Puts the go board of `size` lines on the table in place of the chess set, or the chess set back with null.
   * The chess clock goes too: the page keeps it away while go is played.
   */
  playGo(size: GoSize | null, stones: Stones | null = null) {
    const on = size !== null
    this.stones = on ? stones : null
    if (!on && !this.made) return
    this.bowlsTall = null
    if (on) this.goban.setSize(size)
    this.goban.group.visible = on
    this.goban.hover(null, 'b')
    this.pieces.group.visible = !on
    if (on) this.clock.group.visible = false
    this.cancelDrag()
    this.board.makeWay(on ? this.goban.half : null)
    this.clock.group.position.y = -thickness.value
    this.stage.frameBoard(on ? this.goban.half : null)
    if (on) this.setBowls()
    else this.stage.frameAlso([])
    // the chessmen's contact shading goes with them; they write it again when next arranged
    if (on) occluders.count.value = 0
    // the chess board's pictures leave the card while go is played, to leave room for the go network there
    if (on) this.stage.freeHidden()
    this.stage.disturb()
  }

  /** Changes the go board for one of another build; says whether it did, when the view should be framed again. */
  setGoStand(stand: GoStand): boolean {
    const { goban } = this
    const size = goban.size
    if (!goban.setStand(stand)) return false
    if (this.stones) this.playGo(size, this.stones)
    return true
  }

  /** Sets the go bowls out for the shape of the screen; says whether they moved, when the view should be framed again. */
  setBowls(): boolean {
    if (!this.stones) return false
    const tall = this.stage.camera.aspect < 0.8
    if (this.bowlsTall === tall) return false
    this.bowlsTall = tall
    this.goban.placeBowls(tall)
    // an upright screen has no room beside the board: the bowls there are seen only in part
    this.stage.frameAlso(tall || this.goban.bare ? [] : this.goban.bowlCorners())
    this.stage.disturb()
    return true
  }
  private bowlsTall: boolean | null = null

  // ---- 2D --------------------------------------------------------------------
  private plan: Plan | null = null
  /**
   * The board in 2D, whichever stands there: seen from straight above, the chessmen as flat figures; call it after
   * `playGo`. The next view goes there. It is done once the figures are there; should they not come, the men stay.
   */
  async setPlan(plan: Plan | null) {
    this.plan = plan
    this.stage.setPlan(!!plan)
    this.made?.setRimmed(!!plan)
    if (this.playingGo) {
      this.goban.setBare(!!plan?.bare)
      this.bowlsTall = null
      this.setBowls()
      return
    }
    const flat = plan ? await figures(plan.figures) : null
    if (this.plan !== plan || this.playingGo || (!flat && !this.pieces.flat)) return
    this.pieces.setFlat(flat)
    this.layBoard()
    this.stage.disturb()
  }
  /** the board as chosen; in 2D its letters are the rim's */
  private look: BoardLook
  private rim = new Rim()
  private layBoard() {
    const level = thickness.value
    const changed = this.board.setLook(this.pieces.flat ? { ...this.look, plain: this.plan?.plain, coordinates: false } : this.look)
    if (thickness.value !== level) {
      // the table moved under the captured men and the clock
      this.pieces.retray(performance.now(), false)
      this.clock.group.position.y = -thickness.value
    }
    return changed
  }
  /** Keeps the letters of the 2D board upright for the side at the bottom of the page. */
  private letter() {
    const { group } = this.rim
    const side = Math.cos(this.stage.controls.getAzimuthalAngle()) >= 0 ? 'w' : 'b'
    const said = !this.plan ? null : this.playingGo ? this.goban.lettering() : this.pieces.flat && this.look.coordinates ? this.board.lettering(side) : null
    if (!said && !group.visible) return
    const turned = !!said && this.rim.write(said.key, side, said.of)
    if (!turned && !!said === group.visible) return
    group.visible = !!said
    this.stage.disturb(false)
  }

  // ---- marks ---------------------------------------------------------------
  private marks: Marks = {}
  private selected: string | null = null

  mark(m: Pick<Marks, 'last' | 'check' | 'arrows' | 'shown' | 'loose'>) {
    this.marks = m
    this.paint()
  }
  /** Photo mode shows the bare board and leaves the pieces alone. */
  pose(on: boolean) {
    this.posing = on
    this.selected = null
    this.paint()
    this.stage.pose(on)
  }
  private posing = false
  private paint() {
    if (this.posing) {
      if (this.board.mark({})) this.stage.disturb(false)
      return
    }
    const targets = this.selected ? this.hand.movesFrom(this.selected).map((m) => ({ square: m.to, capture: m.isCapture() || m.isEnPassant() })) : []
    if (this.board.mark({ ...this.marks, selected: this.selected, targets })) this.stage.disturb(false)
  }
  select(square: string | null) {
    this.selected = square && this.hand.movesFrom(square).length ? square : null
    this.paint()
  }

  arrange(chess: Chess, setUp: boolean, animate = true, lastFrom?: string) {
    this.drag = null
    this.selected = null
    this.pieces.tall = this.stage.camera.aspect < 0.8
    this.pieces.arrange(chess, performance.now(), setUp, animate, lastFrom)
    this.stage.disturb()
  }
  /**
   * Puts the chess clock on the table to the left of `player`, or takes it away with null.
   * The captured men beside it make room, and the camera keeps it in the picture.
   * Returns true when the clock came or went, or changed sides: the view should then be framed again.
   */
  setClock(state: ClockState | null, player: Color): boolean {
    // hands that turned while the shutter is open would show twice; the next call catches up
    if (this.stage.exposing) return false
    const shown = state !== null
    const tall = this.stage.camera.aspect < 0.8
    // on an upright screen the captured men stand before the players, clear of the clock
    const tray = shown && !tall ? { color: player, reach: CLOCK_REACH } : null
    const where = shown ? `${player}${tall}` : null
    const moved = shown !== this.clock.group.visible || where !== this.clockFor
    if (moved || this.pieces.clock?.color !== tray?.color || this.pieces.tall !== tall) {
      this.clock.group.visible = shown
      if (shown) this.clock.place(player, tall)
      this.clockFor = where
      this.pieces.tall = tall
      this.stage.frameAlso(shown ? this.clock.corners() : [])
      this.pieces.clock = tray
      // the men make room at once: the clock comes with a new game, not in the middle of one
      this.pieces.retray(performance.now(), false)
      this.stage.disturb()
    }
    if (!shown) return moved
    const { changed, shadow } = this.clock.show(state)
    if (changed) this.stage.disturb(shadow)
    return moved
  }
  /** the player and the shape of the screen the clock stands for */
  private clockFor: string | null = null
  topple(color: Color) {
    this.pieces.topple(color, performance.now())
  }
  setWear(worn: boolean) {
    this.pieces.setWear(worn)
    this.stage.disturb(false)
  }
  setBoard(look: BoardLook) {
    const lettered = this.look.coordinates !== look.coordinates
    this.look = { ...look }
    if (!this.layBoard() && !lettered) return
    this.stage.disturb(false)
  }
  /** Takes a moment when the set has to be downloaded first; the last choice wins. */
  async setDesign(name: DesignName) {
    this.wantedSet = name
    const model = await unbox(name)
    if (this.wantedSet !== name || this.pieces.design === DESIGNS[name]) return
    this.pieces.setDesign(DESIGNS[name], model)
    this.stage.disturb()
  }
  private wantedSet?: DesignName
  /** The set as downloaded, for taking its pieces away as files. */
  static model(name: DesignName): Promise<Object3D> {
    return unbox(name)
  }
  /** Takes a moment when the room has to be downloaded first; the last choice wins. */
  async setBackdrop(name: BackdropName) {
    this.wanted = name
    const backdrop = BACKDROPS[name]
    const [picture] = await Promise.all([enter(backdrop.room), this.plank(name)])
    if (this.wanted !== name) return
    this.stage.setRoom(ROOMS[backdrop.room], picture)
    this.stage.setBackdrop(backdrop)
  }
  private wanted?: BackdropName
  private wantedSurface?: SurfaceName
  /** Takes a moment when the surface has to be downloaded first; the last choice wins. */
  async setSurface(name: SurfaceName) {
    this.wantedSurface = name
    const surface: Surface = SURFACES[name]
    const maps = surface.file ? await lay(surface, this.stage.renderer.capabilities.getMaxAnisotropy()) : null
    if (this.wanted) await this.plank(this.wanted)
    if (this.wantedSurface !== name) return
    this.board.ground.setSurface(surface, maps)
    this.stage.disturb(false)
  }
  /** Fetches the room's own table where it is seen: with a plain colour or another surface chosen it never is. */
  private async plank(name: BackdropName) {
    const { ground } = this.board
    if (ground.wooden || BACKDROPS[name].colour || (this.wantedSurface ?? 'background') !== 'background') return
    const planks = await plankTable()
    if (!ground.wooden) ground.setPlanks(planks)
  }
  setTimbers(white: TimberName, black: TimberName) {
    this.pieces.setTimbers(white, black)
    this.stage.disturb()
  }

  // ---- pointer -------------------------------------------------------------
  private ray = new Raycaster()
  private drag: Piece | null = null
  private press: { x: number; y: number; id: number; piece: Piece | null; wasSelected: boolean } | null = null

  private aim(e: PointerEvent) {
    const r = this.canvas.getBoundingClientRect()
    this.ray.setFromCamera(new Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), this.stage.camera)
    return this.ray.ray
  }
  private onPlane(e: PointerEvent, height: number): Vector3 | null {
    return this.aim(e).intersectPlane(new Plane(new Vector3(0, 1, 0), -height), new Vector3())
  }
  private squareUnder(e: PointerEvent): string | null {
    const p = this.onPlane(e, 0)
    return p && squareAt(p.x, p.z)
  }
  /** The nearest standing piece whose outline the ray crosses (a tapering column). */
  private pieceUnder(e: PointerEvent): Piece | null {
    if (this.pieces.flat) return this.pieces.at(this.squareUnder(e) ?? '') ?? null
    const { origin: o, direction: d } = this.aim(e)
    let best: Piece | null = null
    let near = Infinity
    for (const p of this.pieces.all) {
      if (!p.square) continue
      const { r, h } = this.pieces.design.size[p.type]
      for (let y = 0.02; y <= h; y += h / 14) {
        const t = (p.position.y + y - o.y) / d.y
        if (t <= 0 || t >= near) continue
        const radius = r * (y < h * 0.22 ? 1 : 0.72)
        if (Math.hypot(o.x + d.x * t - p.position.x, o.z + d.z * t - p.position.z) < radius) {
          best = p
          near = t
        }
      }
    }
    return best
  }

  /** What a click means, given the piece and the square under it: legal targets win. */
  private target(e: PointerEvent): string | null {
    if (!this.selected) return null
    const legal = new Set<string>(this.hand.movesFrom(this.selected).map((m) => m.to))
    const piece = this.pieceUnder(e)?.square
    if (piece && legal.has(piece)) return piece
    const square = this.squareUnder(e)
    return square && legal.has(square) ? square : null
  }

  private listen() {
    const c = this.canvas
    const { stage } = this
    c.addEventListener(
      'pointerdown',
      (e) => {
        if (e.button !== 0 || this.press) {
          // a second finger means the player wants the camera, not the piece
          this.cancelDrag()
          return
        }
        if (this.stones) {
          this.press = { x: e.clientX, y: e.clientY, id: e.pointerId, piece: null, wasSelected: false }
          return
        }
        const under = this.pieceUnder(e)
        const own = (s: string | null | undefined) => (s && this.hand.movesFrom(s).length ? this.pieces.at(s) : undefined)
        const piece = this.target(e) ? null : (own(under?.square) ?? own(this.squareUnder(e)) ?? null)
        this.press = { x: e.clientX, y: e.clientY, id: e.pointerId, piece, wasSelected: !!piece && piece.square === this.selected }
        if (piece) {
          stage.yieldTo(e.pointerType)
          c.setPointerCapture(e.pointerId)
          if (!this.press.wasSelected) this.select(piece.square)
        }
      },
      { capture: true },
    )
    c.addEventListener('pointermove', (e) => {
      const p = this.press
      if (!p && this.stones) {
        if (e.pointerType !== 'mouse') return
        const at = this.goban.pointAt(this.aim(e))
        const can = at === null ? null : this.stones.touch(at)
        if (this.goban.hover(can === 'b' || can === 'w' ? at : null, can === 'w' ? 'w' : 'b')) this.stage.disturb(false)
        c.style.cursor = can ? 'pointer' : ''
        return
      }
      if (!p) {
        if (e.pointerType === 'mouse') c.style.cursor = this.target(e) || this.hand.movesFrom(this.pieceUnder(e)?.square ?? '').length ? 'pointer' : ''
        return
      }
      if (e.pointerId !== p.id || !p.piece) return
      if (!this.drag && Math.hypot(e.clientX - p.x, e.clientY - p.y) < (e.pointerType === 'mouse' ? 5 : 10)) return
      this.drag = p.piece
      c.style.cursor = 'grabbing'
      const at = this.onPlane(e, 0.32)
      if (at) this.pieces.hold(p.piece, Math.max(-5, Math.min(5, at.x)), Math.max(-5, Math.min(5, at.z)))
    })
    const up = (e: PointerEvent) => {
      const p = this.press
      if (!p || e.pointerId !== p.id) return
      this.press = null
      stage.yieldTo(null)
      c.style.cursor = ''
      const dragged = this.drag
      this.drag = null
      if (dragged && this.selected) {
        // a dragged piece goes where its base is, not where the pointer's ray ends
        const to = squareAt(dragged.position.x, dragged.position.z)
        const from = this.selected
        if (to && this.hand.movesFrom(from).some((m) => m.to === to)) {
          this.select(null)
          this.hand.play({ from, to }, true)
        } else {
          this.pieces.release(dragged, performance.now())
          this.select(null)
          if (to && to !== from) this.hand.refused(from, to)
        }
        return
      }
      if (Math.hypot(e.clientX - p.x, e.clientY - p.y) > 8) return // the camera was turned
      if (this.stones) {
        const at = this.goban.pointAt(this.aim(e))
        if (at !== null && this.stones.touch(at)) {
          // a finger covers small points: the first tap only aims
          if (e.pointerType === 'touch' && this.stones.aim(at)) return
          this.goban.hover(null, 'b')
          this.stones.place(at)
        }
        return
      }
      if (p.piece) {
        if (p.wasSelected) this.select(null)
        return
      }
      const to = this.target(e)
      const from = this.selected
      this.select(null)
      if (to && from) return this.hand.play({ from, to }, false)
      const man = this.pieceUnder(e)?.square ?? null
      const where = man ?? this.squareUnder(e)
      if (from && where && where !== from) this.hand.refused(from, where)
      else if (!from && where && this.pieces.at(where)) this.hand.refused(where, null)
    }
    c.addEventListener('pointerup', up)
    c.addEventListener('pointercancel', () => this.cancelDrag())
  }
  private cancelDrag() {
    if (this.drag) this.pieces.release(this.drag, performance.now())
    this.drag = null
    this.press = null
    this.stage.yieldTo(null)
    if (this.selected) this.select(null)
  }
}
