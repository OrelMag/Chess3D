/** The knock of weighted, felted wood on a board, synthesised so there is nothing to download. */
let context: AudioContext | undefined
let enabled = true
export const setSound = (on: boolean) => (enabled = on)

const partial = (a: AudioContext, out: AudioNode, t: number, f: number, gain: number, decay: number) => {
  const o = a.createOscillator()
  const g = a.createGain()
  o.frequency.setValueAtTime(f * 1.06, t)
  o.frequency.exponentialRampToValueAtTime(f, t + 0.012)
  g.gain.setValueAtTime(0, t)
  g.gain.linearRampToValueAtTime(gain, t + 0.0015)
  g.gain.exponentialRampToValueAtTime(0.0001, t + decay)
  o.connect(g).connect(out)
  o.start(t)
  o.stop(t + decay)
}

/** `weight` 0 (pawn) .. 1 (king); `force` scales loudness. */
export function knock(weight: number, force = 1) {
  if (!enabled) return
  try {
    const a = (context ??= new AudioContext())
    if (a.state === 'suspended') void a.resume()
    if (a.state !== 'running') return
    const t = a.currentTime + 0.002
    const out = a.createGain()
    out.gain.value = 0.34 * force
    const body = a.createBiquadFilter()
    body.type = 'lowpass'
    body.frequency.value = 3400 - weight * 900
    out.connect(body).connect(a.destination)
    const pitch = (1 - weight * 0.22) * (0.97 + Math.random() * 0.06)
    for (const [f, g, d] of [[172, 0.9, 0.11], [318, 0.55, 0.075], [655, 0.4, 0.05], [1130, 0.22, 0.035], [1980, 0.12, 0.02]]) partial(a, out, t, f * pitch, g, d)
    // the felt's soft contact
    const noise = a.createBuffer(1, a.sampleRate * 0.03, a.sampleRate)
    const data = noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 6
    const n = a.createBufferSource()
    n.buffer = noise
    const g = a.createGain()
    g.gain.value = 0.35
    n.connect(g).connect(out)
    n.start(t)
  } catch {
    // no audio device: the game is fine without sound
  }
}
/** Browsers only start audio from a gesture. */
export const wakeSound = () => {
  context ??= typeof AudioContext === 'undefined' ? undefined : new AudioContext()
  void context?.resume()
}
