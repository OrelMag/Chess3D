import { Chess } from 'chess.js'
import { describe, expect, test } from 'vitest'
import { CHESS_DRILLS } from '../src/chessdrills'
import {
  CHESS_TOPICS, chessGame, chessSession, chessSettled, chessTopic, DRILL_SAID, drillBy, drillWhy, FIRST_STEP, mergeChessTeaching, newcomer, nextChess, readChessTeaching, stepAfter, type ChessTeaching, type DrillKind,
} from '../src/chessteacher'
import { BOOKS } from '../src/course'
import { ENDGAMES } from '../src/endgames'
import { Game } from '../src/game'
import { oddsOf } from '../src/odds'
import { PAWNS_START } from '../src/pawns'
import { stageOf } from '../src/puzzles'
import { forkOf, mateLooming } from '../src/reasons'
import { noted, onward, over, sits, tally, taskOf } from '../src/sessions'
import { OPENINGS } from '../src/training'

const DAY = 86_400_000
const KINDS = Object.keys(CHESS_DRILLS) as DrillKind[]
/** goes through a session, every exercise ending this way */
const through = (t: ChessTeaching, how: 'clean' | 'helped' | 'skipped', now = 0) => {
  let s = t.session!
  while (!over(s)) s = onward(noted(s, how))
  return chessSettled({ ...t, session: s }, now)
}
/** the same choices at every run */
const dice = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647

describe('the topics', () => {
  test('have a name of their own, lessons that exist, and something to practise', () => {
    expect(new Set(CHESS_TOPICS.map((t) => t.id)).size).toBe(CHESS_TOPICS.length)
    for (const t of CHESS_TOPICS) {
      for (const [book, title] of t.lessons) expect(BOOKS[book].steps().some((s) => s.title === title), `${t.id}: ${title}`).toBe(true)
      // without one of its own a topic would never count as known, and come next for ever
      expect(t.practise.length, t.id).toBeGreaterThan(0)
      for (const p of t.practise) if ('endgame' in p) expect(ENDGAMES.some((e) => e.id === p.endgame), p.endgame).toBe(true)
    }
  })
  test('take up every lesson of the three books', () => {
    const told = new Set(CHESS_TOPICS.flatMap((t) => t.lessons.map((l) => l.join('/'))))
    for (const book of ['first', 'tactics', 'strategy'] as const) for (const { title } of BOOKS[book].steps()) expect(told, title).toContain(`${book}/${title}`)
  })
})

describe('the exercises', () => {
  test('are met once each, and used by some topic', () => {
    const ids = KINDS.flatMap((k) => CHESS_DRILLS[k].map((row) => row.split('|')[0]))
    expect(new Set(ids).size).toBe(ids.length)
    const used = new Set(CHESS_TOPICS.flatMap((t) => t.practise.flatMap((p) => ('drill' in p ? [p.drill] : []))))
    expect([...KINDS].sort()).toEqual([...used].sort())
    for (const k of KINDS) expect(DRILL_SAID[k].ask, k).toBeTruthy()
  })
  test.each(KINDS)('%s: can be played to its end, and the teacher has a reason', (kind) => {
    for (const row of CHESS_DRILLS[kind]) {
      const d = drillBy(row.split('|')[0])!
      const c = new Chess(d.fen)
      const p = { ...d, rating: 0, mate: 0 }
      expect(d.line.length % 2, d.id).toBe(0)
      d.line.forEach((m, i) => {
        expect(stageOf(p, d.line.slice(0, i)), d.id).toBe(i % 2 ? 'yours' : 'reply')
        c.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] })
      })
      expect(stageOf(p, d.line)).toBe('solved')
      expect(drillWhy(d), d.id).toMatch(/ is right\. (It|The) .+\.$/)
      if (/^mate/.test(kind)) expect(c.isCheckmate(), d.id).toBe(true)
    }
  })
  test('another mate than the one in the list is as right, and named', () => {
    const d = { id: 'x', kind: 'mate1' as const, fen: '7k/8/5KQ1/8/8/8/8/8 b - - 0 1', line: ['h8h7', 'g6g7'] }
    const c = new Chess('8/8/5KQ1/8/8/8/8/7k w - - 0 1')
    expect(drillWhy(d, { ...c.moves({ verbose: true })[0], lan: 'g6h6', san: 'Qh6#' } as never)).toBe('Qh6# is right. It is checkmate.')
  })
  test('show what they are about', () => {
    const first = (kind: DrillKind) =>
      CHESS_DRILLS[kind].map((row) => {
        const d = drillBy(row.split('|')[0])!
        const c = new Chess(d.fen)
        c.move(d.line[0])
        return c.move({ from: d.line[1].slice(0, 2), to: d.line[1].slice(2, 4), promotion: d.line[1][4] })
      })
    for (const m of first('fork')) expect(forkOf(m).length, m.before).toBeGreaterThan(1)
    for (const m of first('crown')) expect(m.promotion, m.before).toBeTruthy()
    for (const m of [...first('line'), ...first('leap'), ...first('take')]) expect(m.captured, m.before).toBeTruthy()
    // new players have White
    for (const k of ['line', 'leap', 'take', 'mate1', 'crown'] as const) for (const m of first(k)) expect(m.color).toBe('w')
  })
  test('a mate that looms is seen, and none where the king is in check', () => {
    expect(mateLooming('3r2k1/5ppp/8/8/8/8/1B3PPP/6K1 w - - 0 1')).toBe('Rd1#')
    expect(mateLooming('6k1/5ppp/8/8/8/8/5PPP/3r2K1 w - - 0 1')).toBeNull()
    expect(mateLooming(new Chess().fen())).toBeNull()
  })
})

