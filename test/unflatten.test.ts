import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { unflatten } from '../src/engine/unflatten'
import { GRID, offBoard, PASS } from '../src/engine/kata'

/** the network's nodes, each as its operator, inputs and outputs, read by the same rules as `unflatten` reads them */
function nodes(b: Uint8Array) {
  const varint = (p: number) => {
    let v = 0
    let m = 1
    for (;;) {
      const c = b[p++]
      v += (c & 127) * m
      m *= 128
      if (c < 128) return [v, p]
    }
  }
  const walk = (start: number, end: number) => {
    const out: { f: number; s: number; e: number }[] = []
    let p = start
    while (p < end) {
      const [k, q] = varint(p)
      p = q
      if ((k & 7) === 0) p = varint(p)[1]
      else if ((k & 7) === 1) p += 8
      else if ((k & 7) === 5) p += 4
      else {
        const [l, r] = varint(p)
        out.push({ f: Math.floor(k / 8), s: r, e: r + l })
        p = r + l
        continue
      }
      out.push({ f: Math.floor(k / 8), s: 0, e: 0 })
    }
    return out
  }
  const text = (x: { s: number; e: number }) => new TextDecoder().decode(b.subarray(x.s, x.e))
  const g = walk(0, b.length).find((x) => x.f === 7)!
  const graph = walk(g.s, g.e)
  return {
    nodes: graph
      .filter((x) => x.f === 1)
      .map((n) => {
        const all = walk(n.s, n.e)
        return { op: text(all.find((x) => x.f === 4)!), ins: all.filter((x) => x.f === 1).map(text), outs: all.filter((x) => x.f === 2).map(text) }
      }),
    outputs: graph.filter((x) => x.f === 12).map((o) => text(walk(o.s, o.e).find((x) => x.f === 1)!)),
  }
}

describe('unflatten', () => {
  const original = new Uint8Array(readFileSync('public/kata/human-sized.onnx'))
  const before = nodes(original)
  const after = nodes(unflatten(original))

  it('gives the ownership from the step before the Flatten, and changes nothing else', () => {
    const made = (n: ReturnType<typeof nodes>, name: string) => n.nodes.find((x) => x.outs.includes(name))!
    expect(made(before, 'ownership').op).toBe('Flatten')
    expect(made(after, 'ownership').op).toBe('Mul')
    expect(after.nodes.length).toBe(before.nodes.length - 1)
    expect(after.outputs).toEqual(before.outputs)
    for (const name of ['policy', 'value', 'lead']) expect(made(after, name)).toEqual(made(before, name))
    expect(after.nodes.some((x) => x.op === 'Flatten' && x.outs.includes('ownership'))).toBe(false)
  })

  it('leaves a network without such a Flatten as it is', () => {
    const once = unflatten(original)
    expect(unflatten(once)).toBe(once)
  })
})

describe('offBoard', () => {
  it('clears the grid beyond a small board, and leaves the pass', () => {
    const policy = new Float32Array(PASS + 1).fill(1)
    const ownership = new Float32Array(GRID * GRID).fill(1)
    offBoard(policy, ownership, 9)
    expect(policy[8 * GRID + 8]).toBe(1)
    expect(policy[8 * GRID + 9]).toBe(-1e9)
    expect(policy[9 * GRID]).toBe(-1e9)
    expect(ownership[9 * GRID + 3]).toBe(0)
    expect(ownership[3 * GRID + 3]).toBe(1)
    expect(policy[PASS]).toBe(1)
  })
})
