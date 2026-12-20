/**
 * Whether the browser has a real graphics card for WebGPU, asked by the page (to say where the go network will run)
 * and by its worker (to choose where it runs). One drawn in software is slower than WebAssembly and does not count.
 * The worker may still choose the processor, if the card answers wrongly or slowly.
 */
export async function hasGraphics(gpu = (navigator as unknown as { gpu?: GpuLike }).gpu): Promise<boolean> {
  const adapter = await gpu?.requestAdapter().catch(() => null)
  return !!adapter && !adapter.isFallbackAdapter && !adapter.info?.isFallbackAdapter
}
interface GpuLike {
  requestAdapter(): Promise<{ isFallbackAdapter?: boolean; info?: { isFallbackAdapter?: boolean } } | null>
}
