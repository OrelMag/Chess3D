/** What surrounds the board.  Plain colours keep the daylight, so the wood stays the same. */
import { Color } from 'three'
import type { RoomName } from './rooms'

export interface Backdrop {
  name: string
  /** whose light falls on the board */
  room: RoomName
  /** `null` shows the room and its wooden table */
  colour: Color | null
  /** whether the board stands on a surface of that colour or on nothing at all */
  ground: boolean
  /** the page needs dark lettering in front of it */
  pale?: boolean
}

const plain = (name: string, hex: string, pale = false): Backdrop => ({ name, room: 'day', colour: new Color(hex), ground: true, pale })

export const BACKDROPS = {
  room: { name: 'Room', room: 'day', colour: null, ground: true } as Backdrop,
  evening: { name: 'Evening', room: 'evening', colour: null, ground: true } as Backdrop,
  black: { name: 'Pitch black', room: 'day', colour: new Color(0), ground: false } as Backdrop,
  charcoal: plain('Charcoal', '#3a3b3e'),
  green: plain('Green', '#1f3b2d'),
  blue: plain('Blue', '#22344f'),
  burgundy: plain('Burgundy', '#481c22'),
  slate: plain('Slate', '#56616b'),
  grey: plain('Warm grey', '#625b55'),
  ivory: plain('Ivory', '#e4dccd', true),
}
export type BackdropName = keyof typeof BACKDROPS
export const isBackdrop = (s: string): s is BackdropName => Object.hasOwn(BACKDROPS, s)
