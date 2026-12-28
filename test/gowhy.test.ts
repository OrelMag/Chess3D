import { describe, expect, it } from 'vitest'
import { Go, KOMI, type GoSettings } from '../src/go'
import type { Reading } from '../src/engine/kata'
import { numbered, playedOut, pliesFor, WhyReader, worthStop } from '../src/gowhy'

const settings: GoSettings = { size: 9, scoring: 'area', komi: KOMI.area }
const empty = new Go(settings)
const at = (names: string) => names.split(' ').map((n) => empty.parse(n)!)
const side = at('G4 H4 H3 J4')

/**
 * A network of rules for White's move 4 after E5 C3 G7: G5 makes the right side White's, anything else leaves it to
 * Black. `holds` false: the end of every line says otherwise than the first look.
 */
function network(holds = true, size: 9 | 13 = 9) {
  const board = new Go({ ...settings, size })
  const looks: string[] = []
  const think = async (go: Go): Promise<Reading> => {
    looks.push(go.moves.join(' '))
    const white = go.moves[3] === 'G5'
    const early = go.moves.length <= 4
    // Black's view
    const owner = (white ? -0.9 : 0.9) * (early || holds ? 1 : -1)
    const lead = (white ? -3 : 3) * (early || holds ? 1 : -1)
    const s = go.turn === 'b' ? 1 : -1
    const own = new Float32Array(size ** 2)
    for (const p of ['G4', 'H4', 'H3', 'J4']) own[board.parse(p)!] = s * owner
    const free = Array.from({ length: size ** 2 }, (_, p) => p).find((p) => go.legal(p))!
    const move = go.moves.length === 3 ? go.parse('G5')! : free
    return { moves: [{ move, p: 0.9 }], win: 0.5 + s * lead * 0.1, lead: s * lead, ownership: own }
  }
  return { looks, think }
}
const start = ['E5', 'C3', 'G7']

