/** The pieces as files to take away: closed STL solids for a 3D printer, and a glTF scene for Blender. No DOM, but for the canvas that paints a scanned set's photographs into the glTF. */
import { BufferAttribute, BufferGeometry, CanvasTexture, Group, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, SRGBColorSpace, type Object3D, type Texture } from 'three'
import type { PieceSymbol } from 'chess.js'
import type { Design } from './layout'
import { IVORY, ivoryPixels } from './ivory'
import { TIMBERS, type TimberName } from './wood'

const NAMES: Record<PieceSymbol, string> = { k: 'king', q: 'queen', r: 'rook', b: 'bishop', n: 'knight', p: 'pawn' }
const ORDER: PieceSymbol[] = ['k', 'q', 'r', 'b', 'n', 'p']
/** how many of each one side needs */
const COUNT: Record<PieceSymbol, number> = { k: 1, q: 1, r: 2, b: 2, n: 2, p: 8 }

/** One piece in millimetres, standing on y = 0 with y up, as the download holds it. */
export interface Solid {
  type: PieceSymbol
  position: Float32Array
  normal: Float32Array
  index: Uint32Array
  /** a scanned man's place on his photograph, and the photograph */
  uv?: Float32Array
  photo?: Texture
}

/** Reads the six pieces out of a loaded set, undoing the download's quantisation. */
export function solids(model: Object3D): Solid[] {
  return ORDER.map((type) => {
    const source = model.getObjectByName(type.toUpperCase()) as Mesh
    source.updateWorldMatrix(true, false)
    const g = new BufferGeometry()
    for (const name of ['position', 'normal'] as const) {
      const a = source.geometry.getAttribute(name)
      const out = new Float32Array(a.count * 3)
      for (let i = 0; i < a.count; i++) for (let k = 0; k < 3; k++) out[i * 3 + k] = a.getComponent(i, k)
      g.setAttribute(name, new BufferAttribute(out, 3))
    }
    // the millimetres live in the node's scale
    g.applyMatrix4(source.matrixWorld)
    const index = source.geometry.index
    const photo = (source.material as MeshStandardMaterial).map ?? undefined
    const texcoord = source.geometry.getAttribute('uv')
    // the download stores them as fractions in whole numbers, which getComponent undoes
    const uv = photo && texcoord ? Float32Array.from({ length: texcoord.count * 2 }, (_, i) => texcoord.getComponent(i >> 1, i & 1)) : undefined
    return {
      type,
      uv,
      photo,
      position: g.getAttribute('position').array as Float32Array,
      normal: g.getAttribute('normal').array as Float32Array,
      index: index ? Uint32Array.from(index.array) : Uint32Array.from({ length: g.getAttribute('position').count }, (_, i) => i),
    }
  })
}

/**
 * Makes a piece a closed solid that a slicer accepts. Turned and carved parts of a piece were made as two
 * shells that overlap where they meet, each open at that seam, and quantisation pinches the tips of some
 * crowns into tiny holes. Points that coincide become one, triangles that collapsed go, and every open
 * rim is closed by a fan to its middle. The result is one or more closed shells, which slicers unite.
 */
export function closed(position: Float32Array, index: Uint32Array): { position: Float32Array; index: Uint32Array } {
  const ids = new Map<string, number>()
  const points: number[] = []
  const id = new Uint32Array(position.length / 3)
  for (let i = 0; i < id.length; i++) {
    const x = position[i * 3], y = position[i * 3 + 1], z = position[i * 3 + 2]
    // a ten-thousandth of a millimetre: far below the quantisation of the download, far above rounding
    const key = `${Math.round(x * 1e4)},${Math.round(y * 1e4)},${Math.round(z * 1e4)}`
    let n = ids.get(key)
    if (n === undefined) {
      n = points.length / 3
      ids.set(key, n)
      points.push(x, y, z)
    }
    id[i] = n
  }
  // two triangles on the same corners facing opposite ways are a fin of no thickness: both go, which
  // keeps every edge matched, where a slicer would drop one and leave a hole
  const faces = new Map<string, { corners: [number, number, number]; net: number }>()
  for (let t = 0; t < index.length; t += 3) {
    const corners: [number, number, number] = [id[index[t]], id[index[t + 1]], id[index[t + 2]]]
    const [a, b, c] = corners
    if (a === b || b === c || a === c) continue
    // turning the corners round keeps the facing; any one swap reverses it
    const turn = Math.min(a, b, c) === a ? 0 : Math.min(a, b, c) === b ? 1 : 2
    const r = [corners[turn], corners[(turn + 1) % 3], corners[(turn + 2) % 3]]
    const key = r[1] < r[2] ? `${r[0]},${r[1]},${r[2]}` : `${r[0]},${r[2]},${r[1]}`
    const face = faces.get(key) ?? { corners: [r[0], Math.min(r[1], r[2]), Math.max(r[1], r[2])], net: 0 }
    face.net += r[1] < r[2] ? 1 : -1
    faces.set(key, face)
  }
  const triangles: number[] = []
  for (const { corners: [a, b, c], net } of faces.values())
    for (let i = 0; i < Math.abs(net); i++) triangles.push(...(net > 0 ? [a, b, c] : [a, c, b]))
  // an edge is open when nothing runs along it the other way
  const half = new Map<string, number>()
  const edge = (a: number, b: number) => `${a},${b}`
  for (let t = 0; t < triangles.length; t += 3)
    for (let e = 0; e < 3; e++) {
      const k = edge(triangles[t + e], triangles[t + ((e + 1) % 3)])
      half.set(k, (half.get(k) ?? 0) + 1)
    }
  const open: [number, number][] = []
  for (const [k, n] of half) {
    const [a, b] = k.split(',').map(Number)
    const back = half.get(edge(b, a)) ?? 0
    for (let i = back; i < n; i++) open.push([a, b])
  }
  // rims are the groups of open edges that touch
  const parent = new Map<number, number>()
  const root = (v: number): number => {
    let r = v
    while (parent.has(r) && parent.get(r) !== r) r = parent.get(r)!
    parent.set(v, r)
    return r
  }
  for (const [a, b] of open) {
    if (!parent.has(a)) parent.set(a, a)
    if (!parent.has(b)) parent.set(b, b)
    parent.set(root(a), root(b))
  }
  const middles = new Map<number, number>()
  const sums = new Map<number, [number, number, number, number]>()
  for (const v of parent.keys()) {
    const r = root(v)
    const s = sums.get(r) ?? [0, 0, 0, 0]
    s[0] += points[v * 3]
    s[1] += points[v * 3 + 1]
    s[2] += points[v * 3 + 2]
    s[3]++
    sums.set(r, s)
  }
  for (const [r, [x, y, z, n]] of sums) {
    middles.set(r, points.length / 3)
    points.push(x / n, y / n, z / n)
  }
  // each open edge, turned round, closes against the middle of its rim
  for (const [a, b] of open) triangles.push(b, a, middles.get(root(a))!)
  return { position: Float32Array.from(points), index: Uint32Array.from(triangles) }
}

