/**
 * A room on the public brokers for one invitation: what one page says there reaches the other, sealed with a key
 * that only the invitation carries, so the brokers and anyone else listening read nothing. The page says hello
 * whenever its line is made, and the broker says it is gone when the line drops, so each side knows whether the
 * other is there. No DOM.
 */
import { BROKERS, MqttLine } from './mqtt'

/** what an invitation carries for the room: its name and its key, both random */
export interface RoomKey {
  id: string
  key: string
}

/** What one side says to the other in the room. Only `data` belongs to the game; the rest set the link up. */
export type Note =
  | { k: 'hello' }
  | { k: 'here' }
  /** said by the broker for a page whose line dropped: it may come back */
  | { k: 'gone' }
  /** the page left the game: it will not come back on this line */
  | { k: 'bye' }
  /** the joining page's reply code, said until the host takes it */
  | { k: 'answer'; code: string }
  /** the host took the reply of the page `to`, or the joiner heard that it did */
  | { k: 'ready'; to?: string }
  | { k: 'data'; s: number; text: string }

const b64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const unb64 = (text: string) => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
const random = (n: number) => crypto.getRandomValues(new Uint8Array(n))

export const newRoom = (): RoomKey => ({ id: b64(random(12)), key: b64(random(16)) })
export const isRoom = (x: unknown): x is RoomKey =>
  typeof x === 'object' && x !== null && /^[A-Za-z0-9_-]{16}$/.test((x as RoomKey).id) && /^[A-Za-z0-9_-]{22}$/.test((x as RoomKey).key)

export async function sealer(key: string) {
  const k = await crypto.subtle.importKey('raw', unb64(key) as BufferSource, 'AES-GCM', false, ['encrypt', 'decrypt'])
  return {
    async seal(note: object): Promise<Uint8Array> {
      const iv = random(12)
      const body = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv as BufferSource }, k, new TextEncoder().encode(JSON.stringify(note))))
      const out = new Uint8Array(12 + body.length)
      out.set(iv)
      out.set(body, 12)
      return out
    },
    /** null for anything not sealed with this key */
    async open(bytes: Uint8Array): Promise<unknown> {
      try {
        const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.subarray(0, 12) as BufferSource }, k, bytes.subarray(12) as BufferSource)
        return JSON.parse(new TextDecoder().decode(plain))
      } catch {
        return null
      }
    },
  }
}

function readNote(x: unknown): Note | null {
  if (typeof x !== 'object' || x === null) return null
  const n = x as Record<string, unknown>
  switch (n.k) {
    case 'hello':
    case 'here':
    case 'gone':
    case 'bye':
      return { k: n.k }
    case 'ready':
      return typeof n.to === 'string' ? { k: 'ready', to: n.to } : { k: 'ready' }
    case 'answer':
      return typeof n.code === 'string' && n.code.length < 20_000 ? { k: 'answer', code: n.code } : null
    case 'data':
      return Number.isInteger(n.s) && typeof n.text === 'string' ? { k: 'data', s: n.s as number, text: n.text } : null
  }
  return null
}

export class Room {
  /** the friend is on at least one broker */
  get present() {
    return this.with.size > 0
  }
  /** this page is on at least one broker */
  get up() {
    return this.lines.some((l) => l.up)
  }
  /** a note, and the page that said it */
  onnote: (note: Note, from: string) => void = () => undefined
  /** the friend came or went, or this page's own lines did */
  onchange: () => void = () => undefined
  private lines: MqttLine[] = []
  /** the brokers on which the friend was last heard */
  private with = new Set<number>()
  /** this page's name in the room */
  readonly me = b64(random(6))

  private constructor(
    private topic: string,
    private box: Awaited<ReturnType<typeof sealer>>,
    gone: Uint8Array,
    /** sealed beforehand, since a page that is closing has no time to seal it */
    private bye: Uint8Array,
    brokers: string[],
  ) {
    this.lines = brokers.map((url, i) => {
      const line = new MqttLine(url, `${topic}/#`, () => ({ topic: `${topic}/${this.me}`, payload: gone, retain: false }))
      line.onup = () => {
        void this.sayOn(i, { k: 'hello' })
        this.onchange()
      }
      line.ondown = () => {
        this.with.delete(i)
        this.onchange()
      }
      line.onmessage = (t, payload) => void this.heard(i, t, payload)
      return line
    })
  }

  static async enter(room: RoomKey, brokers = BROKERS): Promise<Room> {
    const box = await sealer(room.key)
    return new Room(`grandstrategy/${room.id}`, box, await box.seal({ k: 'gone' }), await box.seal({ k: 'bye' }), brokers)
  }

  /** Says it on every broker this page is on: the friend may hear it twice. */
  async say(note: Note) {
    const sealed = await this.box.seal(note)
    for (const l of this.lines) l.publish(`${this.topic}/${this.me}`, sealed)
  }
  private async sayOn(i: number, note: Note) {
    this.lines[i].publish(`${this.topic}/${this.me}`, await this.box.seal(note))
  }

  leaveQuietly() {
    for (const l of this.lines) l.close()
  }
  /** Says goodbye and goes, at once, so that it is said even by a page that is closing. */
  leave() {
    for (const l of this.lines) l.close([{ topic: `${this.topic}/${this.me}`, payload: this.bye, retain: false }])
  }

  private async heard(i: number, topic: string, payload: Uint8Array) {
    // this page's own words come back to it
    if (topic === `${this.topic}/${this.me}`) return
    const note = readNote(await this.box.open(payload))
    if (!note) return
    const was = this.with.has(i)
    if (note.k === 'gone' || note.k === 'bye') this.with.delete(i)
    else this.with.add(i)
    if (note.k === 'hello') void this.sayOn(i, { k: 'here' })
    if (was !== this.with.has(i)) this.onchange()
    this.onnote(note, topic.slice(this.topic.length + 1))
  }
}
