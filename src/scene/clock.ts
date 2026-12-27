/**
 * A mechanical chess clock beside the board, as clubs used with sets like this one:
 * a polished wooden case with a sloping front on a plinth, two enamel dials under domed glass,
 * plunger buttons on top, knobs for winding and setting at the back, and a red flag on each dial.
 *
 * Each dial shows the time left the way such clocks did: the flag falls when the minute hand reaches twelve,
 * so ten minutes left reads ten to six. The minute hand lifts the flag over the last three minutes,
 * which the dial marks in red.
 *
 * A slim red seconds hand ticks once a second on the clock that runs, so that it is plain that it runs:
 * a minute hand turns only six degrees a minute, and a clock that showed nothing more looked stopped.
 * Every tick makes the picture gather its samples again, so a timed game keeps the graphics card working;
 * the minute hand and the flag move with the same ticks, which cost nothing more.
 */
import {
  AdditiveBlending,
  CanvasTexture,
  CircleGeometry,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  RepeatWrapping,
  RingGeometry,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  SRGBColorSpace,
  TorusGeometry,
  Vector3,
  type Color as ThreeColor,
  type Material,
  type Texture,
} from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type { Color } from 'chess.js'
import { sharpen } from './fine'
import { BOARD, MM, thickness } from './layout'
import { inPage } from './slab'

/** case: 180 mm long, 105 mm tall, 75 mm deep at the foot, the front leaning back 15 degrees */
const LONG = 180 * MM
const TALL = 105 * MM
const DEEP = 75 * MM
const LEAN = TALL * Math.tan((15 * Math.PI) / 180)
/** the edges are rounded this much, and the case grows by it on every side */
const BEVEL = 5 * MM
/** the plinth under the case */
const PLINTH = 7 * MM
const LIP = 4 * MM
const DIAL = 28 * MM
/** dials and buttons, either side of the middle */
const APART = 45 * MM
const PRESS = 6 * MM
/** the top of the case, where the buttons stand */
const TOP = PLINTH + TALL + 2 * BEVEL
const buttonHeight = (press: number) => TOP + 9 * MM - PRESS * press
/** turned this far from facing the board toward the player, so that the dials read from the seat */
const TURN = (30 * Math.PI) / 180

/** how far the turned clock reaches from its middle, across the table and along the board */
const HALF_DEEP = DEEP / 2 + BEVEL + LIP
const HALF_LONG = LONG / 2 + LIP
const ACROSS = HALF_LONG * Math.sin(TURN) + HALF_DEEP * Math.cos(TURN)
const ALONG = HALF_LONG * Math.cos(TURN) + HALF_DEEP * Math.sin(TURN)
/** its nearest corner stands this far from the board */
const GAP = 0.25
export const CLOCK_X = BOARD / 2 + GAP + ACROSS
/** how far the clock reaches each way along the side of the board, for the captured men to keep clear of */
export const CLOCK_REACH = ALONG + 0.3
/** how far from the middle the clock stands across the board on an upright screen: past two rows of captured men */
const CLOCK_Z = BOARD / 2 + 0.75 + 0.95 + 0.39 + 0.35 + HALF_DEEP

export interface ClockState {
  /** milliseconds left */
  left: Record<Color, number>
  /** the side whose clock runs, or is about to; null leaves the buttons as they are */
  running: Color | null
}

type Plain = { colour: { value: ThreeColor }; on: { value: number } }
/** As on the board: before a plain colour, polish and glass show that colour and not the window of a room that is not there. */
function followBackdrop(material: Material, plain: Plain, coated: boolean) {
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { plainColour: plain.colour, plainOn: plain.on })
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 plainColour;\nuniform float plainOn;').replace(
      '#include <aomap_fragment>',
      /* glsl */ `#include <aomap_fragment>
      float nv = saturate(dot(geometryNormal, geometryViewDir));
      ${coated ? 'clearcoatSpecularIndirect = mix(clearcoatSpecularIndirect, clearcoatSpecularIndirect * 0.12 + plainColour * F_Schlick(material.clearcoatF0, material.clearcoatF90, nv), plainOn);' : ''}
      reflectedLight.indirectSpecular = mix(reflectedLight.indirectSpecular, reflectedLight.indirectSpecular * 0.12 + plainColour * F_Schlick(vec3(0.04), 1.0, nv) * 0.35, plainOn);`,
    )
  }
}

