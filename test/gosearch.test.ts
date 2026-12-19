import { describe, expect, it } from 'vitest'
import { Go, KOMI, type GoSettings } from '../src/go'
import type { Reading } from '../src/engine/kata'
import { candidates, copyGame, lookAhead } from '../src/gosearch'

const settings: GoSettings = { size: 9, scoring: 'area', komi: KOMI.area }
const reading = (moves: [number | 'pass', number][], win = 0.5, lead = 0): Reading => ({
  moves: moves.map(([move, p]) => ({ move, p })),
  win,
  lead,
  ownership: new Float32Array(81),
})

describe('reading one move ahead', () => {
  const go = new Go(settings)
  const [a, b, c] = ['E5', 'C3', 'G7'].map((n) => go.parse(n)!)
  const root = reading([[a, 0.5], [b, 0.3], [c, 0.2], ['pass', 0.001]])
  // the position each move leaves, as the other side sees it: after B the mover stands best
  const afterwards = new Map([[a, 0.8], [b, 0.3], [c, 0.5]])
  const think = async (g: Go) => reading([['pass', 1]], afterwards.get(g.last)!, 0)

  it('keeps the move that leaves the mover best placed, not the likeliest', async () => {
    const r = await lookAhead(go, root, think, () => true)
    expect(r.move).toBe(b)
    expect(r.tried.map((t) => t.move)).toEqual([a, b, c])
    expect(r.tried[1].win).toBeCloseTo(0.7)
  })
  it('tries the likeliest first, at least two, and stops when told', async () => {
    const r = await lookAhead(go, root, think, () => false)
    expect(r.tried.map((t) => t.move)).toEqual([a, b])
    const one = await lookAhead(go, root, think, (n) => n < 1)
    expect(one.tried).toHaveLength(2)
  })
  it('passes without reading when the network would pass', async () => {
    let asked = 0
    const r = await lookAhead(go, reading([['pass', 0.9], [a, 0.1]]), async (g) => (asked++, think(g)), () => true)
    expect(r.move).toBe('pass')
    expect(asked).toBe(0)
  })
  it('leaves out the long tail of moves nobody would play, and passing', () => {
    expect(candidates(reading([[a, 0.6], ['pass', 0.3], [b, 0.08], [c, 0.01]])).map((m) => m.move)).toEqual([a, b])
  })
  it('tries moves on a copy, leaving the game alone', () => {
    const g = new Go(settings)
    g.play('E5')
    const copy = copyGame(g)
    copy.play('C3')
    expect(g.moves).toEqual(['E5'])
    expect(copy.moves).toEqual(['E5', 'C3'])
  })
})