describe('sessions', () => {
  test('every topic makes one: lessons, exercises, a game', () => {
    for (const topic of CHESS_TOPICS) {
      const s = chessSession(newcomer(topic.stage), topic, false, [], dice(7))
      expect(s.tasks.slice(0, topic.lessons.length).map((t) => t.kind)).toEqual(topic.lessons.map(() => 'lesson'))
      expect(s.tasks.at(-1)!.kind).toBe('game')
      expect(tally(s).of, topic.id).toBe(topic.practise.reduce((n, p) => n + ('drill' in p ? p.n : 1), 0))
      expect(readChessTeaching(JSON.parse(JSON.stringify({ ...newcomer(topic.stage), session: s })))!.session, topic.id).toEqual(s)
    }
  })
  test('lessons done are not told again, and an exercise from before comes in', () => {
    const topic = chessTopic('pin')!
    const t = { ...newcomer('rules'), known: { fork: { runs: 1, due: 5 * DAY } } }
    const s = chessSession(t, topic, false, ['tactics/The pin'], dice(3))
    expect(s.tasks.some((x) => x.kind === 'lesson')).toBe(false)
    const [older] = s.tasks.filter((x) => x.from)
    expect(older).toMatchObject({ kind: 'puzzle', from: 'fork' })
    expect(drillBy((older as { id: string }).id)!.kind).toBe('fork')
  })
  test('the player goes on from topic to topic, and what went badly comes back', () => {
    let t = newcomer('first')
    let now = 0
    const met: string[] = []
    for (let i = 0; i < 80; i++) {
      const { topic, again } = nextChess(t, now)
      met.push(topic.id)
      t = through({ ...t, session: chessSession(t, topic, again, [], dice(i + 1)) }, topic.id === 'fork' && met.filter((x) => x === 'fork').length === 1 ? 'helped' : 'clean', now)
      now += DAY
    }
    expect(new Set(met).size).toBe(CHESS_TOPICS.length)
    expect(met.slice(0, 1)).toEqual(['lines'])
    expect(met.filter((x) => x === 'fork').length).toBeGreaterThan(2)
  })
  test('exercises do not come again so soon', () => {
    const topic = chessTopic('fork')!
    const t = through({ ...newcomer('rules'), session: chessSession(newcomer('rules'), topic, false, [], dice(5)) }, 'clean')
    const again = chessSession(t, topic, true, [], dice(5))
    const ids = again.tasks.flatMap((x) => (x.kind === 'puzzle' ? [x.id] : []))
    for (const id of ids) expect(t.used).not.toContain(id)
  })
  test('one left out counts nothing', () => {
    const topic = chessTopic('fork')!
    expect(through({ ...newcomer('rules'), session: chessSession(newcomer('rules'), topic, false, []) }, 'skipped').known).toEqual({})
  })
  test('an opening practised is another one the next time', () => {
    const one = chessSession(newcomer('rules'), chessTopic('openings')!, false, [], dice(2))
    const two = chessSession({ ...newcomer('rules'), used: one.tasks.flatMap((x) => (x.kind === 'opening' ? [x.id] : [])) }, chessTopic('openings')!, true, [], dice(2))
    const of = (s: typeof one) => s.tasks.flatMap((x) => (x.kind === 'opening' ? [x.id] : []))
    expect(of(one)).toHaveLength(2)
    expect(of(one).map((id) => OPENINGS.find((o) => o.id === id)!.side)).toEqual(['w', 'b'])
    expect(of(two).some((id) => of(one).includes(id))).toBe(false)
  })
  test('a task is known by its mark alone', () => {
    const s = chessSession(newcomer('rules'), chessTopic('fork')!, false, [])
    expect(taskOf(s, `${s.id}/0`)).toBe(s.tasks[0])
    expect(taskOf(onward(s), `${s.id}/0`)).toBeNull()
    expect(sits(s)).toBe(false)
  })
})

