// Holds every endgame of src/endgames.ts against the seven-man tablebases that Lichess serves: a goal to win must be
// won with best play, and a goal to draw be drawn, but not by every move.  node tools/endgames/check.mjs
import { readFileSync } from 'node:fs'
const text = readFileSync(new URL('../../src/endgames.ts', import.meta.url), 'utf8')
const all = [...text.matchAll(/^ {2}of\('([^']+)', '[^']+', '(\w+)', '([^']+)'/gm)]
let wrong = 0
for (const [, id, goal, board] of all) {
  const r = await fetch(`https://tablebase.lichess.ovh/standard?fen=${`${board} - - 0 1`.replaceAll(' ', '_')}`)
  if (!r.ok) throw new Error(`${id}: ${r.status}`)
  const { category, dtz, dtm, moves } = await r.json()
  const good = moves.filter((m) => (goal === 'draw' ? m.category === 'draw' : m.category === 'loss')).length
  const ok = category === (goal === 'draw' ? 'draw' : 'win')
  if (!ok) wrong++
  console.log(ok ? 'ok   ' : 'WRONG', id.padEnd(14), category, `dtz ${dtz} dtm ${dtm}`, `${good} of ${moves.length} moves keep it`)
}
process.exit(wrong || !all.length ? 1 : 0)
