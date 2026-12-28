import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { askChess, CHESS_IDEAS, chessSettle, chessTold, ideaBehind, ideaOf, winning, type Eyes } from '../src/chessideas'
import { BOOKS } from '../src/course'
import type { Line } from '../src/engine/stockfish'
import { Game } from '../src/game'
import { movesOf } from '../src/reasons'

const line = (score: number, ...pv: string[]): Line => ({ uci: pv[0], pv, depth: 14, score })
const tried = (fen: string, score: number, ...pv: string[]) => ({ line: movesOf(fen, pv), score })
// the knight's check forks king and queen; h3 is what everybody plays
const FORK = '6k1/5ppp/2q5/3N4/8/8/5PPP/6K1 w - - 0 1'
// White's knight on e5 can be taken by the pawn on d6
const HANGING = '4k3/ppp2ppp/3p4/4N3/8/8/PPP2PPP/4K3 w - - 0 1'

describe('what a chess position turns on', () => {
  it('has a lesson for every idea', () => {
    for (const { book, lesson } of Object.values(CHESS_IDEAS)) expect(BOOKS[book].steps().map((s) => s.title)).toContain(lesson)
  })

  it('names what a move wins', () => {
    expect(winning(tried(FORK, 500, 'd5e7', 'g8f8', 'e7c6'))).toBe('fork')
    expect(winning(tried(FORK, -500, 'h2h3', 'c6d5'))).toBeNull()
    expect(winning(tried('3r2k1/pp3ppp/8/8/8/8/PP2QPPP/4R1K1 w - - 0 1', 99_997, 'e2e8', 'd8e8', 'e1e8'))).toBe('mate')
    expect(winning(tried('4k3/8/8/3n4/8/8/8/3RK3 w - - 0 1', 500, 'd1d5', 'e8e7', 'e1e2'))).toBe('loose')
  })

  it('does not call taking back a find', () => {
    const c = new Chess('4k3/8/8/3n4/8/2B5/8/3RK3 b - - 0 1')
    const last = c.move('Nxc3')
    const back = { line: movesOf(c.fen(), ['d1d3', 'c3e4']), score: 0 }
    expect(winning(back, last)).toBeNull()
  })

  it('tells a man already in danger from a move that runs into something', () => {
    const good = tried(HANGING, 50, 'e5d3', 'e8e7')
    expect(ideaOf(good, tried(HANGING, -300, 'h2h3', 'd6e5', 'e1e2', 'e8e7'))).toBe('danger')
    const free = '4k3/ppp2ppp/3p4/8/8/5N2/PPP2PPP/4K3 w - - 0 1'
    expect(ideaOf(tried(free, 300, 'e1e2', 'e8e7'), tried(free, -50, 'f3e5', 'd6e5', 'e1e2', 'e8e7'))).toBe('safe')
    expect(ideaOf(tried(free, 300, 'e1e2'), tried(free, -99_998, 'h2h3', 'e8e7'))).toBe('king')
  })
})

describe('the question before a chess move', () => {
  /** a level that plays h3 and finds the fork with chance `p`, and an engine that knows both */
  const eyes = (p: number, deep = 500): Eyes => ({
    look: async (fen) => (fen === FORK ? [line(500, 'd5e7', 'g8f8', 'e7c6')] : [line(500, 'c6d5', 'g1h2')]),
    deeper: async (fen) => (fen === FORK ? [line(deep, 'd5e7')] : [line(500, 'c6d5')]),
    level: async () => [{ uci: 'h2h3', p: 0.6 }, { uci: 'd5e7', p }],
  })

  it('asks where the level would likely go wrong, without giving the move away', async () => {
    const q = (await askChess(FORK, [], eyes(0.1)))!
    expect(q).toMatchObject({ idea: 'fork', best: 'd5e7' })
    expect(q.text).not.toMatch(/e7|knight/)
    expect(q.hint).toBe('Look at what your knight on d5 can do.')
  })

  it('does not ask what the level finds, nor what a longer look takes back', async () => {
    expect(await askChess(FORK, [], eyes(0.3))).toBeNull()
    expect(await askChess(FORK, [], eyes(0.1, -500))).toBeNull()
    // called off
    expect(await askChess(FORK, [], { ...eyes(0.1), deeper: async () => [] })).toBeNull()
  })
})

describe('the ideas of a guided chess game', () => {
  it('names the idea behind a move made', () => {
    const [missed, found] = [movesOf(FORK, ['h2h3'])[0], movesOf(FORK, ['d5e7'])[0]]
    const before = line(500, 'd5e7', 'g8f8', 'e7c6')
    expect(ideaBehind(missed, before, line(500, 'c6d5', 'g1h2'), true)).toBe('fork')
    expect(ideaBehind(found, before, undefined, false)).toBe('fork')
    expect(ideaBehind(missed, before, line(500, 'c6d5'), false)).toBeNull()
  })

  it('is kept with the game, and settled by the rules of go', () => {
    const g = new Game({ elo: 1200, playerElo: 1200, player: 'w', time: null })
    expect(g.save()).not.toHaveProperty('learnt')
    g.learnt = { seen: [{ before: '', idea: 'fork', how: 'alone', hard: true }] }
    const back = Game.restore(JSON.parse(JSON.stringify(g.save())))
    expect(back.learnt).toEqual(g.learnt)
    expect(chessTold(back.learnt!, [])).toEqual([{ idea: 'fork', found: 1, helped: 0, missed: [] }])
    expect(chessSettle({ fork: 2 }, back.learnt!, [])).toEqual({ fork: 3 })
    // one missed sets it back a step and no more, and one shown is told apart from one found
    g.learnt = { seen: [{ before: '', idea: 'fork', how: 'missed' }] }
    expect(chessSettle({ fork: 3 }, g.learnt!, [])).toMatchObject({ fork: 2 })
    expect(chessTold({ seen: [{ before: '', idea: 'fork', how: 'shown' }] }, [])).toEqual([{ idea: 'fork', found: 0, helped: 1, shown: [0], missed: [] }])
  })
})
