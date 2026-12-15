/**
 * Walrus ivory, as the British Museum photographed the Lewis men: each man wears the photograph of his original.
 * The other side is stained red, as some of the men found on Lewis still faintly are.
 */
import { DoubleSide, MeshPhysicalMaterial, type Texture } from 'three'

/** Vertex attributes: "bake" holds ambient visibility in r, as for the wooden sets. */
export function ivoryMaterial(map: Texture, stained: boolean): MeshPhysicalMaterial {
  const m = new MeshPhysicalMaterial({ map, roughness: 0.42, clearcoat: 0.25, clearcoatRoughness: 0.3, ior: 1.54, shadowSide: DoubleSide })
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
        // the photograph was lit softly in the studio; under the room's light the ivory needs its own brightness back
        diffuseColor.rgb = min(diffuseColor.rgb * 1.4, vec3(1.0));
        ${
          stained
            ? // the stain takes in the soft ivory and less on the polished high points: keep the photograph's light and shade
              `float lum = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
        diffuseColor.rgb = mix(diffuseColor.rgb, lum * vec3(0.95, 0.2, 0.12), 0.88);`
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
  }
  return m
}
