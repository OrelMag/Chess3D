/**
 * Contact shading.  Each piece is treated as an upright cylinder and darkens the
 * surface it stands on by the share of sky it hides.  It is analytic, so it neither
 * flickers nor swims the way screen-space occlusion does.
 */
import { Vector4 } from 'three'

export const MAX_OCCLUDERS = 40
export const occluders = {
  /** x, z, radius, height; a negative radius marks a piece standing on the table */
  list: { value: Array.from({ length: MAX_OCCLUDERS }, () => new Vector4(0, 0, 0, 0)) },
  count: { value: 0 },
}

export const occlusionGLSL = /* glsl */ `
uniform vec4 occluderList[${MAX_OCCLUDERS}];
uniform int occluderCount;
float skyVisible(vec2 p, float level) {
  float v = 1.0;
  for (int i = 0; i < occluderCount; i++) {
    vec4 o = occluderList[i];
    if (o.z * level <= 0.0) continue;
    float r = abs(o.z);
    float d = length(p - o.xy);
    if (d > 3.5) continue;
    float e = max(d, r * 1.02);
    float wide = asin(min(r / e, 1.0)) / 3.14159;
    float tall = 1.0 - e / sqrt(e * e + o.w * o.w);
    v *= 1.0 - min(0.92, wide * tall * 1.55) * (1.0 - smoothstep(2.4, 3.5, d));
    v *= mix(0.25, 1.0, smoothstep(r * 0.86, r * 1.16, d));
  }
  return v;
}
`
