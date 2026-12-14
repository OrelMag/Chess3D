import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { encodeBoard, legalPolicy, MOVE_COUNT, moveIndex } from '../src/engine/encoding'
import { ENGINE_LEVEL } from '../src/engine/levels'
import { choose, pick, plausible, reweigh, thinkingTime, type Minds } from '../src/engine/opponent'
import { isMate, mateIn, parseInfo, Stockfish, type UciPort } from '../src/engine/stockfish'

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
