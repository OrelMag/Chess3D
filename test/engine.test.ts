import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { encodeBoard, legalPolicy, MOVE_COUNT, moveIndex } from '../src/engine/encoding'
import { ENGINE_LEVEL } from '../src/engine/levels'
import { choose, pick, plausible, reweigh, thinkingTime, type Minds } from '../src/engine/opponent'
import { isMate, mateIn, parseInfo, pastOf, Reviewers, reviewersFor, Stockfish, Strongest, threadsFor, type Line, type SearchOptions, type UciPort } from '../src/engine/stockfish'

describe('Maia encoding', () => {
  it("matches the published move table", () => {
    // values read from CSSLab's all_moves_maia3.json
    expect(moveIndex('a1b1', false)).toBe(1)
    expect(moveIndex('a1a2', false)).toBe(8)
    expect(moveIndex('h7f8b', false)).toBe(4342)
    expect(moveIndex('h7h8n', false)).toBe(4351)
    expect(MOVE_COUNT).toBe(4352)
  })
  it('shows Black the mirrored board', () => {
    const w = new Chess('r3k2r/pp3ppp/2n5/3p4/8/2N5/PPP2PPP/R3K2R w KQkq - 0 1')
    const mirrored = 'r3k2r/ppp2ppp/2n5/8/3P4/2N5/PP3PPP/R3K2R b KQkq - 0 1'
    expect(encodeBoard(mirrored)).toEqual(encodeBoard(w.fen()))
    expect(moveIndex('e7e5', true)).toBe(moveIndex('e2e4', false))
    expect(moveIndex('a2a1q', true)).toBe(moveIndex('a7a8q', false))
  })
  it('gives probability to legal moves only', () => {
    const p = legalPolicy(new Float32Array(MOVE_COUNT), '8/P6k/8/8/8/8/8/K7 w - - 0 1')
    expect(p.length).toBe(4 + 3)
    expect(p.reduce((s, m) => s + m.p, 0)).toBeCloseTo(1)
  })
})

describe('UCI output', () => {
  it('reads scores and mates', () => {
    expect(parseInfo('info depth 12 seldepth 18 multipv 2 score cp -31 nodes 9 nps 9 time 1 pv e7e5 g1f3')).toMatchObject({ rank: 2, score: -31, uci: 'e7e5', depth: 12 })
    const win = parseInfo('info depth 5 score mate 3 nodes 1 pv a1a8')!.score
    const loss = parseInfo('info depth 5 score mate -2 nodes 1 pv a1a8')!.score
    expect([isMate(win), mateIn(win), mateIn(loss)]).toEqual([true, 3, -2])
    expect(parseInfo('info string hello')).toBeNull()
  })
  it('reads the whole of a score the search was cut short on', () => {
    const at = (score: string) => parseInfo(`info depth 20 multipv 1 score ${score} nodes 9 time 1 pv e2e4`)
    expect(at('cp 135 lowerbound')).toMatchObject({ score: 135, bound: true })
    expect(at('cp -5 upperbound')).toMatchObject({ score: -5, bound: true })
    expect(at('cp 135')).toMatchObject({ score: 135, bound: false })
  })
})

