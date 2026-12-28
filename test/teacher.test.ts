import { readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import { Chase } from '../src/chase'
import { GO_BOOKS, goStage, goFollow, type GoStep } from '../src/course'
import { Go } from '../src/go'
import { solution, standing, type GoProblem } from '../src/goproblems'
import { KINDS, spot } from '../src/spot'
import { beginner, chances, drillsOf, drillStep, lifeOf, makeSession, markOf, mergeTeaching, nextTopic, noted, onward, over, rankAfter, readTeaching, settled, sits, STAGES, tally, taskOf, TOPICS, topicBy, type DrillKind, type Session, type Teaching } from '../src/teacher'
import { LIFE } from '../src/teacherlist'

const DAY = 86_400_000
const table = (s: GoStep) => new Go({ size: s.size ?? 9, scoring: 'area', komi: 7, setup: { b: s.b, w: s.w }, first: 'b' })
const problems = JSON.parse(readFileSync('public/goproblems.json', 'utf8')) as GoProblem[]

describe('the topics', () => {
  test('have lessons that exist, and no name twice', () => {
    expect(new Set(TOPICS.map((t) => t.id)).size).toBe(TOPICS.length)
    for (const t of TOPICS) for (const [book, title] of t.lessons) expect(GO_BOOKS[book].steps().map((s) => s.title), `${t.id}: ${title}`).toContain(title)
  })
  test('between them tell every lesson at go', () => {
    const told = new Set(TOPICS.flatMap((t) => t.lessons.map((l) => l.join('/'))))
    for (const [book, { steps }] of Object.entries(GO_BOOKS)) for (const s of steps()) expect(told, s.title).toContain(`${book}/${s.title}`)
  })
  test('practise ko on problems whose solution is one', () => {
    for (const x of makeSession(beginner('strong'), topicBy('ko')!, false, []).tasks)
      if (x.kind === 'problem') {
        const p = problems.find((q) => q.id === x.id)!
        const line = solution(p)
        expect(lifeOf(x.id)).toBe('ko')
        expect(line.map((_, i) => standing(p, line.slice(0, i + 1)).at?.c ?? '').join(' '), x.id).toMatch(/\bko\b/i)
      }
  })
  test('come stage by stage', () => {
    const order = Object.keys(STAGES)
    const stages = TOPICS.map((t) => order.indexOf(t.stage))
    expect(stages).toEqual([...stages].sort())
  })
  test('name problems of the collection', () => {
    const ids = new Set(problems.map((p) => p.id))
    const all = Object.values(LIFE).flatMap((s) => s.split(' '))
    expect(new Set(all).size).toBe(all.length)
    for (const id of all) expect(ids, id).toContain(id)
  })
})

describe('the exercises', () => {
  describe.each([...KINDS, 'live', 'kill'] as DrillKind[])('%s', (kind) => {
    test('can be played to the end, whichever way the board lies', () => {
      expect(drillsOf(kind)).toBeGreaterThanOrEqual(4)
      for (let n = 0; n < drillsOf(kind); n++)
        for (let way = 0; way < 8; way++) {
          const s = drillStep(kind, n, way)!
          const g = table(s)
          const name = `${kind}/${n}`
          for (const p of s.show!) expect(g.at(g.parse(p)!), name).toBe(kind === 'save' || kind === 'live' ? 'b' : 'w')
          for (const m of s.ok!) expect(g.why(g.parse(m)!), `${name} ${m}`).toBeNull()
          expect(g.play(s.ok![0]), name).toBe(true)
          for (const { reply, ok } of s.then ?? []) {
            expect(goStage(s, g.moves), name).toBe('reply')
            expect(g.play(reply), name).toBe(true)
            for (const m of ok) expect(g.why(g.parse(m)!), `${name} ${m}`).toBeNull()
            expect(g.play(ok[0]), name).toBe(true)
          }
          expect(goStage(s, g.moves), name).toBe('done')
          for (const m of goFollow(s, g.moves)?.moves ?? []) expect(g.play(m), `${name} goes on ${m}`).toBe(true)
        }
    })
  })
  test.each(KINDS)('%s: proved again', (kind) => {
    for (let n = 0; n < drillsOf(kind); n++) {
      const s = drillStep(kind, n)!
      const g = table(s)
      const names = (ps: number[]) => ps.map((p) => g.name(p)).sort()
      const same = spot(g.board, 9).some((f) => f.kind === kind && names(f.ok).join() === [...s.ok!].sort().join() && names(f.target).join() === [...s.show!].sort().join())
      expect(same, `${kind}/${n}`).toBe(true)
    }
  })
  test('to live and to kill: solved to the end inside the group', () => {
    for (let n = 0; n < drillsOf('live'); n++) {
      const [live, kill] = [drillStep('live', n)!, drillStep('kill', n)!]
      const inside = (b: Int8Array, wall: number) => {
        const c = new Chase(b, 9)
        return [...b.keys()].filter((p) => !b[p] && c.chain(wall).libs.includes(p))
      }
      const g = table(live)
      const wall = g.parse(live.show![0])!
      const room = [...new Set([...inside(g.board, wall), ...live.ok!.map((m) => g.parse(m)!)])]
      /** whether the group is taken with this side to move, both playing only inside it; a line that comes round again takes nothing */
      const known = new Map<string, boolean>()
      const dies = (c: Chase, attacker: boolean, passed: boolean, path: Set<string>): boolean => {
        const key = `${c.board.join('')}${attacker}${passed}`
        const old = known.get(key)
        if (old !== undefined) return old
        if (path.has(key)) return false
        path.add(key)
        let out = !attacker
        for (const m of room) {
          const back = c.play(m, attacker ? 2 : 1)
          if (!back) continue
          const now = attacker && c.board[wall] !== 1 ? true : dies(c, !attacker, false, path)
          c.undo(m, attacker ? 2 : 1, back)
          if (now === attacker) {
            out = attacker
            break
          }
        }
        // either side may leave things as they are
        if (out !== attacker && !passed && dies(c, !attacker, true, path) === attacker) out = attacker
        else if (out !== attacker && passed && !attacker) out = false
        path.delete(key)
        known.set(key, out)
        return out
      }
      const after = (m: number, who: number) => {
        const c = new Chase(g.board, 9)
        return c.play(m, who) ? dies(c, who === 1, false, new Set()) : who === 1
      }
      expect(room.filter((m) => !after(m, 1)).map((m) => g.name(m)).sort(), `live/${n}`).toEqual([...live.ok!].sort())
      expect(room.filter((m) => after(m, 2)).map((m) => g.name(m)), `kill/${n}`).toEqual(kill.ok)
    }
  })
})

/** a source of chance that is the same each time */
const dice = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
const through = (s: Session, how: 'clean' | 'helped') => {
  while (!over(s)) s = onward(noted(s, how))
  return s
}

describe('a session', () => {
  test('of every topic has its lessons, exercises and a game, and holds when it is read back', () => {
    for (const [i, t] of TOPICS.entries())
      for (let seed = 1; seed < 6; seed++) {
        const s = makeSession({ ...beginner('first'), known: { taking: { runs: 1, due: 0 } } }, t, false, [], dice(seed * 97 + i))
        const wanted = t.practise.reduce((n, p) => n + ('n' in p ? p.n : 'endgame' in p ? p.endgame : 1), 0)
        expect(s.tasks.filter((x) => x.kind === 'lesson')).toHaveLength(t.lessons.length)
        expect(tally(s).of, t.id).toBe(wanted)
        expect(s.tasks.at(-1)!.kind).toBe('game')
        expect(s.tasks.length, t.id).toBeLessThanOrEqual(10)
        const kept = readTeaching(JSON.parse(JSON.stringify({ ...beginner('first'), session: s })))
        expect(kept?.session).toEqual(s)
      }
  })
  test('leaves out lessons done before, and tells none when an idea comes back', () => {
    const t = topicBy('ladder')!
    const kinds = (s: Session) => s.tasks.filter((x) => x.kind === 'lesson').length
    expect(kinds(makeSession(beginner('rules'), t, false, ['gotactics/The ladder']))).toBe(1)
    expect(kinds(makeSession(beginner('rules'), t, true, []))).toBe(0)
  })
  test('is known by the mark of the task under way alone', () => {
    const s = makeSession(beginner('rules'), topicBy('net')!, false, [])
    expect(taskOf(s, markOf(s))).toBe(s.tasks[0])
    expect(taskOf(onward(s), markOf(s))).toBeNull()
    expect(taskOf(s, undefined)).toBeNull()
    expect(taskOf(null, 'x/0')).toBeNull()
  })
  test('counts the first word on an exercise, and those left out as not done', () => {
    let s = makeSession(beginner('rules'), topicBy('net')!, true, [])
    s = noted(noted(s, 'helped'), 'clean')
    expect(s.tasks[0].how).toBe('helped')
    s = onward(onward(s))
    expect(s.tasks[1].how).toBe('skipped')
    expect(tally(s).clean).toBe(0)
  })
  test('that went well brings its idea back later and later, one that did not at once', () => {
    let t: Teaching = beginner('rules')
    const go = (how: 'clean' | 'helped', now: number) => {
      t = settled({ ...t, session: through(makeSession(t, topicBy('net')!, false, []), how) }, now)
      return t.known.net.due! - now
    }
    expect(go('clean', 0)).toBe(DAY)
    expect(go('clean', 0)).toBe(4 * DAY)
    expect(go('helped', 0)).toBeLessThan(DAY)
    expect(sits(t.session!)).toBe(false)
    // reckoned once
    expect(settled(t, 5 * DAY)).toBe(t)
  })
  test('left out altogether teaches nothing', () => {
    let s = makeSession(beginner('rules'), topicBy('net')!, false, [])
    while (!over(s)) s = onward(s)
    expect(settled({ ...beginner('rules'), session: s }, 0).known).toEqual({})
  })
  test('sets every snapback there is before long, few as they are', () => {
    const seen = new Set<string>()
    for (let i = 1; i < 12; i++) for (const x of makeSession(beginner('rules'), topicBy('snapback')!, false, [], dice(i * 31)).tasks) if (x.kind === 'drill' && x.of === 'snapback') seen.add(`${x.n}`)
    expect(seen.size).toBe(drillsOf('snapback'))
  })
  test('does not set the exercises of the last ones again', () => {
    let t = beginner('rules')
    const net = topicBy('net')!
    t = settled({ ...t, session: through(makeSession(t, net, false, []), 'clean') }, 0)
    const next = makeSession(t, net, true, [])
    const keys = (s: Session) => s.tasks.flatMap((x) => (x.kind === 'drill' ? [`${x.of}/${x.n}`] : []))
    expect(keys(next).filter((k) => t.used.includes(k))).toEqual([])
  })
})

describe('what comes next', () => {
  test('begins at the stage chosen and goes on to the end', () => {
    let t = beginner('rules')
    expect(nextTopic(t, 0)).toEqual({ topic: topicBy('side'), again: false })
    const seen: string[] = []
    for (let i = 0; i < 60; i++) {
      const { topic, again } = nextTopic(t, i * DAY)
      if (!again) seen.push(topic.id)
      t = settled({ ...t, session: through(makeSession(t, topic, again, [], dice(i + 1)), 'clean') }, i * DAY)
    }
    expect(seen).toEqual(TOPICS.filter((x) => x.stage !== 'first').map((x) => x.id))
  })
  test('is by turns what is due and what is new', () => {
    const t: Teaching = { ...beginner('first'), known: { taking: { runs: 1, due: 5 } } }
    expect(nextTopic(t, 10)).toEqual({ topic: topicBy('taking'), again: true })
    const s = makeSession(t, topicBy('taking')!, true, [])
    expect(nextTopic({ ...t, session: s }, 10)).toEqual({ topic: topicBy('saving'), again: false })
    expect(nextTopic(t, 1).again).toBe(false)
  })
})

test('the computer grows with the player', () => {
  expect(rankAfter('18k', true)).toBe('17k')
  expect(rankAfter('1k', true)).toBe('1d')
  expect(rankAfter('1d', true)).toBe('1d')
  expect(rankAfter('20k', false)).toBe('20k')
})

test('what is kept is not believed unseen', () => {
  expect(readTeaching(null)).toBeNull()
  expect(readTeaching({ stage: '__proto__' })).toBeNull()
  const s = makeSession(beginner('rules'), topicBy('net')!, false, [])
  const read = (more: object) => readTeaching({ ...beginner('rules'), session: { ...s, ...more } })!.session
  expect(read({})).toEqual(s)
  expect(read({ at: 99 })).toBeNull()
  expect(read({ tasks: [{ kind: 'drill', of: 'net', n: 999, way: 0 }] })).toBeNull()
  expect(read({ tasks: [{ kind: 'lesson', book: 'gofirst', title: 'Nothing' }] })).toBeNull()
  expect(readTeaching({ ...beginner('rules'), rank: 'kata', known: { net: { runs: 1, due: 3 }, nothing: { runs: 1, due: 3 }, ladder: 7 } })).toMatchObject({ rank: '18k', known: { net: { runs: 1, due: 3 } } })
})
test('two devices: what is known here stands', () => {
  const here: Teaching = { ...beginner('rules'), known: { net: { runs: 1, due: 1 } } }
  const file: Teaching = { ...beginner('strong'), known: { net: { runs: 3, due: 9 }, ladder: { runs: 2, due: 4 } }, session: makeSession(beginner('rules'), topicBy('net')!, false, []) }
  expect(mergeTeaching(here, file)).toMatchObject({ stage: 'rules', known: { net: { runs: 1 }, ladder: { runs: 2 } }, session: null })
  expect(mergeTeaching(null, file)).toMatchObject({ stage: 'strong', session: null })
  expect(mergeTeaching(here, null)).toBe(here)
})

describe('a finished game', () => {
  const play = (moves: string) => {
    const g = new Go({ size: 9, scoring: 'area', komi: 7.5 })
    for (const m of moves.split(' ')) expect(g.play(m), m).toBe(true)
    return g
  }
  const all = (g: Go, me: 'b' | 'w' = 'b') => chances(g, me, ['net'])
  const NET = 'C5 D5 C6 H8 D4 G7 E4 H2'
  test('held a net: missed, found at once, and found in the end', () => {
    expect(all(play(`${NET} J5 J9 A9 A1`))).toMatchObject([{ kind: 'net', ply: 8, target: ['D5'], found: false }])
    expect(all(play(`${NET} E6`))).toMatchObject([{ ply: 8, found: true }])
    expect(all(play(`${NET} J5 J9 E6`))).toMatchObject([{ ply: 8, found: true }])
  })
  test('held the same for White', () => {
    const g = new Go({ size: 9, scoring: 'area', komi: 7.5, first: 'w' })
    for (const m of NET.split(' ')) g.play(m)
    expect(all(g, 'w')).toEqual([])
    g.play('E6')
    expect(all(g, 'w')).toMatchObject([{ kind: 'net', ply: 8, found: true }])
    expect(all(g, 'b')).toEqual([])
  })
})
