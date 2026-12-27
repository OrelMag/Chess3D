/**
 * Walrus ivory, as the British Museum photographed the Lewis men: each man wears the photograph of his original.
 * The other side is stained red, as some of the men found on Lewis still faintly are.
 */
import { DoubleSide, MeshPhysicalMaterial, type Texture } from 'three'
import { sharpen } from './fine'

/** the photograph was lit softly in the studio; under the room's light the ivory needs its own brightness back */
const BRIGHTER = 1.4
/** the red of the stain, and how much of the photograph's own colour it covers */
const STAIN = [0.95, 0.2, 0.12]
const STAINED = 0.88
/** how the ivory takes the light, here and in the download for Blender */
export const IVORY = { roughness: 0.42, clearcoat: 0.25, clearcoatRoughness: 0.3, ior: 1.54 }

const linear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
const srgb = (c: number) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055)

/**
 * Bakes into the photograph's pixels (sRGB, four bytes each) what the shader does to it, for a file
 * that cannot carry the shader. The shader works in linear light, so the pixels go there and back.
 */
export function ivoryPixels(data: Uint8ClampedArray, stained: boolean) {
  const table = Array.from({ length: 256 }, (_, i) => linear(i / 255))
  for (let i = 0; i < data.length; i += 4) {
    let rgb = [0, 1, 2].map((k) => Math.min(table[data[i + k]] * BRIGHTER, 1))
    if (stained) {
      const lum = 0.3 * rgb[0] + 0.59 * rgb[1] + 0.11 * rgb[2]
      rgb = rgb.map((c, k) => c + (lum * STAIN[k] - c) * STAINED)
    }
    for (let k = 0; k < 3; k++) data[i + k] = Math.round(srgb(rgb[k]) * 255)
  }
}

/** Vertex attributes: "bake" holds ambient visibility in r, as for the wooden sets. */
export function ivoryMaterial(map: Texture, stained: boolean): MeshPhysicalMaterial {
  const m = new MeshPhysicalMaterial({ map, ...IVORY, shadowSide: DoubleSide })
  // three keys its shader programs on the text of onBeforeCompile, which is the same for both sides
  m.customProgramCacheKey = () => (stained ? 'ivory-stained' : 'ivory')
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 bake;\nvarying vec4 vBake;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBake = bake;')
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vBake;')
      .replace(
        '#include <map_fragment>',
        /* glsl */ `#include <map_fragment>
        diffuseColor.rgb = min(diffuseColor.rgb * ${BRIGHTER.toFixed(2)}, vec3(1.0));
        ${
          stained
            ? // the stain takes in the soft ivory and less on the polished high points: keep the photograph's light and shade
              `float lum = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
        diffuseColor.rgb = mix(diffuseColor.rgb, lum * vec3(${STAIN.map((c) => c.toFixed(2)).join(', ')}), ${STAINED.toFixed(2)});`
            : ''
        }`,
      )
      // the photograph already holds the shade of the cuts: the bake only hides the sky from them
      .replace(
        '#include <aomap_fragment>',
        /* glsl */ `
        float sky = vBake.r;
        reflectedLight.indirectDiffuse *= sky;
        float nv = saturate(dot(geometryNormal, geometryViewDir));
        reflectedLight.indirectSpecular *= computeSpecularOcclusion(nv, sky, material.roughness);
        clearcoatSpecularIndirect *= computeSpecularOcclusion(nv, sky, material.clearcoatRoughness);`,
      )
    sharpen(s)
  }
  return m
}
