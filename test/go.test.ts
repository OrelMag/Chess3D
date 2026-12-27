import { describe, expect, it } from 'vitest'
import { Go, handicapKomi, handicapPoints, KOMI, readSgf, starPoints, type GoSize, type SavedGo, type Scoring } from '../src/go'

const game = (size: GoSize = 9, scoring: Scoring = 'area') => new Go({ size, scoring, komi: KOMI[scoring] })
/** Plays a list of moves, failing on the first that is not legal. */
const playAll = (go: Go, moves: string) => {
  for (const m of moves.split(/\s+/).filter(Boolean)) expect(go.play(m), m).toBe(true)
  return go
}

describe('go rules', () => {
  it('takes a stone with no liberties', () => {
    const go = playAll(game(), 'E5 D5 A1 F5 A2 E4 A3 E6')
    expect(go.at(go.parse('E5')!)).toBeNull()
    expect(go.taken.w).toBe(1)
    expect(go.captured).toEqual([go.parse('E5')])
  })

  it('forbids suicide, but allows a move that takes and so has liberties', () => {
    // White surrounds A1; Black may not play there
    const go = playAll(game(), 'E5 A2 E6 B1')
    expect(go.why(go.parse('A1')!)).toBe('suicide')
    // Black A1 has no liberty of its own, but it takes White A2 and B1, so it is legal
    const t = playAll(game(), 'A3 A2 B2 B1 C1 pass A1')
    expect(t.at(t.parse('A2')!)).toBeNull()
    expect(t.at(t.parse('B1')!)).toBeNull()
    expect(t.taken.b).toBe(2)
  })

  it('lets a move into the only liberty of a surrounded chain take it', () => {
    // Black C3 is surrounded by white on three sides; White fills its last liberty
    const go = playAll(game(), 'C3 C2 A9 B3 A8 D3 A7')
    // Black C3 has one liberty at C4; White playing C4 takes it
    expect(go.play('C4')).toBe(true)
    expect(go.at(go.parse('C3')!)).toBeNull()
  })

  it('forbids retaking a ko at once, under both rules', () => {
    for (const scoring of ['area', 'territory'] as Scoring[]) {
      // the classic ko shape around D5/E5
      const go = playAll(game(9, scoring), 'D5 E5 C4 F4 D3 E3 E4 D4')
      // White D4 has taken Black E4
      expect(go.at(go.parse('E4')!)).toBeNull()
      expect(go.why(go.parse('E4')!)).toBe('ko')
      // after a move elsewhere and an answer, Black may retake
      playAll(go, 'J9 J1')
      expect(go.legal(go.parse('E4')!)).toBe(true)
    }
  })

  it('finds the stones in atari, and the points a ko closes', () => {
    for (const scoring of ['area', 'territory'] as Scoring[]) {
      const go = playAll(game(9, scoring), 'D5 E5 C4 F4 D3 E3 E4 D4')
      const names = (ps: Iterable<number>) => [...ps].map((p) => go.name(p)).sort()
      // White's stone that took can be taken again, but not at once
      expect(names(go.inAtari())).toEqual(['D4'])
      expect(names(go.closed)).toEqual(['E4'])
      playAll(go, 'J9 J1')
      expect(names(go.closed)).toEqual([])
      expect(names(go.inAtari())).toEqual(['D4'])
    }
    const pair = playAll(game(), 'A1 A2 B1 B2')
    expect(pair.inAtari().size).toBe(2)
  })

  it('allows a snapback: taking one stone that is then retaken as a larger group', () => {
    // Black throws in at C1, White takes it at D1, and Black takes three back at C1
    const go = playAll(game(), 'B2 B1 C3 C2 D3 D2 E2 pass E1 pass C1 D1')
    expect(go.at(go.parse('C1')!)).toBeNull()
    expect(go.play('C1')).toBe(true)
    expect(go.taken).toEqual({ b: 3, w: 1 })
    expect(go.at(go.parse('D2')!)).toBeNull()
  })

  it('takes back moves and the captures with them', () => {
    const go = playAll(game(), 'E5 D5 A1 F5 A2 E4 A3 E6')
    expect(go.undo()).toBe(true)
    expect(go.at(go.parse('E5')!)).toBe('b')
    expect(go.taken.w).toBe(0)
    expect(go.turn).toBe('w')
  })

  it('begins counting after two passes and goes back to play when asked', () => {
    const go = playAll(game(), 'E5 pass')
    expect(go.counting).toBe(false)
    go.play('pass')
    expect(go.counting).toBe(true)
    expect(go.play('A1')).toBe(false)
    go.resume()
    expect(go.counting).toBe(false)
    expect(go.moves).toEqual(['E5', 'pass'])
    expect(go.turn).toBe('b')
  })

  it('has five star points on 9 and 13, nine on 19', () => {
    expect(starPoints(9)).toHaveLength(5)
    expect(starPoints(13)).toHaveLength(5)
    expect(starPoints(19)).toHaveLength(9)
    expect(starPoints(19)).toContainEqual([3, 3])
    expect(starPoints(9)).toContainEqual([2, 6])
  })
})

