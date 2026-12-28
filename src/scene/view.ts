/**
 * Where the board is seen from: the camera, the player's hand on it, the set views and the framing of a board in what
 * the page leaves free. Shared by the stage in 3D (`stage.ts`) and by the go board drawn by hand (`flat.ts`), whose
 * drawing so falls exactly on its photographs.
 */
import { MOUSE, PerspectiveCamera, TOUCH, Vector2, Vector3 } from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'

/** how far from straight above the board in 2D is seen, in radians: just enough to say which way is up */
const LEVEL = 0.001

export abstract class View {
  readonly camera = new PerspectiveCamera(30, 1, 0.5, 120)
  readonly controls: OrbitControls
  /** a turn of the camera to a set view, which also brings a panned view back to the middle of the board */
  protected glide: { from: Vector3; to: Vector3; start: number; length: number; leanFrom: Vector2; leanTo: Vector2; aimFrom: Vector3; aimTo: Vector3 } | null = null
  /** photo mode: the camera roams freely and keeps the player's framing */
  protected posing: { position: Vector3; target: Vector3; aspect: number } | null = null
  /** CSS pixels at the right covered by the panel; the board is centred in the rest */
  inset: () => number = () => 0
  /** CSS pixels at the top covered by a card on an upright phone: a board that reaches under it is moved down, as far as there is room */
  over: () => number = () => 0
  /** how far it was moved, as a share of the picture's height */
  lowered = 0
  /** half the width and depth of a board other than the chess board, which the view then fits instead */
  protected field: { x: number; z: number; h: number } | null = null
  /** Fits the view to another board from now on (half its width and depth, and its height), or to the chess board with null; the next view makes room. */
  frameBoard(half: { x: number; z: number; h: number } | null) {
    this.field = half
    // a small go board may be seen from closer than the chess board
    if (!this.posing) this.controls.minDistance = this.nearest
  }
  /** the chess board on an upright screen, whose width decides how large it is */
  protected get upright() {
    return !this.field && this.camera.aspect < 0.8
  }
  protected get nearest() {
    return this.field || this.plan ? 3 : 7
  }
  /**
   * Leaves the board where it is while a man is held, by the mouse or a finger, and takes it back with null. A finger is
   * still followed, though it moves nothing: a second one beside it then zooms, as from anywhere on the board.
   */
  yieldTo(pointer: string | null) {
    this.controls.enabled = pointer === null || pointer === 'touch'
    this.controls.touches.ONE = pointer === 'touch' ? null : this.plan ? TOUCH.PAN : TOUCH.ROTATE
  }
  /** the board in 2D: see `setPlan` */
  protected plan = false
  /**
   * The board in 2D: seen from straight above and never tilted. Dragging slides it, with one finger too, and it is
   * zoomed about the pointer. The next view goes there, or back.
   */
  setPlan(on: boolean) {
    if (on === this.plan) return
    this.plan = on
    const { controls } = this
    controls.enableRotate = !on
    controls.zoomToCursor = on
    controls.minPolarAngle = on ? LEVEL : 0.02
    controls.mouseButtons.LEFT = on ? MOUSE.PAN : MOUSE.ROTATE
    // the right button draws arrows there (`main.ts`)
    controls.mouseButtons.RIGHT = on ? null : MOUSE.PAN
    this.yieldTo(null)
    if (!this.posing) controls.minDistance = this.nearest
  }

  /** what else on the table must stay in the picture, such as the chess clock */
  protected also: Vector3[] = []
  /** Keeps these points in the picture from now on; the next view or resize makes room for them. */
  frameAlso(points: Vector3[]) {
    this.also = points
  }

