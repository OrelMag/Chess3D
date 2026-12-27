import { describe, expect, it } from 'vitest'
import { DEFAULT_POSITION, Game, type Settings } from '../src/game'
import { cleanFen, describeSetup, readSetup } from '../src/setup'

const base: Settings = { elo: 1500, playerElo: 1500, player: 'w', time: null }
const ENDGAME = '4k3/8/8/8/8/8/4P3/4K3 b - - 0 30'

describe('positions', () => {
  it('fills in what is left out', () => {
    expect(cleanFen('4k3/8/8/8/8/8/4P3/4K3')).toBe('4k3/8/8/8/8/8/4P3/4K3 w - - 0 1')
    expect(cleanFen('4k3/8/8/8/8/8/4P3/4K3 b - -')).toBe('4k3/8/8/8/8/8/4P3/4K3 b - - 0 1')
    expect(cleanFen(DEFAULT_POSITION)).toBe(DEFAULT_POSITION)
  })
  it('keeps only the castling and en passant that the men allow', () => {
    expect(cleanFen('r3k2r/8/8/8/8/8/8/4K2R w KQkq - 0 1')).toContain(' w Kkq - ')
    expect(cleanFen('4k3/8/8/8/8/8/8/3K3R w K - 0 1')).toContain(' w - - ')
    expect(cleanFen('4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1')).toContain(' d6 ')
    expect(cleanFen('4k3/8/8/4P3/8/8/8/4K3 w - d6 0 1')).toContain(' w - - ')
  })
  it.each([
    ['8/8/8/8/8/8/8/4K3 w - - 0 1', 'Black needs exactly one king'],
    ['4k3/8/8/8/8/8/8/3KK3 w - - 0 1', 'White needs exactly one king'],
    ['4k3/8/8/8/8/8/4R3/4K3 w - - 0 1', 'Black is in check, but it is not their move'],
    ['8/8/8/3kK3/8/8/8/8 w - - 0 1', 'in check'],
    ['P3k3/8/8/8/8/8/8/4K3 w - - 0 1', 'first or last rank'],
    ['4k3/8/8/8/8/P7/PPPPPPPP/4K3 w - - 0 1', 'more pieces'],
    ['4k3/8/8/8/8/QQ6/PPPPPPPP/4K3 w - - 0 1', 'more pieces'],
    ['4k3/8/8/8/8/8/44P/4K3 w - - 0 1', 'not a complete position'],
    ['4k3/8/8/8/8/8/8/4K3 x - - 0 1', 'not a complete position'],
    ['7k/5Q2/6K1/8/8/8/8/8 b - - 0 1', 'already over'],
    ['4k3/8/8/8/8/8/8/4K3 w - - 0 1', 'already over'],
  ])('refuses %s', (fen, why) => expect(() => readSetup(fen)).toThrow(why))
})

