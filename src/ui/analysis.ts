/** The report after a review: accuracy, the run of the game, how many moves of each kind, and its turning points. */
import type { Color, Move } from 'chess.js'
import { accuracy, chance, counts, isFault, LABELS, moments, NAME, type Label, type Review } from '../review'
import { goodOf } from '../reasons'

const GLYPH: Record<Label, string> = {
  brilliant: '!!',
  great: '!',
  best: '★',
  excellent: '✓',
  good: '✓',
  book: '',
  inaccuracy: '?!',
  mistake: '?',
  blunder: '??',
  miss: '✕',
}
// an open book, drawn here rather than borrowed
const BOOK = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 4.2C6.6 3.2 4.6 3 2.5 3.4v8.8c2.1-.4 4.1-.2 5.5.8 1.4-1 3.4-1.2 5.5-.8V3.4C11.4 3 9.4 3.2 8 4.2zm-.6 7.2c-1.2-.6-2.7-.8-4.1-.6V4.6c1.5-.2 2.9 0 4.1.7zm5.3-.6c-1.4-.2-2.9 0-4.1.6V5.3c1.2-.7 2.6-.9 4.1-.7z" fill="currentColor"/></svg>'

/** The small round sign of a kind of move, the same in the list, the report and on the board. */
export function icon(label: Label): HTMLElement {
  const i = Object.assign(document.createElement('i'), { className: `mark ${label}`, title: NAME[label], textContent: GLYPH[label] })
  i.setAttribute('role', 'img')
  i.setAttribute('aria-label', NAME[label])
  if (label === 'book') i.innerHTML = BOOK
  return i
}

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...children: (Node | string)[]) => {
  const e = Object.assign(document.createElement(tag), props)
  e.append(...children)
  return e
}
/** what a brilliant or great move was good for */
const goodFor = (label: Label, m: Move, last?: Move) => (isFault(label) ? null : goodOf(m, [], null, last))
const percent = (x: number) => `${Math.round(x * 100)}%`
/** "12." or "12…": the number of a half-move as a score sheet writes it */
const numbered = (m: Move, number: number, ply: number, first: Color) => {
  const n = number + Math.floor((ply - 1 + (first === 'b' ? 1 : 0)) / 2)
  return m.color === 'w' ? `${n}.` : `${n}…`
}

export interface Report {
  review: Review
  history: readonly Move[]
  first: Color
  /** the number of the first move */
  number: number
  names: Record<Color, string>
  /** go to the position after this many half-moves */
  pick: (ply: number) => void
}

export function drawReport(root: HTMLElement, r: Report) {
  const { review, history, first, names } = r
  const sides: Color[] = ['w', 'b']
  const acc = accuracy(review.scores, first)
  root.querySelector('#accuracy')!.replaceChildren(
    ...sides.map((c) => el('div', {}, el('strong', { textContent: acc[c] === null ? '—' : acc[c]!.toFixed(1) }), el('span', { textContent: names[c] === (c === 'w' ? 'White' : 'Black') ? names[c] : `${names[c]} · ${c === 'w' ? 'White' : 'Black'}` }))),
  )
  root.querySelector('#accuracy-title')!.textContent = 'Accuracy'
  drawGraph(root.querySelector('#graph')!, {
    white: review.scores.map(chance),
    // each dot carries its symbol, as every sign does, so its colour is never all it says
    dots: review.labels.map((l, i) => [l, i + 1] as const).filter(([l]) => (isFault(l) && l !== 'inaccuracy') || l === 'brilliant' || l === 'great'),
    describe: (at) => {
      const m = history[at - 1]
      const label = at ? review.labels[at - 1] : null
      return m ? [`${numbered(m, r.number, at, first)} ${m.san}`, ...(label ? [icon(label), NAME[label]] : [])] : ['Start']
    },
    pick: r.pick,
  })

  const tally = { w: counts(review.labels, first, 'w'), b: counts(review.labels, first, 'b') }
  root.querySelector('#counts thead')!.replaceChildren(el('tr', {}, el('th', { textContent: 'Moves' }), ...sides.map((c) => el('th', { textContent: names[c] }))))
  root.querySelector('#counts tbody')!.replaceChildren(
    ...LABELS.map((l) => el('tr', { className: tally.w[l] + tally.b[l] ? '' : 'none' }, el('th', {}, icon(l), NAME[l]), ...sides.map((c) => el('td', { textContent: String(tally[c][l]) })))),
  )

  const key = moments(review)
  root.querySelector('#moments')!.replaceChildren(
    ...(key.length
      ? key.map((ply) => {
          const m = history[ply - 1]
          const label = review.labels[ply - 1]
          const [before, after] = [chance(review.scores[ply - 1]), chance(review.scores[ply])]
          const what = isFault(label) ? `${names[m.color]}: ${NAME[label].toLowerCase()}` : `${names[m.color]}: ${NAME[label].toLowerCase()} move`
          const b = el('button', { type: 'button' }, el('span', { className: 'san', textContent: `${numbered(m, r.number, ply, first)} ${m.san}` }), icon(label), el('span', { textContent: `${what}. ${review.faults.find((f) => f.ply === ply)?.why?.told ?? goodFor(label, m, history[ply - 2]) ?? ''} White ${percent(before)} → ${percent(after)}`.replace(/ {2,}/, ' ') }))
          b.onclick = () => r.pick(ply)
          return el('li', {}, b)
        })
      : [el('li', { className: 'quiet', textContent: 'No turning points: neither side gave much away.' })]),
  )
}