/** A wall down the middle: Black owns columns A-D, White F-J, column E Black's wall. */
function wall(scoring: Scoring) {
  const go = game(9, scoring)
  for (let y = 1; y <= 9; y++) playAll(go, `E${y} F${y}`)
  return go
}

describe('go counting', () => {
  it('counts area: stones and surrounded points, komi to White', () => {
    const go = playAll(wall('area'), 'pass pass')
    const s = go.score()
    expect(s.b.territory).toBe(36)
    expect(s.b.stones).toBe(9)
    expect(s.w.territory).toBe(27)
    expect(s.w.stones).toBe(9)
    expect(s.b.total).toBe(45)
    expect(s.w.total).toBe(36 + 7.5)
    expect(go.agree()).toEqual({ winner: 'b', reason: 'points', margin: 1.5 })
  })

  it('counts territory: surrounded points and stones taken', () => {
    const go = playAll(wall('territory'), 'pass pass')
    const s = go.score()
    expect(s.b.total).toBe(36)
    expect(s.w.total).toBe(27 + 6.5)
  })

  it('takes stones marked dead off the board as prisoners, and gives their points to the other side', () => {
    // a white stone left inside Black's side
    const t = playAll(wall('territory'), 'pass B5 pass pass')
    expect(t.counting).toBe(true)
    t.toggleDead(t.parse('B5')!)
    const s = t.score()
    expect(s.b.territory).toBe(36)
    expect(s.b.prisoners).toBe(1)
    expect(s.b.total).toBe(37)
    // and alive again
    t.toggleDead(t.parse('B5')!)
    expect(t.score().b.territory).toBe(0)
  })

  it('marks every stone of a dead group, even when they are not joined', () => {
    const t = playAll(wall('area'), 'pass B5 pass B7 pass pass')
    t.toggleDead(t.parse('B5')!)
    expect([...t.dead].map((p) => t.name(p)).sort()).toEqual(['B5', 'B7'])
  })

  it('counts nothing for points shared by both sides in seki', () => {
    // a neutral column: Black on D, White on F, E empty
    const go = game(9, 'area')
    for (let y = 1; y <= 9; y++) playAll(go, `D${y} F${y}`)
    playAll(go, 'pass pass')
    const s = go.score()
    expect(s.b.total).toBe(9 + 27)
    expect(s.w.total).toBe(9 + 27 + 7.5)
    expect(s.owner[go.parse('E5')!]).toBe(0)
  })
})

