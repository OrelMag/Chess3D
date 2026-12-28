import { describe, expect, it } from 'vitest'
import { newcomer } from '../src/chessteacher'
import { beginner } from '../src/teacher'
import { gamesToAdd, mergeIdeas, mergeLearning, mergeLessons, mergeTrained, packBackup, readBackup, type Backup, type Learning } from '../src/backup'
import { Game, type Settings } from '../src/game'
import { Go } from '../src/go'
import { chessEntry, goEntry, type ChessEntry } from '../src/library'

const settings: Settings = { elo: 1500, playerElo: 1500, player: 'b', time: null }
const chess = (moves: string, entry = 'a', s: Partial<Settings> = {}) => {
  const g = new Game({ ...settings, ...s, entry })
  for (const m of moves.split(' ')) g.play(m)
  return chessEntry(g, null, 'An opening', 1000)
}
const go = (moves: string, entry = 'g') => {
  const g = new Go({ size: 9, scoring: 'area', komi: 7.5, entry, computer: { w: '10k' } })
  for (const m of moves.split(' ')) g.play(m)
  if (g.counting) g.agree()
  return goEntry(g, null, null, 2000)
}
const MATE = 'e2e4 e7e5 d1h5 b8c6 f1c4 g8f6 h5f7'
const OPEN = 'e2e4 e7e5 g1f3 b8c6 f1c4 g8f6'
const learning: Learning = { seen: ['p1'], learnt: ['first/x'], goSolved: ['easy-1'], chessCourse: 3, tacticsCourse: 0, strategyCourse: 0, goCourse: 1, goTacticsCourse: 0, goStrategyCourse: 0 }
const backup = (games: Backup['games']): Backup => ({ games, lessons: { 'a/6': { runs: 1, due: 5 }, 'a/8': { runs: 5, due: null } }, openings: { italian: { times: 2, clean: 1 } }, endgames: {}, ideas: { chess: { fork: 3 }, go: { answer: 0 } }, teacher: { ...beginner('rules'), known: { net: { runs: 2, due: 9 } } }, chessTeacher: { ...newcomer('rules'), known: { fork: { runs: 1, due: 9 } } }, learning })
const reviewed = (e: ChessEntry): ChessEntry => ({
  ...e,
  review: { scores: Array(e.moves + 1).fill(0), labels: Array(e.moves).fill('best'), faults: [{ ply: 6, by: 'b', san: 'Nf6', uci: 'g8f6', fen: '', verdict: 'blunder', better: { uci: 'g7g6', san: 'g6' } }] },
})
const changed = (e: object, change: (all: any) => void) => {
  const all = JSON.parse(packBackup(backup([e as ChessEntry])))
  change(all)
  return readBackup(JSON.stringify(all))
}

