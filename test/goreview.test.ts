import { describe, expect, it } from 'vitest'
import { Go, KOMI, type GoSettings } from '../src/go'
import type { Reading } from '../src/engine/kata'
import { advise, cost, explain, explainLast, goCounts, goMoments, judgeGo, pointsLost, reviewGo, suggestMove, swing, type AdviceFacts, type Facts } from '../src/goreview'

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
    expect(explain({ ...base, label: 'good', better: 'pass' })).toBe('A sound move. Strong players might pass here.')
  })
  it('gives no points as the cost of a move that only lowered the chances', () => {
    expect(explain({ ...base, label: 'inaccuracy', lost: -1.8, before: 0.6, after: 0.53 })).toBe("This lowered Black's chances of winning, 60% → 53%. Strong players would play C3.")
  })
})

describe('a review of a whole game', () => {
  it('reads every position, and names each move', async () => {
    const moves = ['E5', 'C3', 'G7', 'pass', 'pass']
    const go = new Go(settings)
    // Black's E5 is the first choice; White's C3 gives away 8 points; the rest keep the balance
    const script = [reading(0.5, 0, go.parse('E5')!), reading(0.45, -1, go.parse('G3')!), reading(0.9, 9, go.parse('G7')!), reading(0.55, 1), reading(0.1, -9), reading(0.9, 9), reading(0.1, -9)]
    const seen: number[] = []
    let i = 0
    const r = await reviewGo(settings, moves, async (g) => (seen.push(g.moves.length), script[i++]), () => {})
    // White's second move seems a mistake, so the better one is looked at as well
    expect(seen).toEqual([0, 1, 2, 2, 3, 4, 5])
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

  it('weighs a seeming fault against the better move, as the coach does', async () => {
    const g3 = new Go(settings).parse('G3')!
    const script = [reading(0.5, 0, g3), reading(0.6, 3), reading(0.6, 3)]
    let i = 0
    const r = await reviewGo(settings, ['E5'], async () => script[i++])
    expect(r.moves[0]).toMatchObject({ label: 'good', better: 'G3' })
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
    // before the move, after it, and after the better one, where Black trails by 2
    const script = [reading(0.45, -1, g3), reading(0.9, 9), reading(0.4, -2)]
    let i = 0
    const m = await explainLast(settings, ['E5', 'C3'], async (g) => (seen.push(g.moves.join(' ')), script[i++]))
    expect(seen).toEqual(['E5', 'E5 C3', 'E5 G3'])
    expect(m).toMatchObject({ colour: 'w', move: 'C3', label: 'blunder', better: 'G3' })
    expect(m.lost).toBeCloseTo(11)
    // no better than the better move: not a mistake, though the position before it was read as better
    const even = [reading(0.45, 3, g3), reading(0.6, 1), reading(0.6, 1)]
    i = 0
    expect((await explainLast(settings, ['E5', 'C3'], async () => even[i++])).label).toBe('good')
    await expect(explainLast(settings, [], async () => reading(0.5, 0))).rejects.toThrow()
  })

  it('stops when asked', async () => {
    const control = new AbortController()
    control.abort()
    await expect(reviewGo(settings, ['E5'], async () => reading(0.5, 0), () => {}, control.signal)).rejects.toThrow()
  })
})

describe('a move suggested', () => {
  const plain: AdviceFacts = { colour: 'b', move: 'D4', takes: 0, saves: 0, atari: 0, gain: null, lead: 3.4 }
  it('says what the move does, and where the game stands after it', () => {
    expect(advise(plain)).toBe('It is the move strong players choose here. After it, Black leads by about 3 points, komi counted.')
    expect(advise({ ...plain, takes: 2, gain: { kind: 'their stones', at: 'C3', size: 4, stones: 2 } })).toMatch(/^It takes 2 stones\. After it/)
    expect(advise({ ...plain, takes: 1 })).toMatch(/^It takes a stone\./)
    expect(advise({ ...plain, colour: 'w', saves: 3, lead: -6 })).toBe("It saves White's 3 stones in atari. After it, White trails by about 6 points, komi counted.")
    expect(advise({ ...plain, atari: 1 })).toMatch(/^It puts White's stone in atari\./)
    expect(advise({ ...plain, gain: { kind: 'area', at: 'Q16', size: 12, stones: 0 } })).toMatch(/^It claims the area around Q16, some 12 points\./)
    expect(advise({ ...plain, gain: { kind: 'own stones', at: 'F5', size: 6, stones: 4 } })).toMatch(/^It makes Black's 4 stones around F5 safe\./)
    expect(advise({ ...plain, move: 'pass', lead: 0.2 })).toBe('Nothing left on the board is worth a move. After it, the game is even, komi counted.')
  })
  it('finds the stones a move saves from atari, on a copy of the game', async () => {
    // White's C3 stands in atari against Black's B3, C4 and D3; C2 gives it liberties
    const go = new Go(settings)
    for (const m of ['B3', 'C3', 'C4', 'A1', 'D3', 'J9', 'B2']) go.play(m)
    const c2 = go.parse('C2')!
    const think = async (): Promise<Reading> => ({ ...reading(0.5, 0), moves: [{ move: c2, p: 0.9 }, { move: 'pass', p: 0.01 }] })
    const advice = await suggestMove(go, think, () => false)
    expect(advice).toMatchObject({ colour: 'w', move: 'C2', point: c2 })
    expect(advice.why).toContain("It saves White's stone in atari.")
    expect(go.moves).toHaveLength(7)
  })
})

describe('a review that reads costly moves through', () => {
  const moves = ['E5', 'C3', 'G7', 'C7']
  // at a glance the second and the fourth move cost five points against the better one; read through, only the fourth does
  const lead = [0, 0, 5, -5, 10]
  const best = (g: Go) => ['A1', 'B2'].includes(g.moves.at(-1)!)
  const glance = async (g: Go) => reading(0.5, best(g) ? (g.moves.length === 4 ? 5 : 0) : lead[g.moves.length], g.parse('A1')!)
  it('believes the longer reading of those moves, and leaves the others as they were', async () => {
    const asked: string[] = []
    const shares: number[] = []
    const deep = async (g: Go, looks: number) => {
      asked.push(`${looks} ${g.moves.join(' ')}`)
      return g.moves.length < 3 ? reading(0.5, 0, g.parse('A1')!) : reading(0.5, g.moves.length === 3 ? -5 : best(g) ? 5 : 9.5, g.parse('B2')!)
    }
    const plain = await reviewGo(settings, moves, glance)
    expect(plain.moves.map((m) => m.label)).toEqual(['good', 'mistake', 'good', 'mistake'])
    const r = await reviewGo(settings, moves, glance, (s) => shares.push(s), undefined, deep)
    // before the move, after the better one and after it: at a few looks where that settles it, and further where the
    // cost, five points here, is near the line between two names
    expect(asked).toEqual(['14 E5', '14 E5 A1', '14 E5 C3', ...[14, 40].flatMap((n) => [`${n} E5 C3 G7`, `${n} E5 C3 G7 B2`, `${n} E5 C3 G7 C7`])])
    expect(r.moves.map((m) => m.label)).toEqual(['good', 'good', 'good', 'mistake'])
    expect(r.moves[3].better).toBe('B2')
    expect(r.moves[2]).toEqual(plain.moves[2])
    expect(shares.at(-1)).toBeCloseTo(1)
    expect([...shares].sort((a, b) => a - b)).toEqual(shares)
  })
  it('reads nothing through in a game without costly moves, and ends all the same', async () => {
    const shares: number[] = []
    let asked = 0
    await reviewGo(settings, moves, async (g) => reading(0.5, 0, g.parse('A1')!), (s) => shares.push(s), undefined, async (g) => (asked++, glance(g)))
    expect(asked).toBe(0)
    expect(shares.at(-1)).toBe(1)
  })
})
