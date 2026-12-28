/**
 * What a player learns in a guided game of go: which ideas each position the coach was sure of turned on, whether the
 * player saw them, the lesson that fits those missed, and when the coach may stop asking about one. No DOM.
 */
import type { GoBookName } from './course'
import type { GoSize } from './go'
import type { ProverbId } from './proverbs'
import { ENOUGH, settleIn, toldIn, type Learnt as Kept, type Mastery as Known } from './ideas'
export { asksAbout, ENOUGH, note, type How } from './ideas'

/** What a position turns on: the three reasons of `gowhy.ts`, and what its other questions are about. */
export type Idea = 'own stones' | 'their stones' | 'area' | 'answer' | 'height' | 'room' | 'contact'
export const IDEAS: Record<Idea, { name: string; book: GoBookName; lesson: string }> = {
  'own stones': { name: 'Your stones in danger', book: 'gostrategy', lesson: 'Out into the open' },
  'their stones': { name: 'Their weak stones', book: 'gotactics', lesson: 'The net' },
  area: { name: 'Areas still open', book: 'gostrategy', lesson: 'A base at the side' },
  answer: { name: 'Answering, or playing elsewhere', book: 'gostrategy', lesson: 'Sente' },
  height: { name: 'The third and fourth lines', book: 'gostrategy', lesson: 'Corners first' },
  room: { name: 'Room to spread out', book: 'gostrategy', lesson: 'Corners first' },
  contact: { name: 'Where the stones meet', book: 'gostrategy', lesson: 'Cut' },
}

export type Learnt = Kept<Idea>
/**
 * What the player finds unaided, on each size of board by itself: what is plain on 9×9 may be missed on 19×19. Earlier
 * versions kept one count for all sizes, under the idea alone, which stands for a size until that has its own.
 */
export type Mastery = Known<Idea | `${GoSize}/${Idea}` | `proverb/${ProverbId}`>
/** What is known after a proverb was followed unaided, or gone against: the coach says it until it was followed often enough. */
export const heeded = (m: Mastery, id: ProverbId, followed: boolean): Mastery => ({ ...m, [`proverb/${id}`]: followed ? Math.min(ENOUGH, (m[`proverb/${id}`] ?? 0) + 1) : Math.max(0, (m[`proverb/${id}`] ?? 0) - 1) })
export const saysProverb = (m: Mastery, id: ProverbId) => (m[`proverb/${id}`] ?? 0) < ENOUGH
export const knownOn = (m: Mastery, size: GoSize): Known<Idea> =>
  Object.fromEntries((Object.keys(IDEAS) as Idea[]).map((i) => [i, m[`${size}/${i}`] ?? m[i]]).filter(([, n]) => n !== undefined))
/**
 * After a miss the coach asks again, but a long game with one among many found is no reason to begin anew: what is
 * known holds where more was found than missed, and else goes back a step.
 */
const afterMiss = (known: number, found: number, missed: number) => (found > missed ? Math.min(known, ENOUGH - 1) : Math.max(0, known - 1))
export const told = (l: Learnt, moves: readonly string[]) => toldIn(IDEAS, l, moves)
export const settle = (m: Mastery, size: GoSize, l: Learnt, moves: readonly string[]): Mastery => ({
  ...m,
  ...Object.fromEntries(Object.entries(settleIn(IDEAS, knownOn(m, size), l, moves, afterMiss)).map(([i, n]) => [`${size}/${i}`, n])),
})