describe('a backup', () => {
  it('gives back exactly what went in, chess and go, timed, finished and not', () => {
    const timed = chess(OPEN, 'c', { time: { minutes: 3, increment: 2 } })
    const b = backup([reviewed(chess(MATE)), timed, go('E5 C3 G7 C7 pass pass'), go('E5 C3 G7', 'h')])
    const back = readBackup(packBackup(b))
    expect(back).toEqual({ ...JSON.parse(JSON.stringify(b)), unread: 0 })
  })
  it('holds what the coach has seen found; what is known here stands, and older backups have none', () => {
    const e = chess(MATE)
    expect(changed(e, (all) => ((all.ideas.chess.pin = 'often'), (all.ideas.go = 7))).ideas).toEqual({ chess: { fork: 3 }, go: {} })
    expect(changed(e, (all) => delete all.ideas).ideas).toEqual({ chess: {}, go: {} })
    expect(mergeIdeas({ fork: 0 }, { fork: 3, pin: 2 })).toEqual({ fork: 0, pin: 2 })
  })
  it('refuses what is not one, with a reason', () => {
    for (const text of ['', '[]', '{}', '1. e4 e5', '{"app":"grand-strategy"}']) expect(() => readBackup(text), text).toThrow(/not a backup/)
    expect(() => readBackup('{"app":"grand-strategy","version":2,"games":[]}')).toThrow(/newer version/)
  })
  it('leaves out games that do not hold, and counts them', () => {
    const e = chess(MATE)
    const broken: ((g: any) => void)[] = [
      (g) => (g.saved.moves[0] = 'e2e5'), (g) => (g.saved.settings.player = 'x'), (g) => (g.saved.result = 'won'), (g) => (g.names = null),
      (g) => (g.saved = null), (g) => (g.id = 7), (g) => (g.game = 'draughts'), (g) => (g.when = 'today'),
    ]
    for (const [i, how] of broken.entries()) expect(changed(e, (all) => how(all.games[0])), String(i)).toMatchObject({ games: [], unread: 1 })
    expect(changed(go('E5 C3'), (all) => (all.games[0].saved.settings.size = 10))).toMatchObject({ games: [], unread: 1 })
  })
  it('drops a review that does not fit, and progress that is no progress', () => {
    const e = reviewed(chess(MATE))
    expect(changed(e, (all) => all.games[0].review.scores.pop()).games[0].review).toBeNull()
    expect(changed(e, (all) => (all.games[0].review.scores[0] = '<b>')).games[0].review).toBeNull()
    const b = changed(e, (all) => ((all.lessons.bad = { runs: 'x' }), (all.openings = 3), (all.learning.seen = [1, 'p2']), (all.learning.goCourse = -1)))
    expect(b.lessons).not.toHaveProperty('bad')
    expect(b.openings).toEqual({})
    expect(b.learning).toMatchObject({ seen: ['p2'], goCourse: 0 })
  })
})

describe('restoring', () => {
  const open = chess(OPEN)
  const longer = chess(`${OPEN} d2d3`)
  const other = chess(`${OPEN} e1g1`)
  it('adds what is missing, and nothing the second time', () => {
    const file = [chess(MATE), go('E5 C3')]
    const add = gamesToAdd([], file)
    expect(add).toEqual(file)
    expect(gamesToAdd(add, file)).toEqual([])
  })
  it('keeps the longer of two states of a game, and both when they parted', () => {
    expect(gamesToAdd([open], [longer])).toEqual([longer])
    expect(gamesToAdd([longer], [open])).toEqual([])
    const [b] = gamesToAdd([longer], [other])
    expect(b).toMatchObject({ id: 'a-b', saved: { moves: other.saved.moves, settings: { entry: 'a-b' } } })
    expect(gamesToAdd([longer, b], [other])).toEqual([])
  })
  it('never replaces the game on the table', () => {
    expect(gamesToAdd([open], [longer], open)).toMatchObject([{ id: 'a-b', moves: 7 }])
    expect(gamesToAdd([], [longer], open)).toMatchObject([{ id: 'a-b', moves: 7 }])
    expect(gamesToAdd([], [open], longer)).toEqual([])
  })
  it('brings a review to a game that had none', () => {
    const e = chess(MATE)
    expect(gamesToAdd([e], [reviewed(e)])).toEqual([reviewed(e)])
    expect(gamesToAdd([reviewed(e)], [e])).toEqual([])
  })
  it('never takes progress away', () => {
    expect(mergeLessons({ a: { runs: 0, due: 9 } }, { a: { runs: 3, due: 99 }, b: { runs: 1, due: 1 } })).toEqual({ a: { runs: 0, due: 9 }, b: { runs: 1, due: 1 } })
    expect(mergeTrained({ a: { times: 1, clean: 1 }, c: { times: 1, clean: 0 } }, { a: { times: 4, clean: 0 }, b: { times: 1, clean: 1 } })).toEqual({
      a: { times: 4, clean: 1 }, b: { times: 1, clean: 1 }, c: { times: 1, clean: 0 },
    })
    expect(mergeLearning({ ...learning, chessCourse: 1, seen: ['p2'] }, learning)).toEqual({ ...learning, seen: ['p1', 'p2'] })
  })
})