/** The enamel: minute track, numerals, a red arc over the last three minutes and the maker's line. */
function dialFace(): Texture {
  const size = 1024
  const c = document.createElement('canvas')
  c.width = c.height = size
  const g = inPage(c)
  const r = size / 2
  const enamel = g.createRadialGradient(r, r * 0.85, r * 0.1, r, r, r)
  enamel.addColorStop(0, '#f8f2e4')
  enamel.addColorStop(1, '#e2d6bb')
  g.fillStyle = enamel
  g.fillRect(0, 0, size, size)
  g.translate(r, r)
  // the flag falls at twelve: the minutes before it are marked in red
  g.strokeStyle = '#b3261c'
  g.lineWidth = r * 0.07
  g.beginPath()
  g.arc(0, 0, r * 0.885, -Math.PI / 2 - (3 / 60) * Math.PI * 2, -Math.PI / 2)
  g.stroke()
  g.strokeStyle = g.fillStyle = '#1d1712'
  // the minute track between two fine rings
  g.lineWidth = r * 0.008
  for (const ring of [0.93, 0.84]) {
    g.beginPath()
    g.arc(0, 0, r * ring, 0, Math.PI * 2)
    g.stroke()
  }
  for (let i = 0; i < 60; i++) {
    const five = i % 5 === 0
    g.lineWidth = r * (five ? 0.022 : 0.009)
    g.beginPath()
    g.moveTo(0, -r * 0.93)
    g.lineTo(0, -r * (five ? 0.8 : 0.84))
    g.stroke()
    g.rotate(Math.PI / 30)
  }
  const serif = '"Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif'
  g.font = `${Math.round(r * 0.17)}px ${serif}`
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  for (let h = 1; h <= 12; h++) {
    const a = (h / 12) * Math.PI * 2
    g.fillText(String(h), Math.sin(a) * r * 0.66, -Math.cos(a) * r * 0.66)
  }
  g.font = `${Math.round(r * 0.07)}px ${serif}`
  g.fillText('S T A U N T O N', 0, r * 0.3)
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  t.anisotropy = 8
  return t
}

/** A hand from the centre, `length` long and `width` wide at the hub, with a short tail, lying in its own plane. */
function hand(length: number, width: number, tail: number): ExtrudeGeometry {
  const s = new Shape()
  s.moveTo(-width * 0.7, -tail)
  s.lineTo(width * 0.7, -tail)
  s.lineTo(width / 2, 0)
  s.lineTo(width * 0.18, length)
  s.lineTo(-width * 0.18, length)
  s.lineTo(-width / 2, 0)
  s.closePath()
  return new ExtrudeGeometry(s, { depth: 0.5 * MM, bevelEnabled: false })
}

interface Dial {
  second: Mesh
  minute: Mesh
  hour: Mesh
  flag: Group
  button: Group
  /** the whole second shown, so that the hands turn only once a second */
  shown: number
  /** button travel: 0 up, 1 pressed */
  press: number
  pressTo: number
}

export class Clock {
  readonly group = new Group()
  /** the dial at +z and the one at -z, as the case is made */
  private ends: [Dial, Dial]
  private dials: Record<Color, Dial>
  /** the player and the shape of the screen it was placed for */
  private side = ''

