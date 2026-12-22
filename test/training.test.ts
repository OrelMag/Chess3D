import { readFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { openingOf, parseBook } from '../src/openings'
import { BEYOND, found, lengthOf, lineOf, openingBy, OPENINGS, trained, trainingStage, written } from '../src/training'

const book = parseBook(readFileSync('public/openings.tsv', 'utf8'))
describe('openings to practise', () => {
  it.each(OPENINGS.map((o) => [o.name, o] as const))('%s: its moves are legal, and make the opening it is called', (name, o) => {
    const c = new Chess()
    const fens = lineOf(o).map((m) => c.move(m).after)
    expect(openingOf(book, fens)).toBe(name)
    // the side that chooses the opening makes its last move
    expect(c.turn()).not.toBe(o.side)
  })
  it('has no two under one name', () => expect(new Set(OPENINGS.map((o) => o.id)).size).toBe(OPENINGS.length))
})
describe('where a training stands', () => {
  const t = (settled: number) => ({ id: 'italian', settled, missed: [] })
  it('asks, looks, answers and ends after the player’s own move', () => {
    expect(trainingStage(t(0), 0)).toBe('yours')
    expect(trainingStage(t(0), 1)).toBe('look')
    expect(trainingStage(t(1), 1)).toBe('reply')
    // a reply counts at once
    expect(trainingStage(t(1), 2)).toBe('yours')
    const end = lengthOf(openingBy('italian'))
    expect(end).toBe(5 + 2 * BEYOND)
    expect(trainingStage(t(end - 2), end)).toBe('look')
    expect(trainingStage(t(end), end)).toBe('over')
    expect(trainingStage(t(9), 9, true)).toBe('over')
  })
  it('lets White begin where the player is Black', () => {
    const b = { id: 'slav', settled: 0, missed: [] }
    expect(trainingStage(b, 0)).toBe('reply')
    expect(trainingStage(b, 1)).toBe('yours')
    expect(lengthOf(openingBy('slav')) % 2).toBe(0)
  })
  it('counts each missed move once', () => {
    expect(found({ id: 'italian', settled: 5, missed: [3, 3, 5] }, 5)).toEqual({ of: 3, first: 1 })
    expect(found({ id: 'slav', settled: 4, missed: [] }, 4)).toEqual({ of: 2, first: 2 })
    expect(trained(trained({}, 'slav', true), 'slav', false)).toEqual({ slav: { times: 2, clean: 1 } })
  })
  it('writes a line with its numbers', () => expect(written(openingBy('italian'))).toBe('1. e4 e5 2. Nf3 Nc6 3. Bc4'))
})
