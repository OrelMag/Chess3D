/** The rules aide at go: what the rules say about the position on the board now. No DOM. */
import type { Go, Stone } from './go'
import type { Fact } from './rules'

const NAME: Record<Stone, string> = { b: 'Black', w: 'White' }
const some = (names: string[], most = 4) => (names.length > most ? `${names.slice(0, most).join(', ')} and ${names.length - most} more` : names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0])
const counted = (n: number, what: string) => `${n} ${what}${n === 1 ? '' : 's'}`

/** Empty regions that both sides touch, the largest first: what is not yet anybody's. */
export function openRegions(g: Go): number[][] {
  const { board } = g
  const done = new Uint8Array(board.length)
  const out: number[][] = []
  for (let p = 0; p < board.length; p++) {
    if (board[p] || done[p]) continue
    const region = [p]
    done[p] = 1
    let touches = 0
    for (let i = 0; i < region.length; i++)
      for (const q of g.around(region[i])) {
        if (board[q]) touches |= board[q]
        else if (!done[q]) {
          done[q] = 1
          region.push(q)
        }
      }
    // an empty board, or one with a single colour, is open too
    if (touches === 3 || region.length > board.length / 2) out.push(region)
  }
  return out.sort((a, b) => b.length - a.length)
}
/** Whether it is time to pass, by what is still open; null when every border is closed. */
export function stillOpen(g: Go): string | null {
  const open = openRegions(g)
  if (!open.length) return null
  const all = open.reduce((n, r) => n + r.length, 0)
  if (all > g.board.length / 5) return `Some ${all} points belong to nobody yet, so it is early to end the game.`
  const names = open.flat().map((p) => g.name(p))
  return `${counted(all, 'point')} between the sides ${all === 1 ? 'is' : 'are'} still open: ${some(names)}. ${open[0].length > 2 ? 'Close the borders first.' : g.settings.scoring === 'area' ? 'Each is worth a point to whoever fills it.' : 'They count for nobody, but see that no border has a hole.'}`
}

/** What applies to the position now, what matters most first. */
export function goFacts(g: Go): Fact[] {
  const facts: Fact[] = []
  const me = g.turn
  const chains = (who: number) => {
    const done = new Set<number>()
    return [...g.inAtari()].flatMap((p) => {
      if (g.board[p] !== who || done.has(p)) return []
      const { stones } = g.chainAt(g.board, p)
      for (const s of stones) done.add(s)
      return [stones.length > 1 ? `the ${stones.length} at ${g.name(p)}` : g.name(p)]
    })
  }
  if (g.result) return [{ title: 'The game is over', text: g.result.winner ? `${NAME[g.result.winner]} has won.` : 'Both sides have the same number of points: a draw.' }]
  if (g.settings.capture) {
    const left = (c: Stone) => Math.max(0, g.settings.capture! - g.taken[c])
    facts.push({ title: 'Capture go', text: g.settings.capture === 1 ? 'Whoever takes a stone first has won. Nobody passes, and nothing is counted.' : `Whoever takes ${g.settings.capture} stones first has won. Black needs ${left('b')} more, White ${left('w')}.` })
  }
  if (g.counting) facts.push({ title: 'Counting', text: 'Both sides have passed. Tap the groups that could not have been saved, so that they come off the board, then press Done.', urgent: true })
  else {
    for (const [who, own] of [[me, true], [me === 'b' ? 'w' : 'b', false]] as const) {
      const at = chains(who === 'b' ? 1 : 2)
      if (at.length) facts.push({ title: 'Atari', text: `${NAME[who]} has stones with a single liberty: ${some(at)}. ${own ? `It is ${NAME[me]}’s move: save them or give them up.` : `${NAME[me]} can take them now.`}`, urgent: true })
    }
    const closed = g.closed
    if (closed.length) facts.push({ title: 'Ko', text: `${NAME[me]} may not play at ${some(closed.map((p) => g.name(p)))} now, as it would bring an earlier position back. After a move elsewhere${g.settings.scoring === 'area' ? ' and an answer to it' : ''} it is allowed again.`, urgent: true })
    const barred = [...g.board.keys()].filter((p) => g.why(p) === 'suicide')
    if (barred.length) facts.push({ title: 'No liberties', text: `${NAME[me]} may not play at ${some(barred.map((p) => g.name(p)))}: a stone there would have no liberty and take nothing.` })
    if (!g.settings.capture && g.moves.length) {
      const passed = g.moves.at(-1) === 'pass'
      const open = stillOpen(g)
      if (passed) facts.push({ title: 'A pass', text: `${NAME[me === 'b' ? 'w' : 'b']} has passed. If ${NAME[me]} passes too, the stones are counted.`, urgent: true })
      if (open) facts.push({ title: 'Borders', text: open })
      else {
        const s = g.score()
        facts.push({ title: 'Borders', text: `All closed. If every stone lives, Black has ${s.b.total} and White ${s.w.total}, komi counted.` })
      }
    }
  }
  if (!g.settings.capture) facts.push({ title: 'This game', text: `${g.settings.scoring === 'area' ? 'Area counting: your stones on the board and the points they surround' : 'Territory counting: the points you surround and the stones you have taken'}. White receives ${g.settings.komi} for moving second.` })
  return facts
}