describe('Stockfish worker', () => {
  /** an engine that answers at once, or dies at the first search */
  const engine = (dies: boolean): UciPort => {
    const port: UciPort = {
      onmessage: null,
      onerror: null,
      postMessage(line) {
        const say = (data: string) => queueMicrotask(() => port.onmessage?.({ data } as MessageEvent))
        if (line === 'uci') say('uciok')
        if (line === 'isready') say('readyok')
        if (line.startsWith('go')) dies ? queueMicrotask(() => port.onerror?.({} as ErrorEvent)) : say('bestmove e2e4')
      },
    }
    return port
  }
  it('replaces an engine that died, once', async () => {
    let opened = 0
    const revived = new Stockfish(() => engine(++opened === 1))
    expect((await revived.search('x', { depth: 1 }))[0].uci).toBe('e2e4')
    expect(opened).toBe(2)
    await expect(new Stockfish(() => engine(true)).search('x', { depth: 1 })).rejects.toThrow()
  })
  it('tells the engine how the position came about, and keeps the longer line of a move', async () => {
    const heard: string[] = []
    const port: UciPort = {
      onmessage: null,
      postMessage(line) {
        heard.push(line)
        const say = (data: string) => queueMicrotask(() => port.onmessage?.({ data } as MessageEvent))
        if (line === 'uci') say('uciok')
        if (line === 'isready') say('readyok')
        if (line.startsWith('go')) say('info depth 9 multipv 1 score cp 90 nodes 1 pv g1f3 g8f6 f3g1\ninfo depth 10 multipv 1 score cp 120 lowerbound nodes 1 pv g1f3 g8f6\nbestmove g1f3')
      },
    }
    const c = new Chess()
    for (const m of ['e4', 'e5', 'Nf3', 'Nf6', 'Ng1', 'Ng8']) c.move(m)
    const moves = c.history({ verbose: true })
    const past = pastOf(moves)!
    expect(past).toEqual({ from: moves[2].before, moves: ['g1f3', 'g8f6', 'f3g1', 'f6g8'] })
    expect(pastOf(moves.slice(0, 2))).toBeUndefined()
    expect(pastOf([])).toBeUndefined()
    const [l] = await new Stockfish(() => port).search(c.fen(), { depth: 1, past })
    expect(l).toEqual({ uci: 'g1f3', score: 120, depth: 10, pv: ['g1f3', 'g8f6', 'f3g1'] })
    expect(heard).toContain(`position fen ${past.from} moves g1f3 g8f6 f3g1 f6g8`)
  })
  it('falls back to one core when the threads will not start, or fail', async () => {
    const plain = async (): Promise<Line[]> => [{ uci: 'a2a3', pv: [], depth: 1, score: 0 }]
    const good = new Strongest(plain, () => new Stockfish(() => engine(false)), 4)
    expect((await good.search('x', {}))[0].uci).toBe('e2e4')
    expect(good.threads).toBe(4)
    for (const make of [() => new Stockfish(() => engine(true)), () => new Stockfish(() => ({ onmessage: null, postMessage() {} }), undefined, { patience: 5 })]) {
      const bad = new Strongest(plain, make, 4)
      expect((await bad.search('x', {}))[0].uci).toBe('a2a3')
      expect(bad.threads).toBe(1)
    }
  })
  it('gives threads and helpers only where there is room for them', () => {
    const pc = { cores: 8, mobile: false, webkit: false, isolated: true }
    expect([threadsFor(pc), threadsFor({ ...pc, isolated: false }), threadsFor({ ...pc, webkit: true }), threadsFor({ ...pc, mobile: true }), threadsFor({ ...pc, cores: 4 })]).toEqual([4, 1, 1, 1, 2])
    expect([reviewersFor(pc), reviewersFor({ ...pc, isolated: false }), reviewersFor({ ...pc, mobile: true }), reviewersFor({ ...pc, cores: 1 })]).toEqual([4, 4, 1, 1])
  })
  it('shares positions out, and gives those of a failed helper to the first', async () => {
    const own: string[] = []
    const first = async (fen: string, _: SearchOptions): Promise<Line[]> => (own.push(fen), [{ uci: 'first', pv: [], depth: 1, score: 0 }])
    const both = new Reviewers(first, 2, () => new Stockfish(() => engine(false)))
    expect((await Promise.all(['a', 'b'].map((f) => both.search(f, {})))).map((l) => l[0].uci)).toEqual(['first', 'e2e4'])
    own.length = 0
    const lame = new Reviewers(first, 2, () => new Stockfish(() => engine(true)))
    await Promise.all(['a', 'b'].map((f) => lame.search(f, {})))
    await lame.search('c', {})
    expect(own.sort()).toEqual(['a', 'b', 'c'])
  })
  it('reports an engine that cannot be fetched', async () => {
    const none = new Stockfish(() => engine(false), () => Promise.reject(new Error('offline')))
    await expect(none.search('x', { depth: 1 })).rejects.toThrow('offline')
  })
})

describe('opponent', () => {
  const policy = [{ uci: 'a', p: 0.6 }, { uci: 'b', p: 0.3 }, { uci: 'c', p: 0.08 }, { uci: 'd', p: 0.02 }]
  const line = (uci: string, score: number) => ({ uci, score, pv: [uci], depth: 8 })
  it('trims the tail and renormalises', () => {
    const p = plausible(policy)
    expect(p.map((m) => m.uci)).toEqual(['a', 'b', 'c'])
    expect(p.reduce((s, m) => s + m.p, 0)).toBeCloseTo(1)
  })
  it('samples in proportion', () => {
    expect(pick(policy, () => 0.1)).toBe('a')
    expect(pick(policy, () => 0.7)).toBe('b')
  })
  it('lets masters, not amateurs, see through a blunder', () => {
    const lines = [line('b', 50), line('a', -600), line('c', 0)]
    expect(reweigh(policy.slice(0, 3), lines, 1500)[0].uci).toBe('a')
    const master = reweigh(policy.slice(0, 3), lines, 2600)
    expect(master[0].uci).toBe('b')
    expect(master.find((m) => m.uci === 'a')!.p).toBeLessThan(0.01)
  })
  it('falls back to Stockfish when Maia is unavailable', async () => {
    const asked: unknown[] = []
    const minds: Minds = {
      predict: () => Promise.reject(new Error('offline')),
      search: async (_, o) => (asked.push(o), [line('e2e4', 20)]),
    }
    expect(await choose(minds, new Chess().fen(), 1500, 1500)).toMatchObject({ uci: 'e2e4', source: 'stockfish' })
    expect(asked[0]).toMatchObject({ elo: 1500 })
    await choose(minds, new Chess().fen(), ENGINE_LEVEL, 1500)
    expect(asked[1]).not.toHaveProperty('elo')
  })
  it('never thinks itself into time trouble', () => {
    for (const left of [300, 30, 5, 1]) expect(thinkingTime(1, 60, { left, increment: 0 }, () => 1)).toBeLessThanOrEqual(left * 0.2)
  })
})
