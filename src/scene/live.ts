/**
 * The go board live in 3D on an iPhone or iPad with the go network on the graphics card. The whole scene (`table.ts`)
 * beside the network had the browser end the page; this one, light enough to stand there, lived two test runs of ten
 * minutes (docs/iphone-gpu.md). It is the site's own go board, stones, bowls, table and rooms on a stage that draws
 * each frame once, straight to the page (`Stage`, `simple`). The chess board, men and clock are never made: chess
 * loads the page again with its own table. Anything added here takes memory beside the network, and has to be tried on
 * the phone (`#site-test&noscene&real`).
 */
import { Raycaster, SRGBColorSpace, TextureLoader, Vector2, type Texture } from 'three'
import type { GoSize } from '../go'
import { BACKDROPS, type BackdropName } from './backdrop'
import { Goban, type GoStand } from './goban'
import { GoOnly } from './goonly'
import { Ground } from './ground'
import { thickness } from './layout'
import { ROOMS } from './rooms'
import { Stage } from './stage'
import { lay, SURFACES, type Surface, type SurfaceName } from './surfaces'
import { enter, type Plan, type Stones, type Table } from './table'

const base = import.meta.env.BASE_URL
/** pixels of the board's picture to a unit of the board, some 1200 across, and how finely slanting pictures are read */
const FINE = 150
const SLANT = 4

const picture = async (file: string, colour: boolean): Promise<Texture> => {
  const t = await new TextureLoader().loadAsync(`${base}textures/${file}`)
  if (colour) t.colorSpace = SRGBColorSpace
  return t
}

export class LiveTable extends GoOnly {
  readonly goban: Goban
  private stones: Stones | null = null
  onframe: (busy: boolean) => void = () => {}

  private constructor(private canvas: HTMLCanvasElement, readonly stage: Stage, private ground: Ground, maple: Texture) {
    super()
    this.goban = new Goban(maple, FINE, SLANT)
    this.goban.group.visible = false
    stage.scene.add(this.goban.group)
    this.listen()
    const loop = () => {
      requestAnimationFrame(loop)
      const now = performance.now()
      const busy = this.goban.update(now)
      if (this.goban.group.visible) this.goban.shade()
      stage.tick(now, busy)
      this.onframe(busy)
    }
    requestAnimationFrame(loop)
  }

  static async open(canvas: HTMLCanvasElement, backdrop: BackdropName, progress: (f: number) => void = () => {}): Promise<LiveTable> {
    const stage = new Stage(canvas, true)
    const ground = new Ground(SLANT, null)
    stage.setGround(ground)
    let done = 0
    const step = <T>(p: Promise<T>) => p.then((v) => (progress(++done / 2), v))
    const [maple] = await Promise.all([step(picture('white_maple_veneer_color.webp', true)), step(enter(BACKDROPS[backdrop].room))])
    const table = new LiveTable(canvas, stage, ground, maple)
    await table.setBackdrop(backdrop)
    return table
  }
  /** As the page's table: it answers all that `main.ts` asks of one while go is played. */
  get asTable(): Table {
    return this as unknown as Table
  }

  playGo(size: GoSize | null, stones: Stones | null = null) {
    this.stones = size ? stones : null
    this.goban.group.visible = !!size
    this.goban.hover(null, 'b')
    if (!size) return this.stage.disturb()
    this.goban.setSize(size)
    const { half } = this.goban
    thickness.value = half.h
    this.ground.lower(half.h)
    this.ground.bear(half.x, half.z)
    this.stage.frameBoard(half)
    this.tall = null
    this.setBowls()
    this.stage.disturb()
  }
  setGoStand(stand: GoStand): boolean {
    const { size } = this.goban
    if (!this.goban.setStand(stand)) return false
    if (this.stones) this.playGo(size, this.stones)
    return true
  }
  /** Sets the go bowls out for the shape of the screen; says whether they moved, when the view should be framed again. */
  setBowls(): boolean {
    if (!this.stones) return false
    const tall = this.stage.camera.aspect < 0.8
    if (this.tall === tall) return false
    this.tall = tall
    this.goban.placeBowls(tall)
    // an upright screen has no room beside the board: the bowls there are seen only in part
    this.stage.frameAlso(tall || this.goban.bare ? [] : this.goban.bowlCorners())
    this.stage.disturb()
    return true
  }
  private tall: boolean | null = null

  /** As `Table.setPlan`. */
  setPlan(plan: Plan | null) {
    this.stage.setPlan(!!plan)
    this.goban.setBare(!!plan?.bare)
    this.tall = null
    this.setBowls()
    return Promise.resolve()
  }

  private wanted?: BackdropName
  /** Takes a moment when the room has to be downloaded first; the last choice wins. */
  async setBackdrop(name: BackdropName) {
    this.wanted = name
    const backdrop = BACKDROPS[name]
    const room = await enter(backdrop.room)
    await this.plank(name)
    if (this.wanted !== name) return
    this.stage.setRoom(ROOMS[backdrop.room], room)
    this.stage.setBackdrop(backdrop)
  }
  private wantedSurface: SurfaceName = 'background'
  async setSurface(name: SurfaceName) {
    this.wantedSurface = name
    const surface: Surface = SURFACES[name]
    const maps = surface.file ? await lay(surface, SLANT) : null
    if (this.wanted) await this.plank(this.wanted)
    if (this.wantedSurface !== name) return
    this.ground.setSurface(surface, maps)
    this.stage.disturb(false)
  }
  /** The room's own table of wood is fetched only where it is seen. */
  private async plank(name: BackdropName) {
    if (this.ground.wooden || BACKDROPS[name].colour || this.wantedSurface !== 'background') return
    const [table, tableNormal, tableRough] = await Promise.all([picture('wood_table_001_color.webp', true), picture('wood_table_001_normal.webp', false), picture('wood_table_001_rough.webp', false)])
    if (!this.ground.wooden) this.ground.setPlanks({ table, tableNormal, tableRough })
  }

  private ray = new Raycaster()
  private pointUnder(e: PointerEvent): number | null {
    const r = this.canvas.getBoundingClientRect()
    this.ray.setFromCamera(new Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), this.stage.camera)
    return this.goban.pointAt(this.ray.ray)
  }
  private listen() {
    const c = this.canvas
    let press: { x: number; y: number; id: number } | null = null
    c.addEventListener(
      'pointerdown',
      (e) => {
        // a second finger means the player wants the camera, not a stone
        press = press || e.button !== 0 ? null : { x: e.clientX, y: e.clientY, id: e.pointerId }
      },
      { capture: true },
    )
    c.addEventListener('pointercancel', () => (press = null))
    c.addEventListener('pointermove', (e) => {
      if (press || !this.stones || e.pointerType !== 'mouse') return
      const at = this.pointUnder(e)
      const can = at === null ? null : this.stones.touch(at)
      if (this.goban.hover(can === 'b' || can === 'w' ? at : null, can === 'w' ? 'w' : 'b')) this.stage.disturb(false)
      c.style.cursor = can ? 'pointer' : ''
    })
    c.addEventListener('pointerup', (e) => {
      const p = press
      if (!p || p.id !== e.pointerId) return
      press = null
      if (!this.stones || Math.hypot(e.clientX - p.x, e.clientY - p.y) > 8) return // the camera was turned
      const at = this.pointUnder(e)
      if (at === null || !this.stones.touch(at)) return
      if (e.pointerType === 'touch' && this.stones.aim(at)) return
      this.goban.hover(null, 'b')
      this.stones.place(at)
    })
  }
}