  /** `plain` is the board's plain backdrop, which polish and glass reflect in place of a room that is not there */
  constructor(veneer: Texture, plain: Plain) {
    const wood = veneer.clone()
    wood.wrapS = wood.wrapT = RepeatWrapping
    wood.repeat.set(0.35, 0.35)
    wood.needsUpdate = true
    const caseWood = new MeshPhysicalMaterial({ map: wood, color: 0x6b4a38, roughness: 0.34, clearcoat: 0.85, clearcoatRoughness: 0.12 })
    followBackdrop(caseWood, plain, true)
    const plinthWood = new MeshPhysicalMaterial({ map: wood, color: 0x4a3226, roughness: 0.4, clearcoat: 0.6, clearcoatRoughness: 0.2 })
    followBackdrop(plinthWood, plain, true)
    const brass = new MeshStandardMaterial({ color: 0xc9a45c, metalness: 1, roughness: 0.3 })
    const bakelite = new MeshPhysicalMaterial({ color: 0x0f0c0b, roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.15 })
    followBackdrop(bakelite, plain, true)
    const steel = new MeshStandardMaterial({ color: 0x15120f, metalness: 0.6, roughness: 0.35 })
    const red = new MeshStandardMaterial({ color: 0xb0241b, roughness: 0.5, side: DoubleSide })
    const enamel = new MeshStandardMaterial({ map: dialFace(), roughness: 0.55 })
    enamel.onBeforeCompile = sharpen
    // glass adds only its reflections, so the dial shows through it at no cost
    const glass = new MeshStandardMaterial({ color: 0x000000, roughness: 0.03, transparent: true, depthWrite: false, blending: AdditiveBlending })
    followBackdrop(glass, plain, false)

    const plinth = new Mesh(new RoundedBoxGeometry(2 * HALF_DEEP, PLINTH, 2 * HALF_LONG, 3, 2 * MM), plinthWood)
    plinth.position.set(0, PLINTH / 2, 0)
    plinth.castShadow = plinth.receiveShadow = true
    this.group.add(plinth)

    // the side view of the case, front to the right, raised along z
    const profile = new Shape()
    profile.moveTo(-DEEP / 2, 0)
    profile.lineTo(DEEP / 2, 0)
    profile.lineTo(DEEP / 2 - LEAN, TALL)
    profile.lineTo(-DEEP / 2, TALL)
    profile.closePath()
    const shell = new ExtrudeGeometry(profile, { depth: LONG - 2 * BEVEL, bevelEnabled: true, bevelThickness: BEVEL, bevelSize: BEVEL, bevelSegments: 5, curveSegments: 1 })
    shell.translate(0, 0, -(LONG - 2 * BEVEL) / 2)
    const body = new Mesh(shell, caseWood)
    body.castShadow = body.receiveShadow = true
    body.position.y = PLINTH + BEVEL
    this.group.add(body)

    const front = new Vector3(TALL, LEAN, 0).normalize()
    /** a point on the rounded front at a height above the table, just proud of it */
    const onFront = (height: number) => {
      const t = (height - PLINTH - BEVEL - front.y * BEVEL) / TALL
      return new Vector3(DEEP / 2 + front.x * BEVEL - LEAN * t, height, 0).addScaledVector(front, 0.4 * MM)
    }
    const make = (z: number): Dial => {
      const at = onFront(PLINTH + BEVEL + TALL * 0.5).setZ(z)
      const face = new Group()
      face.position.copy(at)
      face.lookAt(at.clone().add(front))
      const disc = new Mesh(new CircleGeometry(DIAL, 64), enamel)
      disc.receiveShadow = true
      // a brass bezel: a flat flange and a rolled rim
      const flange = new Mesh(new RingGeometry(DIAL, DIAL + 4.6 * MM, 64), brass)
      flange.position.z = 0.1 * MM
      const rim = new Mesh(new TorusGeometry(DIAL + 1.6 * MM, 1.8 * MM, 12, 64), brass)
      rim.position.z = 0.8 * MM
      rim.castShadow = true
      const hour = new Mesh(hand(DIAL * 0.55, 3 * MM, 3 * MM), steel)
      const minute = new Mesh(hand(DIAL * 0.86, 2.2 * MM, 5 * MM), steel)
      // over the others, with a long tail that balances it, as on a watch
      const second = new Mesh(hand(DIAL * 0.92, 1.1 * MM, 8 * MM), red)
      hour.position.z = 0.6 * MM
      minute.position.z = 1.2 * MM
      second.position.z = 1.8 * MM
      const hub = new Mesh(new CylinderGeometry(1.4 * MM, 1.4 * MM, 1.2 * MM, 16), brass)
      hub.rotation.x = Math.PI / 2
      hub.position.z = 2 * MM
      // the flag: a lever on a pin just right of twelve, hanging over the numeral, with a red pennant at its foot
      const flag = new Group()
      flag.position.set(3 * MM, DIAL * 0.84, 2.4 * MM)
      const lever = new Shape()
      lever.moveTo(-0.35 * MM, 0)
      lever.lineTo(0.35 * MM, 0)
      lever.lineTo(0.35 * MM, -7 * MM)
      lever.lineTo(-0.35 * MM, -7 * MM)
      lever.closePath()
      const pennant = new Shape()
      pennant.moveTo(0.35 * MM, -3.5 * MM)
      pennant.lineTo(4.2 * MM, -5.2 * MM)
      pennant.lineTo(0.35 * MM, -7 * MM)
      pennant.closePath()
      const pin = new Mesh(new CylinderGeometry(0.8 * MM, 0.8 * MM, 1 * MM, 12), brass)
      pin.rotation.x = Math.PI / 2
      flag.add(new Mesh(new ShapeGeometry(lever), steel), new Mesh(new ShapeGeometry(pennant), red), pin)
      // a shallow dome of glass over it all, 4 mm high at the middle
      const rise = 4 * MM
      const sphere = (DIAL * DIAL + rise * rise) / (2 * rise)
      const dome = new Mesh(new SphereGeometry(sphere, 64, 8, 0, Math.PI * 2, 0, Math.asin(DIAL / sphere)), glass)
      dome.rotation.x = Math.PI / 2
      dome.position.z = 4.2 * MM - sphere
      dome.renderOrder = 1
      face.add(disc, flange, rim, hour, minute, second, hub, flag, dome)
      this.group.add(face)

      // a plunger: a steel shaft through a brass collar, with a black cap
      const button = new Group()
      const shaft = new Mesh(new CylinderGeometry(3 * MM, 3 * MM, 12 * MM, 20), brass)
      shaft.position.y = -6 * MM
      const cap = new Mesh(new CylinderGeometry(7 * MM, 7.5 * MM, 4 * MM, 32), bakelite)
      cap.position.y = 2 * MM
      // a low dome over the whole cap
      const bow = 7 * MM / Math.sin(0.6)
      const crown = new Mesh(new SphereGeometry(bow, 32, 6, 0, Math.PI * 2, 0, 0.6), bakelite)
      crown.position.y = 4 * MM - bow * Math.cos(0.6)
      for (const m of [shaft, cap, crown]) m.castShadow = true
      button.add(shaft, cap, crown)
      button.position.set(-LEAN / 2, buttonHeight(1), z)
      const collar = new Mesh(new CylinderGeometry(5 * MM, 6 * MM, 2 * MM, 32), brass)
      collar.position.set(-LEAN / 2, TOP + 0.6 * MM, z)
      collar.castShadow = true
      this.group.add(button, collar)

      // at the back, a knurled key to wind the movement and a smaller knob to set the hands
      const back = -DEEP / 2 - BEVEL
      const key = new Mesh(new CylinderGeometry(6 * MM, 6 * MM, 6 * MM, 28), brass)
      key.rotation.z = Math.PI / 2
      key.position.set(back - 3 * MM, PLINTH + BEVEL + TALL * 0.42, z)
      const grip = new Mesh(new RoundedBoxGeometry(3 * MM, 14 * MM, 3 * MM, 2, 1 * MM), brass)
      grip.position.set(back - 7 * MM, PLINTH + BEVEL + TALL * 0.42, z)
      const setter = new Mesh(new CylinderGeometry(4 * MM, 4 * MM, 4 * MM, 24), brass)
      setter.rotation.z = Math.PI / 2
      setter.position.set(back - 2 * MM, PLINTH + BEVEL + TALL * 0.76, z)
      for (const m of [key, grip, setter]) m.castShadow = true
      this.group.add(key, grip, setter)
      return { second, minute, hour, flag, button, shown: NaN, press: 1, pressTo: 1 }
    }
    this.ends = [make(APART), make(-APART)]
    this.dials = { w: this.ends[0], b: this.ends[1] }
    this.group.position.y = -thickness.value
    this.group.visible = false
  }

