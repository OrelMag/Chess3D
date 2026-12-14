/**
 * Shadows of a window instead of a point.
 *
 * Replaces three's shadow lookup.  With a wide radius one picture already has the soft
 * shadow that the averaged still picture converges to: sharp where a piece meets the
 * board and wider with distance.  So nothing jumps when one gives way to the other.
 */
import { ShaderChunk } from 'three'

/** size of the window that lights the board, as a share of its distance: across and up */
export const WINDOW = [0.104, 0.156] as const
export const SHADOW_HALF = 9
export const SHADOW_NEAR = 1
export const SHADOW_FAR = 32
/** shadow radius that asks for the whole window; smaller ones are plain filter widths in texels */
export const WHOLE_WINDOW = 100

const spread = WINDOW.map((w) => ((w * (SHADOW_FAR - SHADOW_NEAR)) / (2 * SHADOW_HALF)).toFixed(5)).join(', ')

const lookup = /* glsl */ `
#if ! defined( SHADOWMAP_TYPE_PCF ) && ! defined( SHADOWMAP_TYPE_VSM )
  vec2 spiral(int i, float count, float turn) {
    float a = float(i) * 2.39996323 + turn;
    return sqrt((float(i) + 0.5) / count) * vec2(cos(a), sin(a));
  }
  float getShadow(sampler2D map, vec2 size, float intensity, float bias, float radius, vec4 coord) {
    vec3 at = coord.xyz / coord.w;
    at.z += bias;
    if (any(lessThan(at.xy, vec2(0.0))) || any(greaterThan(at, vec3(1.0)))) return 1.0;
    float turn = 6.2831853 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    float lit = 0.0;
    if (radius < ${WHOLE_WINDOW.toFixed(1)}) {
      for (int i = 0; i < 4; i++) lit += step(at.z, textureLod(map, at.xy + spiral(i, 4.0, turn) * radius / size, 0.0).r);
      return mix(1.0, lit * 0.25, intensity);
    }
    // how far an edge of the shadow spreads for each unit of depth between caster and surface
    const vec2 spread = vec2(${spread});
    // nothing on the board stands further than this from the surface it shades
    const float deepest = 0.1;
    float above = 0.0, found = 0.0;
    for (int i = 0; i < NEAR_TAPS; i++) {
      vec2 o = spiral(i, float(NEAR_TAPS), turn);
      o *= length(o) * deepest; // closer together towards the middle, where close casters are
      float gap = at.z - textureLod(map, at.xy + o * spread, 0.0).r;
      // a caster counts only if it stands inside the cone of light, which keeps curved wood from shading itself
      if (gap > length(o)) { above += gap; found += 1.0; }
    }
    // a thin edge close by can slip between the taps
    for (int i = 0; i < 4; i++) {
      float gap = at.z - textureLod(map, at.xy + spiral(i, 4.0, turn) * 2.0 / size, 0.0).r;
      if (gap > 0.0) { above += gap; found += 1.0; }
    }
    if (found < 0.5) return 1.0;
    float gap = above / found;
    vec2 reach = max(gap * spread, 2.5 / size);
    for (int i = 0; i < WIDE_TAPS; i++) {
      vec2 o = spiral(i, float(WIDE_TAPS), turn);
      lit += step(at.z - 0.35 * length(o) * gap, textureLod(map, at.xy + o * reach, 0.0).r);
    }
    // at the rim of a shadow few taps find a caster; trust them by their number, or the rim turns grainy
    return mix(1.0, lit / float(WIDE_TAPS), intensity * smoothstep(0.0, 5.0, found));
  }
#endif
`

/** Call once, before anything is drawn. */
export function installShadows(modest: boolean) {
  const taps = `#define NEAR_TAPS ${modest ? 12 : 28}\n#define WIDE_TAPS ${modest ? 14 : 36}\n`
  // three's own version for this kind of shadow map steps aside for the one above
  const plain = /#else[^\n]*\n(?=\s*float getShadow\( sampler2D shadowMap)/
  const next = /#if NUM_SUN_LIGHT_SHADOWS > 0\s*float getSunShadow\(/
  const chunk = ShaderChunk.shadowmap_pars_fragment
  if (!plain.test(chunk) || !next.test(chunk)) throw new Error('three has changed its shadow shader')
  ShaderChunk.shadowmap_pars_fragment = chunk
    .replace(plain, '#elif defined( NEVER )\n')
    .replaceAll('uniform sampler2D directionalShadowMap', 'uniform highp sampler2D directionalShadowMap')
    .replace(next, (m) => taps + lookup + m)
}
