import { describe, expect, it } from 'vitest'
import { Go, KOMI, type GoSettings } from '../src/go'
import type { Reading } from '../src/engine/kata'
import { candidates, closeReader, copyGame, follow, lookAhead, plant, readSoFar, readThrough, search } from '../src/gosearch'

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

describe('reading deep', () => {
  const go = new Go(settings)
  const [a, b, x, y, z] = ['E5', 'C3', 'G7', 'C7', 'G3'].map((n) => go.parse(n)!)
  // A looks better a move ahead, but the reply X refutes it; B holds up after its reply Y
  const after: Record<string, Reading> = {
    '': reading([[a, 0.6], [b, 0.4]]),
    E5: reading([[x, 0.9], [z, 0.1]], 0.3),
    'E5 G7': reading([[z, 1]], 0.1),
    'E5 G3': reading([[y, 1]], 0.7),
    C3: reading([[y, 0.9], [z, 0.1]], 0.45),
    'C3 C7': reading([[z, 1]], 0.55),
    'C3 G3': reading([[x, 1]], 0.55),
  }
  // further down a line keeps the verdict it reached: lost for Black after the refutation, a little better otherwise
  const empty = (g: Go) => [...g.board.keys()].filter((p) => g.legal(p)).slice(0, 2)
  const later = (g: Go) => {
    const black = g.moves.join(' ').startsWith('E5 G7') ? 0.1 : 0.55
    const [p, q] = empty(g)
    return reading([[p, 0.6], [q, 0.4]], g.turn === 'b' ? black : 1 - black)
  }
  const think = async (g: Go) => after[g.moves.join(' ')] ?? later(g)

  it('sees past a move that only looks good, to the reply that refutes it', async () => {
    const one = await lookAhead(go, after[''], think, () => true)
    expect(one.move).toBe(a)
    const deep = await search(go, after[''], think, (looks) => looks < 60, () => 0)
    expect(deep.move).toBe(b)
    expect(deep.looks).toBe(60)
    expect(deep.moves[0].move).toBe(b)
  })
  it('leaves the game alone and stops when told', async () => {
    const g = new Go(settings)
    g.play('A1')
    const r = await search(g, reading([[a, 1]]), async (h) => later(h), (looks) => looks < 3)
    expect(g.moves).toEqual(['A1'])
    expect(r.looks).toBe(3)
    const none = await search(g, reading([[a, 1]]), think, () => false)
    expect(none).toMatchObject({ move: a, looks: 0 })
  })
  it('ends the game with a second pass only when the count is in its favour', async () => {
    const g = new Go(settings)
    g.play('E5')
    g.play('pass')
    // Black, to move after White's pass, leads by 5 and wins by passing; play on gains nothing
    const ahead = await search(g, reading([['pass', 0.5], [b, 0.5]], 0.5, 5), async () => reading([['pass', 1]], 0.5, 0), (l) => l < 40)
    expect(ahead.move).toBe('pass')
    // behind by 5, passing loses: it plays on
    const behind = await search(g, reading([['pass', 0.5], [b, 0.5]], 0.5, -5), async () => reading([['pass', 1]], 0.5, 0), (l) => l < 40)
    expect(behind.move).toBe(b)
  })
})

describe('reading deep, when the network gives a move the rules refuse', () => {
  it('drops the move and reads on, leaving the game as it was', async () => {
    const g = new Go(settings)
    g.play('E5')
    const taken = g.parse('E5')!
    const free = g.parse('C3')!
    // the reading offers the occupied E5 first: playing it fails, and nothing may be taken back for it
    const r = await search(g, reading([[taken, 0.9], [free, 0.1]]), async () => reading([['pass', 1]], 0.5), (looks) => looks < 3)
    expect(r.move).toBe(free)
    expect(g.moves).toEqual(['E5'])
  })
})

