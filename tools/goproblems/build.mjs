// node tools/goproblems/build.mjs <folder>
// Writes public/goproblems.json from Go Game Guru's Weekly Go Problems (CC BY-NC-SA 4.0), whose folder comes from
//   git clone --depth 1 https://github.com/gogameguru/go-problems   (weekly-go-problems in it)
// Every line of every problem is played through the site's own rules; a file that breaks them stops the build.
// Changed from the originals: only what the site shows is kept, addresses are taken out of the comments, and a line
// marked correct ends there. A problem in which no line is marked correct is left out.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createServer } from 'vite'

const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
const { Go } = await vite.ssrLoadModule('/src/go.ts')
const LETTERS = 'ABCDEFGHJKLMNOPQRST'

/** The tree of an SGF file: each node its properties and the nodes that may follow. */
function read(text) {
  let i = 0
  const space = () => { while (/\s/.test(text[i])) i++ }
  const sequence = () => {
    let first = null
    let last = null
    for (;;) {
      space()
      if (text[i] === ';') {
        i++
        const node = { has: {}, next: [] }
        for (;;) {
          space()
          let key = ''
          while (/[A-Za-z]/.test(text[i])) key += text[i++]
          if (!key) break
          const values = (node.has[key] = [])
          for (space(); text[i] === '['; space()) {
            let value = ''
            for (i++; text[i] !== ']'; i++) value += text[i] === '\\' ? text[++i] : text[i]
            i++
            values.push(value)
          }
        }
        if (last) last.next.push(node)
        else first = node
        last = node
      } else if (text[i] === '(') {
        i++
        last.next.push(sequence())
      } else if (text[i] === ')') {
        i++
        return first
      } else throw new Error(`not SGF at ${i}`)
    }
  }
  space()
  if (text[i++] !== '(') throw new Error('not SGF')
  return sequence()
}
const point = (v) => (v === '' || v === 'tt' ? 'pass' : LETTERS[v.charCodeAt(0) - 97] + (19 - (v.charCodeAt(1) - 97)))
const comment = (node) =>
  (node.has.C?.[0] ?? '')
    .replace(/\s*\(?(See:?\s*)?https?:\/\/[^\s)]+\)?/gi, '')
    .replace(/\s+/g, ' ')
    .replace(/ Refer to: for more details\.?/g, '')
    .trim()
    .replace(/:$/, '.')
/** letters and triangles on the board: { A: 'D4' }; triangles, which have no letter, one after the other */
const marks = (node) => {
  const out = {}
  for (const v of node.has.LB ?? []) out[v.slice(3)] = point(v.slice(0, 2))
  ;(node.has.TR ?? []).forEach((v, i) => (out['△' + i] = point(v)))
  return Object.keys(out).length ? out : undefined
}

/**
 * Lines that end on Black's move in success, though the authors' words do not begin with Correct: chosen by reading
 * every remark at the end of such a line. Where they say that Black can do better, the line is no solution.
 */
const WORKS = [
  /^White is dead/, /^White made a mistake and died/, /^White's group dies/, /^White should have made a ko/, /^White can't stop Black/, /^White's two stones are captured/,
  /^(E1|This|This move) also kills/, /^This move works too/, /^This way Black also lives/, /^Blocking here also works/, /^This is also possible\.$/, /^This is another possible way/,
  /^Black (lives|lived)( easily| without ko)? because/, /^Black captures White/, /^Black got a good result/, /this is a good result for Black/, /good enough for Black/,
  /^A and B are miai for Black( \(if|\.$)/, /^A and B were both mistakes/,
]
/** Branches that begin with the same move, written down twice, made one. */
const merge = (branches) => {
  const out = []
  for (const b of branches) {
    const twin = out.find((o) => o.m === b.m)
    if (!twin) out.push(b)
    else {
      if (b.ok) twin.ok = Math.min(b.ok, twin.ok ?? 2)
      if (b.c && (!twin.c || b.ok)) Object.assign(twin, { c: b.c, l: b.l })
      const k = twin.ok ? [] : merge([...(twin.k ?? []), ...(b.k ?? [])])
      if (k.length) twin.k = k
      else delete twin.k
    }
  }
  return out
}

const works = new Set()
const all = []
for (const level of ['easy', 'intermediate', 'hard'])
  for (const file of readdirSync(`${process.argv[2]}/${level}`).filter((f) => f.endsWith('.sgf')).sort((a, b) => parseInt(a.match(/\d+/)) - parseInt(b.match(/\d+/)))) {
    const root = read(readFileSync(`${process.argv[2]}/${level}/${file}`, 'utf8'))
    const id = file.replace(/^ggg-|\.sgf$/g, '').replace(/-0+/, '-')
    const b = (root.has.AB ?? []).map(point)
    const w = (root.has.AW ?? []).map(point)
    const settings = { size: 19, scoring: 'territory', komi: 0, setup: { b, w }, first: 'b' }
    let right = 0
    const convert = (node, moves) => {
      const colour = moves.length % 2 ? 'W' : 'B'
      if (!node.has[colour]) throw new Error(`${file}: ${colour} does not move after ${moves.join(' ')}`)
      const m = point(node.has[colour][0])
      const line = [...moves, m]
      const go = new Go(settings)
      for (const q of line) if (!go.play(q)) throw new Error(`${file}: ${line.join(' ')} is not legal`)
      const c = comment(node)
      const last = colour === 'B' && !node.next.length
      const ok = /^\W*(this is )?(also )?correct\b/i.test(c) ? 1 : last && WORKS.some((w) => w.test(c)) ? 2 : 0
      if (ok === 1) right++
      if (ok === 2) works.add(c)
      const k = ok ? [] : merge(node.next.map((n) => convert(n, line)))
      return { m, ...(c ? { c } : {}), ...(marks(node) ? { l: marks(node) } : {}), ...(ok ? { ok } : {}), ...(k.length ? { k } : {}) }
    }
    const k = merge(root.next.map((n) => convert(n, [])))
    if (!right) {
      console.log(`${id}: no line is marked correct, left out`)
      continue
    }
    const ask = comment(root).replace(/^Black to play\.?\s*/, '')
    all.push({ id, level, b, w, ...(ask ? { ask } : {}), ...(marks(root) ? { l: marks(root) } : {}), k })
  }
await vite.close()
writeFileSync('public/goproblems.json', '[\n' + all.map((p) => JSON.stringify(p)).join(',\n') + '\n]\n')
console.log(`${all.length} problems; counted as solved without the word Correct:\n${[...works].map((w) => `  ${w.slice(0, 100)}`).join('\n')}`)
