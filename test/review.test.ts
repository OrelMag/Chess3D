import { describe, expect, it } from 'vitest'
import { Game, type Settings } from '../src/game'
import { Chess } from 'chess.js'
import { accuracy, counts, judge, moments, nameMove, reviewGame, sacrifice, tally } from '../src/review'

const settings: Settings = { elo: 1500, playerElo: 1500, player: 'w', time: null }
const played = (moves: string) => {
  const g = new Game(settings)
  moves.split(' ').forEach((m) => g.play(m))
  return g
}
const line = (uci: string, score: number) => [{ uci, pv: [uci], depth: 14, score }]
const lines = (uci: string, score: number, runnerUp: number) => [...line(uci, score), { uci: 'a2a3', pv: ['a2a3'], depth: 14, score: runnerUp }]
const go = (g: Game, answers: ReturnType<typeof line>[], inBook?: (fen: string) => boolean) =>
  reviewGame(g.history, g.result, async () => answers.shift()!, () => {}, new AbortController().signal, inBook).then((r) => r!)

describe('review', () => {
  it('judges by winning chances, so errors in decided games weigh less', () => {
    expect(judge(0, -300)).toBe('blunder')
    expect(judge(30, -90)).toBe('mistake')
    expect(judge(20, -50)).toBe('inaccuracy')
    expect(judge(20, 0)).toBeNull()
    expect(judge(1500, 1000)).toBeNull()
    expect(judge(99_995, 1200)).toBeNull() // a slower win is still a win
  })
  it('finds the losing move for either colour and names a better one', async () => {
    const g = played('f2f3 e7e5 g2g4 d8h4')
    // scores for the side to move, as an engine gives them
    const answers = [line('e2e4', 30), line('e7e5', 60), line('e2e4', -70), line('d8h4', 99_999)]
    const shares: number[] = []
    const r = (await reviewGame(g.history, g.result, async () => answers.shift()!, (s) => shares.push(s), new AbortController().signal))!
    expect(r.scores).toEqual([30, -60, -70, -99_999, -1e5])
    expect(r.faults).toMatchObject([
      { ply: 1, by: 'w', san: 'f3', verdict: 'inaccuracy', better: { san: 'e4' } },
      { ply: 3, by: 'w', san: 'g4', verdict: 'blunder', better: { san: 'e4' } },
    ])
    expect([tally(r.faults, 'w'), tally(r.faults, 'b')]).toEqual(['1 blunder, 1 inaccuracy', 'no mistakes'])
    expect(shares.at(-1)).toBe(1)
    expect(r.labels).toEqual(['inaccuracy', 'best', 'blunder', 'best'])
  })
  it('names good moves by what little they lose', async () => {
    const g = played('e2e4 e7e5 g1f3 b8c6')
    const r = await go(g, [line('d2d4', 30), line('e7e5', -10), line('g1f3', 28), line('g8f6', -40), line('d2d4', 65)])
    // in winning chances out of a hundred: e4 loses 1.8, e5 and Nf3 are the engine's, Nc6 loses 2
    expect(r.labels).toEqual(['excellent', 'best', 'best', 'excellent'])
    const h = played('d2d4 d7d5')
    expect((await go(h, [line('e2e4', 45), line('e7e5', 0), line('c2c4', 0)])).labels).toEqual(['good', 'best'])
  })
  it('calls the only good move great, but not a recapture', async () => {
    const g = played('e2e4 d7d5 e4d5 d8d5')
    const r = await go(g, [lines('e2e4', 30, -200), line('d7d5', -30), lines('e4d5', 30, -200), lines('d8d5', -30, -400), line('b1c3', 30)])
    expect(r.labels).toEqual(['great', 'best', 'great', 'best'])
  })
  it('knows the opening book while the game stays in it', async () => {
    const known = new Set(['e2e4', 'e2e4 e7e5'].map((m) => played(m).chess.fen()))
    const g = played('e2e4 e7e5 g1f3')
    const r = await go(g, [line('d2d4', 30), line('c7c5', -40), line('b1c3', 30), line('b8c6', -30)], (fen) => known.has(fen))
    expect(r.labels.slice(0, 2)).toEqual(['book', 'book'])
    expect(r.labels[2]).not.toBe('book')
  })
  it('calls an error that gives back the opponent\'s blunder a missed win', async () => {
    const g = played('e2e4 f7f6 b1c3 e7e5')
    const r = await go(g, [line('e2e4', 30), line('e7e5', -30), line('d1h5', 400), line('e7e5', -40), line('d2d4', 40)])
    expect(r.labels).toEqual(['best', 'blunder', 'miss', 'best'])
    expect(r.faults.map((f) => f.verdict)).toEqual(['blunder', 'miss'])
    expect(tally(r.faults, 'w')).toBe('1 missed win')
    expect(moments(r)).toEqual([2, 3])
    expect(counts(r.labels, 'w', 'w')).toMatchObject({ best: 1, miss: 1, blunder: 0 })
    const a = accuracy(r.scores, 'w')
    expect(a.w!).toBeLessThan(90)
    expect(a.b!).toBeLessThan(90)
    expect(accuracy([30, 30, 30], 'w')).toEqual({ w: expect.closeTo(100, 0), b: expect.closeTo(100, 0) })
    expect(accuracy([30], 'w')).toEqual({ w: null, b: null })
  })
  it('sees a sacrifice: a man left where it can be won', () => {
    const move = (fen: string, san: string) => new Chess(fen).move(san)
    expect(sacrifice(move('4k3/8/8/2p5/8/5N2/8/4K3 w - - 0 1', 'Nd4'))).toBe(true) // taken for nothing
    expect(sacrifice(move('4k3/8/8/2p5/8/4PN2/8/4K3 w - - 0 1', 'Nd4'))).toBe(true) // defended, but a pawn takes it
    expect(sacrifice(move('4k3/8/8/2p5/3n4/5N2/8/4K3 w - - 0 1', 'Nxd4'))).toBe(false) // a trade
    expect(sacrifice(move('4k3/8/8/8/8/5N2/8/4K3 w - - 0 1', 'Nd4'))).toBe(false) // nobody attacks it
    expect(sacrifice(move('4k3/8/8/2p5/8/8/3P4/4K3 w - - 0 1', 'd4'))).toBe(false) // a pawn is no sacrifice
    expect(sacrifice(move('4k3/8/2p5/1p6/8/2NB4/8/4K3 w - - 0 1', 'Nxb5'))).toBe(true) // a knight for two pawns, as Morphy gave it
  })
  it('counts a repetition as a draw, whatever the engine thinks of the position', async () => {
    const g = played('g1f3 g8f6 f3g1 f6g8 g1f3 g8f6 f3g1 f6g8')
    const r = (await reviewGame(g.history, g.result, async (fen) => (fen.includes(' w ') ? line('e2e4', 500) : line('e7e5', -500)), () => {}, new AbortController().signal))!
    expect(r.scores.at(-1)).toBe(0)
    expect(r.faults).toEqual([])
  })
  it('stops when called off', async () => {
    const control = new AbortController()
    const g = played('e2e4 e7e5')
    const search = async () => (control.abort(), [])
    expect(await reviewGame(g.history, null, search, () => {}, control.signal)).toBeNull()
  })
})