describe('games', () => {
  it('reads comments, variations and Windows line ends', () => {
    const s = readSetup('﻿[Event "x"]\r\n[White "Ann"]\r\n[Black "Bo"]\r\n\r\n1. e4 {[%clk 0:03:00]} e5 $1 (1... c5 2. Nf3 (2. c3)) 2. Nf3 *\r\n')
    expect(s).toMatchObject({ moves: ['e2e4', 'e7e5', 'g1f3'], result: null, turn: 'b', games: 1 })
    expect(s.start).toBeUndefined()
    expect(describeSetup(s)).toBe('Black to move after 2 moves.')
  })
  it('reads moves as books and other sites write them', () => {
    const moves = (text: string) => readSetup(text).moves.join(' ')
    const spanish = 'e2e4 e7e5 g1f3 b8c6 f1b5'
    expect(moves('1. e4 e5 2. ♘f3 ♞c6 3. ♗b5 *')).toBe(spanish)
    expect(moves('1. e4 e5 2. ♘︎f3 ♞ c6 3. ♗b5 *')).toBe(spanish)
    expect(moves('1 e4 e5 2 Nf3 Nc6 3 Bb5 *')).toBe(spanish)
    expect(moves('1. e4 e5 2. Nf3 += Nc6 ± 3. Bb5+/= *')).toBe(spanish)
    expect(moves('1. e4 = e5 2. Nf3 N Nc6 -+ 3. Bb5∞')).toBe(spanish)
    for (const ep of ['exd6 e.p.', 'exd6e.p.', 'exd6 ep', 'exd6 (e.p.)']) expect(moves(`1. e4 a6 2. e5 d5 3. ${ep} cxd6 *`)).toBe('e2e4 a7a6 e4e5 d7d5 e5d6 c7d6')
    for (const castled of ['O–O', '0–0', 'o-o']) expect(moves(`1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. ${castled} *`)).toMatch(/e1g1$/)
    expect(moves('1. e2–e4 e7–e5 2. Ng1–f3 *')).toBe('e2e4 e7e5 g1f3')
    // a pawn made a queen keeps its sign, with check too
    expect(moves('1. e4 d5 2. exd5 c6 3. dxc6 Qc7 ± 4. cxb7 Qd6 5. bxa8=Q *')).toMatch(/b7a8q$/)
    for (const mate of ['Qxf7++', 'Qxf7 mate', 'Qxf7ch']) expect(readSetup(`1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 ?? += 4. ${mate} 1–0`).result).toEqual({ winner: 'w', reason: 'checkmate' })
    expect(readSetup('1. e4 e5 ½–½').result).toEqual({ winner: null, reason: 'unrecorded' })
    expect(readSetup('1. e4 e5 += 0–1').result).toEqual({ winner: 'b', reason: 'unrecorded' })
    // tags and remarks stay as they are
    expect(readSetup('[White "Ann ♘ e.p. 1–0"]\n[Black "Bo"]\n\n1. e4 {better 1 d4 +=} e5 2. ♘f3 *').record).toMatchObject({ White: 'Ann ♘ e.p. 1–0' })
  })
  it('takes the first of several games', () => {
    const s = readSetup('[Event "x"]\n\n1. e4 e5 1-0\n\n[Event "y"]\n\n1. d4 d5 0-1\n')
    expect(s).toMatchObject({ moves: ['e2e4', 'e7e5'], games: 2, result: { winner: 'w', reason: 'unrecorded' } })
  })
  it('knows how a game ended', () => {
    const end = (tag: string, score: string) => readSetup(`[Event "x"]\n[Termination "${tag}"]\n\n1. e4 e5 ${score}`).result
    expect(end('Time forfeit', '0-1')).toEqual({ winner: 'b', reason: 'time' })
    expect(end('Ann won by resignation', '1-0')).toEqual({ winner: 'w', reason: 'resignation' })
    expect(end('Normal', '1/2-1/2')).toEqual({ winner: null, reason: 'unrecorded' })
    expect(readSetup('1. f3 e5 2. g4 Qh4#').result).toEqual({ winner: 'b', reason: 'checkmate' })
  })
  it.each([
    ['1. e4 e5 2. Ke3', '“Ke3” is not a legal move'],
    ['1 e4 e5 2 ♔e3', '“Ke3” is not a legal move'],
    ['hello', 'neither a position'],
    ['[Event "x"]\n\n*', 'no moves'],
    ['[Variant "Atomic"]\n\n1. e4 e5 *', 'Atomic'],
    ['[SetUp "1"]\n[FEN "4k3/8/8/8/8/8/4P3/4K3 w K - 0 1"]\n\n1. O-O *', '“O-O” is not a legal move'],
  ])('refuses %j', (text, why) => expect(() => readSetup(text)).toThrow(why))

  it('reads back its own export', () => {
    const g = Game.load(base, readSetup(ENDGAME))
    g.play('e8d7')
    g.play('e2e4')
    expect(g.pgn()).toContain(`[FEN "${ENDGAME}"]`)
    const r = Game.load(base, readSetup(g.pgn()))
    expect(r.chess.fen()).toBe(g.chess.fen())
    expect(r.history.map((m) => m.san)).toEqual(['Kd7', 'e4'])
  })
})

