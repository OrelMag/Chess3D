import { Chess, type Move } from 'chess.js'
import { expect, test } from 'vitest'
import type { Line } from '../src/engine/stockfish'
import { lineSaid, telling, weighMove } from '../src/whynot'

const play = (fen: string | undefined, sans: string) => {
  const c = fen ? new Chess(fen) : new Chess()
  return sans.split(' ').filter(Boolean).map((s) => c.move(s))
}
const line = (score: number, pv: string): Line => ({ uci: pv.split(' ')[0], score, depth: 14, pv: pv.split(' ') }) as Line
/** an engine that knows these positions */
const knows = (all: [string, Line][]) => async (fen: string) => {
  // the position a move earlier is asked about too, for what the opponent gave away
  const found = all.find(([f]) => fen === f)?.[1] ?? line(-20, new Chess(fen).moves({ verbose: true })[0].lan)
  return [found]
}
const on = new AbortController().signal

// White threatens mate on f7
const SCHOLAR = play(undefined, 'e4 e5 Bc4 Nc6 Qh5')
const before = SCHOLAR.at(-1)!.after

test('a move that allows mate: said with the mate, played out to its end, and the better move beside it', async () => {
  const [m] = new Chess(before).moves({ verbose: true }).filter((x) => x.san === 'Nf6')
  const t = await weighMove(SCHOLAR, m, knows([[before, line(20, 'g7g6 h5f3 g8f6')], [m.after, line(99_999, 'h5f7')]]), on)
  expect(t).toMatchObject({ label: 'blunder' })
  expect(t!.said).toMatch(/^It allows mate at once: Qxf7#\. Your winning chances would go from 5\d% to [0-3]%\.$/)
  expect(t!.line.map((x) => x.san)).toEqual(['Nf6', 'Qxf7#'])
  expect(t!.better.map((x) => x.san)).toEqual(['g6', 'Qf3', 'Nf6'])
  expect(lineSaid(t!.line)).toBe('3… Nf6 4. Qxf7#')
})
test('a good move has no better one beside it', async () => {
  const [m] = new Chess(before).moves({ verbose: true }).filter((x) => x.san === 'g6')
  const t = await weighMove(SCHOLAR, m, knows([[before, line(20, 'g7g6 h5f3 g8f6')], [m.after, line(-20, 'h5f3 g8f6')]]), on)
  expect(t!.better).toEqual([])
  expect(t!.said).toMatch(/Your winning chances would be about 5\d%\.$/)
  expect(t!.line).toHaveLength(3)
})
test('a move that ends the game needs no look at what follows', async () => {
  const mating = play(undefined, 'e4 e5 Bc4 Nc6 Qh5 Nf6')
  const [m] = new Chess(mating.at(-1)!.after).moves({ verbose: true }).filter((x) => x.san === 'Qxf7#')
  const t = await weighMove(mating, m, knows([[mating.at(-1)!.before, line(20, 'g7g6')], [mating.at(-1)!.after, line(99_999, 'h5f7')]]), on)
  expect([t!.said, t!.line.length, t!.better.length]).toEqual(['It is checkmate.', 1, 0])
  const fen = 'k7/8/1K6/8/8/8/8/2Q5 w - - 0 1'
  const [stale] = new Chess(fen).moves({ verbose: true }).filter((x) => x.san === 'Qc7')
  const s = await weighMove([], stale, knows([[fen, line(99_999, 'c1c8')]]), on)
  expect(s!.said).toMatch(/^It ends the game in a draw, and your winning chances were 9\d%\.$/)
  expect(s!.better.map((x) => x.san)).toEqual(['Qc8#'])
})
test('called off, it says nothing', async () => {
  const off = new AbortController()
  off.abort()
  const [m] = new Chess(before).moves({ verbose: true })
  expect(await weighMove(SCHOLAR, m, knows([[before, line(0, 'g7g6')], [m.after, line(0, 'h5f3')]]), off.signal)).toBeNull()
})
test('a line is shown as far as something is taken, and three moves at least', () => {
  const quiet = play(undefined, 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3')
  expect(telling(quiet, 20)).toHaveLength(3)
  expect(telling([], 0)).toEqual([] as Move[])
  const wins = play('4k3/8/2n5/8/3PP3/8/8/4K3 w - - 0 1', 'd5 Kd7 dxc6+ Kxc6 Kd2 Kc5')
  expect(telling(wins, 200).length).toBeGreaterThanOrEqual(3)
})
