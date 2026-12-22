import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { MeshoptDecoder } from 'meshoptimizer'
import { describe, expect, it } from 'vitest'
import { closed, crc32, stl, volume, zip } from '../src/scene/export'

/** The pieces of a downloaded set in millimetres, read as the page reads them. */
async function pieces(file: string) {
  await MeshoptDecoder.ready
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder })
  const doc = await io.read(`public/models/${file}`)
  return doc
    .getRoot()
    .listNodes()
    .filter((n) => n.getMesh())
    .map((node) => {
      const p = node.getMesh()!.listPrimitives()[0]
      const a = p.getAttribute('POSITION')!
      const m = node.getWorldMatrix()
      const position = new Float32Array(a.getCount() * 3)
      const v: number[] = []
      for (let i = 0; i < a.getCount(); i++) {
        a.getElement(i, v)
        for (let k = 0; k < 3; k++) position[i * 3 + k] = m[k] * v[0] + m[4 + k] * v[1] + m[8 + k] * v[2] + m[12 + k]
      }
      return { name: node.getName(), position, index: Uint32Array.from(p.getIndices()!.getArray()!) }
    })
}

/** Edges used other than once in each direction: none in a closed, consistently wound solid. */
function faults(index: Uint32Array) {
  const half = new Map<string, number>()
  for (let t = 0; t < index.length; t += 3)
    for (let e = 0; e < 3; e++) {
      const k = `${index[t + e]},${index[t + ((e + 1) % 3)]}`
      half.set(k, (half.get(k) ?? 0) + 1)
    }
  let bad = 0
  for (const [k, n] of half) {
    const [a, b] = k.split(',')
    if (n !== (half.get(`${b},${a}`) ?? 0)) bad++
  }
  return bad
}

describe('pieces for printing', () => {
  for (const file of ['staunton.glb', 'dubrovnik.glb', 'german.glb', 'lewis.glb'])
    it(`closes every piece of ${file}`, async () => {
      const all = await pieces(file)
      expect(all.map((p) => p.name).sort()).toEqual(['B', 'K', 'N', 'P', 'Q', 'R'])
      for (const p of all) {
        const c = closed(p.position, p.index)
        expect(faults(c.index), p.name).toBe(0)
        // no two triangles on the same corners, which slicers and Blender drop as duplicates
        const corners = new Set<string>()
        for (let t = 0; t < c.index.length; t += 3) corners.add([...c.index.slice(t, t + 3)].sort((x, y) => x - y).join())
        expect(corners.size, p.name).toBe(c.index.length / 3)
        const v = volume(c.position, c.index)
        // a solid piece, facing out, of a believable size: between a thimble and an egg cup,
        // or for an enthroned Lewis man, carved from a solid block, a little more
        expect(v, p.name).toBeGreaterThan(8000)
        expect(v, p.name).toBeLessThan(file === 'lewis.glb' ? 100000 : 60000)
        // only a closed solid keeps its volume when moved
        const moved = c.position.map((x, i) => x + [40, 30, -20][i % 3])
        expect(volume(moved, c.index) / v, p.name).toBeCloseTo(1, 4)
      }
    }, 30_000)

  it('writes STL standing on its base, z up, in millimetres', () => {
    // a right tetrahedron one unit along each axis, y up, wound outwards
    const position = new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1])
    const index = new Uint32Array([0, 2, 1, 0, 1, 3, 0, 3, 2, 1, 2, 3])
    expect(volume(position, index)).toBeCloseTo(1 / 6)
    const out = stl(position, index, 'test')
    const view = new DataView(out.buffer)
    expect(out.length).toBe(84 + 4 * 50)
    expect(view.getUint32(80, true)).toBe(4)
    // read the corners back and check the winding survived the turn
    const back = new Float32Array(36)
    for (let t = 0; t < 4; t++) for (let k = 0; k < 9; k++) back[t * 9 + k] = view.getFloat32(84 + t * 50 + 12 + k * 4, true)
    expect(volume(back, Uint32Array.from({ length: 12 }, (_, i) => i))).toBeCloseTo(1 / 6)
    // the apex that was up in y is up in z
    const zs = Array.from({ length: 12 }, (_, i) => back[i * 3 + 2])
    expect(Math.max(...zs)).toBe(1)
    expect(Math.min(...zs)).toBe(0)
  })

  it('makes a zip that other tools can check', () => {
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926)
    const data = new TextEncoder().encode('hello')
    const out = zip([{ name: 'a.txt', data }])
    const view = new DataView(out.buffer)
    expect(view.getUint32(0, true)).toBe(0x04034b50)
    expect(view.getUint32(14, true)).toBe(crc32(data))
    expect(new TextDecoder().decode(out.slice(30 + 5, 30 + 5 + 5))).toBe('hello')
    const end = out.length - 22
    expect(view.getUint32(end, true)).toBe(0x06054b50)
    expect(view.getUint16(end + 10, true)).toBe(1)
    // the directory starts where the end record says
    expect(view.getUint32(view.getUint32(end + 16, true), true)).toBe(0x02014b50)
  })
})
