import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { Game } from '../src/game'
import { oddsOf, oddsStart } from '../src/odds'
import { boardOf, pawnMove, PAWNS_START, stepsOf, uciOf } from '../src/pawns'

/** a run of numbers that is the same every time */
const dice = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646

describe('the game of pawns', () => {
  it('knows the same moves as chess.js, all through games at random', () => {
    const roll = dice(7)
    for (let n = 0; n < 25; n++) {
      const c = new Chess(PAWNS_START)
      for (let i = 0; i < 70 && !c.isGameOver(); i++) {
        const legal = c.moves({ verbose: true })
        const theirs = [...new Set(legal.map((m) => m.from + m.to + (m.promotion ? 'q' : '')))].sort()
        expect(stepsOf(boardOf(c), c.turn() === 'w' ? 1 : -1).map(uciOf).sort()).toEqual(theirs)
        if (legal.some((m) => m.promotion)) break
        c.move(legal[Math.floor(roll() * legal.length)])
      }
    }
  })
  it('is won by the first pawn across, whatever it becomes', () => {
    const g = new Game({ elo: 0, playerElo: 0, player: 'w', time: null, start: '4k3/P7/8/8/8/8/7p/4K3 w - - 0 1', pawns: 'sharp' })
    g.play('a7a8q')
    expect(g.result).toEqual({ winner: 'w', reason: 'promotion' })
    const plain = new Game({ elo: 0, playerElo: 0, player: 'w', time: null, start: '4k3/P7/8/8/8/8/7p/4K3 w - - 0 1' })
    plain.play('a7a8q')
    expect(plain.result).toBeNull()
  })
  it('takes the win, stops one, and runs when nobody can catch it', () => {
    expect(pawnMove(new Chess('4k3/P7/8/8/8/8/7p/4K3 b - - 0 1'), 'gentle')).toBe('h2h1q')
    expect(pawnMove(new Chess('8/8/8/8/8/3k2p1/8/4K3 w - - 0 1'), 'sharp', () => 0.5)).toBe('e1f1')
    expect(pawnMove(new Chess('7k/8/8/P7/8/7p/8/7K w - - 0 1'), 'sharp', () => 0.5)).toBe('a5a6')
  })
  it('plays better the sharper it is', () => {
    const roll = dice(11)
    let score = 0
    const N = 12
    for (let n = 0; n < N; n++) {
      const sharp = n % 2 ? 'w' : 'b'
      const g = new Game({ elo: 0, playerElo: 0, player: 'w', time: null, start: PAWNS_START, pawns: 'sharp' })
      while (!g.result && g.ply < 160) g.play(pawnMove(g.chess, g.turn === sharp ? 'steady' : 'gentle', roll))
      score += g.result?.winner === sharp ? 1 : g.result?.winner ? 0 : 0.5
    }
    expect(score).toBeGreaterThan(N * 0.7)
  }, 30000)
  it('looks six half-moves ahead in good time', () => {
    const at = performance.now()
    pawnMove(new Chess(PAWNS_START), 'sharp')
    expect(performance.now() - at).toBeLessThan(3000)
  })
})

describe('odds', () => {
  it('leaves a man out, and its castling with it', () => {
    expect(oddsStart('rook', 'b')).toBe('1nbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQk - 0 1')
    expect(oddsStart('pawn', 'w')).toBe('rnbqkbnr/pppppppp/8/8/8/8/PPPPP1PP/RNBQKBNR w KQkq - 0 1')
  })
  it('is read back from the position', () => {
    expect(oddsOf(oddsStart('queen', 'w'))).toEqual({ what: 'queen', side: 'w' })
    expect(oddsOf(PAWNS_START)).toBeNull()
  })
  it('halves a side’s time', () => {
    const g = new Game({ elo: 1500, playerElo: 1500, player: 'w', time: { minutes: 10, increment: 5 }, halved: 'b' })
    expect(g.clock).toEqual({ w: 600_000, b: 300_000 })
  })
})