describe('a tie', () => {
  it('is nobody’s win, which a whole komi allows', () => {
    const g = new Go({ size: 9, scoring: 'area', komi: 0 })
    g.play('pass')
    g.play('pass')
    expect(g.agree()).toEqual({ winner: null, reason: 'points', margin: 0 })
    expect(g.sgf()).toContain('RE[0]')
    expect(Go.restore(g.save()).result?.winner).toBeNull()
  })
})
describe('go keeping', () => {
  it('restores a game in the middle of counting', () => {
    const t = playAll(wall('area'), 'pass B5 pass pass')
    t.toggleDead(t.parse('B5')!)
    const back = Go.restore(JSON.parse(JSON.stringify(t.save())))
    expect(back.counting).toBe(true)
    expect([...back.dead]).toEqual([t.parse('B5')])
    expect(back.score().b.total).toBe(t.score().b.total)
  })

  it('reads a game kept when the computer played only one side', () => {
    const kept = { settings: { size: 9, scoring: 'area', komi: 7.5, computer: { colour: 'w', rank: '5k' } }, moves: ['E5'], dead: [], counting: false, result: null }
    const back = Go.restore(kept as unknown as SavedGo)
    expect(back.settings.computer).toEqual({ w: '5k' })
    expect(back.moves).toEqual(['E5'])
  })

  it('writes SGF with rows counted from the top', () => {
    const go = playAll(game(9, 'territory'), 'A1 J9 pass')
    expect(go.sgf()).toBe('(;GM[1]FF[4]CA[UTF-8]SZ[9]KM[6.5]RU[Japanese];B[ai];W[ia];B[])')
  })
})

describe('go handicap and files', () => {
  it('places handicap stones on the star points, and White moves first', () => {
    expect(handicapPoints(19, 2)).toEqual([[15, 15], [3, 3]])
    expect(handicapPoints(19, 5)).toContainEqual([9, 9])
    expect(handicapPoints(19, 9)).toHaveLength(9)
    expect(handicapPoints(9, 9)).toHaveLength(5)
    const names = handicapPoints(19, 4).map(([x, y]) => 'ABCDEFGHJKLMNOPQRST'[x] + (y + 1))
    const go = new Go({ size: 19, scoring: 'area', komi: handicapKomi('area', 4), setup: { b: names, w: [] }, first: 'w', handicap: 4 })
    expect(go.turn).toBe('w')
    expect(go.at(go.parse('D4')!)).toBe('b')
    expect(go.settings.komi).toBe(4.5)
    expect(go.sgf()).toContain('HA[4]AB[pd][dp][pp][dd]PL[W]')
  })

  it('reads an SGF game: size, rules, komi, players and the main line', () => {
    const s = readSgf('(;GM[1]FF[4]SZ[9]KM[6.5]RU[Japanese]PB[Hon\\]inbo]PW[Kitani]RE[W+R];B[ee];W[dc](;B[cc];W[gg])(;B[aa]))')
    expect(s.settings).toMatchObject({ size: 9, scoring: 'territory', komi: 6.5, names: { b: 'Hon]inbo', w: 'Kitani' } })
    expect(s.moves).toEqual(['E5', 'D7', 'C7', 'G3'])
    expect(s.result).toEqual({ winner: 'w', reason: 'resignation' })
    const go = Go.restore(s)
    expect(go.turn).toBe('b')
  })

  it('reads komi in points, hundredths and Chinese stones', () => {
    const komi = (km: string) => readSgf(`(;SZ[19]KM[${km}]RU[Chinese];B[dd])`).settings.komi
    expect(['7.5', '6.5', '0', '7', '-5.5', '375', '325', '650', '750', '3.75'].map(komi)).toEqual([7.5, 6.5, 0, 7, -5.5, 7.5, 6.5, 6.5, 7.5, 7.5])
  })
  it('reads handicap stones, passes, and rectangles of points', () => {
    const s = readSgf('(;SZ[19]HA[2]AB[dd][pp]AE[];W[];B[qd];B[dp])')
    expect(s.settings.setup?.b).toEqual(['D16', 'Q4'])
    expect(s.settings.first).toBe('w')
    expect(s.moves).toEqual(['pass', 'R16', 'pass', 'D4'])
    expect(readSgf('(;SZ[9]AB[aa:ab])').settings.setup?.b).toEqual(['A9', 'A8'])
  })

  it('reads a game played on after both passed', () => {
    // the side that passed first plays on: both passes are taken back
    expect(readSgf('(;SZ[9];B[ee];W[cc];B[];W[];B[gg];W[cg])').moves).toEqual(['E5', 'C7', 'G3', 'C3'])
    // the side that passed last plays on: its pass is taken back, as Resume does here
    const s = readSgf('(;SZ[9];B[ee];W[cc];B[];W[];W[gg];B[cg])')
    expect(s.moves).toEqual(['E5', 'C7', 'pass', 'G3', 'C3'])
    const go = Go.restore(s)
    expect([go.at(go.parse('G3')!), go.at(go.parse('C3')!)]).toEqual(['w', 'b'])
  })

  it('names what keeps a file from being played', () => {
    expect(() => readSgf('(;SZ[15])')).toThrow(/15 lines/)
    expect(() => readSgf('(;SZ[9];B[ee];W[ee])')).toThrow(/Move 2, E5/)
    expect(() => readSgf('hello')).toThrow(/not a go record/)
  })

  it('writes SGF that it reads back the same', () => {
    const go = playAll(new Go({ size: 13, scoring: 'area', komi: 7.5, names: { b: 'A', w: 'B' } }), 'D4 K10 pass C3')
    const back = readSgf(go.sgf())
    expect(back.moves).toEqual(go.moves)
    expect(back.settings).toEqual(go.settings)
  })
})

