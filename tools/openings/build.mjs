// node --experimental-strip-types tools/openings/build.mjs a.tsv b.tsv c.tsv d.tsv e.tsv
// Writes public/openings.tsv from the lists in https://github.com/lichess-org/chess-openings (CC0):
// one line for each name, followed by the positions that have it.
import { readFileSync, writeFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import { positionKey } from '../../src/openings.ts'

const names = new Map()
const seen = new Set()
for (const file of process.argv.slice(2))
  for (const line of readFileSync(file, 'utf8').trim().split('\n').slice(1)) {
    const [, name, pgn] = line.trim().split('\t')
    const c = new Chess()
    c.loadPgn(pgn)
    const key = positionKey(c.fen())
    if (seen.has(key)) continue
    seen.add(key)
    names.set(name, [...(names.get(name) ?? []), key])
  }
writeFileSync('public/openings.tsv', [...names].map(([name, keys]) => [name, ...keys].join('\t')).join('\n') + '\n')
console.log(`${names.size} names for ${seen.size} positions`)
