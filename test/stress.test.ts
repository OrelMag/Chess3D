/**
 * Random games and damaged files, always the same ones for a seed. `STRESS=50 npx vitest run test/stress.test.ts` plays
 * fifty times as many, and `SEED=1234` begins elsewhere; what fails names its seed. `-t` plays one part.
 */
import { describe, expect, it, vi } from 'vitest'
import { captureMove } from '../src/capturego'
import { Game, type Settings } from '../src/game'
import { Go, handicapKomi, handicapPoints, KOMI, mostHandicap, otherStone, readSgf, SIZES, type GoSettings } from '../src/go'
import { GoClock, isGoClock } from '../src/goclock'
import { boardOf, PAWNS_START } from '../src/pawns'
import { encode, ONLINE_VERSION, readAnswer, readMessage, readOffer } from '../src/online'
import { readBackup } from '../src/backup'
import { cleanFen, readSetup } from '../src/setup'

const MANY = Number(process.env.STRESS ?? 1)
const SEED = Number(process.env.SEED ?? 1)
// a slow machine takes its time, and more games take longer
vi.setConfig({ testTimeout: 60_000 * Math.max(1, MANY) })

/** mulberry32: small, quick, and the same everywhere */
function dice(seed: number) {
  const next = () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const below = (n: number) => Math.floor(next() * n)
  return { next, below, pick: <T>(a: readonly T[]): T => a[below(a.length)], chance: (p: number) => next() < p }
}
type Dice = ReturnType<typeof dice>
const json = <T>(x: T): T => JSON.parse(JSON.stringify(x))
/** Runs `one` for many seeds, and says which one failed. */
async function many(n: number, one: (d: Dice) => unknown) {
  for (let i = 0; i < Math.ceil(n * MANY); i++) {
    const seed = SEED * 1_000_003 + i
    try {
      await one(dice(seed))
    } catch (e) {
      ;(e as Error).message = `seed ${seed}: ${(e as Error).message}`
      throw e
    }
  }
}

// ---- go --------------------------------------------------------------------------
/** The rules again, as slowly and plainly as they can be written, to hold `go.ts` against. */
function plainly(size: number, board: readonly number[], p: number, me: number): { board: number[]; took: number } | null {
  if (board[p]) return null
  const b = [...board]
  b[p] = me
  const beside = (q: number) => [q % size ? q - 1 : -1, (q + 1) % size ? q + 1 : -1, q - size, q + size].filter((r) => r >= 0 && r < size * size)
  const chain = (q: number) => {
    const all = new Set([q])
    for (const r of all) for (const s of beside(r)) if (b[s] === b[q]) all.add(s)
    return { all, breathes: [...all].some((r) => beside(r).some((s) => !b[s])) }
  }
  let took = 0
  for (const q of beside(p))
    if (b[q] === 3 - me) {
      const c = chain(q)
      if (!c.breathes) for (const r of c.all) (b[r] = 0), took++
    }
  return chain(p).breathes ? { board: b, took } : null
}
const stateOf = (g: Go) => ({ board: [...g.board], moves: [...g.moves], taken: { ...g.taken }, turn: g.turn, last: g.last, counting: g.counting, result: g.result, dead: [...g.dead].sort(), ko: g.koPoint, closed: [...g.closed].sort() })

function goSettings(d: Dice, capture = false): GoSettings {
  const size = d.pick(SIZES)
  const scoring = d.pick(['area', 'territory'] as const)
  if (capture) return { size, scoring: 'area', komi: 0, capture: 1 + d.below(5) }
  const n = d.chance(0.3) ? 2 + d.below(mostHandicap(size) - 1) : 0
  if (!n) return { size, scoring, komi: KOMI[scoring] }
  const probe = new Go({ size, scoring, komi: 0 })
  return { size, scoring, komi: handicapKomi(scoring, n), handicap: n, first: 'w', setup: { b: handicapPoints(size, n).map(([x, y]) => probe.name(probe.point(x, y))), w: [] } }
}

