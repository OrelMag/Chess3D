/**
 * A WebGPU device without the go network, in a worker as the network's is, for the site's test (`&idle=worker`):
 * whether a device beside the 3D scene, plain or laden as onnxruntime's (`idledevice.ts`), has an iPhone end the page.
 */
import { idleDevice } from './idledevice'

self.onmessage = ({ data }: MessageEvent<string>) => void idleDevice(data).then((said) => postMessage(said))
