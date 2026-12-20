/**
 * The line to a friend's page: straight from browser to browser over WebRTC when the two networks let it through,
 * and always through the room on the public brokers too, which mobile networks do not stop. Every message goes
 * by both ways that are open and is numbered, so the friend takes each once and in order. The joining page sends
 * its reply through the room, so nobody has to send it back by hand; the reply code is still there for when the
 * brokers cannot be reached.
 */
import { Peer } from './peer'
import { Room, newRoom, type Note, type RoomKey } from './relay'

/** A message missing this long is given up, and those after it are taken: the two pages compare their games on any doubt. */
const GAP = 3000

export class Link {
  onopen: () => void = () => undefined
  /** a message from the friend, as its text */
  onmessage: (text: string) => void = () => undefined
  /** closed: by this page, or, before any line was made, because none could be */
  onclose: (failed: boolean) => void = () => undefined
  /** the friend stopped answering, or answers again: see `reachable` */
  onreach: () => void = () => undefined
  /** host: the friend's reply code arrived through the room, to be taken as if pasted */
  onanswer: (code: string) => void = () => undefined

  private opened = false
  private closed = false
  /** host: the reply was taken. Joiner: the host said it took it */
  private agreed = false
  /** joiner: its reply, said until the host takes it */
  private reply: string | null = null
  private sent = 0
  private next = 1
  private early = new Map<number, string>()
  private gap?: ReturnType<typeof setTimeout>
  private wasReachable = false
  /**
   * The friend's page in the room, once known. Another page may answer the same invitation, as when a phone threw the
   * friend's tab away and they opened the link again: the host then plays on with the newest, from its first message.
   */
  private friend: string | null = null
  /** host: who sent the reply now being taken */
  private answering: string | null = null

  private constructor(
    private peer: Peer,
    private room: Room,
    private hosting: boolean,
  ) {
    peer.onopen = () => this.begin()
    peer.onmessage = (text) => this.fromPeer(text)
    peer.onreach = () => this.reach()
    // the room still carries the game
    peer.onclose = () => this.reach()
    room.onnote = (n, from) => this.note(n, from)
    room.onchange = () => {
      // a page that comes back says hello again, and the other tells it once more where things stand
      if (this.room.present) this.remind()
      this.reach()
    }
  }

  /** Begins an invitation: the description and the room to put in it. */
  static async host(): Promise<{ link: Link; sdp: string; room: RoomKey }> {
    const key = newRoom()
    const [{ peer, sdp }, room] = await Promise.all([Peer.host(), Room.enter(key)])
    return { link: new Link(peer, room, true), sdp, room: key }
  }

  /** Answers an invitation: the description for the reply. Pass the reply code to `answer` once it is made. */
  static async join(offer: string, key: RoomKey): Promise<{ link: Link; sdp: string }> {
    const [{ peer, sdp }, room] = await Promise.all([Peer.join(offer), Room.enter(key)])
    return { link: new Link(peer, room, false), sdp }
  }

  /** joiner: sends the reply code to the host through the room, until it is taken */
  answer(code: string) {
    this.reply = code
    void this.room.say({ k: 'answer', code })
  }

  /** host: takes the friend's reply, pasted or come through the room */
  async accept(sdp: string) {
    await this.peer.accept(sdp)
    this.agreed = true
    // a pasted reply names nobody: the first page that then speaks is the friend
    this.friend = this.answering
    if (this.friend) void this.room.say({ k: 'ready', to: this.friend })
  }

  /** an invitation still waiting for its answer */
  get waiting(): boolean {
    return this.peer.waiting
  }
  get open(): boolean {
    return this.opened && !this.closed
  }
  /** open, and the friend's page answering one way or the other */
  get reachable(): boolean {
    return this.open && (this.peer.reachable || this.room.present)
  }

  send(message: object) {
    if (!this.open) return
    const text = JSON.stringify(message)
    const s = ++this.sent
    this.peer.send({ s, text })
    void this.room.say({ k: 'data', s, text })
  }

  /** Ends the link, and tells the friend's page so. */
  close() {
    this.end(true)
  }
  private end(saying: boolean) {
    if (this.closed) return
    this.closed = true
    clearTimeout(this.gap)
    this.peer.onclose = () => undefined
    this.peer.close()
    if (saying) this.room.leave()
    else this.room.leaveQuietly()
    this.onclose(false)
  }

  private begin() {
    if (this.opened || this.closed) return
    this.opened = true
    this.wasReachable = this.reachable
    this.onopen()
  }

  private reach() {
    if (!this.opened || this.closed) return
    const r = this.reachable
    if (r === this.wasReachable) return
    this.wasReachable = r
    this.onreach()
  }

  /** what the friend may have missed while away */
  private remind() {
    if (this.hosting && this.agreed && this.friend) void this.room.say({ k: 'ready', to: this.friend })
    if (!this.hosting && this.reply && !this.agreed) void this.room.say({ k: 'answer', code: this.reply })
  }

  private note(n: Note, from: string) {
    if (this.closed) return
    // the host learns its friend from the first page to speak after a pasted reply
    if (this.hosting && this.agreed && !this.friend && (n.k === 'ready' || n.k === 'data')) this.friend = from
    switch (n.k) {
      case 'bye':
        // the friend's page closed or left the game: a new invitation is needed
        return from === this.friend && this.end(false)
      case 'answer':
        if (!this.hosting) return
        if (!this.agreed) {
          this.answering = from
          return this.onanswer(n.code)
        }
        if (from !== this.friend) this.another(from)
        return void this.room.say({ k: 'ready', to: from })
      case 'ready':
        if (this.hosting) {
          if (from !== this.friend) return
          this.begin()
          // after another page answered, this is when the two compare their games
          return this.reach()
        }
        if (n.to !== this.room.me) return
        if (!this.agreed) {
          this.agreed = true
          this.friend = from
          void this.room.say({ k: 'ready', to: from })
        }
        return this.begin()
      case 'data':
        if (from !== this.friend) return
        this.begin()
        return this.take(n.s, n.text)
    }
  }

  /** host: a new page answered the invitation, as when the friend opened the link again; play goes on with it */
  private another(from: string) {
    this.friend = from
    // it numbers its messages afresh, and cannot use the direct connection made for the page before it
    this.sent = 0
    this.next = 1
    this.early.clear()
    clearTimeout(this.gap)
    this.peer.onmessage = () => undefined
    this.peer.onreach = () => undefined
    this.peer.onclose = () => undefined
    this.peer.close()
    // once it answers, the two pages compare their games
    this.wasReachable = false
  }

  private fromPeer(raw: string) {
    try {
      const { s, text } = JSON.parse(raw) as { s: unknown; text: unknown }
      if (Number.isInteger(s) && typeof text === 'string') this.take(s as number, text)
    } catch {
      // not a message from this site
    }
  }

  /** Hands on each message once, in the order sent, whichever way it came first. */
  private take(s: number, text: string) {
    if (s < this.next || this.early.has(s)) return
    this.early.set(s, text)
    this.flush()
  }
  private flush() {
    while (this.early.has(this.next)) {
      const text = this.early.get(this.next)!
      this.early.delete(this.next++)
      this.onmessage(text)
    }
    clearTimeout(this.gap)
    if (this.early.size)
      this.gap = setTimeout(() => {
        this.next = Math.min(...this.early.keys())
        this.flush()
      }, GAP)
  }
}
