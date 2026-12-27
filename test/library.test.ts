import { describe as group, expect, it } from 'vitest'
import { Game, type Settings } from '../src/game'
import { Go, readSgf } from '../src/go'
import { besides, chessEntry, describe, exported, forOpening, goEntry, listed, renewed, worthKeeping } from '../src/library'
import { readSetup } from '../src/setup'

const settings: Settings = { elo: 1500, playerElo: 1500, player: 'b', time: null, entry: 'a' }
const chess = (moves: string, s: Partial<Settings> = {}) => {
  const g = new Game({ ...settings, ...s })
  for (const m of moves.split(' ').filter(Boolean)) g.play(m)
  return g
}
const MATE = 'e2e4 e7e5 d1h5 b8c6 f1c4 g8f6 h5f7'
const go = (moves: string, s = {}) => {
  const g = new Go({ size: 9, scoring: 'area', komi: 7.5, entry: 'g', computer: { w: '10k' }, names: { w: 'Computer, 10 kyu' }, ...s })
  for (const m of moves.split(' ').filter(Boolean)) expect(g.play(m), m).toBe(true)
  return g
}

group('the games of two tabs', () => {
  const at = (moves: string, entry?: string, result: unknown = null, more = {}) => ({ settings: { elo: 1500, ...more, ...(entry ? { entry } : {}) }, moves: moves.split(' ').filter(Boolean), result })
  it('are told apart', () => {
    expect(besides(at('e4 e5', 'a'), at('d4 d5', 'b'))).toBe('other')
    expect(besides(at('e4 e5', 'a'), at('e4 e5 Nf3', 'b'))).toBe('other')
    // one game, which only one tab went on with
    expect(besides(at('e4 e5', 'a'), at('e4 e5 Nf3', 'a'))).toBe('behind')
    expect(besides(at('e4 e5 Nf3', 'a'), at('e4 e5', 'a'))).toBe('ahead')
    expect(besides(at('e4 e5', 'a'), at('e4 e5', 'a'))).toBe('ahead')
    // or ended
    expect(besides(at('e4 e5', 'a'), at('e4 e5', 'a', { winner: 'w' }))).toBe('behind')
    expect(besides(at('e4 e5', 'a', { winner: 'b' }), at('e4 e5 Nf3', 'a'))).toBe('apart')
    // or both, each its own way
    expect(besides(at('e4 e5 Nc3', 'a'), at('e4 e5 Nf3', 'a'))).toBe('apart')
  })
  it('are one while the older has no number yet', () => {
    expect(besides(at('e4 e5'), at('e4 e5 Nf3', 'a'))).toBe('behind')
    expect(besides(at('e4 e5'), at('e4 e5 Nf3', 'a', null, { elo: 1800 }))).toBe('other')
    expect(besides(at(''), at('e4 e5 Nf3', 'a'))).toBe('other')
  })
})

group('the library', () => {
  it('keeps finished games, unfinished ones only when they are left, and no puzzles', () => {
    expect(worthKeeping(chess(MATE))).toBe(true)
    const open = chess('e2e4 e7e5 d1h5 b8c6 f1c4 g8f6')
    expect(worthKeeping(open)).toBe(false)
    expect(worthKeeping(open, true)).toBe(true)
    expect(worthKeeping(chess('e2e4'), true)).toBe(false)
    expect(worthKeeping(chess('e2e4 e7e5 d1h5 b8c6 f1c4 g8f6', { online: { id: 'x' } }), true)).toBe(false)
    expect(worthKeeping(chess(MATE, { puzzle: { id: 'p', rating: 1, line: [], mate: 0 } }), true)).toBe(false)
    expect(worthKeeping(go('E5 C3 pass pass', { problem: { id: 'easy-1' } }), true)).toBe(false)
  })
  it('says who was played and how it ended, for the player or for nobody', () => {
    expect(describe(chessEntry(chess(MATE), null, "King's Pawn Game"))).toEqual({ title: 'Maia 1500', outcome: 'lost', said: 'You lost', detail: "by checkmate · 4 moves · King's Pawn Game" })
    expect(describe(chessEntry(chess(MATE, { local: true }), null, null))).toMatchObject({ title: 'Two players', outcome: 'over', said: 'White won' })
    expect(describe(chessEntry(chess('e2e4 e7e5'), null, null))).toMatchObject({ outcome: 'open', said: 'Unfinished', detail: '1 move' })
    const g = go('E5 C3 pass pass')
    g.agree()
    const tie = go('pass pass', { komi: 0 })
    tie.agree()
    expect(describe(goEntry(tie, null, null))).toMatchObject({ outcome: 'draw', said: 'Draw', detail: '2 moves · 9×9' })
    expect(describe(goEntry(g, null, null))).toMatchObject({ title: 'Computer, 10 kyu', said: 'You lost', detail: 'by 7.5 points · 4 moves · 9×9' })
  })
  it('keeps the day and the review of a game that is opened again', () => {
    const g = chess(MATE)
    const old = chessEntry(g, { scores: [], faults: [], labels: [] }, null, 1000)
    const again = chessEntry(Game.restore(old.saved), null, null, 5000)
    expect(renewed(old, again)).toMatchObject({ when: 1000, review: old.review })
    // finished since: another end, another day, and no review of what was not yet played
    const left = chessEntry(chess('e2e4 e7e5 d1h5 b8c6 f1c4 g8f6'), null, null, 1000)
    expect(renewed(left, again)).toMatchObject({ when: 5000, review: null })
    expect(renewed(undefined, again)).toBe(again)
  })
  it('gives a game played on from a finished one a place of its own', () => {
    const g = chess(MATE)
    g.rewind(4)
    expect(g.settings.entry).toBeUndefined()
    const h = chess('e2e4 e7e5 d1h5')
    h.rewind(2)
    expect(h.settings.entry).toBe('a')
    const b = go('E5 C3')
    b.resign('w')
    b.undo()
    expect(b.settings.entry).toBeUndefined()
  })
  it('opens a game against a friend for looking only, and still knows whose it was', () => {
    const e = chessEntry(chess(MATE, { online: { id: 'x' } }), null, null)
    const s = forOpening(e).settings
    expect(s).toMatchObject({ online: undefined, local: true, record: { White: 'Friend', Black: 'You' } })
    const again = chessEntry(Game.restore(forOpening(e)), null, null)
    expect(renewed(e, again).you).toBe('b')
    expect(forOpening(goEntry(go('E5 C3', { online: { id: 'x', me: 'b' }, computer: undefined }), null, null)).settings.online).toBeUndefined()
  })
  it('writes files that can be read again, the newest game first', () => {
    const a = { ...chessEntry(chess(MATE), null, null, 1e12), id: '1' }
    const b = { ...chessEntry(chess('d2d4 d7d5'), null, null, 2e12), id: '2' }
    const g = goEntry(go('E5 C3'), null, null, 3e12)
    expect(listed([a, g, b]).map((e) => e.when)).toEqual([3e12, 2e12, 1e12])
    const pgn = exported([a, g, b], 'chess')
    expect(readSetup(pgn)).toMatchObject({ games: 2, moves: ['d2d4', 'd7d5'] })
    expect(pgn).toContain('[Date "2001.09.09"]')
    expect(readSgf(exported([a, g, b], 'go')).moves).toEqual(['E5', 'C3'])
  })
})
