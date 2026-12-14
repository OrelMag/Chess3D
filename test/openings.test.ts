import { readFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { openingOf, parseBook } from '../src/openings'

const book = parseBook(readFileSync('public/openings.tsv', 'utf8'))
const after = (moves: string) => {
  const c = new Chess()
  moves.split(' ').forEach((m) => c.move(m))
  return openingOf(book, c.history({ verbose: true }).map((m) => m.after))
}

describe('openings', () => {
  it('names well-known ones', () => {
    expect(after('e4 e5 Nf3 Nc6 Bc4')).toBe('Italian Game')
    expect(after('e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6')).toBe('Sicilian Defense: Najdorf Variation')
  })
  it('knows an opening by its position, whatever the order of the moves', () => {
    expect(after('c4 e6 d4 d5')).toBe(after('d4 d5 c4 e6'))
    expect(after('d4 d5 c4 e6')).toContain("Queen's Gambit Declined")
  })
  it('keeps the last name when the game leaves the book', () => {
    expect(after('e4 e6 h4 h5 a4 a5 Ra3 Ra6')).toContain('French Defense')
    expect(openingOf(book, [])).toBeNull()
  })
})