  /**
   * Where the board, and whatever else is asked for, falls across the picture from a distance:
   * the outermost points on each side, from -1 to 1 before the picture is shifted.
   */
  protected spread(d: number, polar: number, azimuth: number): { left: number; right: number; top: number; bottom: number } {
    const c = this.camera.clone()
    c.clearViewOffset()
    c.position.setFromSphericalCoords(d, polar, azimuth)
    c.lookAt(0, 0, 0)
    c.updateMatrixWorld()
    // an upright phone has no width to spare: the letters stay in the picture and the frame's rim may leave it
    const rim = this.upright ? 4.5 : 4.9
    const wide = this.camera.aspect > 1.25 ? (this.plan ? 5.6 : 6) : rim // room for the captured men, if there is any
    const f = this.field
    // the men taken and the tops of the far men lie the same way about whoever is looking: Black saw his board larger, with its rim behind his name
    const near = Math.cos(azimuth) < 0 ? -1 : 1
    // with nothing beside it, the go board in 2D fills the picture
    const by = this.plan && !this.also.length ? 0.08 : 0.4
    const corners = (
      f
        ? [[-f.x - by, 0, f.z + by], [f.x + by, 0, f.z + by], [-f.x - by, 0, -f.z - by], [f.x + by, 0, -f.z - by], [-f.x, -f.h, f.z], [f.x, -f.h, f.z], [-f.x, -f.h, -f.z], [f.x, -f.h, -f.z]]
        : [[-wide, 0, near * rim], [wide, 0, near * rim], [-rim, 0, -near * rim], [rim, 0, -near * rim], [-3.5, 1.75, -near * 3.5], [3.5, 1.75, -near * 3.5]]
    ).map((p) => new Vector3(...p))
    let [left, right, top, bottom] = [Infinity, -Infinity, -Infinity, Infinity]
    for (const p of [...corners, ...this.also]) {
      const q = p.clone().project(c)
      left = Math.min(left, q.x)
      right = Math.max(right, q.x)
      top = Math.max(top, q.y)
      bottom = Math.min(bottom, q.y)
    }
    return { left, right, top, bottom }
  }

  /**
   * Distance at which the whole board, and whatever else is asked for, fits the window as seen from `azimuth`,
   * and how far the picture then leans sideways, as a share of its width, to keep them all beside the panel.
   * Without a clock the board is centred and nothing leans. A go board, which may stand high on its feet, leans up or
   * down as well, so that the whole of it fills the picture; not on an upright screen, whose width decides.
   */
  protected fit(polar: number, azimuth = this.controls.getAzimuthalAngle()): { distance: number; lean: Vector2 } {
    const middling = !!this.field && this.camera.aspect > 0.8
    const room = 1.92 - (2 * this.inset()) / this.canvas.clientWidth
    let [near, far] = [2.5, 60]
    for (let i = 0; i < 24; i++) {
      const d = (near + far) / 2
      const { left, right, top, bottom } = this.spread(d, polar, azimuth)
      if (right - left <= room && (middling ? top - bottom < 1.8 : top < 0.9 && bottom > -0.9)) far = d
      else near = d
    }
    const { left, right, top, bottom } = this.spread(far, polar, azimuth)
    const h = this.canvas.clientHeight
    const by = Math.max(0, Math.min(this.over() - ((1 - top) / 2) * h, ((1 + bottom) / 2) * h - 4)) / h
    // a card on the board's far edge alone hides no point, and does not move it
    this.lowered = by > 0.06 ? by : 0
    return { distance: far, lean: new Vector2(this.also.length ? (left + right) / 4 : 0, (middling ? -(top + bottom) / 4 : 0) - this.lowered) }
  }
  /** shares of the picture's width and height by which it leans; see `fit` */
  protected lean = new Vector2()
  protected setLean(lean: Vector2) {
    this.lean = lean
    this.aim(0, 0)
  }

  view(side: 'w' | 'b', kind: 'seat' | 'top', now: number, animate = true) {
    // the chess board is seen from higher up on an upright screen, where it then fills more of the height
    const polar = this.plan ? LEVEL : kind === 'top' ? 0.03 : this.camera.aspect >= 0.8 ? 0.9 : this.upright ? 0.4 : 0.6
    const azimuth = side === 'w' ? 0 : Math.PI
    const whole = this.fit(polar, azimuth)
    this.fitted = this.camera.aspect
    // a part of the board stands in the middle, and nothing beside it needs room
    const aim = this.near ? new Vector3(this.near.x, 0, this.near.z) : new Vector3()
    const lean = this.near ? new Vector2() : whole.lean
    const to = new Vector3(whole.distance * (this.near?.share ?? 1), polar, azimuth)
    if (!animate) {
      this.glide = null
      this.setLean(lean)
      this.controls.target.copy(aim)
      return this.place(to)
    }
    const from = new Vector3(this.controls.getDistance(), this.controls.getPolarAngle(), this.controls.getAzimuthalAngle())
    while (to.z - from.z > Math.PI) to.z -= 2 * Math.PI
    while (to.z - from.z < -Math.PI) to.z += 2 * Math.PI
    this.glide = { from, to, start: now, length: 900, leanFrom: this.lean, leanTo: lean, aimFrom: this.controls.target.clone(), aimTo: aim }
  }
  /** Moves the board out from under a card, or back, and leaves the view as the player has it. */
  makeWay(now: number) {
    if (this.posing || this.near) return
    const from = new Vector3(this.controls.getDistance(), this.controls.getPolarAngle(), this.controls.getAzimuthalAngle())
    const to = this.glide?.to ?? from.clone()
    const { lean } = this.fit(to.y, to.z)
    this.glide = { from, to, start: now, length: 500, leanFrom: this.lean, leanTo: lean, aimFrom: this.controls.target.clone(), aimTo: this.glide?.aimTo ?? this.controls.target.clone() }
  }
  protected near: { x: number; z: number; share: number } | null = null
  /** Looks at a part of the board from now on, about a point and from a share of the distance, or at all of it with null; the next view goes there. */
  focus(near: { x: number; z: number; share: number } | null) {
    this.near = near
  }
  protected place({ x: distance, y: polar, z: azimuth }: Vector3) {
    this.camera.position.setFromSphericalCoords(distance, polar, azimuth).add(this.controls.target)
    this.controls.update()
    this.refresh()
  }

