import { describe, expect, it } from 'vitest'
import { GO_BOOKS } from '../src/course'
import { Go, KOMI } from '../src/go'
import { asksAbout, ENOUGH, IDEAS, note, settle, told, type How, type Idea, type Learnt } from '../src/goideas'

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

  it('stops asking after enough games found unaided, and asks again after a miss', () => {
    let m = {}
    const good = learnt([0, 'area', 'asked'], [2, 'area', 'alone'])
    for (let i = 0; i < ENOUGH; i++) {
      expect(asksAbout(m, 'area')).toBe(true)
      m = settle(m, good, moves)
    }
    expect(asksAbout(m, 'area')).toBe(false)
    expect(asksAbout(m, 'height')).toBe(true)
    // a hint neither helps nor harms; a miss brings the questions back, whatever else was found
    expect(settle(m, learnt([0, 'area', 'hint']), moves)).toEqual(m)
    expect(asksAbout(settle(m, learnt([0, 'area', 'alone'], [2, 'area', 'missed', false]), moves), 'area')).toBe(true)
  })

  it('does not count what everybody of the level finds', () => {
    expect(settle({}, learnt([0, 'area', 'alone', false]), moves)).toEqual({})
  })

  it('is kept with the game', () => {
    const g = new Go({ size: 9, scoring: 'area', komi: KOMI.area })
    g.play('E5')
    expect(g.save()).not.toHaveProperty('learnt')
    note((g.learnt = { seen: [] }), { before: '', idea: 'height', how: 'alone' })
    expect(Go.restore(JSON.parse(JSON.stringify(g.save()))).learnt).toEqual(g.learnt)
  })
})