describe('go under stress', () => {
  it('agrees with the plain rules at every point of random games', () =>
    many(6, (d) => {
      const g = new Go(goSettings(d))
      // crowded into a corner, so that taking, ko and suicide come often
      const corner = 3 + d.below(3)
      const seen = [[...g.board]]
      for (let i = 0; i < 160 && !g.counting; i++) {
        const before = seen.at(-2)
        const can: number[] = []
        for (let p = 0; p < g.board.length; p++) {
          const [x, y] = g.xy(p)
          if (x >= corner || y >= corner) continue
          const r = plainly(g.size, g.board as unknown as number[], p, g.turn === 'b' ? 1 : 2)
          const same = (b?: number[]) => !!b && !!r && b.every((v, q) => v === r.board[q])
          const barred = g.settings.scoring === 'area' ? seen.some(same) : same(before)
          expect(g.legal(p), `${g.moves.join(' ')} then ${g.name(p)}`).toBe(!!r && !barred)
          if (r && barred) expect(g.closed).toContain(p)
          if (r && !barred) can.push(p)
        }
        const p = can.length && !d.chance(0.03) ? d.pick(can) : null
        if (p !== null) {
          const r = plainly(g.size, g.board as unknown as number[], p, g.turn === 'b' ? 1 : 2)!
          expect(g.play(p)).toBe(true)
          expect([...g.board]).toEqual(r.board)
          expect(g.captured.length).toBe(r.took)
        } else expect(g.play('pass')).toBe(true)
        seen.push([...g.board])
      }
    }))

  it('keeps, takes back and writes down any game, whatever is done to it', () =>
    many(30, (d) => {
      const g = new Go(goSettings(d, d.chance(0.2)))
      const corner = d.chance(0.5) ? 4 : g.size
      const sure = () => {
        expect(stateOf(Go.restore(json(g.save()))), 'restored').toEqual(stateOf(g))
        if (g.settings.capture) return
        const back = readSgf(g.sgf())
        expect(back.moves, 'moves of the SGF').toEqual(g.moves)
        expect([...Go.restore(back).board]).toEqual([...g.board])
      }
      for (let i = 0; i < 120; i++) {
        const roll = d.next()
        const was = stateOf(g)
        if (g.counting && roll < 0.5) {
          const p = d.below(g.board.length)
          if (g.toggleDead(p) && d.chance(0.5)) {
            g.toggleDead(p)
            for (const q of g.dead) expect(was.dead).toContain(q)
          }
          const s = g.score()
          const nobody = s.owner.reduce((n, v) => n + (v ? 0 : 1), 0)
          if (g.settings.scoring === 'area') expect(s.b.stones + s.b.territory + s.w.stones + s.w.territory + nobody).toBe(g.board.length)
        } else if (g.counting && roll < 0.7) g.resume()
        else if (g.counting && roll < 0.8) g.agree()
        else if (g.counting && roll < 0.85) g.resign(d.pick(['b', 'w']))
        else if (roll < 0.08) g.undo()
        else if (roll < 0.1) g.resign(g.turn)
        else if (roll < 0.16) g.play('pass')
        else {
          const p = g.point(d.below(corner), d.below(corner))
          const played = g.play(p)
          if (played && !g.result && d.chance(0.3)) {
            expect(g.undo()).toBe(true)
            expect(stateOf(g), 'taken back').toEqual(was)
          }
        }
        if (d.chance(0.25)) sure()
      }
      sure()
    }))

  it('plays capture go to its end against itself', () =>
    many(3, (d) => {
      const g = new Go({ size: 9, scoring: 'area', komi: 0, capture: 1 + d.below(5) })
      for (let i = 0; i < 400 && !g.result; i++) expect(g.play(captureMove(g, d.pick(['gentle', 'steady'] as const), d.next))).toBe(true)
      expect(g.result?.reason).toBe('capture')
    }))

  it('runs its clock down, never below nothing', () =>
    many(60, (d) => {
      let t = 0
      const time = d.pick([{ main: 10, periods: 3, period: 5 }, { main: 10, increment: 4 }, { main: 300, periods: 1, period: 20 }])
      const c = new GoClock(time, null, () => t)
      let side: 'b' | 'w' = 'b'
      c.run(side)
      let passed = 0
      for (let i = 0; i < 60; i++) {
        const step = d.next() ** 3 * 12_000
        t += step
        passed += step
        if (d.chance(0.5)) c.show(d.pick(['b', 'w'])), c.spare(side)
        const s = json(c.save())
        expect(isGoClock(s)).toBe(true)
        for (const x of ['b', 'w'] as const) for (const v of Object.values(s[x])) expect(v).toBeGreaterThanOrEqual(0)
        const gone = c.fallen
        if (gone) {
          expect(gone).toBe(side)
          break
        }
        if (d.chance(0.6)) {
          c.moved(side)
          side = otherStone(side)
          c.run(side)
        }
      }
      expect(passed).toBeGreaterThan(0)
    }))
})

