/** What surrounds the board.  The light stays the same, so the wood does too. */
import { Color } from 'three'

export interface Backdrop {
  name: string
  /** `null` shows the room and its wooden table */
  colour: Color | null
  /** whether the board stands on a surface of that colour or on nothing at all */
  ground: boolean
  /** the page needs dark lettering in front of it */
  pale?: boolean
}

const plain = (name: string, hex: string, pale = false): Backdrop => ({ name, colour: new Color(hex), ground: true, pale })

export const BACKDROPS = {
  room: { name: 'Room', colour: null, ground: true } as Backdrop,
  black: { name: 'Pitch black', colour: new Color(0), ground: false } as Backdrop,
  charcoal: plain('Charcoal', '#3a3b3e'),
  green: plain('Green', '#1f3b2d'),
  blue: plain('Blue', '#22344f'),
  burgundy: plain('Burgundy', '#481c22'),
  slate: plain('Slate', '#56616b'),
  ivory: plain('Ivory', '#e4dccd', true),
}
export type BackdropName = keyof typeof BACKDROPS
export const isBackdrop = (s: string): s is BackdropName => Object.hasOwn(BACKDROPS, s)
