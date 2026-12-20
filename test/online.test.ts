import { describe, expect, it } from 'vitest'
import { codeIn, deadKey, encode, ONLINE_VERSION, readAnswer, readMessage, readOffer, reconcile, type Offer } from '../src/online'
import { Game } from '../src/game'

const SDP = 'v=0\r\no=- 4611731400430051336 2 IN IP4 127.0.0.1\r\ns=-\r\nt=0 0\r\na=group:BUNDLE 0\r\na=candidate:1 1 udp 2122260223 192.168.1.20 54321 typ host\r\n'
const offer: Offer = { v: ONLINE_VERSION, sdp: SDP, invite: { game: 'chess', id: 'abc12345', host: 'w', time: { minutes: 10, increment: 5 } }, room: { id: 'AAAAAAAAAAAAAAAA', key: 'BBBBBBBBBBBBBBBBBBBBBB' }, call: 'first' }

describe('the codes', () => {
  it('carry an invitation there and back, in a link or alone', async () => {
    const code = await encode(offer)
    expect(code).toMatch(/^[A-Za-z0-9_-]+$/)
    expect(await readOffer(code)).toEqual(offer)
    expect(await readOffer(`https://example.org/Chess3D/#join=${code}`)).toEqual(offer)
    expect(codeIn(` ${code.slice(0, 10)}\n${code.slice(10)} `)).toBe(code)
  })
  it('carry a go invitation', async () => {
    const go: Offer = { ...offer, invite: { game: 'go', id: 'x1', host: 'b', settings: { size: 9, scoring: 'area', komi: 7.5 } } }
    expect(await readOffer(await encode(go))).toEqual(go)
  })
  it('tell a reply from an invitation, and a reply to another invitation', async () => {
    const reply = await encode({ v: ONLINE_VERSION, sdp: SDP, id: 'abc12345', call: 'first' })
    expect((await readAnswer(reply, 'abc12345', 'first')).sdp).toBe(SDP)
    await expect(readAnswer(reply, 'other', 'first')).rejects.toThrow(/another invitation/)
    // after Reconnect the same game is invited again: the reply to the last invitation would never connect
    await expect(readAnswer(reply, 'abc12345', 'second')).rejects.toThrow(/earlier invitation/)
    await expect(readOffer(reply)).rejects.toThrow(/reply code/)
    await expect(readAnswer(await encode(offer), 'abc12345', 'first')).rejects.toThrow(/your own invitation/)
  })
  it('say what is wrong with a damaged code, or one from another version', async () => {
    const code = await encode(offer)
    await expect(readOffer(code.slice(0, 30))).rejects.toThrow(/damaged/)
    await expect(readOffer('hello')).rejects.toThrow(/not a whole code/)
    await expect(readOffer(await encode({ ...offer, v: ONLINE_VERSION + 1 }))).rejects.toThrow(/newer version/)
  })
})

describe('the messages', () => {
  it('are taken only when they are whole and sensible', () => {
    expect(readMessage(JSON.stringify({ t: 'move', ply: 3, move: 'e2e4', clock: { w: 1000, b: 2000 } }))).toEqual({ t: 'move', ply: 3, move: 'e2e4', clock: { w: 1000, b: 2000 } })
    expect(readMessage(JSON.stringify({ t: 'move', ply: -1, move: 'e2e4' }))).toBeNull()
    expect(readMessage(JSON.stringify({ t: 'move', ply: 1, move: 'x'.repeat(50) }))).toBeNull()
    expect(readMessage(JSON.stringify({ t: 'over', result: { winner: 'w', reason: 'resignation' } }))).not.toBeNull()
    expect(readMessage(JSON.stringify({ t: 'over', result: { winner: 'z', reason: 'resignation' } }))).toBeNull()
    expect(readMessage(JSON.stringify({ t: 'state', id: 'a', moves: ['e2e4'], clock: null, result: null }))).not.toBeNull()
    expect(readMessage(JSON.stringify({ t: 'rematch', extra: 1 }))).toEqual({ t: 'rematch' })
    expect(readMessage('not json')).toBeNull()
    expect(readMessage(JSON.stringify({ t: 'launch' }))).toBeNull()
  })
})

describe('reconnecting', () => {
  it('goes on with the copy that holds the other', () => {
    expect(reconcile(['e2e4'], ['e2e4', 'e7e5'])).toBe('theirs')
    expect(reconcile(['e2e4', 'e7e5'], ['e2e4'])).toBe('mine')
    expect(reconcile(['e2e4'], ['e2e4'])).toBe('mine')
    expect(reconcile(['e2e4', 'e7e5'], ['e2e4', 'c7c5'])).toBeNull()
  })
  it('compares dead stones in any order', () => {
    expect(deadKey(['D4', 'C3'])).toBe(deadKey(['C3', 'D4']))
  })
})

describe('clocks against a friend', () => {
  const at = (t: { now: number }) => () => t.now
  it('take the mover’s clocks, and give a friend’s flag its grace', () => {
    const t = { now: 0 }
    const g = new Game({ elo: 1200, playerElo: 1200, player: 'w', time: { minutes: 1, increment: 0 }, online: { id: 'a' } }, at(t))
    g.play('e2e4')
    g.play('e7e5')
    g.play('g1f3')
    // the friend's page timed their move: 10 s left to them
    g.setClocks({ w: 60_000, b: 10_000 })
    t.now = 11_000
    expect(g.tick()).toBe(false)
    expect(g.clock!.b).toBe(0)
    t.now = 12_500
    expect(g.tick()).toBe(false)
    t.now = 14_100
    expect(g.tick()).toBe(true)
    expect(g.result).toEqual({ winner: 'w', reason: 'time' })
  })
  it('let one’s own flag fall at once', () => {
    const t = { now: 0 }
    const g = new Game({ elo: 1200, playerElo: 1200, player: 'b', time: { minutes: 1, increment: 0 }, online: { id: 'a' } }, at(t))
    g.play('e2e4')
    g.play('e7e5')
    g.play('g1f3')
    g.setClocks({ w: 60_000, b: 1000 })
    t.now = 1001
    expect(g.tick()).toBe(true)
    expect(g.result?.winner).toBe('w')
  })
  it('stop nobody while the friend is away', () => {
    const g = new Game({ elo: 1200, playerElo: 1200, player: 'w', time: null, online: { id: 'a' } })
    g.away = true
    expect(g.playersTurn).toBe(false)
    g.away = false
    expect(g.playersTurn).toBe(true)
    expect(g.nameOf('b')).toBe('Friend')
    expect(g.ratingOf('b')).toBeNull()
  })
})
