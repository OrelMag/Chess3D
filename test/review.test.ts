import { describe, expect, it } from 'vitest'
import { Game, type Settings } from '../src/game'
import { judge, reviewGame, tally } from '../src/review'

const settings: Settings = { elo: 1500, playerElo: 1500, player: 'w', time: null }
const played = (moves: string) => {
  const g = new Game(settings)
  moves.split(' ').forEach((m) => g.play(m))
  return g
}
const line = (uci: string, score: number) => [{ uci, pv: [uci], depth: 14, score }]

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