describe('a game from a position', () => {
  it('is kept, also before the first move', () => {
    const g = Game.load(base, readSetup(ENDGAME))
    const again = () => Game.restore(JSON.parse(JSON.stringify(g.save())))
    expect(again().chess.fen()).toBe(ENDGAME)
    g.play('e8d7')
    expect(again().chess.fen()).toBe(g.chess.fen())
  })
  it('takes back no further than the player’s first decision', () => {
    const white = Game.load(base, readSetup(ENDGAME))
    white.play('e8d7')
    expect(white.canTakeBack).toBe(false)
    white.play('e2e4')
    expect(white.takeBack()).toBe(1)
    const black = Game.load({ ...base, player: 'b' }, readSetup(ENDGAME))
    expect(black.canTakeBack).toBe(false)
    black.play('e8d7')
    expect(black.canTakeBack).toBe(true)
    black.play('e2e4')
    expect(black.takeBack()).toBe(2)
    expect(black.chess.fen()).toBe(ENDGAME)
  })
  it('does not run the clock for moves that came with it', () => {
    let t = 0
    const g = Game.load({ ...base, time: { minutes: 1, increment: 5 } }, readSetup('1. e4 e5 2. Nf3 *'), () => t)
    t += 30_000
    g.tick()
    expect(g.clock).toEqual({ w: 60_000, b: 60_000 })
    g.play('b8c6')
    g.play('f1b5')
    expect(g.clock).toEqual({ w: 60_000, b: 60_000 })
    t += 10_000
    g.play('a7a6')
    expect(g.clock!.b).toBe(55_000)
  })
})

describe('two people', () => {
  const local: Settings = { ...base, local: true }
  it('may each move, and take back one move at a time', () => {
    const g = new Game(local)
    expect(g.playersTurn).toBe(true)
    g.play('e2e4')
    expect(g.playersTurn).toBe(true)
    g.play('e7e5')
    expect(g.takeBack()).toBe(1)
    expect(g.turn).toBe('b')
    expect(g.takeBack()).toBe(1)
    expect(g.canTakeBack).toBe(false)
    expect(g.pgn()).toContain('[Black "Black"]')
  })
  it('keeps what a finished game says about itself until someone plays on', () => {
    const g = Game.load(local, readSetup('[Event "Final"]\n[White "Ann"]\n[Black "Bo"]\n[WhiteElo "1800"]\n[Termination "Time forfeit"]\n\n1. e4 e5 1-0'))
    expect([g.nameOf('w'), g.ratingOf('w'), g.ratingOf('b')]).toEqual(['Ann', 1800, null])
    expect(g.pgn()).toMatch(/\[Event "Final"\][^]*1-0/)
    expect(g.canTakeBack).toBe(true) // it had no clock here
    g.takeBack()
    expect(g.result).toBe(null)
    expect(g.pgn()).not.toContain('Ann')
  })
})

describe('quotation marks in the tags of a PGN', () => {
  it('are read and written as the standard has them', () => {
    const read = readSetup('[White "O\\"Brien"]\n[Black "a\\\\b"]\n[Result "0-1"]\n\n1. f3 e5 2. g4 Qh4# 0-1')
    expect(read.record).toMatchObject({ White: 'O"Brien', Black: 'a\\b' })
    const g = Game.load({ elo: 1500, playerElo: 1500, player: 'w', time: null, local: true }, read)
    expect(g.pgn()).toContain('[White "O\\"Brien"]')
    expect(readSetup(g.pgn()).record).toMatchObject({ White: 'O"Brien', Black: 'a\\b' })
  })
})
