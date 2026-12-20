import { describe, expect, it, vi } from 'vitest'
import { connectPacket, publishPacket, readPackets, subscribePacket } from '../src/net/mqtt'
import { isRoom, newRoom, sealer } from '../src/net/relay'

describe('the brokers’ packets', () => {
  it('reads back what it writes, whole or arriving in pieces', () => {
    const payload = new Uint8Array(300).map((_, i) => i & 255)
    const bytes = publishPacket('grandstrategy/room/me', payload)
    // more than 127 bytes: the length takes two bytes
    expect(bytes[1] & 128).toBe(128)
    const half = readPackets(bytes.subarray(0, 100))
    expect(half.packets).toEqual([])
    const both = new Uint8Array([...half.rest, ...bytes.subarray(100), 0xd0, 0])
    const { packets, rest } = readPackets(both)
    expect(rest.length).toBe(0)
    expect(packets[0]).toEqual({ type: 'publish', topic: 'grandstrategy/room/me', payload, retain: false })
    expect(packets[1]).toEqual({ type: 'pong' })
  })
  it('connects with a last will, and subscribes', () => {
    const c = connectPacket('gsabc', 10, { topic: 't/me', payload: Uint8Array.of(1, 2), retain: false })
    expect([...c.subarray(2, 8)]).toEqual([0, 4, 77, 81, 84, 84])
    // clean session and a will
    expect(c[9]).toBe(0x06)
    expect(subscribePacket(1, 't/#')[0]).toBe(0x82)
  })
})

describe('a room', () => {
  it('seals with its key, and nothing else opens it', async () => {
    const room = newRoom()
    expect(isRoom(room)).toBe(true)
    const a = await sealer(room.key)
    const sealed = await a.seal({ k: 'data', s: 1, text: 'e2e4' })
    expect(new TextDecoder().decode(sealed)).not.toContain('e2e4')
    expect(await a.open(sealed)).toEqual({ k: 'data', s: 1, text: 'e2e4' })
    expect(await (await sealer(newRoom().key)).open(sealed)).toBeNull()
  })
})

/** A link whose two ways are in the test's hands. */
async function fakeLink() {
  vi.resetModules()
  const peer = { onopen: () => {}, onmessage: (_: string) => {}, onreach: () => {}, onclose: () => {}, reachable: false, waiting: false, send: vi.fn(), close: vi.fn(), accept: vi.fn() }
  const room = { onnote: (_: unknown) => {}, onchange: () => {}, present: true, say: vi.fn(), leave: vi.fn(), leaveQuietly: vi.fn() }
  vi.doMock('../src/net/peer', () => ({ Peer: { join: async () => ({ peer, sdp: 'answer' }) } }))
  vi.doMock('../src/net/relay', () => ({ Room: { enter: async () => room }, newRoom: () => ({ id: 'x', key: 'y' }) }))
  const { Link } = await import('../src/net/link')
  const { link } = await Link.join('offer', { id: 'x', key: 'y' })
  return { link, peer, room }
}

describe('a link to a friend', () => {
  it('sends its reply until the host takes it, and opens when told so', async () => {
    const { link, room } = await fakeLink()
    const open = vi.fn()
    link.onopen = open
    link.answer('CODE')
    expect(room.say).toHaveBeenLastCalledWith({ k: 'answer', code: 'CODE' })
    // the host comes back on line: the reply is said again
    room.onchange()
    expect(room.say).toHaveBeenLastCalledWith({ k: 'answer', code: 'CODE' })
    room.onnote({ k: 'ready' })
    expect(open).toHaveBeenCalledTimes(1)
    expect(room.say).toHaveBeenLastCalledWith({ k: 'ready' })
    expect(link.reachable).toBe(true)
  })
  it('hands on each message once and in order, whichever way it came', async () => {
    const { link, peer, room } = await fakeLink()
    const got: string[] = []
    link.onmessage = (t) => got.push(t)
    room.onnote({ k: 'ready' })
    room.onnote({ k: 'data', s: 2, text: 'b' })
    expect(got).toEqual([])
    peer.onmessage(JSON.stringify({ s: 1, text: 'a' }))
    room.onnote({ k: 'data', s: 1, text: 'a' })
    peer.onmessage(JSON.stringify({ s: 2, text: 'b' }))
    expect(got).toEqual(['a', 'b'])
  })
  it('gives up a lost message after a while, and takes those after it', async () => {
    vi.useFakeTimers()
    const { link, room } = await fakeLink()
    const got: string[] = []
    link.onmessage = (t) => got.push(t)
    room.onnote({ k: 'ready' })
    room.onnote({ k: 'data', s: 3, text: 'c' })
    vi.advanceTimersByTime(3000)
    expect(got).toEqual(['c'])
    vi.useRealTimers()
  })
  it('sends by both ways, and closes when the friend says goodbye', async () => {
    const { link, peer, room } = await fakeLink()
    const closed = vi.fn()
    link.onclose = closed
    room.onnote({ k: 'ready' })
    link.send({ t: 'resume' })
    expect(peer.send).toHaveBeenCalledWith({ s: 1, text: '{"t":"resume"}' })
    expect(room.say).toHaveBeenLastCalledWith({ k: 'data', s: 1, text: '{"t":"resume"}' })
    room.onnote({ k: 'bye' })
    expect(closed).toHaveBeenCalledWith(false)
    expect(link.open).toBe(false)
  })
})
