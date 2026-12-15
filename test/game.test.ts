import { describe, expect, it } from 'vitest'
import { Game, type Settings } from '../src/game'

const base: Settings = { elo: 1500, playerElo: 1500, player: 'w', time: null }
const run = (g: Game, moves: string) => moves.split(' ').forEach((m) => g.play(m))

describe('game', () => {
  it('detects mate, and nothing can be played after it', () => {
    const g = new Game(base)
    run(g, 'f2f3 e7e5 g2g4 d8h4')
    expect(g.result).toEqual({ winner: 'b', reason: 'checkmate' })
    expect(() => g.play('e2e4')).toThrow()
    expect(g.pgn()).toContain('0-1')
  })
  it('detects repetition', () => {
    const g = new Game(base)
    run(g, 'g1f3 g8f6 f3g1 f6g8 g1f3 g8f6 f3g1 f6g8')
    expect(g.result).toEqual({ winner: null, reason: 'repetition' })
  })
  it('promotes, castles and captures en passant', () => {
    const g = new Game(base)
    run(g, 'e2e4 a7a6 e4e5 d7d5 e5d6 a6a5 d6c7 a5a4 c7b8n')
    expect(g.history.at(-1)).toMatchObject({ promotion: 'n', captured: 'n' })
    run(g, 'a4a3 g1f3 a3b2 f1c4 b2a1q e1g1')
    expect(g.chess.get('f1')).toMatchObject({ type: 'r' })
  })
  it('takes back to the player’s own move', () => {
    const g = new Game(base)
    run(g, 'e2e4 e7e5 g1f3')
    expect(g.takeBack()).toBe(1)
    expect(g.takeBack()).toBe(2)
    expect(g.canTakeBack).toBe(false)
    const b = new Game({ ...base, player: 'b' })
    run(b, 'e2e4')
    expect(b.canTakeBack).toBe(false)
  })
  it('plays on from an earlier move, also after the game ended', () => {
    const g = new Game(base)
    run(g, 'f2f3 e7e5 g2g4 d8h4')
    expect(g.rewind(1)).toBe(3)
    expect(g.result).toBeNull()
    expect(g.turn).toBe('b')
    expect(g.history.map((m) => m.lan)).toEqual(['f2f3'])
    g.play('d7d5')
    expect(g.ply).toBe(2)
    expect(g.rewind(0)).toBe(2)
    expect(g.rewind(0)).toBe(0)
  })
  it('plays on from a loaded game as a game of its own', () => {
    const g = Game.load({ ...base, local: true, time: { minutes: 1, increment: 0 } }, {
      moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6'],
      result: { winner: 'w', reason: 'resignation' },
      record: { White: 'Anderssen' },
    })
    g.rewind(1)
    expect(g.settings.record).toBeUndefined()
    expect(g.settings.given).toBe(1)
    expect(g.result).toBeNull()
  })
  it('does not play on once a flag has fallen', () => {
    let t = 0
    const g = new Game({ ...base, time: { minutes: 1, increment: 0 } }, () => t)
    run(g, 'e2e4 e7e5 g1f3')
    t += 61_000
    g.tick()
    expect(g.canRewind).toBe(false)
    expect(new Game(base).canRewind).toBe(true)
  })
  it('stops the clocks when play goes back to before they started', () => {
    let t = 0
    const g = new Game({ ...base, time: { minutes: 1, increment: 0 } }, () => t)
    run(g, 'e2e4 e7e5 g1f3')
    g.rewind(1)
    t += 30_000
    g.tick()
    expect(g.clock).toEqual({ w: 60_000, b: 60_000 })
  })
  it('runs the clock after both have moved, adds the increment and flags', () => {
    let t = 0
    const g = new Game({ ...base, time: { minutes: 1, increment: 2 } }, () => t)
    t += 50_000
    run(g, 'e2e4 e7e5')
    expect(g.clock!.w).toBe(60_000)
    t += 10_000
    g.play('g1f3')
    expect(g.clock!.w).toBe(52_000)
    t += 61_000
    expect(g.tick()).toBe(true)
    expect(g.result).toEqual({ winner: 'w', reason: 'time' })
    expect(g.canTakeBack).toBe(false) // there is no time left to play on with
  })
  it('lets two artificial players meet', () => {
    const g = new Game({ ...base, elo: 2650, playerElo: 900, watch: true })
    expect(g.playersTurn).toBe(false)
    expect([g.eloOf('w'), g.eloOf('b')]).toEqual([900, 2650])
    run(g, 'e2e4')
    expect(g.playersTurn).toBe(false)
    expect(g.pgn()).toContain('[White "Maia 900"]')
    expect(g.pgn()).toContain('[Black "Stockfish"]')
    expect(Game.restore(JSON.parse(JSON.stringify(g.save()))).settings.watch).toBe(true)
  })
  it('does not charge a paused clock', () => {
    let t = 0
    const g = new Game({ ...base, time: { minutes: 1, increment: 0 } }, () => t)
    run(g, 'e2e4 e7e5')
    t += 5_000
    g.pause()
    t += 50_000
    g.resume()
    t += 1_000
    g.tick()
    expect(g.clock!.w).toBe(54_000)
  })
  it('survives a round trip through storage', () => {
    const g = new Game(base)
    run(g, 'e2e4 e7e5 g1f3')
    const r = Game.restore(JSON.parse(JSON.stringify(g.save())))
    expect(r.chess.fen()).toBe(g.chess.fen())
    expect(r.history.length).toBe(3)
  })
  it('keeps its own list of moves in step with the board', () => {
    const g = new Game(base)
    run(g, 'e2e4 e7e5 g1f3 b8c6 f1b5')
    g.takeBack()
    run(g, 'f1c4 g8f6')
    const r = Game.restore(JSON.parse(JSON.stringify(g.save())))
    for (const x of [g, r]) {
      expect(x.history.map((m) => m.san)).toEqual(x.chess.history())
      expect(x.history.at(-1)!.after).toBe(x.chess.fen())
    }
  })
})