describe('why a move of go is good or costly', () => {
  it('says what a good move wins, against playing elsewhere', async () => {
    const w = (await new WhyReader(settings, network().think, () => 12).why([...start, 'G5']))!
    expect(w).toMatchObject({ good: true, label: 'best', kind: 'area', colour: 'w', owner: 'w', begins: 'b', better: null })
    expect(w.points.sort()).toEqual([...side].sort())
    expect(w.said).toMatch(/^It makes the area around H4 likely yours\. Had you played elsewhere, it would likely be Black’s\./)
  })

  it('has a good move’s reason confirmed by the stronger network where there is one', async () => {
    const why = (judge: boolean) => new WhyReader(settings, network().think, () => 12, () => network(judge).think).why([...start, 'G5'])
    expect(await why(true)).toMatchObject({ good: true, kind: 'area' })
    expect(await why(false)).toBeNull()
    // one that fails confirms nothing
    expect(await new WhyReader(settings, network().think, () => 12, () => () => Promise.reject(new Error('gone'))).why([...start, 'G5'])).toBeNull()
  })

  it('says what a costly move gives away, weighed against the better one, without naming that', async () => {
    const w = (await new WhyReader(settings, network().think, () => 12).why([...start, 'B2']))!
    expect(w).toMatchObject({ good: false, label: 'blunder', kind: 'area', owner: 'b', better: 'G5' })
    expect(w.said).toMatch(/^This cost about 6 points: your chances are 20%, and 80% with the best move\. It lets Black have the area around H4\./)
    expect(w.said).not.toContain('G5')
    expect(w.line).toHaveLength(12)
  })

  it('answers for any point a player asks about: the best move, a costly one, and on a device too slow for lines', async () => {
    const reader = new WhyReader(settings, network().think, () => 12)
    const best = await reader.weigh([...start, 'G5'])
    expect(best).toMatchObject({ label: 'best', colour: 'w', move: 'G5', better: null })
    expect(best.said).toMatch(/^Strong players would play here too\. It makes the area around H4 likely yours/)
    const bad = await reader.weigh([...start, 'B2'])
    expect(bad).toMatchObject({ label: 'blunder', better: 'G5' })
    expect([bad.line.length, bad.betterLine.length]).toEqual([12, 12])
    expect(bad.said).toMatch(/^It would cost about 6 points: your chances would be 20%.*around H4\.$/)
    const slow = await new WhyReader(settings, network().think, () => 0).weigh([...start, 'B2'])
    expect(slow).toMatchObject({ label: 'blunder', better: 'G5', line: [], betterLine: [], why: null })
    expect(slow.said).not.toContain('G5')
    expect(await playedOut(settings, [...start, 'B2'], network().think, 4)).toHaveLength(4)
    expect(slow.said.length).toBeGreaterThan(10)
  })
  it('says so where a move that looks worse comes out the same', async () => {
    const t = await new WhyReader(settings, network(false).think, () => 12).weigh([...start, 'B2'])
    expect(t).toMatchObject({ label: 'good', why: null })
    expect(t.said).toMatch(/come out about the same/)
  })

  it('weighs a pass as any other move, but not one that ends the game', async () => {
    const reader = new WhyReader(settings, network().think, () => 12)
    expect(await reader.why([...start, 'pass'])).toMatchObject({ good: false, label: 'blunder', move: 'pass', better: 'G5', kind: 'area' })
    expect(await reader.why([...start, 'pass', 'pass'])).toBeNull()
  })

  it('says nothing of a reason that is gone once both lines are played on', async () => {
    const reader = new WhyReader(settings, network(false).think, () => 12)
    expect(await reader.why([...start, 'G5'])).toBeNull()
    expect(await reader.why([...start, 'B2'])).toBeNull()
  })

  it('works out ahead what a move is measured against, and looks at nothing twice', async () => {
    const { looks, think } = network()
    const reader = new WhyReader(settings, think, () => 12)
    await reader.prepare(start)
    const before = looks.length
    await reader.why([...start, 'G5'])
    expect(looks.length).toBe(before)
    await reader.why([...start, 'B2'])
    expect(looks.length).toBe(before + 13)
  })

  it('stops when the game is left', async () => {
    const reader = new WhyReader(settings, network().think, () => 12)
    reader.stop()
    await expect(reader.why([...start, 'G5'])).rejects.toThrow()
  })

  it('gives no reason where a device turns out too slow to check it', async () => {
    const { looks, think } = network()
    const reader = new WhyReader(settings, think, () => 0)
    await reader.prepare(start)
    expect(await reader.why([...start, 'B2'])).toBeNull()
    expect(looks).toEqual([])
  })

  it('says what can be seen on the board where only the cost is sure', async () => {
    const { think } = network()
    // the points change hands by too little to speak of
    const faint = async (go: Go) => ({ ...(await think(go)), ownership: new Float32Array(81) })
    const w = (await new WhyReader(settings, faint, () => 12).why([...start, 'A1']))!
    expect(w).toMatchObject({ good: false, kind: null, points: [] })
    expect(w.said).toMatch(/^This cost about 6 points.*edge gains next to nothing/)
    expect(w.said).not.toContain('G5')
  })

  it('asks before a move that few of the level would find, and names it nowhere', async () => {
    const { think } = network()
    const reader = new WhyReader(settings, think, () => 12)
    const level = (name: string, p = 0.7) => async (): Promise<Reading> => ({ moves: [{ move: empty.parse(name)!, p }, { move: empty.parse('G5')!, p: 1 - p }], win: 0.5, lead: 0, ownership: new Float32Array(81) })
    // three in ten find it
    expect(await reader.ask(start, level('B2'))).toBeNull()
    expect(await reader.ask(start, level('G5'))).toBeNull()
    const q = (await reader.ask(start, level('B2', 0.9)))!
    expect(q).toMatchObject({ colour: 'w', best: 'G5' })
    expect(q.text).toMatch(/still open to both/)
    expect(q.hint).toBe('Look around H4.')
    expect(q.text + q.hint).not.toContain('G5')
    // beside Black's last move at G7
    expect((await reader.ask(start, level('H8', 0.9)))!.text).toMatch(/still open to both/)
    expect(await new WhyReader(settings, network(false).think, () => 12).ask(start, level('B2', 0.9))).toBeNull()
  })

  it('looks further for a reason where a stronger network can confirm it, and tells none that it denies', async () => {
    const large: GoSettings = { ...settings, size: 13 }
    const { think } = network(true, 13)
    // at the first look the right side only leans; it is settled at the end of the lines
    const leaning = async (go: Go) => {
      const r = await think(go)
      return go.moves.length <= 4 ? { ...r, ownership: r.ownership.map((x) => x * 0.2) } : r
    }
    expect(await new WhyReader(large, leaning, () => 12).why([...start, 'B2'])).toMatchObject({ kind: null })
    expect(await new WhyReader(large, leaning, () => 12, () => network(true, 13).think).why([...start, 'B2'])).toMatchObject({ kind: 'area' })
    expect(await new WhyReader(large, leaning, () => 12, () => network(false, 13).think).why([...start, 'B2'])).toMatchObject({ kind: null, label: 'blunder' })
    // not on 9×9, where what was found so held less often
    const small = network().think
    const leans = async (go: Go) => ((r) => (go.moves.length <= 4 ? { ...r, ownership: r.ownership.map((x) => x * 0.2) } : r))(await small(go))
    expect(await new WhyReader(settings, leans, () => 12, () => small).why([...start, 'B2'])).toMatchObject({ kind: null })
    // what the first look finds is held to it too
    expect(await new WhyReader(large, think, () => 12, () => network(false, 13).think).why([...start, 'B2'])).toMatchObject({ kind: null })
    expect(await new WhyReader(large, leaning, () => 12, () => () => Promise.reject(new Error('gone'))).why([...start, 'B2'])).toMatchObject({ kind: null })
  })

  it('stops on a large board for the chances or a big loss', () => {
    expect([worthStop(19, 6, 0.01), worthStop(13, 6, 0.01), worthStop(9, 6, 0.01)]).toEqual([false, false, true])
    expect([worthStop(19, 12, 0), worthStop(19, 1, 0.12)]).toEqual([true, true])
  })

  it('knows a move as good as the first choice, so that the answer to a question is not met with silence', async () => {
    const { think } = network()
    // H4 is worth as much as G5; B2 is not
    const flat = async (go: Go): Promise<Reading> => ({ ...(await think(go)), ...(go.moves[3] === 'H4' ? { win: go.turn === 'w' ? 0.8 : 0.2, lead: go.turn === 'w' ? 3 : -3 } : {}) })
    const reader = new WhyReader(settings, flat, () => 12)
    expect(await reader.sound([...start, 'G5'])).toBe(true)
    expect(await reader.sound([...start, 'H4'])).toBe(true)
    expect(await reader.sound([...start, 'B2'])).toBe(false)
    expect(await reader.sound([...start, 'pass'])).toBe(false)
  })

  it('does not ask about stones that play never comes near', async () => {
    const large: GoSettings = { size: 19, scoring: 'area', komi: KOMI.area }
    const names = new Go(large)
    const ask = async (points: string[]) => {
      const think = async (go: Go): Promise<Reading> => {
        const s = (go.moves[2] === 'D16' ? 1 : -1) * (go.turn === 'b' ? 1 : -1)
        const ownership = new Float32Array(361)
        for (const p of points) ownership[names.parse(p)!] = 0.9 * s
        const move = go.moves.length === 2 ? names.parse('D16')! : Array.from({ length: 361 }, (_, p) => p).find((p) => go.legal(p))!
        return { moves: [{ move, p: 0.9 }], win: 0.5 + 0.3 * s, lead: 5 * s, ownership }
      }
      const level = async (): Promise<Reading> => ({ moves: [{ move: names.parse('K10')!, p: 0.9 }], win: 0.5, lead: 0, ownership: new Float32Array(361) })
      return new WhyReader(large, think, () => 12).ask(['Q4', 'K11'], level)
    }
    expect(await ask(['D14', 'E14', 'F14', 'E15'])).toMatchObject({ hint: 'Look around E14.' })
    // beside White's last move the level answers; the far side is not what sets the two apart
    expect(await ask(['S9', 'S10', 'T9', 'T10'])).toMatchObject({ idea: 'answer', points: [], hint: 'Strong players would play somewhere on the D line.' })
  })

  it('asks whether the last move must be answered when the better one is far from it', async () => {
    // Black's third move is far from G5 now, and the level answers beside it
    const reader = new WhyReader(settings, network().think, () => 12)
    const level = async (): Promise<Reading> => ({ moves: [{ move: empty.parse('B2')!, p: 0.9 }], win: 0.5, lead: 0, ownership: new Float32Array(81) })
    expect((await reader.ask(['E5', 'C3', 'C2'], level))!.text).toMatch(/^Must you answer Black’s last move/)
  })

  it('leaves the chances out where they did not fall with the points', async () => {
    const { think } = network()
    // White's chances: none with the best move, one in a hundred with this one
    const upside = async (go: Go) => ({ ...(await think(go)), win: go.moves[3] === 'G5' ? (go.turn === 'w' ? 0 : 1) : go.turn === 'w' ? 0.01 : 0.99 })
    expect((await new WhyReader(settings, upside, () => 12).why([...start, 'B2']))!.said).toMatch(/^This cost about 6 points\. It lets Black/)
  })

  it('does not lay a cost to stones that play never comes near', async () => {
    const large: GoSettings = { size: 19, scoring: 'area', komi: KOMI.area }
    const names = new Go(large)
    const why = (points: string[]) => {
      const think = async (go: Go): Promise<Reading> => {
        const s = (go.moves[0] === 'D16' ? 1 : -1) * (go.turn === 'b' ? 1 : -1)
        const ownership = new Float32Array(361)
        for (const p of points) ownership[names.parse(p)!] = 0.9 * s
        const move = go.moves.length ? Array.from({ length: 361 }, (_, p) => p).find((p) => go.legal(p))! : names.parse('D16')!
        return { moves: [{ move, p: 0.9 }], win: 0.5 + 0.3 * s, lead: 5 * s, ownership }
      }
      return new WhyReader(large, think, () => 12).why(['K10'])
    }
    expect(await why(['D14', 'E14', 'F14', 'E15'])).toMatchObject({ good: false, kind: 'area' })
    expect(await why(['S9', 'S10', 'T9', 'T10'])).toMatchObject({ good: false, kind: null, points: [] })
  })

  it('asks about room and contact on a large board only where the moves are well apart, and for longer', async () => {
    const large: GoSettings = { size: 19, scoring: 'area', komi: KOMI.area }
    const names = new Go(large)
    const asks = async (moves: string[], best: string, usual: string) => {
      const turn = moves.length % 2 ? 'w' : 'b'
      // the best move is ten points better than any other, and nothing on the board changes hands
      const think = async (go: Go): Promise<Reading> => {
        const lead = (go.moves[moves.length] === best ? 5 : -5) * (go.turn === turn ? 1 : -1)
        const move = go.moves.length === moves.length ? names.parse(best)! : Array.from({ length: 361 }, (_, p) => p).find((p) => go.legal(p))!
        return { moves: [{ move, p: 0.9 }], win: 0.5 + lead * 0.05, lead, ownership: new Float32Array(361) }
      }
      const level = async (): Promise<Reading> => ({ moves: [{ move: names.parse(usual)!, p: 0.9 }], win: 0.5, lead: 0, ownership: new Float32Array(361) })
      return (await new WhyReader(large, think, () => 12).ask(moves, level))?.idea ?? null
    }
    const corners = ['Q16', 'D4', 'Q3']
    expect(await asks(corners, 'D16', 'O16')).toBe('room')
    // ten lines from the stones or twelve is the same
    expect(await asks(corners, 'D16', 'D14')).toBeNull()
    expect(await asks(corners, 'O16', 'D16')).toBe('contact')
    // nearer, but no stones meet there
    expect(await asks(corners, 'M16', 'D16')).toBeNull()
    // fourteen moves in, the opening is over on 9×9 only
    const wall = [16, 15, 14, 13, 12, 11, 10].flatMap((y) => [`Q${y}`, `R${y}`])
    expect(await asks(wall, 'D10', 'O13')).toBe('room')
  })

  it('numbers a line only where each number has a point of its own', () => {
    const w = { line: ['A1', 'B1', 'A1', 'C1'], begins: 'b' as const }
    expect(numbered(empty, w as never)).toEqual([{ text: '1', p: empty.parse('A1'), as: 'b' }, { text: '2', p: empty.parse('B1'), as: 'w' }])
  })

  it('plays shorter lines on a slow device, and none on one too slow', () => {
    expect(pliesFor(35)).toBe(20)
    expect(pliesFor(130)).toBe(15)
    expect(pliesFor(500)).toBe(0)
  })
})
