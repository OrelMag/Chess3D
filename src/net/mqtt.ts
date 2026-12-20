/**
 * The least of MQTT 3.1.1 over a WebSocket that a game needs: connect with a last will, subscribe, publish at
 * QoS 0, and keep the line alive. Public brokers speak it to browsers with no account, and pass on what one
 * page publishes to every page subscribed to its topic. No DOM.
 */

/** wss addresses of free public brokers; a room uses all that answer, so that one going down loses nothing */
export const BROKERS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt']

export interface Will {
  topic: string
  payload: Uint8Array
  retain: boolean
}

const text = new TextEncoder()
const str = (s: string) => {
  const b = text.encode(s)
  return [b.length >> 8, b.length & 255, ...b]
}
const length = (n: number) => {
  const out: number[] = []
  do {
    let byte = n % 128
    n = Math.floor(n / 128)
    if (n > 0) byte |= 128
    out.push(byte)
  } while (n > 0)
  return out
}
const packet = (type: number, body: ArrayLike<number>) => {
  const head = [type, ...length(body.length)]
  const out = new Uint8Array(head.length + body.length)
  out.set(head)
  out.set(body, head.length)
  return out
}

export function connectPacket(clientId: string, keepAlive: number, will?: Will): Uint8Array {
  // a clean session: what was missed while away is made good by the game itself, which compares the two copies
  const flags = 0x02 | (will ? 0x04 | (will.retain ? 0x20 : 0) : 0)
  const body = [...str('MQTT'), 4, flags, keepAlive >> 8, keepAlive & 255, ...str(clientId)]
  if (will) body.push(...str(will.topic), will.payload.length >> 8, will.payload.length & 255, ...will.payload)
  return packet(0x10, body)
}
export const subscribePacket = (id: number, topic: string) => packet(0x82, [id >> 8, id & 255, ...str(topic), 0])
export function publishPacket(topic: string, payload: Uint8Array, retain = false): Uint8Array {
  const t = str(topic)
  const body = new Uint8Array(t.length + payload.length)
  body.set(t)
  body.set(payload, t.length)
  return packet(0x30 | (retain ? 1 : 0), body)
}
export const PING = Uint8Array.of(0xc0, 0)
export const DISCONNECT = Uint8Array.of(0xe0, 0)

export type Incoming =
  | { type: 'connack'; code: number }
  | { type: 'suback' }
  | { type: 'publish'; topic: string; payload: Uint8Array; retain: boolean }
  | { type: 'pong' }
  | { type: 'other' }

/** Splits what arrived into whole packets; what is left over waits for the rest. */
export function readPackets(buffer: Uint8Array): { packets: Incoming[]; rest: Uint8Array } {
  const packets: Incoming[] = []
  let at = 0
  for (;;) {
    if (buffer.length - at < 2) break
    let n = 0
    let mult = 1
    let i = at + 1
    let byte: number
    do {
      if (i >= buffer.length) return { packets, rest: buffer.slice(at) }
      byte = buffer[i++]
      n += (byte & 127) * mult
      mult *= 128
    } while (byte & 128)
    if (i + n > buffer.length) break
    const type = buffer[at] >> 4
    const body = buffer.subarray(i, i + n)
    if (type === 2) packets.push({ type: 'connack', code: body[1] })
    else if (type === 9) packets.push({ type: 'suback' })
    else if (type === 13) packets.push({ type: 'pong' })
    else if (type === 3) {
      const qos = (buffer[at] >> 1) & 3
      const tl = (body[0] << 8) | body[1]
      const topic = new TextDecoder().decode(body.subarray(2, 2 + tl))
      // QoS 1 and 2 carry a packet id; this client asks for QoS 0, but a broker may still send it
      packets.push({ type: 'publish', topic, payload: body.slice(2 + tl + (qos ? 2 : 0)), retain: !!(buffer[at] & 1) })
    } else packets.push({ type: 'other' })
    at = i + n
  }
  return { packets, rest: buffer.slice(at) }
}

/**
 * One line to one broker, made again whenever it drops. It subscribes afresh and calls `onup` each time it is
 * made, so that whoever uses it can say again what it needs to say once per connection.
 */
export class MqttLine {
  up = false
  onmessage: (topic: string, payload: Uint8Array, retain: boolean) => void = () => undefined
  onup: () => void = () => undefined
  ondown: () => void = () => undefined
  private socket?: WebSocket
  private buffer: Uint8Array = new Uint8Array(0)
  private timer?: ReturnType<typeof setInterval>
  private retry?: ReturnType<typeof setTimeout>
  private wait = 1000
  private closed = false
  private heard = 0

  constructor(
    private url: string,
    private topic: string,
    private will: () => Will | undefined,
    /** seconds; the broker tells the others this side is gone half as long again after it falls silent */
    private keepAlive = 10,
  ) {
    this.open()
  }

  publish(topic: string, payload: Uint8Array, retain = false) {
    if (this.up) this.socket!.send(publishPacket(topic, payload, retain) as BufferSource)
  }
  /** Says the last things and goes. */
  close(last: { topic: string; payload: Uint8Array; retain: boolean }[] = []) {
    if (this.closed) return
    this.closed = true
    clearTimeout(this.retry)
    clearInterval(this.timer)
    if (this.up) {
      for (const m of last) this.socket!.send(publishPacket(m.topic, m.payload, m.retain) as BufferSource)
      this.socket!.send(DISCONNECT as BufferSource)
    }
    this.socket?.close()
    this.up = false
  }

  private open() {
    if (this.closed) return
    let socket: WebSocket
    try {
      socket = this.socket = new WebSocket(this.url, 'mqtt')
    } catch {
      return this.again()
    }
    socket.binaryType = 'arraybuffer'
    socket.onopen = () => socket.send(connectPacket(`gs${Math.random().toString(36).slice(2, 12)}`, this.keepAlive, this.will()) as BufferSource)
    socket.onmessage = (e) => {
      if (!(e.data instanceof ArrayBuffer)) return
      const joined = new Uint8Array(this.buffer.length + e.data.byteLength)
      joined.set(this.buffer)
      joined.set(new Uint8Array(e.data), this.buffer.length)
      const { packets, rest } = readPackets(joined)
      this.buffer = rest
      this.heard = Date.now()
      for (const p of packets)
        if (p.type === 'connack') {
          if (p.code !== 0) return socket.close()
          socket.send(subscribePacket(1, this.topic) as BufferSource)
        } else if (p.type === 'suback') {
          this.up = true
          this.wait = 1000
          this.heard = Date.now()
          clearInterval(this.timer)
          this.timer = setInterval(() => {
            // a line that stopped answering, as when a phone wakes on another network, is made again
            if (Date.now() - this.heard > this.keepAlive * 2000) return socket.close()
            socket.send(PING as BufferSource)
          }, (this.keepAlive * 1000) / 2)
          this.onup()
        } else if (p.type === 'publish') this.onmessage(p.topic, p.payload, p.retain)
    }
    socket.onclose = () => {
      if (this.socket !== socket) return
      clearInterval(this.timer)
      const was = this.up
      this.up = false
      this.buffer = new Uint8Array(0)
      if (was) this.ondown()
      this.again()
    }
    socket.onerror = () => socket.close()
  }

  private again() {
    if (this.closed) return
    this.retry = setTimeout(() => this.open(), this.wait)
    this.wait = Math.min(this.wait * 2, 15_000)
  }
}
