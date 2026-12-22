import { describe, expect, it } from 'vitest'
import { Game } from '../src/game'
import { Go } from '../src/go'
import { answered, chessLesson, dueLessons, goLesson, lessonsOf, trimmed, type Lesson } from '../src/lessons'
import { chessEntry, goEntry } from '../src/library'

const chess = () => {
  const g = new Game({ elo: 1500, playerElo: 1500, player: 'b', time: null, entry: 'a' })
  for (const m of 'e2e4 e7e5 d1h5 b8c6 f1c4 g8f6 h5f7'.split(' ')) g.play(m)
  const fen = g.history[5].before
  const fault = (ply: number, by: 'w' | 'b', verdict: 'blunder' | 'inaccuracy') => ({ ply, by, san: g.history[ply - 1].san, uci: '', fen, verdict, better: { uci: 'g7g6', san: 'g6' } })
  return chessEntry(g, { scores: [], labels: [], faults: [fault(6, 'b', 'blunder'), fault(3, 'w', 'blunder'), fault(4, 'b', 'inaccuracy')] }, null, 5000)
}
const move = (colour: 'b' | 'w', label: 'best' | 'mistake', better: string | null) => ({ colour, move: 'E5', label, lost: 5, before: 0.5, after: 0.3, better, why: '' })
const go = () => {
  const g = new Go({ size: 9, scoring: 'area', komi: 7.5, entry: 'g', computer: { b: '10k' }, time: { main: 60, increment: 5 } })
  for (const m of ['E5', 'C3', 'G7', 'C7']) g.play(m)
  g.resign('w')
  return goEntry(g, { white: [], moves: [move('b', 'mistake', 'D4'), move('w', 'mistake', 'G3'), move('b', 'best', null), move('w', 'mistake', 'pass')] }, null, 9000)
}

describe('lessons from mistakes', () => {
  it('are the player’s own mistakes in reviewed games, no inaccuracies and no passes', () => {
    expect(lessonsOf(chess())).toEqual([{ id: 'a:6', entry: 'a', game: 'chess', ply: 6, played: 'Nf6', better: 'g7g6', verdict: 'blunder', against: 'Maia 1500', when: 5000 }])
    expect(lessonsOf(go()).map((l) => [l.id, l.better])).toEqual([['g:2', 'G3']])
    expect(lessonsOf({ ...chess(), review: null })).toEqual([])
    expect(lessonsOf({ ...chess(), you: null })).toEqual([])
  })
  it('are set on the board as the game stood', () => {
    const e = chess()
    const s = chessLesson(e, lessonsOf(e)[0])
    const g = new Game(s)
    g.play(s.puzzle!.line[0])
    expect(g.history[0].san).toBe('Bc4')
    expect(g.playersTurn).toBe(true)
    expect(g.play(s.puzzle!.line[1]).san).toBe('g6')
    const f = go()
    const { settings, moves } = goLesson(f, lessonsOf(f)[0])
    expect(moves).toEqual(['E5'])
    expect(settings).toMatchObject({ size: 9, problem: { lesson: { at: 1, me: 'w', better: 'G3', played: 'E5' } } })
    expect([settings.computer, settings.time, settings.entry]).toEqual([undefined, undefined, undefined])
  })
  it('come back after longer and longer gaps, until they are learnt', () => {
    const day = 86_400_000
    let [p, now] = [{}, 0] as [ReturnType<typeof answered>, number]
    const gaps: (number | null)[] = []
    for (let i = 0; i < 5; i++) {
      p = answered(p, 'x', true, now)
      gaps.push(p.x.due === null ? null : (p.x.due - now) / day)
      now = p.x.due ?? now
    }
    expect(gaps).toEqual([1, 4, 14, 45, null])
    p = answered({ x: { runs: 3, due: 0 } }, 'x', false, 1000)
    expect(p.x.runs).toBe(0)
    expect(p.x.due! - 1000).toBeLessThan(day / 24)
  })
  it('are practised in order: due ones, then new ones, the worst first', () => {
    const l = (id: string, verdict: Lesson['verdict'], when = 0): Lesson => ({ id, entry: id, game: 'chess', ply: 2, played: '', better: '', verdict, against: '', when })
    const all = [l('m', 'mistake'), l('b', 'blunder', 1), l('b2', 'blunder', 2), l('late', 'mistake'), l('later', 'blunder'), l('done', 'blunder'), l('wait', 'blunder')]
    const p = { late: { runs: 1, due: 50 }, later: { runs: 1, due: 60 }, done: { runs: 5, due: null }, wait: { runs: 1, due: 200 } }
    expect(dueLessons(all, p, 100).map((x) => x.id)).toEqual(['late', 'later', 'b2', 'b', 'm'])
    expect(Object.keys(trimmed({ ...p, gone: { runs: 1, due: 1 } }, all))).toEqual(['late', 'later', 'done', 'wait'])
  })
})
