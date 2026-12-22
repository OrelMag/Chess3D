import { describe, expect, it } from 'vitest'
import { accepts, isCalm, mayOffer, offers, expectation, withClocks } from '../src/draws'
import type { Minds } from '../src/engine/opponent'

const W = '4k3/8/8/8/8/8/8/4K3 w - - 0 60'
const B = W.replace(' w ', ' b ')
/** Maia sees the side to move winning 6 in 10 and drawing 2; Stockfish gives it `cp` */
const minds = (cp: number | null, maia = true) => {
  const asked: number[][] = []
  const m = {
    predict: async (_: string, elo: number, other: number) => {
      asked.push([elo, other])
      if (!maia) throw new Error('not there')
      return { policy: [], value: [0.2, 0.2, 0.6] }
    },
    search: async () => (cp === null ? [] : [{ uci: 'e1e2', score: cp, depth: 14 }]),
  } as unknown as Minds
  return { m, asked }
}

describe('what the computer hopes for', () => {
  it('is seen from its own side, whoever is to move, at the ratings of the two', async () => {
    const { m, asked } = minds(null)
    expect(await expectation(m, W, 'w', 1500, 1200)).toBeCloseTo(0.7)
    expect(await expectation(m, B, 'w', 1500, 1200)).toBeCloseTo(0.3)
    expect(asked).toEqual([[1500, 1200], [1200, 1500]])
  })
  it('leaves calculation to the strong, and to Stockfish where Maia is missing', async () => {
    expect(await expectation(minds(-1e5).m, W, 'w', 1500, 1500)).toBeCloseTo(0.7)
    expect(await expectation(minds(-1e5).m, W, 'w', 2250, 1500)).toBeCloseTo(0.35)
    expect(await expectation(minds(-1e5).m, B, 'w', 2650, 1500)).toBeCloseTo(1)
    expect(await expectation(minds(-1e5, false).m, W, 'w', 1500, 1500)).toBeCloseTo(0)
    await expect(expectation(minds(null, false).m, W, 'w', 1500, 1500)).rejects.toThrow()
  })
  it('counts a clock that is running out, and only then', () => {
    expect(withClocks(0.5, null)).toBe(0.5)
    expect(withClocks(0.5, { mine: 100, theirs: 30 })).toBe(0.5)
    expect(withClocks(0.5, { mine: 60, theirs: 5 })).toBeCloseTo(0.65)
    expect(withClocks(0.1, { mine: 5, theirs: 60 })).toBe(0)
    expect(withClocks(0.5, { mine: 5, theirs: 6 })).toBe(0.5)
  })
})

describe('draws by agreement', () => {
  it('are taken when worse, and when even only in a long game', () => {
    expect([10, 60, 120].map((ply) => accepts(0.2, ply))).toEqual([true, true, true])
    expect([10, 60, 120].map((ply) => accepts(0.5, ply))).toEqual([false, false, true])
    expect([10, 60, 120].map((ply) => accepts(0.65, ply))).toEqual([false, false, false])
  })
  it('are offered in long even games, now and then, by those who know when', () => {
    const o = { elo: 1500, ply: 80, calm: 6, since: Infinity }
    expect(mayOffer(o)).toBe(true)
    for (const no of [{ elo: 800 }, { ply: 40 }, { calm: 3 }, { since: 20 }]) expect(mayOffer({ ...o, ...no })).toBe(false)
    expect([0.3, 0.45, 0.5, 0.6].map(offers)).toEqual([false, true, true, false])
    expect([0.4, 0.45, 0.55, 0.6].map(isCalm)).toEqual([false, true, true, false])
  })
})
