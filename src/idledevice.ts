/**
 * Asks for a WebGPU device and keeps it, doing nothing with it but one small buffer, so that the device is truly made.
 * Says how it went. For the site's test, on the page's thread or in a worker (`idle.worker.ts`). No DOM.
 */
interface Gpu {
  requestAdapter(): Promise<{ requestDevice(): Promise<{ createBuffer(d: { size: number; usage: number }): unknown; lost: Promise<{ message?: string; reason?: string }> }> } | null>
}
const kept: unknown[] = []

export async function idleDevice(): Promise<string> {
  try {
    const adapter = await (navigator as unknown as { gpu?: Gpu }).gpu?.requestAdapter()
    if (!adapter) return 'no WebGPU here'
    const device = await adapter.requestDevice()
    // COPY_DST | STORAGE
    kept.push(device, device.createBuffer({ size: 1024, usage: 0x8 | 0x80 }))
    return 'a WebGPU device had, and left idle'
  } catch (e) {
    return `no WebGPU device: ${e instanceof Error ? e.message : e}`
  }
}
