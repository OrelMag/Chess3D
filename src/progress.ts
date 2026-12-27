/**
 * How strong the player is, worked out from the games in the library against opponents of a known rating, and how
 * that has changed. No DOM.
 */
import { ENGINE_LEVEL } from './engine/levels'
import { pointsLost } from './goreview'
import type { ChessEntry, Entry, GoEntry } from './library'
import { accuracy } from './review'

export interface Played {
  when: number
  /** the opponent's rating, or at go their rank as a number (`rankNumber`) with the handicap counted in */
  against: number
  /** at go: how much a rank tells on this board, in rating points */
  tells?: number
  /** at go: the opponent as they are named, and the board */
  whom?: string
  /** 1 for a win, a half for a draw, 0 for a loss */
  score: number
  /** once the game has been gone over: 0 to 100, or at go the points lost a move */
  accuracy: number | null
}
/**
 * The games that say something of the player's strength, the oldest first: finished, against Maia, from the usual
 * position, at no odds, of a man or of half the time. Everyone loses to the engine itself, and against friends and in positions of
 * one's own the odds are unknown.
 */
export const ratedGames = (all: readonly Entry[]): Played[] =>
  all
    .filter((e): e is ChessEntry => e.game === 'chess')
    .filter(({ you, saved: { settings: s, result } }) => !!you && !!result && result.reason !== 'unrecorded' && !s.local && !s.watch && !s.online && !s.start && !s.halved && !s.given && s.elo < ENGINE_LEVEL)
    .sort((a, b) => a.when - b.when)
    .map((e) => {
      const { winner } = e.saved.result!
      const own = e.review ? accuracy(e.review.scores, 'w')[e.you!] : null
      return { when: e.when, against: e.saved.settings.elo, score: winner === null ? 0.5 : winner === e.you ? 1 : 0, accuracy: own }
    })

/** 1 kyu is 0 and 1 dan is 1, so that the ranks follow one another. */
export const rankNumber = (rank: string) => (rank.endsWith('d') ? Number.parseInt(rank) : 1 - Number.parseInt(rank))
export const shortRank = (n: number) => (Math.round(n) >= 1 ? `${Math.round(n)}d` : `${1 - Math.round(n)}k`)
/**
 * What a rank more is worth in a game, as rating points: about a hundred on the full board, less on the small ones, where
 * a game is short and one mistake decides it. Taken as a rule of thumb, not measured here.
 */
const TELLS: Record<number, number> = { 9: 45, 13: 70, 19: 100 }
/**
 * The games of go that say something of the player's strength: finished against the computer at a person's rank. Not the
 * professional, nor the computer given time to think, which plays above its rank by nobody knows how much, nor capture go,
 * nor a position from a file. A handicap stone is worth a rank on the full board; on the small ones it is not known.
 */
export const ratedGo = (all: readonly Entry[]): Played[] =>
  all
    .filter((e): e is GoEntry => e.game === 'go')
    .flatMap((e): Played[] => {
      const { settings: s, result } = e.saved
      const rank = e.you && s.computer?.[e.you === 'b' ? 'w' : 'b']
      if (!rank || !/^\d+[kd]$/.test(rank) || !result || s.think || s.capture || s.problem || s.online) return []
      if (s.handicap ? s.size !== 19 : s.setup) return []
      const given = (s.handicap ?? 0) * (e.you === 'b' ? -1 : 1)
      const { winner } = result
      return [
        {
          when: e.when,
          against: rankNumber(rank) + given,
          tells: TELLS[s.size],
          whom: `${rank}, ${s.size}×${s.size}${s.handicap ? `, ${s.handicap} stones` : ''}`,
          score: !winner ? 0.5 : winner === e.you ? 1 : 0,
          accuracy: e.review ? pointsLost(e.review, e.you!) : null,
        },
      ]
    })
    .sort((a, b) => a.when - b.when)

/** games it takes before a rating is worth showing */
export const ENOUGH = 3
/** a game counts half as much once this many others have been played since */
const HALF = 15
/** The scale a strength is looked for on: its ends and steps, and how far from their opponents' level players are taken to be before any result is known. */
export interface Scale {
  low: number
  high: number
  step: number
  doubt: number
}
export const RATINGS: Scale = { low: 200, high: 3000, step: 10, doubt: 350 }
export const GO_RANKS: Scale = { low: rankNumber('30k'), high: rankNumber('9d'), step: 0.1, doubt: 5 }

type Estimate = { rating: number; spread: number }
/**
 * The rating that explains the results best after each game, and how far off it may well be (one standard deviation).
 * Every game counts a fixed part less with each one after it, so what the games so far say is carried on from one to the
 * next: beginning again for each held the page up for half a minute at 3000.
 */
export function estimates(games: readonly Played[], { low, high, step, doubt }: Scale = RATINGS): Estimate[] {
  const scale: number[] = []
  for (let r = low; r <= high + step / 2; r += step) scale.push(r)
  const said = scale.map(() => 0)
  const fade = 0.5 ** (1 / HALF)
  // whole points of a rating, tenths of a rank
  const near = (x: number) => (step < 1 ? Math.round(x * 10) / 10 : Math.round(x))
  let sum = 0
  return games.map((g, n) => {
    sum += g.against
    const about = sum / (n + 1)
    const logs = scale.map((r, i) => {
      const wins = 1 / (1 + 10 ** (((g.against - r) * (g.tells ?? 1)) / 400))
      said[i] = said[i] * fade + g.score * Math.log(wins) + (1 - g.score) * Math.log(1 - wins)
      return said[i] - (r - about) ** 2 / (2 * doubt ** 2)
    })
    const top = logs.reduce((a, b) => Math.max(a, b))
    const share = logs.map((l) => Math.exp(l - top))
    const total = share.reduce((s, x) => s + x, 0)
    const mean = (f: (r: number) => number) => share.reduce((s, x, i) => s + x * f(scale[i]), 0) / total
    const rating = mean((r) => r)
    return { rating: near(rating), spread: near(Math.sqrt(mean((r) => (r - rating) ** 2))) }
  })
}
/** The same after all of them. */
export const estimate = (games: readonly Played[], scale: Scale = RATINGS): Estimate | null => estimates(games, scale).at(-1) ?? null

export interface Progress {
  rating: number
  spread: number
  /** the rating after each game, from the first that was enough */
  run: { after: number; rating: number; game: Played }[]
  won: number
  drawn: number
  lost: number
  /** accuracy, or points lost a move at go: the mean of the last ten games gone over, and of the ten before them */
  accuracy: { now: number; before: number | null } | null
}
/** What the library says of the player, or null while there are too few games. */
export function progressOf(library: readonly Entry[], game: Entry['game'] = 'chess'): Progress | null {
  const games = game === 'go' ? ratedGo(library) : ratedGames(library)
  const scale = game === 'go' ? GO_RANKS : RATINGS
  if (games.length < ENOUGH) return null
  const all = estimates(games, scale)
  const run = games.slice(ENOUGH - 1).map((game, i) => ({ after: i + ENOUGH, rating: all[i + ENOUGH - 1].rating, game }))
  const seen = games.flatMap((g) => (g.accuracy === null ? [] : [g.accuracy]))
  const mean = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length
  const count = (score: number) => games.filter((g) => g.score === score).length
  return {
    ...all.at(-1)!,
    run,
    won: count(1),
    drawn: count(0.5),
    lost: count(0),
    accuracy: seen.length ? { now: mean(seen.slice(-10)), before: seen.length >= 13 ? mean(seen.slice(-20, -10)) : null } : null,
  }
}
