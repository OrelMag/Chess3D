// node --experimental-transform-types tools/teacher/chess.mjs sample.csv
// Writes src/chessdrills.ts, the chess teacher's exercises, from the Lichess puzzle database (CC0): https://database.lichess.org/#puzzles
// `sample.csv` holds rows of that file, the first million or two being plenty (see tools/puzzles/build.mjs). A theme there may speak of
// any move of a line: here the solver's first move has to show it on the board, wherever that can be seen.
import { readFileSync, writeFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import { forkOf, goodOf, mateLooming } from '../../src/reasons.ts'
import { inDanger, PRICE, winsOn } from '../../src/rules.ts'

const N = 18
const played = (c, uci) => c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
const foe = (c) => (c === 'w' ? 'b' : 'w')
const WAYS = { r: [[1, 0], [-1, 0], [0, 1], [0, -1]], b: [[1, 1], [1, -1], [-1, 1], [-1, -1]] }
WAYS.q = [...WAYS.r, ...WAYS.b]
/** the men along each line of a rook, bishop or queen, the nearest first */
const linesFrom = (c, s) => {
  const man = c.get(s)
  return (WAYS[man?.type] ?? []).map(([x, y]) => {
    const out = []
    for (let i = 1; i < 8; i++) {
      const [f, r] = [s.charCodeAt(0) - 97 + x * i, Number(s[1]) + y * i]
      if (f < 0 || f > 7 || r < 1 || r > 8) break
      const at = String.fromCharCode(97 + f) + r
      if (c.get(at)) out.push({ at, ...c.get(at) })
    }
    return out
  })
}
/** men of `them` that stand before their king on a line of a man of ours */
const pinned = (c, them) =>
  c.board().flat().filter((p) => p && p.color !== them).flatMap((p) => linesFrom(c, p.square).flatMap(([a, b]) => (a?.color === them && a.type !== 'k' && b?.color === them && b.type === 'k' ? [a.at] : [])))
const quiet = (m) => !m.captured && !m.promotion && !/[+#]/.test(m.san)
/** whether the man just moved is given: it is taken at once, for less than it is worth */
const gives = (m, reply) => reply?.to === m.to && PRICE[m.piece] > (m.captured ? PRICE[m.captured] : 0)

/** For each kind: the rating from and to, the theme at Lichess, the most moves the solver makes, what the board has to show, and what is to be said of it (`goodOf`). `l` is the solver's line, `last` the move before it. */
const white = (l) => l[0].color === 'w'
const takes = (l, last) => !/#/.test(l[0].san) && l[0].captured && l[0].to !== last.to && winsOn(new Chess(l[0].before), l[0].to) >= 3 && !new Chess(l[0].after).isAttacked(l[0].to, foe(l[0].color))
const KINDS = {
  line: [399, 1200, 'hangingPiece', 2, (l, last) => white(l) && takes(l, last) && 'rb'.includes(l[0].piece)],
  leap: [399, 1200, 'hangingPiece', 2, (l, last) => white(l) && takes(l, last) && 'qnk'.includes(l[0].piece)],
  take: [500, 1150, 'hangingPiece', 3, (l, last) => white(l) && takes(l, last)],
  mate1: [399, 850, 'mateIn1', 1, (l) => white(l)],
  crown: [399, 1100, 'promotion', 2, (l) => white(l) && l[0].promotion],
  fork: [650, 1300, 'fork', 3, (l) => forkOf(l[0]).length > 1],
  pin: [650, 1400, 'pin', 3, (l) => l.length > 1 && pinned(new Chess(l[0].after), foe(l[0].color)).length > 0],
  skewer: [650, 1400, 'skewer', 3, (l) => linesFrom(new Chess(l[0].after), l[0].to).some(([a, b]) => a?.color === foe(l[0].color) && b?.color === a.color && l[2]?.captured && l[2].to === b.at && (a.type === 'k' || PRICE[a.type] > PRICE[b.type]))],
  open: [700, 1400, 'discoveredAttack', 3, (l) => {
    // a man of ours looks through the square just left at one of theirs
    const [was, is] = [new Chess(l[0].before), new Chess(l[0].after)]
    const at = (c) => c.board().flat().filter((p) => p && p.color === l[0].color && p.square !== l[0].to && p.square !== l[0].from).flatMap((p) => linesFrom(c, p.square).map(([a]) => (a?.color === foe(l[0].color) && (a.type === 'k' || PRICE[a.type] >= 3) ? p.square + a.at : ''))).filter(Boolean)
    return at(is).some((x) => !at(was).includes(x))
  }],
  guard: [800, 1500, 'capturingDefender', 3, (l) => l[2]?.captured && l[2].to !== l[0].to && new Chess(l[0].before).attackers(l[2].to, foe(l[0].color)).includes(l[0].to)],
  back: [600, 1300, 'backRankMate', 3, (l) => l.length > 1],
  mate2: [600, 1200, 'mateIn2', 2, () => true],
  hold: [700, 1450, 'defensiveMove', 3, (l) => {
    // a mate looms, or a man worth it can be taken, and the move sees to it
    if (l[0].captured) return false
    if (mateLooming(l[0].before)) return !new Chess(l[0].after).inCheck()
    const mine = (fen) => { const c = new Chess(fen); return inDanger(c).filter((s) => c.get(s).color === l[0].color && PRICE[c.get(s).type] >= 3).length }
    return mine(l[0].before) > 0 && !mine(l[0].after) && /defends|shields|out of danger/.test(goodOf(l[0], l) ?? '')
  }],
  trap: [800, 1500, 'trappedPiece', 3, (l) => l.length > 1 && !l[0].captured],
  race: [700, 1400, 'pawnEndgame', 5, (l) => l.some((m) => m.promotion && m.color === l[0].color), /queen|passed/],
  lure: [1300, 1900, 'deflection', 4, (l) => l.length > 2 && !/#/.test(l[0].san)],
  between: [1200, 1900, 'intermezzo', 4, (l, last) => last.captured && l[0].to !== last.to],
  give: [1300, 1900, 'sacrifice', 4, (l) => gives(l[0], l[1])],
  storm: [1300, 1900, 'kingsideAttack', 4, (l) => l.length > 2],
  quiet: [1300, 2000, 'quietMove', 4, (l) => quiet(l[0]) && l.length > 2, /wins|forces|makes|attacks|threatens/],
  mate3: [1300, 1900, 'mateIn3', 3, () => true],
  smother: [900, 1700, 'smotheredMate', 4, (l) => l.length > 2],
  rooks: [1300, 1900, 'rookEndgame', 4, (l) => l.length > 2],
  pawns: [1400, 2000, 'pawnEndgame', 5, (l) => l.length > 2],
}
const had = new Set(readFileSync('public/puzzles.tsv', 'utf8').split('\n').map((l) => l.split('\t')[0]))
const rows = readFileSync(process.argv[2], 'utf8').trim().split('\n').map((l) => l.split(','))
// the best liked first, and of these the most tried
rows.sort((a, b) => b[5] - a[5] || b[6] - a[6])
const out = []
for (const [kind, [low, high, theme, most, shows, says = /./]] of Object.entries(KINDS)) {
  const [found, tests] = [[], { met: 0, shown: 0, told: 0 }]
  // as many from each step of the rating, so that a second session is harder than the first
  const steps = 6
  const full = Array(steps).fill(0)
  for (const [id, fen, moves, rating, , , , themes] of rows) {
    const r = Number(rating)
    const uci = moves.split(' ')
    const step = Math.floor(((r - low) / (high - low)) * steps)
    if (r < low || r >= high || full[step] >= N / steps || had.has(id) || uci.length > most * 2 || !themes.split(' ').includes(theme)) continue
    tests.met++
    const c = new Chess(fen)
    const line = uci.map((m) => played(c, m))
    const own = line.slice(1)
    if (!shows(own, line[0])) continue
    tests.shown++
    // the teacher says afterwards what the move was good for
    const mates = c.isCheckmate()
    const good = goodOf(own[0], own, mates ? 100000 - own.length : null, line[0]) ?? (kind === 'hold' ? 'It stops the mate.' : null)
    if (!good || !says.test(good) || /takes back/.test(good)) continue
    tests.told++
    full[step]++
    had.add(id)
    found.push([r, `${id}|${fen.split(' ').slice(0, 4).join(' ')}|${moves}`])
  }
  found.sort((a, b) => a[0] - b[0])
  out.push([kind, found.map((f) => f[1])])
  console.log(kind, found.length, `rated ${found[0]?.[0]} to ${found.at(-1)?.[0]};`, JSON.stringify(tests))
}
writeFileSync(
  'src/chessdrills.ts',
  `/** The chess teacher's exercises, by kind, the easier ones first: puzzles of the Lichess collection (CC0). Written by \`tools/teacher/chess.mjs\`. Each is an id, the position before the opponent's move, and the line. */
export const CHESS_DRILLS = {
${out.map(([k, l]) => `  ${k}: [\n${l.map((x) => `    '${x}',`).join('\n')}\n  ],`).join('\n')}
} satisfies Record<string, string[]>
`,
)
