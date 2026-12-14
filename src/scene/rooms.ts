/** The rooms the board can stand in.  Each brings its own light, and is downloaded when it is first needed. */
import { Vector3 } from 'three'

export interface Room {
  file: string
  /**
   * The key light: where it comes from, its colour and strength.  It may stand anywhere at about
   * this distance, but it keeps the size of the window in `shadow.ts`, which the shadows rely on.
   */
  from: Vector3
  colour: number
  strength: number
  /** how bright the room itself is, as light on the set and as a picture behind it */
  glow: number
  behind: number
  exposure: number
  /** turns the picture about the board, in radians */
  turn: number
}

const window = new Vector3(-7.2, 9.2, -5.2)

export const ROOMS = {
  day: {
    file: 'combination_room_1k.hdr',
    from: window,
    colour: 0xffeed6,
    strength: 3.5,
    glow: 0.55,
    behind: 0.5,
    exposure: 1.06,
    // its tall window stands where the key light comes from
    turn: Math.PI * 0.25 - Math.atan2(window.z, window.x),
  },
  evening: {
    file: 'fireplace_1k.hdr',
    from: new Vector3(6.4, 9.6, -5.4),
    colour: 0xffd3a1,
    strength: 3.4,
    glow: 0.9,
    behind: 0.6,
    exposure: 1.1,
    // sofa and curtains behind Black, the dark of the hearth behind White
    turn: 4.2,
  },
} satisfies Record<string, Room>
export type RoomName = keyof typeof ROOMS