// ---- chess -----------------------------------------------------------------------
const STARTS = [
  undefined,
  undefined,
  'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1',
  '8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 b - - 0 1',
  'r3k2r/8/8/8/8/8/8/R3K2R b KQkq - 90 60',
  '8/PPPP4/7k/8/8/K7/4pppp/8 w - - 0 1',
  PAWNS_START,
]
const NASTY = ['Anna', 'O\'Brien "Bob"', 'back\\slash', 'x]y[z', '{brace} ; semi', 'Ünï – 囲碁 🙂', '1. e4 e5', 'ends in \\', '"', '(', '$1 !?', '  spaces  ', '%percent']
const chessState = (g: Game) => ({ fen: g.chess.fen(), moves: g.history.map((m) => m.lan), result: g.result, turn: g.turn })

describe('chess under stress', () => {
  it('keeps, takes back and writes down any game, whatever is done to it', () =>
    many(6, (d) => {
      let t = 0
      const now = () => t
      const start = d.pick(STARTS)
      const settings: Settings = {
        elo: 1500, playerElo: 1200, player: d.pick(['w', 'b']), time: d.chance(0.5) ? { minutes: d.pick([1, 3, 0.5]), increment: d.below(4) } : null,
        ...(start ? { start } : {}), ...(d.chance(0.3) ? { local: true } : {}), ...(d.chance(0.1) ? { watch: true } : {}),
      }
      let g = new Game(settings, now)
      for (let i = 0; i < 150; i++) {
        t += d.next() ** 4 * 6000
        const roll = d.next()
        g.tick()
        if (!g.result && roll < 0.85) {
          const moves = g.chess.moves({ verbose: true })
          expect(moves.length).toBeGreaterThan(0)
          const m = d.pick(moves)
          const was = chessState(g)
          g.play(m.lan)
          if (d.chance(0.1)) {
            g.rewind(g.ply - 1)
            expect(chessState(g)).toEqual(was)
          }
        } else if (roll < 0.9 && g.canTakeBack) {
          const ply = g.ply
          expect(g.takeBack()).toBeGreaterThan(0)
          expect(g.ply).toBeLessThan(ply)
          expect(g.result).toBeNull()
        } else if (roll < 0.92) g.finish({ winner: d.pick(['w', 'b', null]), reason: 'agreement' })
        else if (roll < 0.95) g.pause(), (t += 5000), g.resume()
        else if (g.result && g.canRewind) g.rewind(d.below(g.ply + 1))
        if (g.clock) for (const c of ['w', 'b'] as const) expect(g.clock[c]).toBeGreaterThanOrEqual(0)
        if (d.chance(0.1)) {
          const back = Game.restore(json(g.save()), now)
          expect(chessState(back)).toEqual(chessState(g))
          expect(back.clock).toEqual(g.clock)
          g = back
        }
      }
      if (g.ply) {
        const read = readSetup(g.pgn())
        expect(read.moves).toEqual(g.history.map((m) => m.lan))
        expect(read.result?.winner).toEqual(g.result?.winner)
      }
    }))

  it('reads back the names it writes into a PGN', () =>
    many(60, (d) => {
      const record = { White: d.pick(NASTY), Black: d.pick(NASTY), Event: d.pick(NASTY) }
      const g = new Game({ elo: 1500, playerElo: 1500, player: 'w', time: null, local: true, record })
      for (const m of ['f2f3', 'e7e5', 'g2g4', 'd8h4']) g.play(m)
      const read = readSetup(g.pgn())
      expect(read.moves.length, JSON.stringify(record)).toBe(4)
      expect(read.record?.White?.trim(), JSON.stringify(record)).toBe(record.White.trim())
      expect(read.record?.Black?.trim(), JSON.stringify(record)).toBe(record.Black.trim())
    }))
})