  /**
   * Stands the clock to the left of `player` as they sit, beside the middle of the board, turned partly toward them.
   * On an upright screen there is no room beside the board, so it stands across it, beyond the captured men, facing them.
   */
  place(player: Color, tall: boolean) {
    const key = `${player}${tall}`
    if (key === this.side) return
    this.side = key
    const away = player === 'w' ? -1 : 1
    this.group.position.set(tall ? 0 : away * CLOCK_X, -thickness.value, tall ? away * CLOCK_Z : 0)
    // facing +x is facing the board from the left of White; on the other side it is turned round
    this.group.rotation.y = tall ? away * (Math.PI / 2) : player === 'w' ? -TURN : Math.PI - TURN
    // the dial at +z is at White's end on White's side, and at Black's end on the other
    const [plus, minus] = this.ends
    this.dials = player === 'w' ? { w: plus, b: minus } : { w: minus, b: plus }
    for (const d of this.ends) d.shown = NaN
  }

  /** The corners of the space the clock takes, for the camera to keep it in the picture. */
  corners(): Vector3[] {
    this.group.updateMatrixWorld()
    const points: Vector3[] = []
    for (const x of [-HALF_DEEP - 9 * MM, HALF_DEEP]) for (const y of [0, TOP + 12 * MM]) for (const z of [-HALF_LONG, HALF_LONG]) points.push(new Vector3(x, y, z).applyMatrix4(this.group.matrixWorld))
    return points
  }

