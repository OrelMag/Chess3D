import { describe, expect, it } from 'vitest'
import { Go, KOMI, type GoSettings } from '../src/go'
import type { Reading } from '../src/engine/kata'
import { cost, explain, explainLast, goCounts, goMoments, judgeGo, pointsLost, reviewGo, swing, type Facts } from '../src/goreview'

const settings: GoSettings = { size: 9, scoring: 'area', komi: KOMI.area }
const reading = (win: number, lead: number, top: number | 'pass' = 'pass', own?: Float32Array): Reading => ({
  moves: [{ move: top, p: 0.9 }],
  win,
  lead,
  ownership: own ?? new Float32Array(81),
})

describe('what a go move cost', () => {
  it('reads the position after a move from the other side', () => {
    // Black leads by 3 and is to move; after the move White, to move, leads by 2: Black lost 5 points
    const c = cost({ win: 0.7, lead: 3 }, { win: 0.6, lead: 2 })
    expect(c.lost).toBeCloseTo(5)
    expect(c.before).toBeCloseTo(0.7)
    expect(c.after).toBeCloseTo(0.4)
    expect(c.chancesLost).toBeCloseTo(0.3)
    // a move that keeps the lead loses nothing: White then trails by as much as Black led
    expect(cost({ win: 0.7, lead: 3 }, { win: 0.3, lead: -3 }).lost).toBeCloseTo(0)
  })

  it('names a move by the worse of points and chances lost', () => {
    expect(judgeGo(0.5, 0.01)).toBe('good')
    expect(judgeGo(2, 0.01)).toBe('inaccuracy')
    expect(judgeGo(0.5, 0.12)).toBe('mistake')
    expect(judgeGo(12, 0)).toBe('blunder')
    expect(judgeGo(-3, -0.1)).toBe('good')
  })
})

describe('where a move lost', () => {
  const go = new Go(settings)
  const board = new Int8Array(81)
  const block = ['C3', 'C4', 'D3', 'D4'].map((n) => go.parse(n)!)
  it('finds the mover’s own stones given up', () => {
    for (const p of block) board[p] = 1
    const before = new Float32Array(81)
    const after = new Float32Array(81)
    // Black's stones were Black's; after, White (to move) owns them
    for (const p of block) (before[p] = 0.9), (after[p] = 0.9)
    const s = swing(go, board, 'b', before, after)!
    expect(s.kind).toBe('own stones')
    expect(s.stones).toBe(4)
    expect(['C3', 'C4', 'D3', 'D4']).toContain(s.at)
  })
  it('finds an area handed over, and nothing in a small shift', () => {
    const empty = new Int8Array(81)
    const before = new Float32Array(81)
    const after = new Float32Array(81)
    for (const n of ['F6', 'F7', 'G6', 'G7', 'H7']) after[go.parse(n)!] = 1
    expect(swing(go, empty, 'w', before, after)).toMatchObject({ kind: 'area', size: 5 })
    expect(swing(go, empty, 'w', before, new Float32Array(81).fill(0.3))).toBeNull()
  })
})

describe('the sentences on a move', () => {
  const base: Facts = { colour: 'b', move: 'E5', label: 'mistake', lost: 6.2, before: 0.6, after: 0.4, better: 'C3', betterTakes: 0, takes: 0, selfAtari: false, swing: null }
  it('says what it cost and what strong players play', () => {
    expect(explain(base)).toBe("This cost about 6 points (Black's chances 60% → 40%). Strong players would play C3.")
  })
  it('says why, from captures, atari and the part of the board lost', () => {
    const s = explain({ ...base, betterTakes: 3, selfAtari: true, swing: { kind: 'own stones', at: 'D4', size: 6, stones: 4 } })
    expect(s).toContain('C3, taking 3 stones.')
    expect(s).toContain('The stone played can be taken at once.')
    expect(s).toContain("It leaves Black's 4 stones around D4 likely to be taken.")
    expect(explain({ ...base, colour: 'w', swing: { kind: 'area', at: 'G7', size: 5, stones: 0 } })).toContain('It lets Black have the area around G7, some 5 points.')
  })
  it('praises the first choice and judges a pass', () => {
    expect(explain({ ...base, label: 'best', better: null })).toBe('The move strong players choose.')
    // in a game already decided, the chances are left out
    expect(explain({ ...base, before: 0.001, after: 0.002 })).toBe('This cost about 6 points. Strong players would play C3.')
    expect(explain({ ...base, before: 0.5, after: 0.55 })).toBe('This cost about 6 points. Strong players would play C3.')
    expect(explain({ ...base, move: 'pass', label: 'blunder', lost: 12 })).toContain('Passing left about 12 points on the board')
    expect(explain({ ...base, move: 'pass', label: 'best', better: null })).toBe('Passing was right: nothing worth a move was left.')
  })
})

describe('a review of a whole game', () => {
  it('reads every position, and names each move', async () => {
    const moves = ['E5', 'C3', 'G7', 'pass', 'pass']
    const go = new Go(settings)
    // Black's E5 is the first choice; White's C3 gives away 8 points; the rest keep the balance
    const script = [reading(0.5, 0, go.parse('E5')!), reading(0.45, -1, go.parse('G3')!), reading(0.9, 9, go.parse('G7')!), reading(0.1, -9), reading(0.9, 9), reading(0.1, -9)]
    const seen: number[] = []
    let i = 0
    const r = await reviewGo(settings, moves, async (g) => (seen.push(g.moves.length), script[i++]), () => {})
    expect(seen).toEqual([0, 1, 2, 3, 4, 5])
    expect(r.white).toHaveLength(6)
    expect(r.white[0]).toBeCloseTo(0.5)
    // after Black's E5, White is to move and has 45%
    expect(r.white[1]).toBeCloseTo(0.45)
    expect(r.moves.map((m) => m.label)).toEqual(['best', 'blunder', 'best', 'best', 'best'])
    expect(r.moves[1].lost).toBeCloseTo(8)
    expect(r.moves[1].better).toBe('G3')
    expect(goCounts(r, 'w').blunder).toBe(1)
    expect(pointsLost(r, 'w')).toBeCloseTo(4)
    expect(goMoments(r)).toEqual([1])
  })

  it('calls strong players’ first choice best, whatever the next look makes of it', async () => {
    const e5 = new Go(settings).parse('E5')!
    const script = [reading(0.6, 3, e5), reading(0.8, 10)]
    let i = 0
    const r = await reviewGo(settings, ['E5'], async () => script[i++])
    expect(r.moves[0].label).toBe('best')
    expect(r.moves[0].why).toBe('The move strong players choose.')
  })

  it('explains the last move of a game in progress from the positions before and after it', async () => {
    const seen: string[] = []
    const g3 = new Go(settings).parse('G3')!
    const script = [reading(0.45, -1, g3), reading(0.9, 9)]
    let i = 0
    const m = await explainLast(settings, ['E5', 'C3'], async (g) => (seen.push(g.moves.join(' ')), script[i++]))
    expect(seen).toEqual(['E5', 'E5 C3'])
    expect(m).toMatchObject({ colour: 'w', move: 'C3', label: 'blunder', better: 'G3' })
    expect(m.lost).toBeCloseTo(8)
    await expect(explainLast(settings, [], async () => reading(0.5, 0))).rejects.toThrow()
  })

  it('stops when asked', async () => {
    const control = new AbortController()
    control.abort()
    await expect(reviewGo(settings, ['E5'], async () => reading(0.5, 0), () => {}, control.signal)).rejects.toThrow()
  })
})
