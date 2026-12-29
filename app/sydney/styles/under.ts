import type { StyleDef } from "../painter";
import { palette } from "./tools";

// The void under Sydney, scratched out of black paper: light is where the pen
// has been. Whatever hangs in it is lit up like neon, and fades into the dark the
// further away it is. Far out all round is the wall of the shaft, with stars and
// strokes on it that go past as they fall, and it gets warmer the older things are.
export const UNDER: StyleDef = {
  id: "under",
  name: "Under",
  palette: palette("#080a14", {}),
  sun: { up: 42, bearing: 75 },
  glow: 0.85,
  glowFrom: 0.7,
  ui: { bg: "#0d1120", fg: "#dfe6ff", accent: "#dfe6ff", accentInk: "#0d1120", sky: "#0b0e1b", radius: "4px", border: "1.5px solid #dfe6ff", font: 'Georgia, "Iowan Old Style", serif' },
  glsl: /* glsl */ `
uniform vec4 uWho; // Where the feet are, and how tall they stand.
uniform vec4 uLight; // The light at the bottom: where, and how wide.
uniform vec4 uDeep; // How deep the void is, how fast they are falling, and how far down they are from 0 to 1.
uniform vec3 uTint; // The colour of where they are.
const vec3 NIB = vec3(0.72, 0.79, 1.0); // What shows where the black has been scratched away.
const vec3 DAY = vec3(1.0, 0.93, 0.78);
/** Newer is cold, and older is warm, like a photo that has been in a drawer. */
vec3 age(float y) { return mix(vec3(0.62, 0.72, 1.0), vec3(1.0, 0.74, 0.5), smoothstep(0.1, 0.95, -y / uDeep.x)); }
vec3 heaven(vec3 ray) {
  const float WIDE = 46.0;
  float a = max(1e-4, dot(ray.xz, ray.xz)), b = dot(uEye.xz, ray.xz), c = dot(uEye.xz, uEye.xz) - WIDE * WIDE;
  float t = (-b + sqrt(max(0.0, b * b - a * c))) / a, y = uEye.y + ray.y * t, off = y - uEye.y;
  vec2 to = uEye.xz + ray.xz * t;
  float round = atan(to.x, to.y), g = t * uUnit;
  vec3 pen = age(y);
  // Darker straight down, and up where they came from.
  float dim = exp(-pow(off / 34.0, 2.0)), low = smoothstep(-10.0, -70.0, off);
  vec3 col = mix(vec3(0.02, 0.025, 0.055), pen * vec3(0.05, 0.055, 0.085), dim) * (1.0 - 0.7 * low);
  // The dark round them takes on the colour of where they are.
  col += uTint * 0.075 * exp(-pow(length(vec2(off + 6.0, 0.0)) / 24.0, 2.0)) * (0.5 + 0.5 * noise(vec2(round * 3.0, y * 0.06)));
  // Stars, which are drawn out into lines at full speed.
  float fast = uDeep.y;
  for (int i = 0; i < 2; i++) {
    float cell = i == 0 ? 3.1 : 1.9;
    vec2 q = vec2(round * WIDE / cell, y / cell / (1.0 + 2.6 * fast)), id = floor(q), f = fract(q) - vec2(0.2 + 0.6 * hash(id + 3.0), 0.5);
    float h = hash(id + float(i) * 17.0), size = (0.028 + 0.05 * fract(h * 71.0));
    float d = length(vec2(f.x, f.y / (1.0 + 7.0 * fast)));
    col += mix(NIB, pen, 0.6) * step(i == 0 ? 0.7 : 0.86, h) * smoothstep(size, size * 0.3, d) * (0.6 + 0.4 * sin(uTime * 1.3 + h * 90.0)) * (0.35 + 0.65 * dim) * (1.0 - 0.4 * low);
  }
  // Strokes of the pen, winding down the wall like the water did.
  float wind = y + round * 7.0 + 0.7 * noise(vec2(round * 5.0, y * 0.1)), row = floor(wind / 5.2), in1 = abs(fract(wind / 5.2) - 0.5) * 5.2;
  float broken = smoothstep(0.5, 0.66, noise(vec2(round * 4.5 + row * 7.3, row * 3.1))) * smoothstep(0.3, 0.5, noise(vec2(round * 21.0, row)));
  float line = clamp(uPx * 0.5 + 0.5 - in1 / g, 0.0, 1.0);
  col = mix(col, pen, line * broken * 0.36 * dim);
  return col;
}
/** Daylight, standing in a column over the way out, and a thread of it all the way down the middle from the hole. */
float column(vec3 ray, float far) {
  float along = max(1e-4, dot(ray.xz, ray.xz));
  float t = dot(uLight.xz - uEye.xz, ray.xz) / along, wide = uLight.w * 0.8, sum = 0.0;
  if (t > 0.0 && t < far + wide) {
    float off = length(uLight.xz - uEye.xz - ray.xz * t) / wide, y = uEye.y + ray.y * t - uLight.y;
    sum += (exp(-off * off * 2.2) * 0.55 + exp(-off * off * 14.0) * 0.3) * smoothstep(-1.5, 0.6, y) * exp(-max(0.0, y) * 0.22);
  }
  t = dot(-uEye.xz, ray.xz) / along;
  if (t > 0.0 && t < far) {
    float off = length(uEye.xz + ray.xz * t) / 1.5, y = uEye.y + ray.y * t;
    sum += exp(-off * off * 2.0) * 0.5 * exp(min(0.0, y - 4.0) * 0.075);
  }
  return sum;
}
vec3 paint(Surf s, vec2 uv, vec3 ray) {
  vec2 pt = gl_FragCoord.xy / uPx;
  vec2 waver = (vec2(noise(pt * 0.04), noise(pt * 0.04 + 40.0)) - 0.5) * 2.6 * uPx;
  vec2 at = gl_FragCoord.xy + waver;
  s = surface(ivec2(at));
  float beam = column(ray, s.tag == SKY ? 999.0 : s.far);
  vec3 dark = heaven(ray);
  vec2 e = edges(s, at, max(1.0, uPx * 0.62));
  float line = max(e.x, e.y * 0.72);
  if (s.tag == SKY) return mix(dark, NIB, line * 0.4) + DAY * beam * 0.45;
  float tooth = noise(pt * 1.1) * 0.6 + noise(pt * 0.31) * 0.4;
  // The light comes over the shoulder of whoever is looking, so every island is lit alike.
  vec3 flat1 = normalize(vec3(uLook.x, 0.0, uLook.z) + 1e-5), side = vec3(-flat1.z, 0.0, flat1.x);
  float light = max(0.0, dot(s.n, normalize(vec3(0.0, 0.85, 0.0) - flat1 * 0.75 - side * 0.5)));
  vec3 c = uPal[LAND], pen = NIB;
  float away = smoothstep(17.0, 64.0, s.far);
  if (s.dyed) {
    pen = mix(vec3(0.03, 0.04, 0.09), s.dye, 0.12);
    // Neon, and what it throws on the ground, look the same from every side.
    if (s.tag == FRAME) { c = s.dye * 1.04 + 0.06; line = 0.0; away *= 0.62; }
    else if (s.tag == PAVE) { c = s.dye * (0.97 + 0.06 * tooth); line = 0.0; }
    else {
      c = s.dye * mix(vec3(0.34, 0.37, 0.52), vec3(0.86, 0.85, 0.82), smoothstep(0.05, 0.8, light)) * (0.7 + 0.3 * hollow(s, 0.4)) * (0.95 + 0.07 * tooth);
      // Lit from inside, like the lanterns at Vivid.
      if (s.tag == WHITE) c = s.dye * mix(vec3(0.74, 0.74, 0.84), vec3(1.16, 1.13, 1.06), smoothstep(0.0, 0.7, light)) * (0.82 + 0.18 * hollow(s, 0.3));
      if (s.tag == GOLD) c = max(c, s.dye * 0.9);
      line *= 0.85;
    }
    // Rock, in strokes that go down it.
    if (s.tag == WALL && s.n.y < 0.2) {
      float grain1 = noise(vec2((s.p.x - s.p.z) * 5.0 + s.id, s.p.y * 1.3));
      c *= 0.86 + 0.3 * smoothstep(0.5, 0.7, grain1);
    }
  }
  c = mix(c, pen, clamp(line * (0.8 + 0.3 * tooth), 0.0, 1.0) * 0.94);
  return mix(c, dark, away * 0.94) + DAY * beam * 0.4;
}`,
};
