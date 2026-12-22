/** The library's list: each game with its last position, how it ended, and what can be done with it. */
import { describe, type Entry } from '../library'

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...children: (Node | string)[]) => {
  const e = Object.assign(document.createElement(tag), props)
  e.append(...children)
  return e
}
const MEN: Record<string, string> = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' }
const SIDE = 144

/** The last position, small, from the side of whoever played it here. */
export function thumbnail(e: Pick<Entry, 'game' | 'board' | 'you'>): HTMLCanvasElement {
  const c = el('canvas', { width: SIDE, height: SIDE })
  c.setAttribute('aria-hidden', 'true')
  const g = c.getContext('2d')!
  if (e.game === 'chess') {
    const step = SIDE / 8
    const turned = e.you === 'b'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.font = `${step * 0.94}px "Segoe UI Symbol", "Apple Symbols", "DejaVu Sans", "Noto Sans Symbols2", sans-serif`
    e.board.split('/').forEach((row, y) => {
      let x = 0
      const put = (man?: string) => {
        const [cx, cy] = turned ? [7 - x, 7 - y] : [x, y]
        g.fillStyle = (x + y) % 2 ? '#8a5c3c' : '#e3c79b'
        g.fillRect(cx * step, cy * step, step, step)
        if (man) {
          const white = man < 'a'
          // the text form of the sign, not the picture some phones have for a pawn
          const sign = MEN[man.toLowerCase()] + '\uFE0E'
          g.lineWidth = white ? 2.4 : 1
          g.strokeStyle = white ? '#2a1a10' : 'rgba(240, 225, 200, 0.5)'
          g.strokeText(sign, (cx + 0.5) * step, (cy + 0.55) * step)
          g.fillStyle = white ? '#fff8ea' : '#17100b'
          g.fillText(sign, (cx + 0.5) * step, (cy + 0.55) * step)
        }
        x++
      }
      for (const ch of row) if (/\d/.test(ch)) for (let i = 0; i < Number(ch); i++) put()
      else put(ch)
    })
    return c
  }
  const n = Math.round(Math.sqrt(e.board.length))
  const step = SIDE / (n + 0.6)
  const at = (i: number) => (i + 0.8) * step
  g.fillStyle = '#e0b56c'
  g.fillRect(0, 0, SIDE, SIDE)
  g.strokeStyle = 'rgba(40, 22, 8, 0.75)'
  g.lineWidth = n > 13 ? 0.7 : 1
  g.beginPath()
  for (let i = 0; i < n; i++) {
    g.moveTo(at(i), at(0))
    g.lineTo(at(i), at(n - 1))
    g.moveTo(at(0), at(i))
    g.lineTo(at(n - 1), at(i))
  }
  g.stroke()
  for (let p = 0; p < e.board.length; p++) {
    if (e.board[p] === '0') continue
    let [x, y] = [p % n, n - 1 - Math.floor(p / n)]
    if (e.you === 'w') [x, y] = [n - 1 - x, n - 1 - y]
    g.beginPath()
    g.arc(at(x), at(y), step * 0.47, 0, Math.PI * 2)
    g.fillStyle = e.board[p] === '1' ? '#14110f' : '#f7f3ea'
    g.fill()
  }
  return c
}

export interface Actions {
  open: (e: Entry) => void
  remove: (e: Entry) => void
}
const DAY = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
/** Draws the entries given into the list, one row each. */
export function drawLibrary(list: HTMLElement, entries: readonly Entry[], { open, remove }: Actions) {
  list.replaceChildren(
    ...entries.map((e) => {
      const { title, outcome, said, detail } = describe(e)
      const row = el(
        'button',
        { type: 'button', className: 'game', onclick: () => open(e) },
        thumbnail(e),
        el(
          'span',
          { className: 'about' },
          el('strong', { textContent: title }),
          el('span', {}, el('b', { className: outcome, textContent: said }), ` ${detail}`),
          el('span', { className: 'day', textContent: `${DAY.format(e.when)}${e.review ? ' · reviewed' : ''}` }),
        ),
      )
      const bin = el('button', { type: 'button', className: 'bin', textContent: '×', title: 'Delete', onclick: () => remove(e) })
      bin.setAttribute('aria-label', `Delete the game: ${title}, ${said}, ${DAY.format(e.when)}`)
      return el('li', {}, row, bin)
    }),
  )
}
