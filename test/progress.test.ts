import { describe, expect, it } from 'vitest'
import { Game, type Settings } from '../src/game'
import { chessEntry, type ChessEntry } from '../src/library'
import { estimate, progressOf, ratedGames, type Played } from '../src/progress'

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
    const games = [entry('w'), entry('b'), entry(null), entry('w', { local: true }), entry('w', { watch: true }), entry('b', { elo: 2650 }), entry('w', { online: { id: 'x' } })]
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
