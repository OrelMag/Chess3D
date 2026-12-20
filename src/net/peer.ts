/**
 * One connection to a friend's browser, over WebRTC, with one ordered and reliable channel.
 *
 * There is no server to introduce the two browsers, so each describes itself in full in one go: the description
 * is sent only once all the ways of reaching this browser have been found. Those are asked of public STUN
 * servers, which only tell a browser its address as the internet sees it, and carry no game.
 */
const ICE: RTCIceServer[] = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }]
/** gathering usually takes well under a second; a network that hides some ways out can hang it */
const GATHERING = 4000

export class Peer {
  private pc = new RTCPeerConnection({ iceServers: ICE })
  private channel: RTCDataChannel | null = null
  onopen: () => void = () => undefined
  onmessage: (text: string) => void = () => undefined
  /** the connection was lost, or could not be made */
  onclose: (failed: boolean) => void = () => undefined
  /** the friend stopped answering, or answers again: see `reachable` */
  onreach: () => void = () => undefined
  private opened = false
  private closed = false
  /**
   * The other browser stopped answering while the channel still reads open: a phone gone to sleep or changing
   * networks, or a browser killed. Chrome notices in about five seconds, and gives up about ten seconds after that.
   */
  private interrupted = false

  private constructor() {
    this.pc.onconnectionstatechange = () => {
      const s = this.pc.connectionState
      // Before the channel opens a failure is not the end. The friend's router turns away this browser's tries until the
      // friend has pasted the reply, which takes longer than the half minute the browser tries for; the friend's tries,
      // when they come, bring the connection back. The dialog says when it has waited too long.
      if (s === 'closed' || (s === 'failed' && this.opened)) return this.end(!this.opened)
      const interrupted = s === 'disconnected'
      if (interrupted === this.interrupted || (s !== 'connected' && !interrupted)) return
      this.interrupted = interrupted
      if (this.opened) this.onreach()
    }
  }

  /** Begins a connection: the description to send the friend. */
  static async host(): Promise<{ peer: Peer; sdp: string }> {
    const peer = new Peer()
    peer.use(peer.pc.createDataChannel('play', { ordered: true }))
    await peer.pc.setLocalDescription(await peer.pc.createOffer())
    return { peer, sdp: await peer.described() }
  }

  /** Answers a friend's description: the answer to send back. */
  static async join(offer: string): Promise<{ peer: Peer; sdp: string }> {
    const peer = new Peer()
    peer.pc.ondatachannel = (e) => peer.use(e.channel)
    await peer.pc.setRemoteDescription({ type: 'offer', sdp: offer })
    await peer.pc.setLocalDescription(await peer.pc.createAnswer())
    return { peer, sdp: await peer.described() }
  }

  /** Takes the friend's answer: the connection is then made, and `onopen` follows. */
  async accept(answer: string) {
    await this.pc.setRemoteDescription({ type: 'answer', sdp: answer })
  }

  /** an invitation still waiting for its answer */
  get waiting(): boolean {
    return this.pc.signalingState === 'have-local-offer'
  }
  get open(): boolean {
    return this.channel?.readyState === 'open'
  }
  /** open, and the friend's browser answering */
  get reachable(): boolean {
    return this.open && !this.interrupted
  }
  send(message: object) {
    if (this.open) this.channel!.send(JSON.stringify(message))
  }
  close() {
    this.end(false)
  }

  private end(failed: boolean) {
    if (this.closed) return
    this.closed = true
    this.channel?.close()
    this.pc.close()
    this.onclose(failed)
  }

  private use(channel: RTCDataChannel) {
    this.channel = channel
    channel.onopen = () => {
      this.opened = true
      this.onopen()
    }
    channel.onmessage = (e) => this.onmessage(e.data)
    channel.onclose = () => this.end(!this.opened)
  }

  /** This side's description once every candidate has been gathered, or what there is when that takes too long. */
  private async described(): Promise<string> {
    if (this.pc.iceGatheringState !== 'complete')
      await new Promise<void>((done) => {
        const timer = setTimeout(done, GATHERING)
        this.pc.addEventListener('icegatheringstatechange', () => {
          if (this.pc.iceGatheringState !== 'complete') return
          clearTimeout(timer)
          done()
        })
      })
    return this.pc.localDescription!.sdp
  }
}