describe('naming one move', () => {
  // an engine that answers every position the same way each time: a score from the position, and its first or
  // a later legal move as best, so that some moves played are the engine's own
  const hash = (fen: string) => [...fen].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7)
  const engine = async (fen: string) => {
    const h = hash(fen)
    const legal = new Chess(fen).moves({ verbose: true })
    const pick = (k: number) => legal[k % legal.length].lan
    return [
      { uci: pick(h % 3), pv: [], depth: 17, score: (h % 900) - 450 },
      { uci: pick((h % 3) + 1), pv: [], depth: 17, score: (h % 900) - 450 - ((h >> 8) % 300) },
    ]
  }
  it('gives every move the name the review gives it', async () => {
    const g = played('e2e4 e7e5 g1f3 b8c6 f1c4 g8f6 f3g5 d7d5 e4d5 c6a5 c4b5 c7c6 d5c6 b7c6 b5e2 h7h6 g5f3 e5e4 f3e5 f8d6')
    const known = new Set(['e2e4', 'e2e4 e7e5', 'e2e4 e7e5 g1f3'].map((m) => played(m).chess.fen()))
    const inBook = (fen: string) => known.has(fen)
    const signal = new AbortController().signal
    const whole = (await reviewGame(g.history, g.result, engine, () => {}, signal, inBook))!
    for (let ply = 1; ply <= g.history.length; ply++) {
      const one = (await nameMove(g.history, ply, g.result, engine, signal, inBook))!
      expect([ply, one.label]).toEqual([ply, whole.labels[ply - 1]])
      expect(one.fault).toEqual(whole.faults.find((f) => f.ply === ply) ?? null)
      expect([one.before, one.after]).toEqual([whole.scores[ply - 1], whole.scores[ply]])
    }
    // the stand-in engine gives a spread of names, so the comparison means something
    expect(new Set(whole.labels).size).toBeGreaterThan(3)
  })
  it('takes the end of a finished game as the review does', async () => {
    const g = played('f2f3 e7e5 g2g4 d8h4')
    const signal = new AbortController().signal
    const whole = (await reviewGame(g.history, g.result, engine, () => {}, signal))!
    const last = (await nameMove(g.history, 4, g.result, engine, signal))!
    expect(last.after).toBe(-1e5)
    expect(last.label).toBe(whole.labels[3])
  })
})

describe('a review by several engines at once', () => {
  it('comes to the same as one engine, and stops when one fails', async () => {
    const g = new Game({ elo: 1500, playerElo: 1500, player: 'w', time: null })
    for (const m of ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1b5', 'a7a6']) g.play(m)
    const { signal } = new AbortController()
    let running = 0
    let most = 0
    const engine = async (fen: string) => {
      most = Math.max(most, ++running)
      await new Promise((r) => setTimeout(r, (fen.length * 7) % 5))
      running--
      const uci = new Chess(fen).moves({ verbose: true })[0].lan
      return [{ uci, pv: [uci], depth: 1, score: (fen.length * 37) % 200 }]
    }
    const one = await reviewGame(g.history, null, engine, () => {}, signal)
    expect(most).toBe(1)
    const shares: number[] = []
    expect(await reviewGame(g.history, null, engine, (s) => shares.push(s), signal, undefined, 3)).toEqual(one)
    expect(most).toBe(3)
    expect(shares.at(-1)).toBe(1)
    await expect(reviewGame(g.history, null, async () => { throw new Error('dead') }, () => {}, signal, undefined, 3)).rejects.toThrow('dead')
  })
})
