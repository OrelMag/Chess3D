import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { Go } from '../src/go'
import { GO_LEVELS, pickGoProblem, region, solution, standing, type Branch, type GoLevel, type GoProblem, hintPoints } from '../src/goproblems'

const all = JSON.parse(readFileSync('public/goproblems.json', 'utf8')) as GoProblem[]
const board = (p: GoProblem) => new Go({ size: 19, scoring: 'territory', komi: 0, setup: { b: p.b, w: p.w }, first: 'b' })

describe('the go problems', () => {
  it('are many at every level, each with a name of its own', () => {
    expect(new Set(all.map((p) => p.id)).size).toBe(all.length)
    for (const level of Object.keys(GO_LEVELS)) expect(all.filter((p) => p.level === level).length).toBeGreaterThan(130)
  })
  it('hold only legal moves, and marks that lie on the board', () => {
    for (const p of all) {
      const g = board(p)
      const walk = (branches: Branch[]) => {
        expect(new Set(branches.map((b) => b.m)).size, `${p.id} has one move twice`).toBe(branches.length)
        for (const b of branches) {
          expect(g.play(b.m), `${p.id}: ${[...g.moves, b.m].join(' ')}`).toBe(true)
          for (const at of Object.values(b.l ?? {})) expect(g.parse(at), `${p.id} ${at}`).not.toBeNull()
          walk(b.k ?? [])
          g.undo()
        }
      }
      walk(p.k)
    }
  })
  it('can each be solved by the line shown as the answer', () => {
    for (const p of all) {
      const line = solution(p)
      for (let i = 0; i < line.length; i++) {
        const s = standing(p, line.slice(0, i))
        expect(s.stage, p.id).toBe(i % 2 ? 'reply' : 'yours')
        expect(s.winning).toBe(true)
      }
      expect(standing(p, line).stage, p.id).toBe('solved')
    }
  })
  it('say no more of the web than their words', () => {
    expect(readFileSync('public/goproblems.json', 'utf8')).not.toMatch(/https?:/)
  })
})

describe('judging a problem', () => {
  const p: GoProblem = { id: 'x', level: 'easy', b: ['D4'], w: ['C3'], k: [{ m: 'C4', k: [{ m: 'B3', k: [{ m: 'B4', ok: 1, c: 'Correct' }, { m: 'B2' }] }] }, { m: 'D3', k: [{ m: 'C4', c: 'White lives.' }] }] }
  it('knows whose move it is, a success, a dead end and a move nobody wrote down', () => {
    expect(standing(p, []).stage).toBe('yours')
    expect(standing(p, ['C4'])).toMatchObject({ stage: 'reply', winning: true })
    expect(standing(p, ['C4', 'B3', 'B4']).stage).toBe('solved')
    expect(standing(p, ['C4', 'B3', 'B2'])).toMatchObject({ stage: 'failed', winning: false })
    expect(standing(p, ['D3'])).toMatchObject({ stage: 'reply', winning: false })
    expect(standing(p, ['D3', 'C4']).at?.c).toBe('White lives.')
    expect(standing(p, ['Q16']).stage).toBe('unknown')
    expect(solution(p)).toEqual(['C4', 'B3', 'B4'])
  })
  it('takes another way that works as solved, but never shows it as the answer', () => {
    const q: GoProblem = { ...p, k: [{ m: 'B2', ok: 2, c: 'This also kills White.' }, ...p.k] }
    expect(standing(q, ['B2'])).toMatchObject({ stage: 'solved', winning: true })
    expect(solution(q)).toEqual(['C4', 'B3', 'B4'])
    // nothing that ends well is said to have a better way in every sense: those stay failures
    const said = (b: Branch): string[] => [...(b.ok === 2 ? [b.c ?? ''] : []), ...(b.k ?? []).flatMap(said)]
    const words = all.flatMap((x) => x.k.flatMap(said))
    expect(words.length).toBeGreaterThan(20)
    for (const w of words) expect(w).not.toMatch(/can do better|better way|better move/)
  })
  it('sets problems not solved yet, and any once all are', () => {
    const three = ['a', 'b', 'c'].map((id) => ({ ...p, id }))
    for (let r = 0; r < 1; r += 0.1) {
      expect(pickGoProblem(three, 'easy', new Set(['a']), 'b', () => r).id).toBe('c')
      expect(pickGoProblem(three, 'easy', new Set(['a', 'b', 'c']), 'b', () => r).id).not.toBe('b')
    }
    for (const level of Object.keys(GO_LEVELS) as GoLevel[]) expect(pickGoProblem(all, level, new Set()).level).toBe(level)
  })
  it('finds the part of the board it is about', () => {
    const g = board(p)
    const at = (n: string) => { const q = g.parse(n); return q === null ? null : g.xy(q) }
    expect(region(p, at)).toEqual({ x: 2, y: 2.5, span: 3 })
  })
})

describe('a hint', () => {
  it('names three points, the wanted one among them and no other that works', () => {
    const next = [{ m: 'C3' }, { m: 'D4', ok: 1 as const }, { m: 'E5', ok: 2 as const }]
    expect(hintPoints(next, ['D5', 'E5', 'C4'])).toEqual(['C3', 'D4', 'D5'])
  })
  it('is empty where nothing works any more, or passing is right', () => {
    expect(hintPoints([{ m: 'C3' }], ['D5'])).toEqual([])
    expect(hintPoints([{ m: 'pass', ok: 1 }], ['D5'])).toEqual([])
  })
})
