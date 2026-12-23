import { describe, expect, it } from 'vitest'
import { Go } from '../src/go'
import { boardIn, choose, cut, encode, fromGrid, GRID, inverseRank, ladders, metadata, PASS, rankName, read, SPATIAL, toGrid, widen } from '../src/engine/kata'

const plane = (spatial: Float32Array, c: number) => spatial.subarray(c * GRID * GRID, (c + 1) * GRID * GRID)
const count = (a: Float32Array) => a.reduce((s, v) => s + v, 0)

const setup = (b: string[], w: string[], size: 9 | 13 | 19 = 9) => new Go({ size, scoring: 'area', komi: 7.5, setup: { b, w } })

describe('the network inputs', () => {
  it('ranks run from 9 dan to 20 kyu', () => {
    expect(inverseRank('9d')).toBe(1)
    expect(inverseRank('1k')).toBe(10)
    expect(inverseRank('20k')).toBe(29)
    expect(rankName('5k')).toBe('5 kyu')
    expect([inverseRank('kata'), inverseRank('pro'), inverseRank('9d'), inverseRank('20k')]).toEqual([1, 1, 1, 29])
    expect(rankName('kata')).toBe('KataGo')
    expect(rankName('pro')).toBe('professional')
  })

  it('describes a professional game as the proyear_2023 profile of KataGo does', () => {
    const m = metadata('pro', 361)
    expect(count(m.subarray(6, 40))).toBe(1)
    expect(count(m.subarray(40, 74))).toBe(1)
    // rated, time control unknown, from Go4Go
    expect(m[74]).toBe(0)
    expect(m[75]).toBe(1)
    expect(m[79]).toBe(0)
    expect(m[82]).toBeCloseTo(0.4 * (Math.log(60) - 6.5))
    expect(m[83]).toBeCloseTo(-0.9)
    expect(m[157]).toBe(1)
    expect(m[153]).toBe(0)
    // 1 June 2023: 19509 days, and a week is the first wave
    expect(m[87]).toBeCloseTo(Math.cos((19509 / 7) * 2 * Math.PI), 5)
    // the same rank thermometer as 9 dan, told apart by the rest
    expect(metadata('9d', 361).subarray(6, 74)).toEqual(m.subarray(6, 74))
  })

  it('tells the rank as a thermometer for both players', () => {
    const m = metadata('1k', 81)
    expect(count(m.subarray(6, 40))).toBe(10)
    expect(count(m.subarray(40, 74))).toBe(10)
    expect(m[153]).toBe(1)
    expect(m[86]).toBeCloseTo(0.5 * Math.log(81 / 361))
  })

  it('puts a small board in the corner of the grid', () => {
    expect(toGrid(9 * 8 + 8, 9)).toBe(8 * GRID + 8)
    expect(fromGrid(8 * GRID + 8, 9)).toBe(80)
    expect(fromGrid(9, 9)).toBe(-1)
  })

  it('marks the board, the stones of each side and their liberties', () => {
    const go = new Go({ size: 9, scoring: 'area', komi: 7.5 })
    go.play('E5')
    const { spatial, global } = encode(go, '5k')
    expect(count(plane(spatial, 0))).toBe(81)
    // White to move: the black stone is the opponent's
    expect(count(plane(spatial, 1))).toBe(0)
    expect(plane(spatial, 2)[toGrid(go.parse('E5')!, 9)]).toBe(1)
    expect(count(plane(spatial, 3)) + count(plane(spatial, 4)) + count(plane(spatial, 5))).toBe(0)
    expect(plane(spatial, 9)[toGrid(go.parse('E5')!, 9)]).toBe(1)
    expect(global[5]).toBeCloseTo(7.5 / 20)
    expect(global[6]).toBe(1)
  })

  it('counts komi with the moves made under territory counting', () => {
    const go = new Go({ size: 9, scoring: 'territory', komi: 6.5 })
    go.play('E5')
    const { global } = encode(go, '5k')
    expect(global[5]).toBeCloseTo(7.5 / 20)
    expect(global[9]).toBe(1)
    expect(global[18]).toBe(0)
  })

  it('shows a pass among the last moves', () => {
    const go = new Go({ size: 9, scoring: 'area', komi: 7.5 })
    go.play('E5')
    go.play('pass')
    const { global } = encode(go, '5k')
    expect(global[0]).toBe(1)
    expect(global[14]).toBe(1)
  })
})

