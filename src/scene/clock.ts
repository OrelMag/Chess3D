/**
 * A mechanical chess clock beside the board, as clubs used with sets like this one:
 * a wooden case with a sloping front, two enamel dials, push buttons on top and a red flag on each dial.
 *
 * Each dial shows the time left the way such clocks did: the flag falls when the minute hand reaches twelve,
 * so ten minutes left reads ten to six. The minute hand lifts the flag over the last few minutes.
 *
 * Every change makes the picture gather its samples again, which keeps a slow graphics card busy for seconds.
 * So the hands turn in steps of two degrees, about every twenty seconds of a running clock,
 * and of half a degree in the last three minutes, while the flag rises.
 */
import {
  CanvasTexture,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Shape,
  ShapeGeometry,
  SRGBColorSpace,
  TorusGeometry,
  Vector3,
  CircleGeometry,
  type Color as ThreeColor,
  RepeatWrapping,
  type Texture,
} from 'three'
import type { Color } from 'chess.js'
import { BOARD, BOARD_H, MM } from './layout'

/** case: 180 mm long, 105 mm tall, 75 mm deep at the foot, the front leaning back 15 degrees */
const LONG = 180 * MM
const TALL = 105 * MM
const DEEP = 75 * MM
const LEAN = TALL * Math.tan((15 * Math.PI) / 180)
const DIAL = 28 * MM
/** dials and buttons, either side of the middle */
const APART = 45 * MM
const BUTTON = 10 * MM
const PRESS = 6 * MM
/** the clock's long side stands this far from the board */
const GAP = 0.3
/** where the clock stands, along the side of the board, for the captured men to keep clear of */
export const CLOCK_REACH = LONG / 2 + 0.3
export const CLOCK_X = BOARD / 2 + GAP + DEEP / 2

export interface ClockState {
  /** milliseconds left */
  left: Record<Color, number>
  /** the side whose clock runs, or is about to; null leaves the buttons as they are */
  running: Color | null
}

function dialFace(): Texture {
  const size = 512
  const c = document.createElement('canvas')
  c.width = c.height = size
  const g = c.getContext('2d')!
  const r = size / 2
  const enamel = g.createRadialGradient(r, r * 0.9, r * 0.1, r, r, r)
  enamel.addColorStop(0, '#f6efdf')
  enamel.addColorStop(1, '#e4d8bd')
  g.fillStyle = enamel
  g.fillRect(0, 0, size, size)
  g.translate(r, r)
  g.strokeStyle = g.fillStyle = '#1d1712'
  for (let i = 0; i < 60; i++) {
    const five = i % 5 === 0
    g.lineWidth = five ? 7 : 3
    g.beginPath()
    g.moveTo(0, -r * 0.93)
    g.lineTo(0, -r * (five ? 0.8 : 0.86))
    g.stroke()
    g.rotate(Math.PI / 30)
  }
  g.font = `${Math.round(r * 0.2)}px "Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif`
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  for (let h = 1; h <= 12; h++) {
    const a = (h / 12) * Math.PI * 2
    g.fillText(String(h), Math.sin(a) * r * 0.64, -Math.cos(a) * r * 0.64)
  }
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  t.anisotropy = 4
  return t
}

/** A tapering hand from the centre, `length` long and `width` wide at the hub, lying in its own plane. */
function hand(length: number, width: number): ExtrudeGeometry {
  const s = new Shape()
  s.moveTo(-width / 2, -length * 0.16)
  s.lineTo(width / 2, -length * 0.16)
  s.lineTo(width * 0.2, length)
  s.lineTo(-width * 0.2, length)
  s.closePath()
  return new ExtrudeGeometry(s, { depth: 0.6 * MM, bevelEnabled: false })
}

interface Dial {
  minute: Mesh
  hour: Mesh
  flag: Group
  button: Mesh
  /** shown angles, in steps, so that the hands turn only when they have moved enough */
  shown: string
  /** button travel: 0 up, 1 pressed */
  press: number
  pressTo: number
}

/** the bevel rounds every edge, and the case grows by it on all sides */
const BEVEL = 3 * MM
/** the top of the case, where the buttons stand */
const TOP = TALL + 2 * BEVEL
const buttonHeight = (press: number) => TOP + 7 * MM - PRESS * press

export class Clock {
  readonly group = new Group()
  /** the dial at +z and the one at -z, as the case is made */
  private ends: [Dial, Dial]
  private dials: Record<Color, Dial>
  private side: Color | null = null

