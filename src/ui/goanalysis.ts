/** The report after a review of a game of go: points lost a move, the run of the game, the kinds of move, its turning points. */
import type { Stone } from '../go'
import { GO_LABELS, goCounts, goMoments, isGoFault, pointsLost, type GoReview } from '../goreview'
import { NAME } from '../review'
import { drawGraph, icon } from './analysis'

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...children: (Node | string)[]) => {
  const e = Object.assign(document.createElement(tag), props)
  e.append(...children)
  return e
}
const COLOUR: Record<Stone, string> = { b: 'Black', w: 'White' }
/** a move as a record writes it: "34. Black D4" */
export const goMoveName = (review: GoReview, i: number) => {
  const m = review.moves[i]
  return `${i + 1}. ${COLOUR[m.colour]} ${m.move === 'pass' ? 'passes' : m.move}`
}

export interface GoReport {
  review: GoReview
  names: Record<Stone, string>
  /** go to the position after this many moves */
  pick: (at: number) => void
}

export function drawGoReport(root: HTMLElement, r: GoReport) {
  const { review, names } = r
  const sides: Stone[] = ['b', 'w']
  const label = (c: Stone) => (names[c] === COLOUR[c] ? names[c] : `${names[c]} · ${COLOUR[c]}`)
  root.querySelector('#accuracy-title')!.textContent = 'Points lost a move'
  root.querySelector('#accuracy')!.replaceChildren(
    ...sides.map((c) => {
      const lost = pointsLost(review, c)
      return el('div', {}, el('strong', { textContent: lost === null ? '—' : lost.toFixed(1) }), el('span', { textContent: label(c) }))
    }),
  )
  drawGraph(root.querySelector('#graph')!, {
    white: review.white,
    dots: review.moves.map((m, i) => [m.label, i + 1] as const).filter(([l]) => l === 'mistake' || l === 'blunder'),
    describe: (at) => (at ? [goMoveName(review, at - 1), icon(review.moves[at - 1].label), NAME[review.moves[at - 1].label]] : ['Start']),
    pick: r.pick,
  })

  const tally = { b: goCounts(review, 'b'), w: goCounts(review, 'w') }
  root.querySelector('#counts thead')!.replaceChildren(el('tr', {}, el('th', { textContent: 'Moves' }), ...sides.map((c) => el('th', { textContent: names[c] }))))
  root.querySelector('#counts tbody')!.replaceChildren(
    ...GO_LABELS.map((l) => el('tr', { className: tally.b[l] + tally.w[l] ? '' : 'none' }, el('th', {}, icon(l), NAME[l]), ...sides.map((c) => el('td', { textContent: String(tally[c][l]) })))),
  )

  const key = goMoments(review)
  root.querySelector('#moments')!.replaceChildren(
    ...(key.length
      ? key.map((i) => {
          const m = review.moves[i]
          const what = isGoFault(m.label) ? NAME[m.label].toLowerCase() : `${NAME[m.label].toLowerCase()} move`
          const b = el(
            'button',
            { type: 'button' },
            el('span', { className: 'san', textContent: goMoveName(review, i) }),
            icon(m.label),
            el('span', { textContent: `${names[m.colour]}: ${what}. ${m.why}` }),
          )
          b.onclick = () => r.pick(i + 1)
          return el('li', {}, b)
        })
      : [el('li', { className: 'quiet', textContent: 'No turning points: neither side gave much away.' })]),
  )
}
