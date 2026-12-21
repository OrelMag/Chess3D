/**
 * The network rewritten so that none of its answers comes out of a Flatten: such an answer is then the Flatten's
 * input, under the answer's name, its shape left open (the numbers are the same, in the same order). With graph capture
 * onnxruntime replays the steps of the first look, and a Flatten is no step but a copy, which it leaves out: the
 * ownership came back as at the first look every time. No DOM.
 *
 * The file is read as protocol buffers (ONNX's `ModelProto`), as far as needed: the graph (field 7 of the model), its
 * nodes (1), each node's inputs (1), outputs (2) and operator (4), and the graph's outputs (12), named in their field 1.
 */
type Field = { field: number; start: number; end: number }

function varint(b: Uint8Array, p: number) {
  let value = 0
  let scale = 1
  for (;;) {
    const c = b[p++]
    value += (c & 127) * scale
    scale *= 128
    if (c < 128) return { value, next: p }
  }
}
/** The fields of a message, each with its key, from `start` to `end`. */
function fields(b: Uint8Array, start: number, end: number): Field[] {
  const out: Field[] = []
  let p = start
  while (p < end) {
    const from = p
    const key = varint(b, p)
    p = key.next
    const wire = key.value & 7
    if (wire === 0) p = varint(b, p).next
    else if (wire === 1) p += 8
    else if (wire === 5) p += 4
    else if (wire === 2) {
      const length = varint(b, p)
      p = length.next + length.value
    } else throw new Error(`the network's file has a field of wire type ${wire}`)
    out.push({ field: Math.floor(key.value / 8), start: from, end: p })
  }
  return out
}
/** the fields inside a length-delimited field */
function inside(b: Uint8Array, f: Field) {
  const p = varint(b, f.start).next
  const length = varint(b, p)
  return fields(b, length.next, length.next + length.value)
}
function text(b: Uint8Array, f: Field) {
  const p = varint(b, f.start).next
  const length = varint(b, p)
  return new TextDecoder().decode(b.subarray(length.next, length.next + length.value))
}
const named = (b: Uint8Array, all: Field[], field: number) => all.filter((f) => f.field === field).map((f) => text(b, f))

function join(parts: Uint8Array[]) {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0))
  let at = 0
  for (const p of parts) {
    out.set(p, at)
    at += p.length
  }
  return out
}
function encode(n: number) {
  const out: number[] = []
  while (n >= 128) {
    out.push((n % 128) | 128)
    n = Math.floor(n / 128)
  }
  out.push(n)
  return new Uint8Array(out)
}
const wrap = (field: number, body: Uint8Array) => join([encode(field * 8 + 2), encode(body.length), body])
const utf8 = (s: string) => new TextEncoder().encode(s)
/** a graph's output of 32-bit floats whose shape is not given: a `ValueInfoProto` with a `TypeProto.Tensor` */
const floats = (name: string) => wrap(12, join([wrap(1, utf8(name)), wrap(2, wrap(1, new Uint8Array([8, 1])))]))

export function unflatten(b: Uint8Array): Uint8Array {
  const model = fields(b, 0, b.length)
  const g = model.find((f) => f.field === 7)
  if (!g) throw new Error('the network has no graph')
  const graph = inside(b, g)
  const answers = new Set(graph.filter((f) => f.field === 12).map((f) => named(b, inside(b, f), 1)[0]))
  // the Flattens that give an answer, each by its input's name
  const into = new Map<string, string>()
  const dropped = new Set<Field>()
  for (const node of graph.filter((f) => f.field === 1)) {
    const all = inside(b, node)
    const outputs = named(b, all, 2)
    if (named(b, all, 4)[0] === 'Flatten' && outputs.length === 1 && answers.has(outputs[0])) {
      into.set(named(b, all, 1)[0], outputs[0])
      dropped.add(node)
    }
  }
  if (!into.size) return b
  const unshaped = new Set(into.values())
  const parts = graph.map((f) => {
    if (dropped.has(f)) return new Uint8Array(0)
    if (f.field === 1) {
      // the node that fed a Flatten now gives the answer itself, and any other it fed reads it under that name
      const all = inside(b, f)
      const renamed = (x: Field) => (x.field === 1 || x.field === 2) && into.has(text(b, x))
      if (all.some(renamed)) return wrap(1, join(all.map((x) => (renamed(x) ? wrap(x.field, utf8(into.get(text(b, x))!)) : b.subarray(x.start, x.end)))))
    }
    if (f.field === 12) {
      const name = named(b, inside(b, f), 1)[0]
      if (unshaped.has(name)) return floats(name)
    }
    return b.subarray(f.start, f.end)
  })
  const rewritten = wrap(7, join(parts))
  return join(model.map((f) => (f === g ? rewritten : b.subarray(f.start, f.end))))
}