describe('the game of a session', () => {
  test('of pawns has only pawns and kings on the board', () => {
    const { settings } = chessGame({ pawns: 'gentle' }, newcomer('first'), 'a/1')
    expect(new Game(settings).opening().fen()).toBe(PAWNS_START)
    expect(settings).toMatchObject({ pawns: 'gentle', player: 'w', taught: 'a/1' })
  })
  test('begins without a queen for new players, who have White', () => {
    const { settings, said } = chessGame('game', newcomer('first'), 'a/1', () => 0.9)
    expect(settings).toMatchObject({ elo: 600, player: 'w', coach: 'why', taught: 'a/1' })
    expect(oddsOf(settings.start)).toEqual({ what: 'queen', side: 'b' })
    expect(said).toContain('without its queen')
    expect(new Game(settings).personal).toBe(true)
  })
  test('is whole for the others, with either colour', () => {
    const t = newcomer('strong')
    expect(chessGame('game', t, 'a/1', () => 0.1).settings).toMatchObject({ elo: 1300, player: 'w' })
    const black = chessGame('game', t, 'a/1', () => 0.9).settings
    expect(black).toMatchObject({ elo: 1300, player: 'b' })
    expect(black.start).toBeUndefined()
  })
  test('the odds are the computer’s, whichever side it has', () => {
    const { settings } = chessGame('game', { ...newcomer('rules'), step: 1 }, 'a/1', () => 0.9)
    expect(oddsOf(settings.start)).toEqual({ what: 'rook', side: 'w' })
  })
  test('grows with the player, and has an end both ways', () => {
    expect([stepAfter(3, 1), stepAfter(3, 0), stepAfter(3, 0.5), stepAfter(0, 0)]).toEqual([4, 2, 3, 0])
    let top = 0
    for (let i = 0; i < 100; i++) top = stepAfter(top, 1)
    expect(chessGame('game', { ...newcomer('strong'), step: top }, 'a/1').settings.elo).toBe(2600)
    expect(FIRST_STEP.first).toBe(0)
  })
})

describe('what is kept', () => {
  test('is not believed unseen', () => {
    for (const x of [null, 3, [], {}, { stage: 'x' }, { stage: 'toString' }]) expect(readChessTeaching(x)).toBeNull()
    const s = chessSession(newcomer('rules'), chessTopic('fork')!, false, [])
    const bad = (tasks: unknown[]) => readChessTeaching({ stage: 'rules', known: { nonsense: { runs: 1, due: 1 }, pin: { runs: -1, due: 1 }, fork: { runs: 1, due: null } }, used: [1, 'a'], step: 99, session: { ...s, tasks } })!
    expect(bad([{ kind: 'puzzle', id: 'none' }])).toEqual({ stage: 'rules', known: { fork: { runs: 1, due: null } }, used: ['a'], step: FIRST_STEP.rules, session: null })
    for (const task of [{ kind: 'lesson', book: 'gofirst', title: 'Ko' }, { kind: 'game', play: { pawns: 'people' } }, { kind: 'opening', id: 'x' }, { kind: 'endgame' }, { kind: 'game', play: 'game', from: 'x' }, null]) expect(bad([task]).session).toBeNull()
  })
  test('two devices: what is known here stands', () => {
    const [a, b] = [{ ...newcomer('first'), known: { fork: { runs: 1, due: 5 } } }, { ...newcomer('rules'), known: { fork: { runs: 3, due: 9 }, pin: { runs: 2, due: 9 } } }]
    expect(mergeChessTeaching(a, b)).toEqual({ ...a, known: { fork: { runs: 1, due: 5 }, pin: { runs: 2, due: 9 } } })
    expect(mergeChessTeaching(null, null)).toBeNull()
  })
})
