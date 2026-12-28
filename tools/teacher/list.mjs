// node tools/teacher/list.mjs
// Last step: writes what the network confirmed to `src/teacherlist.ts`, few enough of each kind to be good ones, the
// board with the fewest stones first.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { rolldown } from 'rolldown'
await (await rolldown({ input: './tools/teacher/mine.ts', logLevel: 'silent' })).write({ file: '.shots/teacher/miner.mjs', format: 'esm' })
const { played } = await import(new URL('../../.shots/teacher/miner.mjs', import.meta.url))
const parts = readdirSync('.shots/teacher').filter((f) => /^checked-/.test(f)).map((f) => JSON.parse(readFileSync(`.shots/teacher/${f}`, 'utf8')))
const MOST = 16
const kinds = ['take', 'inside', 'save', 'side', 'double', 'ladder', 'net', 'snapback', 'race']
const sure = parts.flatMap((p) => p.checked).filter((f) => f.after > 0.6 && f.without < -0.3 && f.p >= 0.08)
const lines = kinds.map((k) => {
  const of = {}
  // from one game few, or they would look alike
  const all = sure.filter((f) => f.kind === k && (of[f.game] = (of[f.game] ?? 0) + 1) <= 2)
  const some = all.sort((a, b) => a.b.length + a.w.length - b.b.length - b.w.length).slice(0, MOST)
  return `  ${k}: [\n${some.map((f) => { const { then, rest } = played(f); return `    '${[f.b, f.w, f.target, f.ok, then, rest].map((x) => x.join(' ')).join('|')}',\n` }).join('')}  ],\n`
})
const lives = parts.flatMap((p) => p.lives).sort((a, b) => Number(a.id.split('-')[1]) - Number(b.id.split('-')[1]))
const theme = (x) => (x.killed >= 4 && x.saved < 3 ? 'kill' : x.saved >= 4 && x.killed < 3 ? 'live' : x.saved >= 3 && x.killed >= 3 ? 'race' : null)
const problems = ['kill', 'live', 'race'].map((t) => `  ${t}: '${lives.filter((x) => theme(x) === t).map((x) => x.id).sort((a, b) => 'eih'.indexOf(a[0]) - 'eih'.indexOf(b[0])).join(' ')}',\n`)
writeFileSync('src/teacherlist.ts', `/**
 * The exercises of the go teacher, made by \`tools/teacher\` from games the go network played with itself: Black is to move
 * on 9×9. Proved by \`spot.ts\`, confirmed by the network. Black's stones | White's | those it is about | the moves that do
 * it | White's answers with Black's next moves, / between those as good | how it goes on.
 */
import type { Kind } from './spot'
export const DRILLS: Record<Kind, string[]> = {
${lines.join('')}}
/** The problems of the collection in which the first move decides whether White's stones die, Black's live, or both. */
export const LIFE = {
${problems.join('')}}
`)
console.log(lines.map((l, i) => `${kinds[i]} ${l.split('\n').length - 3}`).join(', '))
