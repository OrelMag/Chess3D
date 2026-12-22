/**
 * Playing a friend online. There is no server of our own: the invitation link carries a connection offer and a
 * room on public message brokers, the friend's page sends its answer back through that room, and the two pages
 * then talk over WebRTC where their networks allow it, and through the room always (see `net/link.ts`). This file holds what can be known
 * without a browser: the codes, the invitation they carry, the messages, and how two copies of a game are
 * reconciled after a reconnection. No DOM.
 */
import type { Color, Result, TimeControl } from './game'
import type { GoResult, GoSettings, Stone } from './go'
import { isGoClock, isGoTime, type GoClockState } from './goclock'
import { isRoom, type RoomKey } from './net/relay'

/** Raised whenever what the two pages say to each other changes, so that an old page and a new one do not play on misunderstanding each other. */
export const ONLINE_VERSION = 4

/** What a game is, as the host offers it: a fresh game, or one already under way when it is a reconnection. */
export type Invite =
  | { game: 'chess'; id: string; host: Color; time: TimeControl | null; start?: string }
  | { game: 'go'; id: string; host: Stone; settings: OnlineGoSettings }
/** the rules of a go game, without what belongs to one device (the computer, names from a file) */
export type OnlineGoSettings = Pick<GoSettings, 'size' | 'scoring' | 'komi' | 'setup' | 'first' | 'handicap' | 'time'>

export interface Offer {
  v: number
  sdp: string
  invite: Invite
  /** where the two pages meet on the brokers, and the key that seals what they say there */
  room: RoomKey
  /** this invitation of the game, out of the several that reconnecting makes */
  call: string
}
export interface Answer {
  v: number
  sdp: string
  /** the game answered, so that a reply pasted into the wrong page is noticed */
  id: string
  /** the invitation answered: a reply to an earlier one for the same game would never connect */
  call: string
}

/** Everything the two pages say once connected. Every message is checked on arrival: the other page is not trusted. */
export type Message =
  /** sent by both on connecting: the game as this side has it */
  | { t: 'state'; id: string; moves: string[]; clock: Record<Color, number> | null; result: Result | GoResult | null; counting?: boolean; dead?: string[]; time?: GoClockState }
  /** a chess move (UCI) or a go move (a point such as D4, or pass), made at half-move `ply`, with the mover's clocks after it (`time` at go) */
  | { t: 'move'; ply: number; move: string; clock?: Record<Color, number>; time?: GoClockState }
  /** the game is over: a resignation, a fallen flag, or a draw agreed */
  | { t: 'over'; result: Result | GoResult }
  | { t: 'draw'; offer: boolean }
  /** go, while counting: a group marked dead or alive, play resumed, and the dead stones a side agrees to */
  | { t: 'dead'; point: string }
  | { t: 'resume' }
  | { t: 'agree'; dead: string[] }
  /** another game, the colours swapped */
  | { t: 'rematch' }

const COLOURS = ['w', 'b']
const REASONS = ['checkmate', 'stalemate', 'repetition', 'fifty-move rule', 'insufficient material', 'resignation', 'time', 'agreement', 'unrecorded', 'points']
const isObject = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x)
const isStrings = (x: unknown, most = 2000): x is string[] => Array.isArray(x) && x.length <= most && x.every((s) => typeof s === 'string' && s.length <= 8)
const isClock = (x: unknown): x is Record<Color, number> => isObject(x) && [x.w, x.b].every((n) => typeof n === 'number' && Number.isFinite(n) && n >= 0 && n < 1e9)
const isResult = (x: unknown): boolean =>
  isObject(x) && (x.winner === null || COLOURS.includes(x.winner as string)) && REASONS.includes(x.reason as string) && (x.margin === undefined || typeof x.margin === 'number')

/** A message from the other page, or null when it is not one this page understands. */
export function readMessage(text: unknown): Message | null {
  if (typeof text !== 'string' || text.length > 100_000) return null
  let m: unknown
  try {
    m = JSON.parse(text)
  } catch {
    return null
  }
  if (!isObject(m)) return null
  switch (m.t) {
    case 'state':
      return typeof m.id === 'string' &&
        isStrings(m.moves) &&
        (m.clock === null || isClock(m.clock)) &&
        (m.result === null || isResult(m.result)) &&
        (m.counting === undefined || typeof m.counting === 'boolean') &&
        (m.dead === undefined || isStrings(m.dead, 361)) &&
        (m.time === undefined || isGoClock(m.time))
        ? (m as Message)
        : null
    case 'move':
      return Number.isInteger(m.ply) && (m.ply as number) >= 0 && typeof m.move === 'string' && m.move.length <= 8 && (m.clock === undefined || isClock(m.clock)) && (m.time === undefined || isGoClock(m.time)) ? (m as Message) : null
    case 'over':
      return isResult(m.result) ? (m as Message) : null
    case 'draw':
      return typeof m.offer === 'boolean' ? (m as Message) : null
    case 'dead':
      return typeof m.point === 'string' && m.point.length <= 4 ? (m as Message) : null
    case 'agree':
      return isStrings(m.dead, 361) ? (m as Message) : null
    case 'resume':
    case 'rematch':
      return { t: m.t }
  }
  return null
}