describe('superko, asked quickly', () => {
  it('refuses exactly the moves that bring an earlier position back', () => {
    // games of random moves that take a stone wherever they can, so that stones are taken and played again all the time
    let s = 7
    const random = () => ((s = (Math.imul(s, 1103515245) + 12345) >>> 0), s / 2 ** 32)
    let refused = 0
    for (let k = 0; k < 12; k++) {
      const g = new Go({ size: 9, scoring: 'area', komi: 7.5 })
      const seen = new Set([g.board.join('')])
      for (let i = 0; i < 150; i++) {
        const free = [...g.board.keys()].filter((p) => !g.board[p])
        const takes = new Set<number>()
        for (const p of free) {
          const why = g.why(p)
          if (why === 'suicide') continue
          // the same move by the rules written out: the stone goes down, and what has no liberty comes off
          const board = g.board.slice()
          const me = g.turn === 'b' ? 1 : 2
          board[p] = me
          for (const q of g.around(p)) if (board[q] === 3 - me && !g.chainAt(board, q).liberties) for (const t of g.chainAt(board, q).stones) board[t] = 0
          expect(why === 'ko').toBe(seen.has(board.join('')))
          if (why === 'ko') refused++
          else if (board.filter(Boolean).length <= g.board.filter(Boolean).length) takes.add(p)
        }
        const open = takes.size ? [...takes] : free.filter((p) => g.legal(p))
        g.play(open.length ? open[Math.floor(random() * open.length)] : 'pass')
        if (g.counting) break
        seen.add(g.board.join(''))
      }
    }
    expect(refused).toBeGreaterThan(20)
  })
})

describe('what the stress test found', () => {
  it('can be loaded again after a resignation past two passes is taken back and play goes on', () => {
    const go = Go.restore(readSgf('(;GM[1]SZ[9]RU[Chinese]RE[W+R];B[ee];W[cc];B[];W[])'))
    expect(go.result?.reason).toBe('resignation')
    go.undo()
    expect(go.play('D4')).toBe(true)
    expect(Go.restore(JSON.parse(JSON.stringify(go.save()))).moves).toEqual(go.moves)
  })
  it('refuses a damaged rectangle of stones at once, and a file nested too deep for the stack is read', () => {
    expect(() => readSgf('(;SZ[9]AB[aa:\u4e00\u4e00])')).toThrow('is not on the board')
    expect(() => readSgf('(;SZ[9]AB[])')).toThrow('is not on the board')
    expect(readSgf('(;SZ[9]' + '(;B[aa]'.repeat(1) + '('.repeat(100_000)).moves).toEqual(['A9'])
  })
  it('takes no komi without end', () => {
    expect(readSgf('(;SZ[9]KM[1e999];B[aa])').settings.komi).toBe(7.5)
    expect(readSgf('(;SZ[9]KM[];B[aa])').settings.komi).toBe(7.5)
  })
})