/** What the graph of a game shows: White's chances in each position, the start first, and the moves worth a dot. */
export interface Graph {
  white: number[]
  /** the sign of a move, and how many moves are on the board once it is made */
  dots: (readonly [Label, number])[]
  /** what to say of the position after this many moves */
  describe: (at: number) => (Node | string)[]
  /** go to the position after this many moves */
  pick: (at: number) => void
}

/** White's winning chances move by move: ivory for White's share of the height, the dark for Black's. */
export function drawGraph(figure: HTMLElement, r: Graph) {
  const W = 360
  const H = 120
  const n = r.white.length - 1
  const x = (i: number) => (n ? (i / n) * W : 0)
  const y = (i: number) => (1 - r.white[i]) * H
  const line = r.white.map((_, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(i).toFixed(1)}`).join('')
  const dots = r.dots
    .map(([l, i]) => {
      const [cx, cy] = [x(i).toFixed(1), Math.max(8, Math.min(H - 8, y(i))).toFixed(1)]
      return `<g class="dot ${l}"><circle cx="${cx}" cy="${cy}" r="7.5"/><text x="${cx}" y="${cy}" dy="0.35em">${GLYPH[l]}</text></g>`
    })
    .join('')
  figure.querySelector('svg')!.innerHTML =
    `<rect width="${W}" height="${H}" class="black"/>` +
    `<path d="${line}L${W},${H}L0,${H}Z" class="white"/>` +
    `<line x1="0" x2="${W}" y1="${H / 2}" y2="${H / 2}" class="even"/>` +
    `<path d="${line}" class="run"/>` +
    `<line class="cross" y1="0" y2="${H}" visibility="hidden"/>` +
    dots
  figure.querySelector('svg')!.setAttribute('viewBox', `0 0 ${W} ${H}`)
  const svg = figure.querySelector('svg')!
  const cross = svg.querySelector<SVGLineElement>('.cross')!
  const tip = figure.querySelector<HTMLElement>('.tip')!
  let at = n
  const show = (i: number) => {
    at = Math.max(0, Math.min(n, i))
    cross.setAttribute('x1', String(x(at)))
    cross.setAttribute('x2', String(x(at)))
    cross.setAttribute('visibility', 'visible')
    tip.replaceChildren(el('strong', { textContent: `White ${percent(r.white[at])}` }), el('span', {}, ...r.describe(at)))
    tip.hidden = false
    // kept inside the chart, so it never covers what is above it
    tip.style.left = `${Math.max(18, Math.min(82, (x(at) / W) * 100))}%`
  }
  const hide = () => {
    cross.setAttribute('visibility', 'hidden')
    tip.hidden = true
  }
  const nearest = (e: PointerEvent) => {
    const b = svg.getBoundingClientRect()
    return Math.round(((e.clientX - b.left) / b.width) * n)
  }
  svg.onpointermove = (e) => show(nearest(e))
  svg.onpointerleave = hide
  svg.onclick = (e) => r.pick(nearest(e))
  figure.onkeydown = (e) => {
    const to = { ArrowLeft: at - 1, ArrowRight: at + 1, Home: 0, End: n }[e.key]
    if (to !== undefined) {
      e.preventDefault()
      show(to)
    } else if (e.key === 'Enter') r.pick(at)
  }
  figure.onfocus = () => show(at)
  figure.onblur = hide
  svg.setAttribute('aria-label', `White's winning chances through the game, from ${percent(r.white[0])} to ${percent(r.white[n])}`)
}