// ---- the codes ---------------------------------------------------------------
const toBase64Url = (bytes: Uint8Array) => {
  let s = ''
  for (const b of bytes) s += String.fromCharCode(b)
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
const fromBase64Url = (text: string) => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))

async function squeeze(bytes: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const out = new Response(new Blob([bytes as BlobPart]).stream().pipeThrough(stream))
  return new Uint8Array(await out.arrayBuffer())
}

/**
 * A code to send: the connection's description, squeezed. Most of it is the same in every offer, so it packs
 * to about half; the rest are keys and addresses, which do not pack.
 */
export async function encode(value: Offer | Answer): Promise<string> {
  return toBase64Url(await squeeze(new TextEncoder().encode(JSON.stringify(value)), new CompressionStream('deflate-raw')))
}

/** The code inside whatever was pasted: the whole link, the part after #join=, or the reply code alone. */
export function codeIn(text: string): string {
  const t = text.trim()
  const joined = /[#&]join=([A-Za-z0-9_-]+)/.exec(t)
  return joined ? joined[1] : t.replace(/\s+/g, '')
}

async function decode(text: string): Promise<Record<string, unknown>> {
  const code = codeIn(text)
  if (!/^[A-Za-z0-9_-]{20,}$/.test(code)) throw new Error('That is not a whole code: copy all of it, and paste it again.')
  let value: unknown
  try {
    value = JSON.parse(new TextDecoder().decode(await squeeze(fromBase64Url(code), new DecompressionStream('deflate-raw'))))
  } catch {
    throw new Error('That code is damaged: copy all of it, and paste it again.')
  }
  if (!isObject(value) || typeof value.sdp !== 'string') throw new Error('That is not a code from this site.')
  if (value.v !== ONLINE_VERSION)
    // a reload keeps the old version: the new one arrives only once every tab of the site is closed
    throw new Error(
      (value.v as number) > ONLINE_VERSION
        ? 'Your friend has a newer version of this site. Close every tab of the site to update it, then open the invitation again.'
        : 'Your friend has an older version of this site. They need to close every tab of the site to update it, and send a new invitation, or ask for yours.',
    )
  return value
}

/** The invitation in a link or code, checked. */
export async function readOffer(text: string): Promise<Offer> {
  const v = await decode(text)
  const i = v.invite
  if (typeof v.call !== 'string') throw new Error('That is a reply code, not an invitation: paste it into the page that sent the invitation.')
  if (!isObject(i) || typeof i.id !== 'string' || !COLOURS.includes(i.host as string)) throw new Error('That is a reply code, not an invitation: paste it into the page that sent the invitation.')
  if (!isRoom(v.room)) throw new Error('That invitation is damaged: ask your friend to send it again.')
  if (i.game === 'chess' && (i.time === null || (isObject(i.time) && typeof i.time.minutes === 'number' && typeof i.time.increment === 'number')) && (i.start === undefined || typeof i.start === 'string'))
    return v as unknown as Offer
  const s = i.settings
  if (i.game === 'go' && isObject(s) && [9, 13, 19].includes(s.size as number) && ['area', 'territory'].includes(s.scoring as string) && typeof s.komi === 'number' && (s.time === undefined || isGoTime(s.time)))
    return v as unknown as Offer
  throw new Error('That invitation is for a game this page does not know.')
}

/** The friend's reply, checked against the invitation it answers. */
export async function readAnswer(text: string, id: string, call: string): Promise<Answer> {
  const v = await decode(text)
  if (v.invite) throw new Error('That is your own invitation. Paste the reply code your friend sends back.')
  if (v.id !== id) throw new Error('That reply answers another invitation. Ask your friend for the reply to this one.')
  // Reconnect invites to the same game again, and the friend's chat still holds the reply to the last invitation
  if (v.call !== call) throw new Error('That reply answers an earlier invitation. Ask your friend to open the new link and send the reply to that.')
  return v as unknown as Answer
}

/** A name for a game, the same on both sides. */
export const newId = () => Math.random().toString(36).slice(2, 10)

// ---- reconnecting --------------------------------------------------------------
/**
 * After a reconnection each side has its own copy of the game. One copy must hold all of the other's moves,
 * and then the longer goes on; if they went different ways, nothing can be put right and null says so.
 */
export function reconcile(mine: readonly string[], theirs: readonly string[]): 'mine' | 'theirs' | null {
  const n = Math.min(mine.length, theirs.length)
  for (let i = 0; i < n; i++) if (mine[i] !== theirs[i]) return null
  return theirs.length > mine.length ? 'theirs' : 'mine'
}

/** The colour a side plays in the next game: rematches swap them. */
export const swapped = (c: Color): Color => (c === 'w' ? 'b' : 'w')

/** The dead stones a side agrees to, in one order, so that both sides' lists can be compared. */
export const deadKey = (dead: Iterable<string>) => [...dead].sort().join(' ')
