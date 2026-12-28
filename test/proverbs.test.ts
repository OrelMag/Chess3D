import { describe, expect, it } from 'vitest'
import { Go, type GoSize, type Stone } from '../src/go'
import { ENOUGH, heeded, saysProverb, type Mastery } from '../src/goideas'
import { proverbFor, PROVERBS, saidOf, type Turn } from '../src/proverbs'

const w = (s: string) => (s ? s.split(' ') : [])
const set = (b: string, white: string, first: Stone = 'b', size: GoSize = 9) => new Go({ size, scoring: 'area', komi: 7.5, setup: { b: w(b), w: w(white) }, first })
const played = (moves: string, size: GoSize = 9) => Go.restore({ settings: { size, scoring: 'area', komi: 7.5 }, moves: w(moves), dead: [], counting: false, result: null })
const said = (go: Go, move: string, best: string, more: Partial<Omit<Turn, 'points'>> & { points?: string[] } = {}) => {
  const f = proverbFor({ go, move, best, kind: null, ...more, points: more.points?.map((p) => go.parse(p)!) })
  return f && { id: f.id, points: f.points.map((p) => go.name(p)).sort() }
}

describe('the proverb a costly move went against', () => {
  it('ladders: a stone that runs though it is caught', () => {
    expect(said(set('B6 A5 A4 C5', 'B5', 'w'), 'B4', 'G3')?.id).toBe('ladder')
  })
  it('the head of two stones, which are marked, and not that of three', () => {
    expect(said(set('D4 D5', 'E4 E5'), 'H2', 'E6')).toEqual({ id: 'head', points: ['E4', 'E5'] })
    expect(said(set('D4 D5 D3', 'E4 E5 E3'), 'H2', 'E6')).toBeNull()
  })
  it('an empty triangle, but not where the better move is about something else', () => {
    expect(said(set('D4 E4', 'C3 G6'), 'D5', 'E6')).toEqual({ id: 'triangle', points: ['D4', 'D5', 'E4'] })
    expect(said(set('D4 E4', 'C3 G6'), 'D5', 'H2')).toBeNull()
  })
  it('an atari from which the stone gets away, and not one that holds it', () => {
    const go = set('D5 E6', 'E5')
    expect(said(go, 'F5', 'B2', { reply: 'E4' })).toEqual({ id: 'atari', points: ['E5'] })
    expect(said(set('D5 E6 D4 F3', 'E5'), 'F5', 'B2', { reply: 'E4' })).toBeNull()
    expect(said(go, 'F5', 'B2')).toBeNull()
  })
  it('crawling under a wall', () => {
    expect(said(set('D2', 'D3 E3'), 'E2', 'G6')?.id).toBe('crawl')
  })
  it('stones in danger left alone for something far away', () => {
    const go = set('C3 C4', 'B3 B4 D3 D4')
    expect(said(go, 'H8', 'C5', { kind: 'own stones', points: ['C3', 'C4'] })?.id).toBe('urgent')
    expect(said(go, 'H8', 'C5')).toBeNull()
  })
  it('the point both sides want', () => {
    const go = set('C3 G7', 'G3 C7')
    expect(said(go, 'H2', 'E5', { reply: 'E5' })?.id).toBe('key')
    expect(said(go, 'H2', 'E5', { reply: 'D5' })).toBeNull()
  })
  it('an empty corner on a large board, and an answer that was not needed', () => {
    expect(said(played('D4 Q16', 19), 'K10', 'Q4')?.id).toBe('corners')
    expect(said(played('E5 C3'), 'C4', 'H7')?.id).toBe('tenuki')
    // stones in danger are no small matter
    expect(said(played('E5 C3'), 'C4', 'H7', { kind: 'own stones', points: ['E5'] })).toBeNull()
  })
  it('none for a pass, for the best move itself, or for a move the rules forbid', () => {
    const go = set('D4 D5', 'E4 E5')
    expect([said(go, 'pass', 'E6'), said(go, 'E6', 'E6'), said(go, 'D4', 'E6')]).toEqual([null, null, null])
  })
  it('as a hint, only one that points to the better move', () => {
    expect(said(set('D4 E4', 'C3 G6'), 'D5', 'E6', { hint: true })).toBeNull()
    expect(said(set('D4 D5', 'E4 E5'), 'H2', 'E6', { hint: true })?.id).toBe('head')
    expect(said(played('E5 C3'), 'C4', 'H7', { hint: true })).toBeNull()
  })
  it('leaves the game as it was', () => {
    const go = set('D5 E6', 'E5')
    said(go, 'F5', 'B2', { reply: 'E4' })
    expect(go.moves).toEqual([])
  })
})

it('every proverb is told with its meaning, in one sentence', () => {
  for (const id of Object.keys(PROVERBS) as (keyof typeof PROVERBS)[]) expect(saidOf(id)).toMatch(/^“[A-Z][^”]+”: [a-z].*\.$/)
})
it('a proverb followed often enough is no longer said, until it is forgotten again', () => {
  let m: Mastery = { '9/area': 2 }
  for (let i = 0; i < ENOUGH; i++) {
    expect(saysProverb(m, 'key')).toBe(true)
    m = heeded(m, 'key', true)
  }
  expect(saysProverb(m, 'key')).toBe(false)
  expect(saysProverb(heeded(m, 'key', false), 'key')).toBe(true)
  expect(m['9/area']).toBe(2)
  expect(heeded({}, 'key', false)['proverb/key']).toBe(0)
})
