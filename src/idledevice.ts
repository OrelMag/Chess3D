/**
 * Asks for a WebGPU device and keeps it, for the site's test, on the page's thread or in a worker (`idle.worker.ts`).
 * Plain, it does nothing with it but one small buffer, so that the device is truly made. `heavy` gives it about what
 * onnxruntime holds for the go network, without onnxruntime: some 1500 buffers of 60 MB together, written to, and 150
 * small programs each with its own shader, run once. `busy` then keeps running them. Says how it went. No DOM.
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
type Loose = any
const kept: unknown[] = []
/** COPY_DST | STORAGE */
const USAGE = 0x8 | 0x80

export async function idleDevice(how = ''): Promise<string> {
  try {
    const adapter: Loose = await (navigator as Loose).gpu?.requestAdapter()
    if (!adapter) return 'no WebGPU here'
    const device: Loose = await adapter.requestDevice()
    kept.push(device, device.createBuffer({ size: 1024, usage: USAGE }))
    if (!/heavy|busy/.test(how)) return 'a WebGPU device had, and left idle'
    const zeros = new Float32Array(10 * 1024)
    for (let i = 0; i < 1500; i++) {
      const b = device.createBuffer({ size: zeros.byteLength, usage: USAGE })
      device.queue.writeBuffer(b, 0, zeros)
      kept.push(b)
    }
    const data = device.createBuffer({ size: zeros.byteLength, usage: USAGE })
    const runs: { pipeline: Loose; group: Loose }[] = []
    for (let i = 0; i < 150; i++) {
      const module = device.createShaderModule({
        code: `@group(0) @binding(0) var<storage, read_write> d: array<f32>;
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) g: vec3u) { d[g.x] = d[g.x] * ${i}.5 + ${i}.0; }`,
      })
      const pipeline = await device.createComputePipelineAsync({ layout: 'auto', compute: { module, entryPoint: 'main' } })
      runs.push({ pipeline, group: device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: data } }] }) })
    }
    kept.push(runs)
    /** every program once, some 150 steps: a look of the network is some 1260 */
    const once = async () => {
      const encoder = device.createCommandEncoder()
      for (const r of runs) {
        const pass = encoder.beginComputePass()
        pass.setPipeline(r.pipeline)
        pass.setBindGroup(0, r.group)
        pass.dispatchWorkgroups(16)
        pass.end()
      }
      device.queue.submit([encoder.finish()])
      await device.queue.onSubmittedWorkDone()
    }
    await once()
    if (/litter/.test(how)) {
      // what onnxruntime leaves for the collector: bind groups made for one use, a buffer read back through a mapping,
      // and buffers destroyed, all dropped; only the device is kept
      for (let i = 0; i < 1250; i++) {
        const r = runs[i % runs.length]
        device.createBindGroup({ layout: r.pipeline.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: data } }] })
      }
      for (let i = 0; i < 20; i++) {
        // COPY_SRC | COPY_DST, then MAP_READ | COPY_DST
        const from = device.createBuffer({ size: 4096, usage: 0x4 | 0x8 })
        const to = device.createBuffer({ size: 4096, usage: 0x1 | 0x8 })
        const encoder = device.createCommandEncoder()
        encoder.copyBufferToBuffer(from, 0, to, 0, 4096)
        device.queue.submit([encoder.finish()])
        await to.mapAsync(1)
        new Uint8Array(to.getMappedRange()).slice()
        to.unmap()
        from.destroy()
        to.destroy()
      }
      for (const b of kept.slice(2) as Loose[]) b.destroy?.()
      data.destroy()
      kept.length = 1
      runs.length = 0
      return 'a WebGPU device that had 1500 buffers and 150 programs, all dropped for the collector'
    }
    if (!/busy/.test(how)) return 'a WebGPU device with 1500 buffers (60 MB) and 150 programs, left idle'
    void (async () => {
      for (;;) {
        await once()
        await new Promise((done) => setTimeout(done, 10))
      }
    })()
    return 'a WebGPU device with 1500 buffers (60 MB) and 150 programs, kept running'
  } catch (e) {
    return `no WebGPU device: ${e instanceof Error ? e.message : e}`
  }
}