/** Binary STL in millimetres with z up and the base on z = 0, as slicers expect. */
export function stl(position: Float32Array, index: Uint32Array, title: string): Uint8Array {
  const count = index.length / 3
  const out = new Uint8Array(84 + count * 50)
  const view = new DataView(out.buffer)
  out.set(new TextEncoder().encode(title.slice(0, 80)))
  view.setUint32(80, count, true)
  // a quarter turn about x: y up becomes z up, and a turn keeps the triangles' winding
  const at = (v: number) => [position[v * 3], -position[v * 3 + 2], position[v * 3 + 1]]
  for (let t = 0; t < count; t++) {
    const [a, b, c] = [at(index[t * 3]), at(index[t * 3 + 1]), at(index[t * 3 + 2])]
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
    const w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]
    const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]
    const l = Math.hypot(n[0], n[1], n[2]) || 1
    let o = 84 + t * 50
    for (const x of [...n.map((x) => x / l), ...a, ...b, ...c]) {
      view.setFloat32(o, x, true)
      o += 4
    }
  }
  return out
}

/** Volume enclosed by a mesh, in cubic millimetres: positive when the triangles face out. */
export function volume(position: Float32Array, index: Uint32Array): number {
  let v = 0
  for (let t = 0; t < index.length; t += 3) {
    const [a, b, c] = [index[t] * 3, index[t + 1] * 3, index[t + 2] * 3]
    v +=
      position[a] * (position[b + 1] * position[c + 2] - position[b + 2] * position[c + 1]) -
      position[a + 1] * (position[b] * position[c + 2] - position[b + 2] * position[c]) +
      position[a + 2] * (position[b] * position[c + 1] - position[b + 1] * position[c])
  }
  return v / 6
}

const CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
export function crc32(data: Uint8Array): number {
  let c = 0xffffffff
  for (const byte of data) c = CRC[(c ^ byte) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

/** A zip archive that stores its files as they are, which any system can open. */
export function zip(files: { name: string; data: Uint8Array }[]): Uint8Array {
  const parts: Uint8Array[] = []
  const directory: Uint8Array[] = []
  let offset = 0
  for (const { name, data } of files) {
    const title = new TextEncoder().encode(name)
    const crc = crc32(data)
    const local = new DataView(new ArrayBuffer(30))
    local.setUint32(0, 0x04034b50, true)
    local.setUint16(4, 20, true)
    local.setUint16(6, 0x0800, true) // names are UTF-8
    local.setUint32(14, crc, true)
    local.setUint32(18, data.length, true)
    local.setUint32(22, data.length, true)
    local.setUint16(26, title.length, true)
    const entry = new DataView(new ArrayBuffer(46))
    entry.setUint32(0, 0x02014b50, true)
    entry.setUint16(4, 20, true)
    entry.setUint16(6, 20, true)
    entry.setUint16(8, 0x0800, true)
    entry.setUint32(16, crc, true)
    entry.setUint32(20, data.length, true)
    entry.setUint32(24, data.length, true)
    entry.setUint16(28, title.length, true)
    entry.setUint32(42, offset, true)
    parts.push(new Uint8Array(local.buffer), title, data)
    directory.push(new Uint8Array(entry.buffer), title)
    offset += 30 + title.length + data.length
  }
  const size = directory.reduce((s, d) => s + d.length, 0)
  const end = new DataView(new ArrayBuffer(22))
  end.setUint32(0, 0x06054b50, true)
  end.setUint16(8, files.length, true)
  end.setUint16(10, files.length, true)
  end.setUint32(12, size, true)
  end.setUint32(16, offset, true)
  const all = [...parts, ...directory, new Uint8Array(end.buffer)]
  const out = new Uint8Array(all.reduce((s, p) => s + p.length, 0))
  let at = 0
  for (const p of all) {
    out.set(p, at)
    at += p.length
  }
  return out
}

const NOTE = (set: string, site: string, king: number, licence: Design['licence']) => `${set} chess pieces for 3D printing

One file for each kind of piece, in millimetres: the king stands ${king} mm tall.
Each piece stands on its base, ready to slice. For one side print
${ORDER.map((t) => `${COUNT[t]} ${NAMES[t]}${COUNT[t] > 1 ? 's' : ''}`).join(', ')}.
Print the set twice, in a light and a dark colour.

Turned and carved parts of a piece are separate closed shells that overlap
where they meet; slicers join them into one solid.

Modelled for Staunton, ${site}
${licence?.note ?? 'Free under the GNU General Public License, version 3: https://www.gnu.org/licenses/gpl-3.0.html'}
`

/** A zip of six STL files, one for each kind of piece, with a note on how many to print. */
export function printable(pieces: Solid[], design: Pick<Design, 'name' | 'licence'>, site: string): Uint8Array {
  const set = design.name
  const prefix = set.toLowerCase()
  const files = pieces.map((p) => {
    const c = closed(p.position, p.index)
    return { name: `${prefix}-${NAMES[p.type]}.stl`, data: stl(c.position, c.index, `${set} ${NAMES[p.type]}, mm, ${design.licence?.name ?? 'GPL-3.0'}`) }
  })
  const king = pieces.find((p) => p.type === 'k')!.position.filter((_, i) => i % 3 === 1).reduce((a, b) => Math.max(a, b), 0)
  files.push({ name: 'README.txt', data: new TextEncoder().encode(NOTE(set, site, Math.round(king), design.licence)) })
  return zip(files)
}

/** A man's photograph as the site shows it, light or stained red, since Blender cannot run the site's shader. */
function photograph(photo: Texture, stained: boolean): Texture {
  const image = photo.image as CanvasImageSource & { width: number; height: number }
  const canvas = document.createElement('canvas')
  canvas.width = image.width
  canvas.height = image.height
  const context = canvas.getContext('2d', { willReadFrequently: true })!
  context.drawImage(image, 0, 0)
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height)
  ivoryPixels(pixels.data, stained)
  context.putImageData(pixels, 0, 0)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  // glTF's pictures are the right way up already, as the download's were
  texture.flipY = photo.flipY
  // a photograph keeps small as a JPEG, where PNG would make the file several times larger
  texture.userData.mimeType = 'image/jpeg'
  return texture
}

/**
 * Both sides in a row each, in metres as glTF wants: each side's wood as a plain colour, or for a scanned
 * set each man in the photograph of his original, the other side stained red.
 */
export async function blender(pieces: Solid[], design: Pick<Design, 'name' | 'licence'>, timbers: [TimberName, TimberName]): Promise<ArrayBuffer> {
  const { GLTFExporter } = await import('three/examples/jsm/exporters/GLTFExporter.js')
  const scene = new Group()
  const set = design.name
  scene.name = set
  // carried in the file as extras, so the terms travel with the pieces
  if (design.licence) scene.userData.licence = design.licence.note
  const sides = [
    ['White', timbers[0], 1],
    ['Black', timbers[1], -1],
  ] as const
  for (const [side, timber, z] of sides) {
    const wood = TIMBERS[timber]
    const material = new MeshStandardMaterial({ name: wood.name, color: wood.early, roughness: wood.roughness })
    pieces.forEach((p, i) => {
      const g = new BufferGeometry()
      g.setAttribute('position', new BufferAttribute(p.position.map((x) => x / 1000), 3))
      g.setAttribute('normal', new BufferAttribute(p.normal, 3))
      if (p.uv) g.setAttribute('uv', new BufferAttribute(p.uv, 2))
      g.setIndex(new BufferAttribute(p.index, 1))
      const ivory = p.photo && p.uv
        ? new MeshPhysicalMaterial({ name: `${side} ${NAMES[p.type]}, ivory`, map: photograph(p.photo, z < 0), ...IVORY })
        : undefined
      const mesh = new Mesh(g, ivory ?? material)
      mesh.name = `${side} ${NAMES[p.type]}`
      // a row of men 6 cm apart, the sides facing each other, knights looking across
      mesh.position.set((i - 2.5) * 0.06, 0, z * 0.06)
      if (z < 0) mesh.rotation.y = Math.PI
      scene.add(mesh)
    })
  }
  return (await new GLTFExporter().parseAsync(scene, { binary: true })) as ArrayBuffer
}
