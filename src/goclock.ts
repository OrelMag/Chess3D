/**
 * The clock of a timed game of go. Two kinds: main time and then byo-yomi, where a player has so many periods and
 * loses one only by using it up; and time with an increment for each move, as at chess. No DOM, and the time comes
 * from outside, so that it can be tested.
 */
import type { Stone } from './go'

export interface GoTime {
  /** seconds to begin with */
  main: number
  /** byo-yomi: how many periods of how many seconds follow */
  periods?: number
  period?: number
  /** seconds added after each move */
  increment?: number
}
/** what one side has left, in milliseconds */
export interface SideTime {
  main: number
  /** periods of byo-yomi not used up, the one being used among them */
  periods: number
  /** what is left of that one */
  period: number
}
export type GoClockState = Record<Stone, SideTime>

/** The times New game offers, by the values of its buttons. */
export const GO_TIMES: Record<string, { name: string; time: GoTime | null }> = {
  none: { name: 'No clock', time: null },
  '5/3x20': { name: '5 min + 3 × 20 s', time: { main: 300, periods: 3, period: 20 } },
  '15/5x30': { name: '15 min + 5 × 30 s', time: { main: 900, periods: 5, period: 30 } },
  '45/5x60': { name: '45 min + 5 × 1 min', time: { main: 2700, periods: 5, period: 60 } },
  '5+10': { name: '5 min + 10 s a move', time: { main: 300, increment: 10 } },
}
/** The time in words, as an invitation gives it. */
export const describeTime = (t: GoTime) =>
  `${t.main / 60} minutes each, then ${t.periods ? `${t.periods} periods of ${t.period} seconds` : `${t.increment} seconds more for each move`}`

const isAmount = (x: unknown, most: number) => typeof x === 'number' && Number.isFinite(x) && x >= 0 && x <= most
/** Whether something from another page is a time a game can be played at. */
export function isGoTime(x: unknown): x is GoTime {
  const t = x as GoTime | null
  if (typeof t !== 'object' || !t || !isAmount(t.main, 86_400) || t.main <= 0) return false
  if (t.periods === undefined && t.period === undefined) return isAmount(t.increment, 3600)
  return t.increment === undefined && Number.isInteger(t.periods) && isAmount(t.periods, 100) && t.periods! > 0 && isAmount(t.period, 3600) && t.period! > 0
}
export function isGoClock(x: unknown): x is GoClockState {
  const s = x as GoClockState | null
  return typeof s === 'object' && !!s && (['b', 'w'] as const).every((c) => s[c] && isAmount(s[c].main, 1e9) && Number.isInteger(s[c].periods) && isAmount(s[c].periods, 100) && isAmount(s[c].period, 1e9))
}

export class GoClock {
  private left: GoClockState
  /** whose time runs, since when */
  private side: Stone | null = null
  private since = 0
  /** how long the side to move has been out of time */
  overdue = 0

  constructor(
    readonly time: GoTime,
    state?: GoClockState | null,
    private now: () => number = () => performance.now(),
  ) {
    const full = () => ({ main: time.main * 1000, periods: time.periods ?? 0, period: (time.period ?? 0) * 1000 })
    this.left = state ? { b: { ...state.b }, w: { ...state.w } } : { b: full(), w: full() }
  }

  /** Lets this side's time run, or nobody's. Asked again for the same side it only counts what has passed. */
  run(side: Stone | null) {
    this.count()
    if (side === this.side) return
    this.side = side
    this.since = this.now()
    this.overdue = 0
  }
  /** Takes what has passed off the side whose time runs. */
  private count() {
    if (!this.side) return
    const t = this.now()
    let passed = t - this.since
    this.since = t
    const s = this.left[this.side]
    const main = Math.min(s.main, passed)
    s.main -= main
    passed -= main
    while (passed > 0 && s.periods > 0) {
      if (passed < s.period) {
        s.period -= passed
        return
      }
      passed -= s.period
      s.periods--
      // the last one used up stays at nothing
      s.period = s.periods ? this.time.period! * 1000 : 0
    }
    this.overdue += passed
  }
  /** A side has played: its increment is added, or its period begins afresh. The first moves, before the clock runs, are free. */
  moved(side: Stone) {
    if (this.side !== side) return
    this.count()
    this.side = null
    if (this.out(side)) return
    const s = this.left[side]
    s.main += s.main > 0 ? (this.time.increment ?? 0) * 1000 : 0
    s.period = (this.time.period ?? 0) * 1000
  }
  private out(side: Stone) {
    return this.left[side].main <= 0 && this.left[side].periods <= 0
  }
  /** the side whose time is up, or null */
  get fallen(): Stone | null {
    this.count()
    return this.out('b') ? 'b' : this.out('w') ? 'w' : null
  }
  /** What a side's clock shows: milliseconds, of the main time or of a period, and then how many periods are left. */
  show(side: Stone): { ms: number; periods: number | null } {
    this.count()
    const { main, periods, period } = this.left[side]
    return main > 0 || !this.time.periods ? { ms: main, periods: null } : { ms: period, periods }
  }
  get running(): Stone | null {
    return this.side
  }
  /** Seconds a player may well spend on one move without running short: for the computer. */
  spare(side: Stone): number {
    this.count()
    const { main, periods, period } = this.left[side]
    const each = this.time.increment ?? 0
    // with periods to come the main time may be spent; without, it must last the game
    if (main > 0) return this.time.periods ? main / 25_000 + (this.time.period! * 0.4) : Math.min(main / 2000, main / 40_000 + each * 0.7)
    return periods ? (period / 1000) * 0.6 : 0
  }
  /** Takes the times as the page of the side that moved had them: that page timed it. */
  set(state: GoClockState) {
    this.left = { b: { ...state.b }, w: { ...state.w } }
    this.since = this.now()
    this.overdue = 0
  }
  save(): GoClockState {
    this.count()
    return { b: { ...this.left.b }, w: { ...this.left.w } }
  }
}