// ---- what comes from outside -----------------------------------------------------
const PGN = '[Event "Casual"]\n[White "A"]\n[Black "B"]\n[Result "1-0"]\n\n1. e4 {best} e5 2. Bc4 (2. Nf3 Nc6 (2... d6)) 2... Nc6 $1 3. Qh5 Nf6?? 4. Qxf7# 1-0'
const SGF = '(;GM[1]FF[4]CA[UTF-8]SZ[9]KM[6.5]RU[Japanese]HA[2]AB[cc][gg]PB[A \\] b]PW[W]RE[B+3.5];W[ee];B[ed](;W[fd];B[])(;W[dd]))'
const FEN = 'r3k2r/pppq1ppp/2np1n2/2b1p1B1/2B1P1b1/2NP1N2/PPPQ1PPP/R3K2R w KQkq - 6 8'
const BITS = ['(', ')', '[', ']', ';', '{', '}', '"', '\\', '/', ' ', '\n', '\0', '-', '0', '9', '99999999999', 'k', 'K', 'tt', 'aa:ss', '1.', '#', '$', '%', '🙂', '\uffff', '…', 'B[]', '[SetUp "1"]\n', 'null', ',', ':', '1e999', 'NaN']
function damage(d: Dice, text: string, more: string[] = []): string {
  for (let n = 1 + d.below(4); n > 0; n--) {
    const a = d.below(text.length + 1)
    const b = Math.min(text.length, a + d.below(12))
    const roll = d.below(6)
    if (roll === 0) text = text.slice(0, a)
    else if (roll === 1) text = text.slice(0, a) + text.slice(b)
    else if (roll === 2) text = text.slice(0, b) + text.slice(a, b).repeat(1 + d.below(5)) + text.slice(b)
    else if (roll === 3) text = text.slice(0, a) + d.pick([...BITS, ...more]) + text.slice(b)
    else if (roll === 4) text = text.slice(0, a) + String.fromCharCode(32 + d.below(95)) + text.slice(a + 1)
    else text = text.slice(0, a) + d.pick([...BITS, ...more]) + text.slice(a)
  }
  return text
}
/** What may be told to the player: an Error of ours, quickly, and never one the machine made. */
async function calm(text: string, read: () => unknown) {
  const t = performance.now()
  try {
    return await read()
  } catch (e) {
    expect((e as Error).constructor, `${JSON.stringify(text.slice(0, 300))} gave ${(e as Error).stack?.slice(0, 500)}`).toBe(Error)
    expect((e as Error).message, JSON.stringify(text.slice(0, 300))).toMatch(/^[“A-Z].*[.]$/s)
  } finally {
    expect(performance.now() - t, `time for ${JSON.stringify(text.slice(0, 300))}`).toBeLessThan(2000)
  }
}

describe('damaged files and messages', () => {
  it('reads or refuses any FEN and PGN', () =>
    many(300, async (d) => {
      const text = damage(d, d.pick([PGN, PGN, FEN]))
      const s = (await calm(text, () => readSetup(text))) as ReturnType<typeof readSetup> | undefined
      if (!s) return
      // what was read can be played on, kept, and written down again
      const g = Game.load({ elo: 1500, playerElo: 1500, player: 'w', time: { minutes: 5, increment: 0 } }, s)
      Game.restore(json(g.save()))
      if (s.start) expect(cleanFen(s.start)).toBe(s.start)
      if (g.ply) expect(readSetup(g.pgn()).moves, JSON.stringify(text)).toEqual(s.moves)
      boardOf(g.chess)
    }))
  it('reads or refuses any SGF', () =>
    many(1000, async (d) => {
      const text = damage(d, SGF, ['AB[aa:ii]', 'AW[cc]', 'SZ[19]', 'SZ[13:13]', 'KM[]', 'B[zz]', 'PL[W]', 'RE[0]', 'AB[aa:\uffff\uffff]'])
      const s = (await calm(text, () => readSgf(text))) as ReturnType<typeof readSgf> | undefined
      if (!s) return
      const g = Go.restore(json(s))
      expect(Number.isFinite(g.settings.komi)).toBe(true)
      expect(readSgf(g.sgf()).moves, JSON.stringify(text)).toEqual(g.moves)
    }))
  it('survives files made to be too much', async () => {
    for (const text of ['('.repeat(200_000), '(;'.repeat(100_000), '(;GM[1]SZ[19]AB[aa:\uffff\uffff])', '(;SZ[9]' + ';B[aa]'.repeat(50_000) + ')', '(;C[' + 'x'.repeat(3_000_000) + '])', ';'.repeat(500_000)]) await calm(text, () => readSgf(text))
    for (const text of ['1. e4 ' + '('.repeat(20_000), '1. e4 {' + 'x'.repeat(1_000_000), '[White "'.repeat(20_000), '1. '.repeat(50_000), ' '.repeat(1_000_000), 'k'.repeat(100_000), '8/'.repeat(100_000)]) await calm(text, () => readSetup(text))
  })
  it('takes no message that is not one', () =>
    many(1000, (d) => {
      const g = new Go({ size: 9, scoring: 'area', komi: 7.5, time: { main: 60, increment: 5 } })
      g.play('D4')
      const m = d.pick([
        { t: 'state', id: 'x', moves: g.moves, clock: null, result: null, counting: false, dead: ['D4'], time: g.clock!.save() },
        { t: 'state', id: 'x', moves: ['e2e4'], clock: { w: 1, b: 2 }, result: { winner: 'w', reason: 'points', margin: 3 } },
        { t: 'move', ply: 1, move: 'e7e5', clock: { w: 1, b: 2 } },
        { t: 'over', result: { winner: null, reason: 'agreement' } },
      ])
      const got = readMessage(damage(d, JSON.stringify(m)))
      expect(got === null || typeof got.t === 'string').toBe(true)
    }))
  it('reads or refuses any invitation, and a good one can be played', () =>
    many(100, async (d) => {
      const offer = { v: ONLINE_VERSION, sdp: 'v=0', call: 'c', room: { id: 'a'.repeat(22), key: 'b'.repeat(43) }, invite: d.pick([{ game: 'chess', id: 'x', host: 'w', time: { minutes: 5, increment: 3 }, start: FEN }, { game: 'go', id: 'x', host: 'b', settings: { size: 9, scoring: 'area', komi: 7.5, handicap: 2, first: 'w', setup: { b: ['C3'], w: [] } } }]) }
      const code = damage(d, await encode(offer as never))
      await calm(code, () => readOffer(code))
      await calm(code, () => readAnswer(code, 'x', 'c'))
    }))
  it('reads or refuses any backup', () =>
    many(300, async (d) => {
      const c = new Game({ elo: 1500, playerElo: 1500, player: 'w', time: { minutes: 5, increment: 0 }, entry: 'c' })
      for (const m of ['f2f3', 'e7e5', 'g2g4', 'd8h4']) c.play(m)
      const g = new Go({ size: 9, scoring: 'area', komi: 7.5, entry: 'g' })
      for (const m of ['D4', 'E5', 'pass', 'pass']) g.play(m)
      const entry = { when: 1, names: { w: 'a', b: 'b' }, you: 'w' }
      const text = damage(d, JSON.stringify({ app: 'grand-strategy', version: 1, when: 1, games: [{ ...entry, id: 'c', game: 'chess', saved: c.save() }, { ...entry, id: 'g', game: 'go', saved: g.save() }], lessons: { a: { runs: 1, due: null } }, openings: {}, endgames: {}, learning: { seen: ['a'], goCourse: 2 } }))
      const b = (await calm(text, () => readBackup(text))) as ReturnType<typeof readBackup> | undefined
      for (const e of b?.games ?? []) e.game === 'go' ? Go.restore(json(e.saved)).sgf() : Game.restore(json(e.saved)).pgn()
    }))
})

