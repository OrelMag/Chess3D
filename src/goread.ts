/**
 * What a player should see of a group of stones: its liberties, and whether it can be caught in a ladder, move by move.
 * No DOM.
 */
import { ladderLine } from './engine/kata'
import { otherStone, type Go, type Stone } from './go'

export interface GroupRead {
  colour: Stone
  stones: number[]
  liberties: number[]
  /** the ladder read out, where there is something to see: its points in order, and who begins */
  line: number[]
  first: Stone
  /** what there is to say of it */
  text: string
}
const NAME: Record<Stone, string> = { b: 'Black', w: 'White' }

/** Reads the group at `p`, or null when no stone is there. Ladders are left out where they would give an answer away. */
export function readGroup(g: Go, p: number, ladders = true): GroupRead | null {
  const colour = g.at(p)
  if (!colour) return null
  const { stones } = g.chainAt(g.board, p)
  const liberties = [...new Set(stones.flatMap((s) => g.around(s).filter((q) => !g.board[q])))]
  const them = otherStone(colour)
  const many = stones.length > 1
  const who = many ? `${NAME[colour]}’s ${stones.length} stones` : `The ${NAME[colour].toLowerCase()} stone at ${g.name(p)}`
  const [it, has, takes] = many ? ['them', 'have', 'take them'] : ['it', 'has', 'take it']
  const n = liberties.length
  const out: GroupRead = { colour, stones, liberties, line: [], first: them, text: `${who} ${has} ${n} ${n === 1 ? 'liberty' : 'liberties'}${n === 1 ? `, at ${g.name(liberties[0])}: atari` : ''}.` }
  if (n > 2) return out
  if (n === 1 && g.turn === them) {
    // a ko may forbid the taking for a move
    out.text += g.legal(liberties[0]) ? ` ${NAME[them]} can ${takes} now.` : ` ${NAME[them]} may not take back at once: ko.`
    return out
  }
  if (!ladders) return out
  // with one liberty left its owner is to move, with two the other side is asked to begin
  const r = ladderLine(g.board, g.size, p)
  if (r.outcome === 'unknown') {
    out.text += ' The ladder is too long to read to its end.'
    return out
  }
  out.first = n === 1 ? colour : them
  const long = r.line.length > 2
  if (r.outcome === 'caught') {
    out.line = r.line
    out.text +=
      n === 1
        ? ` Running does not help${long ? ': the ladder catches ' + it + ', as the numbers show' : ''}.`
        : ` ${g.turn === them ? `${NAME[them]} can catch ${it}` : `If ${NAME[colour]} plays elsewhere, ${NAME[them]} catches ${it}`} in a ladder from ${g.name(r.line[0])}, as the numbers show.`
  } else if (n === 1) {
    out.line = r.line.slice(0, 1)
    out.text += ` ${NAME[colour]} can still get out, by ${g.name(r.line[0])}.`
  } else if (long) {
    out.line = r.line
    out.text += ` A ladder does not work: at ${g.name(r.line.at(-1)!)} ${many ? 'they get' : 'it gets'} out, as the numbers show.`
  } else out.text += ' No ladder catches ' + it + '.'
  return out
}