describe('ladders', () => {
  // a white stone that Black can chase down to the edge
  const ladder = ['C4', 'D5', 'E5']

  it('finds a stone that dies in a ladder, and the move that starts it', () => {
    const go = setup(ladder, ['D4'])
    const { laddered, working } = ladders(go.board, 9)
    const d4 = go.parse('D4')!
    expect(laddered.has(d4)).toBe(true)
    expect(working.get(d4)).toEqual([go.parse('D3')])
  })

  it('a stone in the path breaks it', () => {
    const go = setup(ladder, ['D4', 'G2'])
    expect(ladders(go.board, 9).laddered.has(go.parse('D4')!)).toBe(false)
  })

  it('reads a stone in atari that cannot run', () => {
    const go = setup(['B1', 'B2', 'A3'], ['A1'])
    expect(ladders(go.board, 9).laddered.has(go.parse('A1')!)).toBe(true)
  })

  it('does not take and retake a ko for ever', () => {
    // White D5 is in atari and can take Black E5 at F5, which Black could take straight back. Read without the ko
    // rule, this went 500 moves deep and ran out of stack on a phone at move 71 of a game.
    const go = setup(['E5', 'D4', 'D6', 'B5', 'C4', 'C6', 'G5', 'F4', 'F6'], ['D5', 'E4', 'E6'])
    // run it with little stack to spare: all but the last 1500 frames of a probe are used up first
    let room = 0
    const probe = (d: number): void => {
      room = d
      probe(d + 1)
    }
    try {
      probe(0)
    } catch {}
    const deep = (d: number): ReturnType<typeof ladders> => (d > 0 ? deep(d - 1) : ladders(go.board, 9))
    expect(deep(room - 1500).laddered.has(go.parse('D5')!)).toBe(false)
  })
})

describe('choosing a move', () => {
  it('never chooses a move the rules forbid', () => {
    const go = setup(['A2', 'B1'], [])
    const policy = new Float32Array(PASS + 1).fill(-10)
    // the network likes the occupied point and the suicide best
    policy[toGrid(go.parse('A2')!, 9)] = 10
    policy[toGrid(go.parse('A1')!, 9)] = 9
    policy[toGrid(go.parse('E5')!, 9)] = 5
    const r = read(go, policy, new Float32Array([0, 0, -5]), 0, new Float32Array(GRID * GRID))
    // A1 is Black's own eye: legal for Black, who is to move
    expect(r.moves.map((m) => m.move)).not.toContain(go.parse('A2'))
    expect(choose(go, r, () => 0)).toBe(go.parse('A1'))
  })

  it('passes back when the other side has passed and passing is likely', () => {
    const go = new Go({ size: 9, scoring: 'area', komi: 7.5 })
    go.play('pass')
    const policy = new Float32Array(PASS + 1).fill(-10)
    policy[PASS] = 3
    policy[toGrid(40, 9)] = 3.2
    const r = read(go, policy, new Float32Array([0, 0, -5]), 0, new Float32Array(GRID * GRID))
    expect(choose(go, r, () => 0)).toBe('pass')
  })
})

describe('the board cut from the grid', () => {
  it('finds the size, cuts the planes to it and puts the answer back on the grid', () => {
    const go = new Go({ size: 9, scoring: 'area', komi: 7.5 })
    go.play('E5')
    go.play('C3')
    const { spatial } = encode(go, '9d')
    expect(boardIn(spatial)).toBe(9)
    expect(boardIn(encode(new Go({ size: 19, scoring: 'area', komi: 7.5 }), '9d').spatial)).toBe(GRID)
    const small = cut(spatial, 9)
    expect(small.length).toBe(SPATIAL * 81)
    // every plane, point by point, as the grid had it
    for (let c = 0; c < SPATIAL; c++)
      for (let p = 0; p < 81; p++) expect(small[c * 81 + p]).toBe(spatial[c * GRID * GRID + toGrid(p, 9)])
    const policy = Float32Array.from({ length: 82 }, (_, i) => i)
    const ownership = Float32Array.from({ length: 81 }, (_, i) => i / 100)
    const wide = widen(policy, ownership, 9)
    expect(wide.policy.length).toBe(PASS + 1)
    expect(wide.policy[PASS]).toBe(81)
    expect(wide.policy[toGrid(40, 9)]).toBe(40)
    expect(wide.policy[10]).toBeLessThan(-1e8)
    expect(wide.ownership[toGrid(80, 9)]).toBeCloseTo(0.8)
    expect(wide.ownership[GRID * GRID - 1]).toBe(0)
  })
})
