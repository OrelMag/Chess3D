import { describe, expect, it } from 'vitest'
import { GO_BOOKS } from '../src/course'
import { Go, KOMI } from '../src/go'
import { asksAbout, ENOUGH, IDEAS, knownOn, note, settle, told, type How, type Idea, type Learnt, type Mastery } from '../src/goideas'

const moves = ['E5', 'C3', 'G7', 'G5', 'D7']
const learnt = (...all: [number, Idea, How, boolean?][]): Learnt => ({ seen: all.map(([n, idea, how, hard = true]) => ({ before: moves.slice(0, n).join(' '), idea, how, hard })) })

describe('the ideas of a guided game', () => {
  it('has a lesson for every idea', () => {
    for (const { book, lesson } of Object.values(IDEAS)) expect(GO_BOOKS[book].steps().map((s) => s.title)).toContain(lesson)
  })

  it('keeps the first try at a position, though it was taken back', () => {
    const l: Learnt = { seen: [] }
    note(l, { before: 'E5', idea: 'area', how: 'missed' })
    note(l, { before: 'E5', idea: 'area', how: 'asked' })
    expect(told(l, moves)).toEqual([{ idea: 'area', found: 0, helped: 0, missed: [1] }])
  })

  it('counts what was found, helped and missed, the missed first', () => {
    expect(told(learnt([0, 'height', 'alone'], [2, 'area', 'hint'], [4, 'area', 'missed']), moves)).toEqual([
      { idea: 'area', found: 0, helped: 1, missed: [4] },
      { idea: 'height', found: 1, helped: 0, missed: [] },
    ])
  })

  it('leaves out positions of a line taken back', () => {
    expect(told({ seen: [{ before: 'E5 C7', idea: 'area', how: 'missed' }] }, moves)).toEqual([])
    // C3 is not the beginning of a longer name
    expect(told({ seen: [{ before: 'E5 C', idea: 'area', how: 'missed' }] }, moves)).toEqual([])
  })

  const asks = (m: Mastery, size: 9 | 13 | 19, idea: Idea) => asksAbout(knownOn(m, size), idea)
  it('stops asking after enough games found unaided, on that size of board only', () => {
    let m: Mastery = {}
    const good = learnt([0, 'area', 'asked'], [2, 'area', 'alone'])
    for (let i = 0; i < ENOUGH; i++) {
      expect(asks(m, 19, 'area')).toBe(true)
      m = settle(m, 19, good, moves)
    }
    expect([asks(m, 19, 'area'), asks(m, 19, 'height'), asks(m, 9, 'area')]).toEqual([false, true, true])
    // a hint neither helps nor harms
    expect(settle(m, 19, learnt([0, 'area', 'hint']), moves)).toEqual(m)
    // a miss elsewhere is no miss here
    expect(asks(settle(m, 9, learnt([0, 'area', 'missed']), moves), 19, 'area')).toBe(false)
  })

  it('asks again after any miss, but does not begin anew', () => {
    const m: Mastery = { '19/area': ENOUGH }
    const miss = settle(m, 19, learnt([2, 'area', 'missed', false]), moves)
    expect(miss).toEqual({ '19/area': ENOUGH - 1 })
    expect(asks(settle(miss, 19, learnt([0, 'area', 'alone']), moves), 19, 'area')).toBe(false)
    // more found than missed: asked about again, and nothing lost beyond that, however many such games
    const mixed = learnt([0, 'area', 'alone'], [2, 'area', 'asked'], [3, 'area', 'missed'])
    expect(settle(settle(m, 19, mixed, moves), 19, mixed, moves)).toEqual({ '19/area': ENOUGH - 1 })
    expect(settle({}, 19, mixed, moves)).toEqual({ '19/area': 0 })
    // the move shown counts as missed, and there is nothing below nothing
    expect(settle({ '9/area': 0 }, 9, learnt([0, 'area', 'shown']), moves)).toEqual({ '9/area': 0 })
  })

  it('begins each size with what was known before sizes were told apart', () => {
    const m: Mastery = { area: ENOUGH }
    expect([asks(m, 9, 'area'), asks(m, 19, 'area')]).toEqual([false, false])
    const after = settle(m, 19, learnt([0, 'area', 'missed']), moves)
    expect([asks(after, 9, 'area'), asks(after, 19, 'area')]).toEqual([false, true])
  })

  it('does not count what everybody of the level finds', () => {
    expect(settle({}, 9, learnt([0, 'area', 'alone', false]), moves)).toEqual({})
  })

  it('is kept with the game', () => {
    const g = new Go({ size: 9, scoring: 'area', komi: KOMI.area })
    g.play('E5')
    expect(g.save()).not.toHaveProperty('learnt')
    note((g.learnt = { seen: [] }), { before: '', idea: 'height', how: 'alone' })
    expect(Go.restore(JSON.parse(JSON.stringify(g.save()))).learnt).toEqual(g.learnt)
  })
})
