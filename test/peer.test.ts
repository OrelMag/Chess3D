import { afterEach, describe, expect, it, vi } from 'vitest'

/** Just enough of the browser's connection to drive its states by hand. */
class FakeConnection {
  static last: FakeConnection
  connectionState = 'new'
  iceGatheringState = 'complete'
  localDescription = { sdp: 'offer' }
  onconnectionstatechange: () => void = () => undefined
  channel = { readyState: 'connecting', onopen: () => {}, onmessage: () => {}, onclose: () => {}, send: vi.fn(), close: vi.fn() }
  constructor() {
    FakeConnection.last = this
  }
  createDataChannel() {
    return this.channel
  }
  async createOffer() {
    return {}
  }
  async setLocalDescription() {}
  async setRemoteDescription() {}
  addEventListener() {}
  close() {}
  become(state: string) {
    this.connectionState = state
    this.onconnectionstatechange()
  }
}

describe('a connection that stops answering', () => {
  afterEach(() => vi.unstubAllGlobals())
  it('reads interrupted while the friend is silent, and whole again when they answer', async () => {
    vi.stubGlobal('RTCPeerConnection', FakeConnection)
    const { Peer } = await import('../src/net/peer')
    const { peer } = await Peer.host()
    const pc = FakeConnection.last
    const reach = vi.fn()
    const close = vi.fn()
    peer.onreach = reach
    peer.onclose = close
    pc.channel.readyState = 'open'
    pc.channel.onopen()
    pc.become('connected')
    expect(peer.reachable).toBe(true)
    expect(reach).not.toHaveBeenCalled()
    pc.become('disconnected')
    expect(peer.open).toBe(true)
    expect(peer.reachable).toBe(false)
    expect(reach).toHaveBeenCalledTimes(1)
    // messages still go into the channel, which delivers them once the friend is back
    peer.send({ t: 'resume' })
    expect(pc.channel.send).toHaveBeenCalled()
    pc.become('connected')
    expect(peer.reachable).toBe(true)
    expect(reach).toHaveBeenCalledTimes(2)
    pc.become('disconnected')
    pc.become('failed')
    expect(close).toHaveBeenCalledWith(false)
  })
  it('keeps waiting through a failure before the channel opens, as while the friend has not yet pasted the reply', async () => {
    vi.stubGlobal('RTCPeerConnection', FakeConnection)
    const { Peer } = await import('../src/net/peer')
    const { peer } = await Peer.host()
    const pc = FakeConnection.last
    const open = vi.fn()
    const close = vi.fn()
    peer.onopen = open
    peer.onclose = close
    pc.become('connecting')
    pc.become('failed')
    expect(close).not.toHaveBeenCalled()
    // the friend's tries arrive, and the connection comes back
    pc.become('connected')
    pc.channel.readyState = 'open'
    pc.channel.onopen()
    expect(open).toHaveBeenCalledTimes(1)
    expect(peer.reachable).toBe(true)
  })
})