  /** Shows the time left. Returns whether anything visible changed, and whether it moved enough to cast another shadow. */
  show(state: ClockState): { changed: boolean; shadow: boolean } {
    let changed = false
    let shadow = false
    for (const c of ['w', 'b'] as const) {
      const d = this.dials[c]
      // whole seconds left, as the screen counts them
      const left = Math.ceil(Math.max(0, state.left[c]) / 1000)
      // the flag falls at six o'clock: the time shown is six hours less the time left
      const shown = 6 * 3600 - left
      if (shown !== d.shown) {
        d.shown = shown
        // the minute hand meets the flag over the last three minutes and lets it go at twelve
        const lift = left > 0 && left < 180 ? 1 - left / 180 : 0
        d.second.rotation.z = -((shown % 60) / 60) * Math.PI * 2
        d.minute.rotation.z = -((shown % 3600) / 3600) * Math.PI * 2
        d.hour.rotation.z = -((shown % 43200) / 43200) * Math.PI * 2
        // swung up to the right by the hand coming from eleven, until it slips off at twelve and drops
        d.flag.rotation.z = lift * 1.3
        changed = true
      }
      // the button of the clock that runs is up, because the other side pressed theirs down; at the end they stay as they were
      if (state.running === null) continue
      const to = state.running === c ? 0 : 1
      if (to !== d.pressTo) {
        d.pressTo = to
        shadow = changed = true
      }
    }
    return { changed, shadow }
  }

  /** Moves the buttons on their way. Returns true while they move. */
  update(dt: number): boolean {
    let busy = false
    for (const d of Object.values(this.dials)) {
      if (d.press === d.pressTo) continue
      const step = dt / 90
      d.press = d.press < d.pressTo ? Math.min(d.pressTo, d.press + step) : Math.max(d.pressTo, d.press - step)
      d.button.position.y = buttonHeight(d.press)
      busy = true
    }
    return busy
  }
}
