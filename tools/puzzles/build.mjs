// node tools/puzzles/build.mjs sample.csv
// Writes public/puzzles.tsv from the Lichess puzzle database (CC0): https://database.lichess.org/#puzzles
// The whole file is 4 million puzzles. Its rows are sorted by a random id, so the first million,
// decompressed, are a fair sample and plenty:
//   curl -s https://database.lichess.org/lichess_db_puzzle.csv.zst | zstd -dc | head -n 1000000 > sample.csv
// Only well-tried puzzles are kept, the same number in every band of 100 points, so that every level has enough.
// One line each: id, position before the opponent's first move, the moves (UCI), rating, mate in how many (0 if none).
import { readFileSync, writeFileSync } from 'node:fs'
import { Chess } from 'chess.js'

const LOW = 600
const HIGH = 2800
const PER_BAND = 200

const bands = new Map()
let read = 0
for (const line of readFileSync(process.argv[2], 'utf8').split('\n').slice(1)) {
  const [id, fen, moves, rating, deviation, popularity, plays, themes] = line.trim().split(',')
  // the sample ends in the middle of a row
  if (!themes) continue
  read++
  const r = Number(rating)
  // hard puzzles are tried less often, so they are let in with fewer plays
  const hard = r >= 2300
  if (r < LOW || r >= HIGH || Number(deviation) > (hard ? 90 : 80) || Number(popularity) < 90 || Number(plays) < (hard ? 150 : 500)) continue
  const band = Math.floor(r / 100)
  const kept = bands.get(band) ?? []
  if (kept.length >= PER_BAND) continue
  const steps = moves.split(' ')
  try {
    const c = new Chess(fen)
    for (const m of steps) c.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] })
  } catch {
    continue
  }
  const mate = themes.match(/\bmateIn(\d)\b/)?.[1] ?? '0'
  kept.push([id, fen, moves, r, mate].join('\t'))
  bands.set(band, kept)
}
const rows = [...bands.keys()].sort((a, b) => a - b).flatMap((b) => bands.get(b))
writeFileSync('public/puzzles.tsv', rows.join('\n') + '\n')
console.log(`${rows.length} puzzles from ${read} read; per band:`, [...bands].sort((a, b) => a[0] - b[0]).map(([b, k]) => `${b * 100}:${k.length}`).join(' '))
