/**
 * What a player learns in a guided game of go: which ideas each position the coach was sure of turned on, whether the
 * player saw them, the lesson that fits those missed, and when the coach may stop asking about one. No DOM.
 */
import type { GoBookName } from './course'
import { settleIn, toldIn, type Learnt as Kept, type Mastery as Known } from './ideas'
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
export type Mastery = Known<Idea>
export const told = (l: Learnt, moves: readonly string[]) => toldIn(IDEAS, l, moves)
export const settle = (m: Mastery, l: Learnt, moves: readonly string[]) => settleIn(IDEAS, m, l, moves)