describe('the line to a friend', () => {
  it('hands on every message once and in order, doubled, shuffled or lost on one of its two ways', async () => {
    vi.useFakeTimers()
    try {
      const peer = { onopen: () => {}, onmessage: (_: string) => {}, onreach: () => {}, onclose: () => {}, reachable: true, waiting: false, send: () => {}, close: () => {} }
      const room = { onnote: (_n: unknown, _from: string) => {}, onchange: () => {}, me: 'me', present: true, say: async () => {}, leave: () => {}, leaveQuietly: () => {} }
      vi.resetModules()
      vi.doMock('../src/net/peer', () => ({ Peer: { join: async () => ({ peer, sdp: '' }) } }))
      vi.doMock('../src/net/relay', () => ({ Room: { enter: async () => room }, newRoom: () => ({}) }))
      const { Link } = await import('../src/net/link')
      await many(150, async (d) => {
        const { link } = await Link.join('', {} as never)
        const got: number[] = []
        link.onmessage = (t) => got.push(Number(t))
        room.onnote({ k: 'ready', to: 'me' }, 'friend')
        const lost = new Set<number>()
        const under: { s: number; way: 'peer' | 'room' }[] = []
        for (let s = 1; s <= 40; s++) {
          const gone = d.below(12)
          if (gone === 0) lost.add(s)
          if (gone > 2) under.push({ s, way: 'peer' })
          if (gone > 4 || gone === 1 || gone === 2) under.push({ s, way: 'room' })
          if (gone === 11) under.push({ s, way: 'room' }, { s, way: 'peer' })
        }
        // each arrives up to some places late
        const late = under.map((m, i) => ({ m, at: i + d.below(12) })).sort((a, b) => a.at - b.at)
        for (const { m } of late) m.way === 'peer' ? peer.onmessage(JSON.stringify({ s: m.s, text: String(m.s) })) : room.onnote({ k: 'data', s: m.s, text: String(m.s) }, 'friend')
        vi.advanceTimersByTime(3000 * 45)
        expect(got).toEqual(Array.from({ length: 40 }, (_, i) => i + 1).filter((s) => !lost.has(s)))
        link.close()
      })
    } finally {
      vi.useRealTimers()
      vi.doUnmock('../src/net/peer')
      vi.doUnmock('../src/net/relay')
    }
  })
})