describe('reading on from what was read before', () => {
  const start = () => {
    const g = new Go(settings)
    g.play('A1')
    return g
  }
  const think = async (g: Go) => {
    const free = [...g.board.keys()].filter((p) => g.legal(p)).slice(0, 3)
    return reading([[free[0], 0.5], [free[1], 0.3], [free[2], 0.2]], 0.5, 1)
  }
  it('keeps what lies below the moves played, and adds to it', async () => {
    const g = start()
    const root = await think(g)
    const tree = plant(g, root)
    const first = await search(g, root, think, (n) => n < 60, () => 0, tree)
    // more than it looked, as lines that meet again cost no look
    expect(readSoFar(tree)).toBeGreaterThanOrEqual(61)
    const looked = first.moves[0].visits
    g.play(first.move)
    const mine = follow(tree, g)!
    expect(readSoFar(mine)).toBe(looked)
    const second = await search(g, null, think, (n) => n < 20, () => 0, mine)
    expect(second.looks).toBe(20)
    expect(readSoFar(mine)).toBeGreaterThanOrEqual(looked + 20)
    expect(g.moves).toHaveLength(2)
    // and the reply after it
    g.play(second.move)
    expect(readSoFar(follow(tree, g)!)).toBe(second.moves[0].visits)
  })
  it('starts anew when the game went elsewhere or back', async () => {
    const g = start()
    const root = await think(g)
    const tree = plant(g, root)
    await search(g, root, think, (n) => n < 10, () => 0, tree)
    const other = start()
    other.play('J9')
    expect(follow(tree, other)).toBeNull()
    expect(follow(tree, new Go(settings))).toBeNull()
    expect(follow(tree, g)).not.toBeNull()
  })
  it('comes to what one reading of the same length comes to', async () => {
    const g = start()
    const root = await think(g)
    const whole = await search(g, root, think, (n) => n < 50, () => 0)
    const tree = plant(g, root)
    await search(g, root, think, (n) => n < 30, () => 0, tree)
    expect((await search(g, null, think, (n) => n < 20, () => 0, tree)).moves).toEqual(whole.moves)
  })
})

describe('reading no more than it needs', () => {
  // twenty points, the first much the likeliest: nothing ever speaks against it
  const plain = async (g: Go) => {
    const free = [...g.board.keys()].filter((p) => g.legal(p)).slice(0, 4)
    return reading(free.map((p, i) => [p, i ? 0.05 : 0.85]), 0.5, 0)
  }
  const midgame = () => {
    const g = new Go(settings)
    for (const m of ['A9', 'B9', 'C9', 'D9', 'E9', 'F9', 'G9', 'H9', 'J9', 'J1']) g.play(m)
    return g
  }
  it('stops once no other move can catch up, and not before the opening is over', async () => {
    const run = async (g: Go) => {
      let looks = 0
      return search(g, await plain(g), plain, (n) => ((looks = n), n < 100), () => 0, undefined, () => 100 - looks)
    }
    const late = await run(midgame())
    const all = await search(midgame(), await plain(midgame()), plain, (n) => n < 100, () => 0)
    expect(late.looks).toBeLessThan(100)
    expect(late.move).toBe(all.move)
    expect((await run(new Go(settings))).looks).toBe(100)
  })
  it('asks once about a position reached by two orders of the same moves', async () => {
    const g = new Go(settings)
    const asked: string[] = []
    const think = async (h: Go) => {
      asked.push(`${h.turn} ${[...h.board].join('')}`)
      return reading(['C3', 'G7', 'E5', 'C7'].map((n) => h.parse(n)!).filter((p) => h.legal(p)).map((p) => [p, 0.25]), 0.5, 0)
    }
    await search(g, await think(g), think, (n) => n < 25)
    expect(new Set(asked).size).toBe(asked.length)
  })
  it('gives the chances and points found over all it read, for the side to move', async () => {
    const g = midgame()
    // whoever Black is, Black stands at 70% and 4 points ahead
    const think = async (h: Go) => ({ ...(await plain(h)), win: h.turn === 'b' ? 0.7 : 0.3, lead: h.turn === 'b' ? 4 : -4 })
    const r = await readThrough(g, think, 30)
    expect(g.turn).toBe('b')
    expect(r.win).toBeCloseTo(0.7)
    expect(r.lead).toBeCloseTo(4)
    expect(r.ownership).toHaveLength(81)
  })
})

describe('reading the positions around a move', () => {
  const think = async (g: Go) => {
    const free = [...g.board.keys()].filter((p) => g.legal(p)).slice(0, 3)
    return reading([[free[0], 0.6], [free[1], 0.3], [free[2], 0.1]], 0.5, 0)
  }
  it('begins each with what the one before found, and reads one asked for again only further', async () => {
    let looks = 0
    const count = async (g: Go) => (looks++, think(g))
    const read = closeReader(count)
    const g = new Go(settings)
    const before = await read(g, 40)
    const alone = looks
    g.play(before.moves[0].move)
    await read(g, 40)
    // the favourite's own tree was mostly there
    expect(looks - alone).toBeLessThan(alone * 0.8)
    const then = looks
    await read(g, 40)
    expect(looks).toBe(then)
    await read(g, 50)
    expect(looks - then).toBeLessThanOrEqual(12)
  })
})
