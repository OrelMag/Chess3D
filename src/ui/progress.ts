/** The player's rating at chess, or rank at go, in the library: the number, what is behind it, and how it went from game to game. */
import { shortRank, type Played, type Progress } from '../progress'

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, textContent: string) => Object.assign(document.createElement(tag), { textContent })
const DAY = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
const said = (g: Played) => `${g.score === 1 ? 'Won' : g.score ? 'Drew' : 'Lost'} against ${g.whom ?? g.against}, ${DAY.format(g.when)}`
const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

/** Fills in the section, or hides it while there is nothing to say. */
export function drawProgress(root: HTMLElement, p: Progress | null, game: 'chess' | 'go' = 'chess') {
  const go = game === 'go'
  const name = (r: number) => (go ? shortRank(r) : String(r))
  root.hidden = !p
  if (!p) return
  root.querySelector('output')!.textContent = name(p.rating)
  const accuracy = !p.accuracy
    ? ''
    : go
    ? ` Lately ${p.accuracy.now.toFixed(1)} points lost a move${p.accuracy.before === null ? '' : `, ${p.accuracy.before.toFixed(1)} before that`}.`
    : ` Accuracy lately ${Math.round(p.accuracy.now)}%${p.accuracy.before === null ? '' : `, ${Math.round(p.accuracy.before)}% before that`}.`
  root.querySelector('.level p')!.textContent = `Give or take ${go ? count(Math.max(1, Math.round(p.spread)), 'rank') : p.spread}. ${count(p.won, 'win')}, ${go && !p.drawn ? '' : `${count(p.drawn, 'draw')}, `} ${count(p.lost, 'loss', 'losses')}.${accuracy}`
  const figure = root.querySelector<HTMLElement>('figure')!
  // a line needs two points
  figure.hidden = p.run.length < 2
  if (figure.hidden) return

  const svg = figure.querySelector('svg')!
  const tip = figure.querySelector<HTMLElement>('.tip')!
  const [W, H, LEFT, RIGHT, TOP, FOOT] = [figure.clientWidth || 480, 110, 38, 8, 8, 20]
  const all = p.run.map((r) => r.rating)
  // round numbers around the whole run, never so close that a few points look like a leap
  const [most, least] = [Math.max(...all), Math.min(...all)]
  const step = go ? (most - least > 7 ? 4 : 2) : most - least > 350 ? 200 : 100
  const low = Math.floor((least - step / 5) / step) * step
  const high = Math.max(low + 2 * step, Math.ceil((most + step / 5) / step) * step)
  const n = p.run.length - 1
  const x = (i: number) => LEFT + (i / n) * (W - LEFT - RIGHT)
  const y = (r: number) => TOP + (1 - (r - low) / (high - low)) * (H - TOP - FOOT)
  let rules = ''
  for (let r = low; r <= high; r += step) rules += `<line x1="${LEFT}" x2="${W - RIGHT}" y1="${y(r)}" y2="${y(r)}" class="rule"/><text x="${LEFT - 8}" y="${y(r)}" dy="0.35em" text-anchor="end">${name(r)}</text>`
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`)
  svg.innerHTML =
    `${rules}<text x="${LEFT}" y="${H - 3}">Game ${p.run[0].after}</text><text x="${W - RIGHT}" y="${H - 3}" text-anchor="end">Game ${p.run[n].after}</text>` +
    `<path class="run" d="${p.run.map((r, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(r.rating).toFixed(1)}`).join('')}"/><circle r="5"/>`
  svg.setAttribute('aria-label', `Your ${go ? 'rank' : 'rating'} from game ${p.run[0].after} to game ${p.run[n].after}: from ${name(all[0])} to ${name(all[n])}`)
  const dot = svg.querySelector('circle')!
  let at = n
  const point = (i: number) => {
    at = Math.max(0, Math.min(n, i))
    dot.setAttribute('cx', String(x(at)))
    dot.setAttribute('cy', String(y(all[at])))
  }
  const show = (i: number) => {
    point(i)
    tip.replaceChildren(el('strong', `${name(all[at])} after game ${p.run[at].after}`), el('span', said(p.run[at].game)))
    tip.hidden = false
    tip.style.left = `${Math.max(30, Math.min(70, (x(at) / W) * 100))}%`
    // clear of the point it speaks of
    tip.style.top = y(all[at]) < H / 2 ? '55px' : '0'
  }
  const hide = () => {
    tip.hidden = true
    point(n)
  }
  point(n)
  tip.hidden = true
  svg.onpointermove = svg.onpointerdown = (e) => {
    const b = svg.getBoundingClientRect()
    const across = ((e.clientX - b.left) / b.width) * W
    show(Math.round(((across - LEFT) / (W - LEFT - RIGHT)) * n))
  }
  svg.onpointerleave = hide
  figure.onfocus = () => show(at)
  figure.onblur = hide
  figure.onkeydown = (e) => {
    const to = { ArrowLeft: at - 1, ArrowRight: at + 1, Home: 0, End: n }[e.key]
    if (to === undefined) return
    e.preventDefault()
    show(to)
  }
}