  /** Points the film: shifted for the panel, and by a fraction of a pixel (dx, dy). */
  protected aim(dx: number, dy: number) {
    const { w, h, ratio } = this.page()
    const inset = this.posing ? 0 : this.inset()
    const lean = this.posing ? new Vector2() : this.lean
    this.camera.setViewOffset(w, h, (inset / 2) * ratio + lean.x * w + dx, lean.y * h + dy, w, h)
  }

  /** Something about the view changed: the picture must be made again. */
  protected abstract refresh(): void
  /** the size of the picture in pixels, and how many of them a CSS pixel has */
  protected abstract page(): { w: number; h: number; ratio: number }

  constructor(protected canvas: HTMLCanvasElement) {
    this.controls = new OrbitControls(this.camera, canvas)
    Object.assign(this.controls, {
      enableDamping: true,
      dampingFactor: 0.07,
      // slides along the table rather than up the screen, so the board stays where it lies
      enablePan: true,
      screenSpacePanning: false,
      minDistance: 7,
      maxDistance: 44,
      minPolarAngle: 0.02,
      maxPolarAngle: 1.42,
      rotateSpeed: 0.6,
    })
    this.controls.target.set(0, 0, 0)
    this.controls.addEventListener('change', () => this.refresh())
    this.controls.addEventListener('start', () => (this.glide = null))
  }

  /** the shape of the picture that the board was last fitted to */
  private fitted: number | null = null
  /**
   * The picture took another shape than `before`: the board is fitted to it. What counts is the shape it was last fitted
   * to, for a window drawn narrower by its edge changes by a hair at a time, and the board once ran out of the picture so.
   */
  protected reshape(before: number) {
    if (!this.posing && Math.abs((this.fitted ?? before) - this.camera.aspect) > 0.15) {
      this.fitted = this.camera.aspect
      // a turn under way is on its way to a view for the old shape: it ends here, in the one for the new
      const { y: polar, z: azimuth } = this.glide?.to ?? { y: this.controls.getPolarAngle(), z: this.controls.getAzimuthalAngle() }
      this.glide = null
      // the board is fitted to the new shape about its middle
      this.controls.target.set(0, 0, 0)
      const { distance, lean } = this.fit(polar, azimuth)
      this.setLean(lean)
      this.place(new Vector3(distance, polar, azimuth))
    }
  }

  /** Moves the camera on its way, once a display frame. */
  protected steer(now: number) {
    {
      const { target } = this.controls
      const { x, y, z } = target
      // stay near the board and above it; at the table the middle of the view stays on the board
      const [side, top] = this.posing ? [6, 1.6] : [4, 0]
      target.set(Math.max(-side, Math.min(side, x)), Math.max(0, Math.min(top, y)), Math.max(-side, Math.min(side, z)))
      this.camera.position.add(new Vector3().subVectors(target, new Vector3(x, y, z)))
    }
    if (this.glide) {
      const t = Math.min(1, (now - this.glide.start) / this.glide.length)
      const k = t * t * (3 - 2 * t)
      this.controls.target.lerpVectors(this.glide.aimFrom, this.glide.aimTo, k)
      this.setLean(this.glide.leanFrom.clone().lerp(this.glide.leanTo, k))
      this.place(new Vector3().lerpVectors(this.glide.from, this.glide.to, k))
      if (t === 1) this.glide = null
    } else this.controls.update()
  }
}