  /** `plain` is the board's plain backdrop, which a lacquer reflects in place of a room that is not there */
  constructor(veneer: Texture, plain: { colour: { value: ThreeColor }; on: { value: number } }) {
    const wood = veneer.clone()
    wood.wrapS = wood.wrapT = RepeatWrapping
    wood.repeat.set(0.35, 0.35)
    wood.needsUpdate = true
    const caseWood = new MeshPhysicalMaterial({ map: wood, color: 0x8a6a55, roughness: 0.42, clearcoat: 0.6, clearcoatRoughness: 0.25 })
    // as on the board: before a plain colour, the lacquer shows that colour and not the window of the room
    caseWood.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { plainColour: plain.colour, plainOn: plain.on })
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 plainColour;\nuniform float plainOn;').replace(
        '#include <aomap_fragment>',
        /* glsl */ `#include <aomap_fragment>
        float nv = saturate(dot(geometryNormal, geometryViewDir));
        vec3 F = F_Schlick(material.clearcoatF0, material.clearcoatF90, nv);
        clearcoatSpecularIndirect = mix(clearcoatSpecularIndirect, clearcoatSpecularIndirect * 0.12 + plainColour * F, plainOn);
        reflectedLight.indirectSpecular = mix(reflectedLight.indirectSpecular, reflectedLight.indirectSpecular * 0.12 + plainColour * F * 0.35, plainOn);`,
      )
    }
    const brass = new MeshStandardMaterial({ color: 0xc9a45c, metalness: 1, roughness: 0.32 })
    const black = new MeshStandardMaterial({ color: 0x141110, metalness: 0.4, roughness: 0.45 })
    const red = new MeshStandardMaterial({ color: 0xb0241b, roughness: 0.5, side: DoubleSide })
    // the enamel lies under glass
    const enamel = new MeshPhysicalMaterial({ map: dialFace(), roughness: 0.6, clearcoat: 1, clearcoatRoughness: 0.04 })

    // the side view of the case, front to the right, raised along z
    const profile = new Shape()
    profile.moveTo(-DEEP / 2, 0)
    profile.lineTo(DEEP / 2, 0)
    profile.lineTo(DEEP / 2 - LEAN, TALL)
    profile.lineTo(-DEEP / 2, TALL)
    profile.closePath()
    const bevel = BEVEL
    const shell = new ExtrudeGeometry(profile, { depth: LONG - 2 * bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 1 })
    shell.translate(0, 0, -(LONG - 2 * bevel) / 2)
    const body = new Mesh(shell, caseWood)
    body.castShadow = body.receiveShadow = true
    // the bevel rounds the bottom edge too; the case is raised so that it stands on the table
    body.position.y = bevel
    this.group.add(body)

    const front = new Vector3(TALL, LEAN, 0).normalize()
    /** a point on the bevelled front at a height above the table, just proud of it */
    const onFront = (height: number) => {
      const t = (height - bevel - front.y * bevel) / TALL
      return new Vector3(DEEP / 2 + front.x * bevel - LEAN * t, height, 0).addScaledVector(front, 0.4 * MM)
    }
    const make = (z: number): Dial => {
      const at = onFront(TALL * 0.5 + bevel).setZ(z)
      const face = new Group()
      face.position.copy(at)
      face.lookAt(at.clone().add(front))
      const disc = new Mesh(new CircleGeometry(DIAL, 48), enamel)
      disc.receiveShadow = true
      const ring = new Mesh(new TorusGeometry(DIAL + 1.2 * MM, 1.6 * MM, 10, 48), brass)
      ring.castShadow = true
      const hour = new Mesh(hand(DIAL * 0.55, 3.2 * MM), black)
      const minute = new Mesh(hand(DIAL * 0.86, 2.4 * MM), black)
      hour.position.z = 0.8 * MM
      minute.position.z = 1.6 * MM
      const hub = new Mesh(new CylinderGeometry(1.6 * MM, 1.6 * MM, 1.4 * MM, 16), brass)
      hub.rotation.x = Math.PI / 2
      hub.position.z = 2.4 * MM
      // the flag: a lever on a pin just right of twelve, hanging over the numeral, with a red pennant at its foot
      const flag = new Group()
      flag.position.set(3 * MM, DIAL * 0.84, 2.6 * MM)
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
      flag.add(new Mesh(new ShapeGeometry(lever), black), new Mesh(new ShapeGeometry(pennant), red), pin)
      face.add(disc, ring, hour, minute, hub, flag)
      this.group.add(face)

      const button = new Mesh(new CylinderGeometry(BUTTON * 0.9, BUTTON, 14 * MM, 24), black)
      button.castShadow = true
      button.position.set(-LEAN / 2, buttonHeight(1), z)
      const collar = new Mesh(new CylinderGeometry(BUTTON * 1.3, BUTTON * 1.4, 2 * MM, 24), brass)
      collar.position.set(-LEAN / 2, TOP + 0.4 * MM, z)
      collar.castShadow = true
      this.group.add(button, collar)
      return { minute, hour, flag, button, shown: '', press: 1, pressTo: 1 }
    }
    this.ends = [make(APART), make(-APART)]
    this.dials = { w: this.ends[0], b: this.ends[1] }
    this.group.position.y = -BOARD_H
    this.group.visible = false
  }

  /** Stands the clock to the left of `player` as they sit, its face to the board. */
  place(player: Color) {
    if (player === this.side) return
    this.side = player
    this.group.position.x = player === 'w' ? -CLOCK_X : CLOCK_X
    // turned round on the other side, where the dial at -z is the one at White's end
    this.group.rotation.y = player === 'w' ? 0 : Math.PI
    const [plus, minus] = this.ends
    this.dials = player === 'w' ? { w: plus, b: minus } : { w: minus, b: plus }
    for (const d of this.ends) d.shown = ''
  }

  /** Shows the time left. Returns whether anything visible changed, and whether it moved enough to cast another shadow. */
  show(state: ClockState): { changed: boolean; shadow: boolean } {
    let changed = false
    let shadow = false
    for (const c of ['w', 'b'] as const) {
      const d = this.dials[c]
      const left = Math.max(0, state.left[c]) / 60_000
      // the flag falls at six o'clock: the time shown is six less the minutes left
      const shownMinutes = 360 - left
      // a turn of the minute hand in steps: 180 of two degrees, or 720 of half a degree at the end
      const steps = left < 3 ? 720 : 180
      const minute = Math.round(((shownMinutes % 60) / 60) * steps) / steps
      // the hour hand moves with the minute hand, a twelfth as far
      const hour = (Math.floor(shownMinutes / 60) + minute) / 12
      // the minute hand meets the flag over the last three minutes and lets it go at twelve
      const lift = left > 0 && left < 3 ? Math.round((1 - left / 3) * 12) / 12 : 0
      const key = `${minute}:${hour}:${lift}`
      if (key !== d.shown) {
        d.shown = key
        d.minute.rotation.z = -minute * Math.PI * 2
        d.hour.rotation.z = -hour * Math.PI * 2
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
