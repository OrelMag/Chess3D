import { describe, expect, it } from 'vitest'
import { ivoryPixels } from '../src/scene/ivory'

const pixel = (r: number, g: number, b: number, stained: boolean) => {
  const data = new Uint8ClampedArray([r, g, b, 255])
  ivoryPixels(data, stained)
  return [...data]
}

describe('the photographs baked for Blender', () => {
  it('brighten the ivory as the shader does, and keep white white', () => {
    const [r] = pixel(128, 128, 128, false)
    // 128 is 0.216 in linear light; 1.4 times that is 0.302, about 149 in sRGB
    expect(r).toBeCloseTo(149, -1)
    expect(pixel(255, 255, 255, false)).toEqual([255, 255, 255, 255])
  })
  it('stain the other side red, keeping the light and shade', () => {
    const light = pixel(200, 190, 170, true)
    const dark = pixel(90, 85, 75, true)
    expect(light[0]).toBeGreaterThan(light[1] * 1.5)
    expect(light[0]).toBeGreaterThan(dark[0])
    expect(light[3]).toBe(255)
  })
})
