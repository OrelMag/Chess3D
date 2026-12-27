/**
 * A WebGPU device that does nothing, in a worker as the go network's is, for the site's test (`&idle=worker`): whether
 * the device alone, beside the 3D scene, has an iPhone end the page, with no network at all.
 */
import { idleDevice } from './idledevice'

void idleDevice().then((said) => postMessage(said))
