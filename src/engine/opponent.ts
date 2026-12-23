/**
 * Chooses the opponent's move.
 *
 * Maia-3 supplies what people of the chosen rating actually play in a position.
 * Sampling from that (rather than always taking the likeliest move) reproduces
 * their habits and their mistakes alike.  Strong players also calculate, which a
 * single glance from a network does not, so from expert level up Stockfish weighs
 * in and moves that lose material become as rare as they are over the board.
 */
import type { Candidate } from './encoding'
import { ENGINE_LEVEL } from './levels.ts'
import type { Prediction } from './maia'
import type { Line, Past, SearchOptions } from './stockfish'

export interface Choice {
  uci: string
  /** 0 = only move, 1 = torn between many */
  doubt: number
  /** expected score for the opponent, 0..1 */
  hope: number
  source: 'maia' | 'stockfish'
}

export interface Minds {
  predict(fen: string, elo: number, opponentElo: number): Promise<Prediction>
  search(fen: string, o: SearchOptions): Promise<Line[]>
}

/** Drops the implausible tail: moves a player of this strength all but never makes. */
export function plausible(policy: Candidate[], keep = 0.96): Candidate[] {
  const out: Candidate[] = []
  let sum = 0
  for (const c of policy) {
    if (out.length && (sum >= keep || c.p < 0.004)) break
    out.push(c)
    sum += c.p
  }
  return out.map((c) => ({ uci: c.uci, p: c.p / sum }))
}

/** Winning chances from centipawns, so that errors count less in decided positions. */
export const winChance = (cp: number) => 1 / (1 + Math.exp(-0.00368 * cp))

/** How strictly calculation vetoes intuition: 0 below expert level, rising to 1 at 2600. */
export const calculation = (elo: number) => Math.min(1, Math.max(0, (elo - 1900) / 700))

export function reweigh(moves: Candidate[], lines: Line[], elo: number): Candidate[] {
  const k = calculation(elo)
  const score = new Map(lines.map((l) => [l.uci, winChance(l.score)]))
  const best = Math.max(...score.values())
  const tolerance = 0.2 - 0.15 * k
  const w = moves.map((m) => ({ uci: m.uci, p: m.p * Math.exp(-(k * (best - (score.get(m.uci) ?? 0))) / tolerance) }))
  const sum = w.reduce((s, m) => s + m.p, 0)
  return w.map((m) => ({ uci: m.uci, p: m.p / sum })).sort((a, b) => b.p - a.p)
}

export function pick(moves: Candidate[], random: () => number): string {
  let r = random()
  for (const m of moves) if ((r -= m.p) < 0) return m.uci
  return moves[0].uci
}

const entropy = (moves: Candidate[]) => -moves.reduce((s, m) => s + (m.p > 0 ? m.p * Math.log(m.p) : 0), 0)

/** `past` is how the position came about (`pastOf`), without which Stockfish sees no repetition coming. */
export async function choose(
  minds: Minds,
  fen: string,
  elo: number,
  playerElo: number,
  random: () => number = Math.random,
  signal?: AbortSignal,
  past?: Past,
): Promise<Choice> {
  if (elo < ENGINE_LEVEL) {
    const prediction = await minds.predict(fen, elo, playerElo).catch(() => null)
    if (prediction) {
      let moves = plausible(prediction.policy)
      if (calculation(elo) > 0 && moves.length > 1) {
        const lines = await minds.search(fen, { depth: 10, lines: moves.length, only: moves.map((m) => m.uci), signal, past }).catch(() => [])
        if (lines.length) moves = reweigh(moves, lines, elo)
      }
      const [, draw, win] = prediction.value
      return { uci: pick(moves, random), doubt: Math.min(1, entropy(moves) / 2), hope: win + draw / 2, source: 'maia' }
    }
  }
  // The engine level, or Maia could not be loaded.
  const full = elo >= ENGINE_LEVEL
  const lines = await minds.search(fen, full ? { movetime: 1200, strongest: true, signal, past } : { movetime: 300, elo, signal, past })
  if (!lines.length) throw new Error('no move found')
  return { uci: lines[0].uci, doubt: 0.4, hope: winChance(lines[0].score), source: 'stockfish' }
}

/**
 * Seconds a person would spend: instant on forced and book moves, longer when torn.
 * `clock` is the opponent's remaining time, if the game is timed.
 */
export function thinkingTime(doubt: number, ply: number, clock: { left: number; increment: number } | null, random: () => number = Math.random): number {
  const spread = 0.65 + random() * 0.9
  const book = Math.min(1, 0.35 + ply / 24)
  const want = (0.5 + 4.2 * doubt * doubt + 1.1 * doubt) * spread * book
  if (!clock) return Math.max(0.5, want)
  const budget = clock.left / 32 + clock.increment * 0.7
  return Math.min(Math.max(0.25, want * (budget / 3)), budget * 2.5, clock.left * 0.2, 25)
}
