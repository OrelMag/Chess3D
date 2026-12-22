import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { ENDGAMES, endgameStage, HOLD, reached, sideOf, slipped, type EndgameSettings } from '../src/endgames'

const play = (fen: string, moves: string) => {
  const c = new Chess(fen)
  for (const m of moves.split(' ').filter(Boolean)) c.move(m)
  return c
}
const by = (id: string) => ENDGAMES.find((e) => e.id === id)!
const fresh = (id: string, s: Partial<EndgameSettings> = {}): EndgameSettings => ({ id, settled: 0, missed: [], ...s })
const stage = (id: string, moves: string, s: Partial<EndgameSettings> = {}) => {
  const c = play(by(id).fen, moves)
  return endgameStage(fresh(id, s), c.history({ verbose: true }), c.isGameOver())
}

describe('endgames', () => {
  it('begin from sound positions, each with a name of its own', () => {
    for (const e of ENDGAMES) {
      const c = new Chess(e.fen)
      expect(c.isGameOver(), e.id).toBe(false)
      expect(c.turn()).toBe(sideOf(e))
    }
    expect(new Set(ENDGAMES.map((e) => e.id)).size).toBe(ENDGAMES.length)
  })
  it('judge the player’s move before the answer comes', () => {
    expect(stage('queen', '')).toBe('yours')
    expect(stage('queen', 'Qd3')).toBe('look')
    expect(stage('queen', 'Qd3', { settled: 1 })).toBe('reply')
    expect(stage('queen', 'Qd3 Kf4', { settled: 1 })).toBe('yours')
  })
  it('end with the new queen, but only once it has been looked at', () => {
    const line = 'Kd6 Kd8 e6 Ke8 e7 Kf7 Kd7 Kg7 e8=Q'
    expect(stage('sixth', line, { settled: 7 })).toBe('look')
    expect(stage('sixth', line, { settled: 9 })).toBe('over')
  })
  it('count a draw as held after enough moves', () => {
    const there = 'Ra1 Rh8+ Kd7 Rh7+ Ke8 Rb7'
    const c = play(by('philidor').fen, there)
    expect(endgameStage(fresh('philidor', { settled: 5 }), c.history({ verbose: true }), false)).toBe('yours')
    const long = Array(2 * HOLD - 1).fill(c.history({ verbose: true })[0])
    expect(endgameStage(fresh('philidor', { settled: 2 * HOLD - 1 }), long, false)).toBe('over')
  })
  it('know who reached the goal', () => {
    expect(reached(by('rook'), 'w')).toBe(true)
    expect(reached(by('rook'), null)).toBe(false)
    expect(reached(by('philidor'), null)).toBe(true)
    expect(reached(by('philidor'), 'w')).toBe(false)
    expect(reached(by('philidor'), undefined)).toBe(true)
  })
  it('take a move for a slip only when the goal was there and is gone', () => {
    expect(slipped('mate', 900, 0)).toBe(true)
    expect(slipped('mate', 900, 500)).toBe(false)
    expect(slipped('mate', 0, 0)).toBe(false)
    expect(slipped('draw', 0, -600)).toBe(true)
    expect(slipped('draw', -30, -120)).toBe(false)
  })
})
