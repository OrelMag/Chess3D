import { describe, expect, it } from 'vitest'
import { Game, type Settings } from '../src/game'
import { Go, type GoSettings } from '../src/go'
import { chessEntry, goEntry, type ChessEntry, type GoEntry } from '../src/library'
import { estimates, estimate, GO_RANKS, progressOf, rankNumber, ratedGames, ratedGo, shortRank, type Played } from '../src/progress'

const at = (against: number, score: number): Played => ({ when: 0, against, score, accuracy: null })
let day = 0
const entry = (winner: 'w' | 'b' | null, s: Partial<Settings> = {}): ChessEntry => {
  const g = new Game({ elo: 1500, playerElo: 1500, player: 'w', time: null, entry: `g${day}`, ...s })
  for (const m of ['e2e4', 'e7e5', 'g1f3']) g.play(m)
  g.finish({ winner, reason: winner ? 'resignation' : 'agreement' })
  return chessEntry(g, null, null, ++day)
}

describe('progress', () => {
  it('counts games against a known level only', () => {
    const games = [entry('w'), entry('b'), entry(null), entry('w', { local: true }), entry('w', { watch: true }), entry('b', { elo: 2650 }), entry('w', { online: { id: 'x' } }), entry('w', { time: { minutes: 10, increment: 0 }, halved: 'b' })]
    expect(ratedGames(games).map((g) => g.score)).toEqual([1, 0, 0.5])
  })
  it('puts an even score at the opponents’ level, and is surer with more games', () => {
    const few = estimate([at(1500, 1), at(1500, 0)])!
    const many = estimate(Array.from({ length: 30 }, (_, i) => at(1500, i % 2)))!
    expect(Math.abs(few.rating - 1500)).toBeLessThan(25)
    expect(Math.abs(many.rating - 1500)).toBeLessThan(25)
    expect(many.spread).toBeLessThan(few.spread)
  })
  it('rises with wins, and lately more than long ago', () => {
    const losses = Array.from({ length: 20 }, () => at(1500, 0))
    const wins = Array.from({ length: 20 }, () => at(1500, 1))
    expect(estimate(wins)!.rating).toBeGreaterThan(1700)
    expect(estimate([...losses, ...wins])!.rating).toBeGreaterThan(estimate([...wins, ...losses])!.rating + 150)
  })
  it('waits for three games, then follows them one by one', () => {
    expect(progressOf([entry('w'), entry('w')])).toBeNull()
    const p = progressOf([entry('w'), entry('b'), entry('w'), entry('w')])!
    expect(p.run.map((r) => r.after)).toEqual([3, 4])
    expect(p.run[1].rating).toBeGreaterThan(p.run[0].rating)
    expect([p.won, p.drawn, p.lost]).toEqual([3, 0, 1])
    expect(p.run.at(-1)!.rating).toBe(p.rating)
  })
})

describe('progress at go', () => {
  const game = (winner: 'b' | 'w', s: Partial<GoSettings> = {}): GoEntry => {
    const g = new Go({ size: 19, scoring: 'area', komi: 7.5, computer: { w: '5k' }, entry: `go${day}`, ...s })
    g.play('D4')
    g.resign(winner === 'b' ? 'w' : 'b')
    return goEntry(g, null, null, ++day)
  }
  it('writes ranks as one row of numbers', () => {
    expect(['30k', '1k', '1d', '9d'].map(rankNumber)).toEqual([-29, 0, 1, 9])
    expect([-29, 0.4, 0.6, 9].map(shortRank)).toEqual(['30k', '1k', '1d', '9d'])
  })
  it('counts games against a person’s rank only, and handicap on the full board', () => {
    const setup = { b: ['Q4', 'D16'], w: [] }
    const games = [game('b'), game('b', { computer: { w: 'pro' } }), game('b', { think: 'short' }), game('b', { computer: undefined }), game('b', { computer: { b: '5k', w: '5k' } }), game('b', { capture: 1, size: 9 }), game('w', { handicap: 2, setup, first: 'b' }), game('w', { handicap: 2, size: 9, setup: { b: ['C3'], w: [] } }), game('b', { setup })]
    expect(ratedGo(games).map((g) => [g.against, g.score])).toEqual([[-4, 1], [-6, 0]])
  })
  it('puts an even score at the opponents’ rank, and moves less on a small board', () => {
    const many = (n: number, s: Partial<GoSettings> = {}) => Array.from({ length: 12 }, (_, i) => game(i % n ? 'b' : 'w', s))
    expect(Math.abs(progressOf(many(2), 'go')!.rating - -4)).toBeLessThan(0.4)
    const big = estimate(ratedGo(many(12)), GO_RANKS)!
    const small = estimate(ratedGo(many(12, { size: 9 })), GO_RANKS)!
    expect(big.rating).toBeGreaterThan(-3)
    expect(small.spread).toBeGreaterThan(big.spread)
    expect(progressOf(many(2), 'chess')).toBeNull()
  })
})

describe('a very large library', () => {
  it('has its rating after every game without holding up the page', () => {
    const games = Array.from({ length: 3000 }, (_, i) => ({ when: i, against: 800 + ((i * 37) % 900), score: [1, 0, 0.5, 1][(i * 7) % 4], accuracy: null }))
    const t = performance.now()
    const all = estimates(games)
    // it took half a minute when each began again
    expect(performance.now() - t).toBeLessThan(3000)
    expect(all.length).toBe(games.length)
  })
})
