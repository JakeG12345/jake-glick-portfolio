import type { StyleDef } from "../painter";
import { WALKING, WEIGHTS } from "./ink";
import { palette } from "./tools";

// The same Sydney again, scratched out of black paper. Light is where the pen
// has been, so what the sun leaves white up there gets the most lines down here.
// Whatever belongs to the old projects is lit up like neon.
export const UNDER: StyleDef = {
  id: "under",
  name: "Under",
  palette: palette("#0b0e1b", { WATER: "#05070f" }),
  sun: { up: 42, bearing: 75 },
  glow: 0.85,
  glowFrom: 0.7,
  ui: { bg: "#0d1120", fg: "#dfe6ff", accent: "#dfe6ff", accentInk: "#0d1120", sky: "#0b0e1b", radius: "4px", border: "1.5px solid #dfe6ff", font: 'Georgia, "Iowan Old Style", serif' },
  glsl: /* glsl */ `
const vec3 NIB = vec3(0.72, 0.79, 1.0); // What shows where the black has been scratched away.
const vec3 HAZE = vec3(0.062, 0.062, 0.145);
const vec3 DAY = vec3(1.0, 0.96, 0.86); // Light from the city above.
const vec3 MOON = vec3(-0.5118, 0.1969, -0.8363);
${WALKING}${WEIGHTS}
vec3 heaven(vec3 ray) {
  float up = clamp(ray.y, 0.0, 1.0);
  vec3 c = mix(HAZE * 1.5, vec3(0.018, 0.023, 0.052), smoothstep(0.0, 0.34, up));
  vec2 q = vec2(atan(ray.x, ray.z) * 44.0, ray.y * 58.0), i = floor(q);
  float h = hash(i), d = length(fract(q) - vec2(0.3 + 0.4 * hash(i + 3.0), 0.3 + 0.4 * hash(i + 8.0)));
  c += NIB * step(0.86, h) * smoothstep(0.05 + 0.07 * fract(h * 71.0), 0.015, d) * (0.65 + 0.35 * sin(uTime * 1.3 + h * 90.0)) * smoothstep(0.0, 0.05, up);
  // A big moon with rings round it, engraved like the rest.
  float m = acos(clamp(dot(ray, MOON), -1.0, 1.0)), a = noise(vec2(ray.y * 34.0, m * 60.0));
  float ring = smoothstep(0.34, 0.5, abs(fract(m * 58.0) - 0.5)) * smoothstep(0.3, 0.07, m) * smoothstep(0.38, 0.6, a);
  c = mix(c, NIB, ring * 0.3);
  vec3 side = normalize(cross(MOON, vec3(0.0, 1.0, 0.0)));
  vec2 on = vec2(dot(ray, side), dot(ray, cross(side, MOON))) / 0.058;
  float marks = smoothstep(0.5, 0.72, fbm(on * 1.8 + 3.0)) * 0.24 + smoothstep(0.2, 1.1, length(on - vec2(0.5, 0.32))) * 0.2;
  return mix(c, vec3(0.93, 0.95, 1.0) * (1.0 - marks), smoothstep(0.0595, 0.057, m));
}
/** The way back up: daylight standing in a column over the hole. */
float column(vec3 ray, float far) {
  vec2 to = uHole.xy - uEye.xz;
  float along = dot(ray.xz, ray.xz), t = dot(to, ray.xz) / max(1e-4, along), wide = uHole.z * 0.36;
  if (t <= 0.0 || t > far + wide) return 0.0;
  float off = length(to - ray.xz * t) / wide, y = uEye.y + ray.y * t;
  return (exp(-off * off * 2.2) * 0.6 + exp(-off * off * 14.0) * 0.4) * smoothstep(-1.5, 1.0, y) * exp(-max(0.0, y) * 0.035);
}
vec3 paint(Surf s, vec2 uv, vec3 ray) {
  vec2 pt = gl_FragCoord.xy / uPx;
  vec2 waver = (vec2(noise(pt * 0.04), noise(pt * 0.04 + 40.0)) - 0.5) * 2.6 * uPx;
  vec2 at = gl_FragCoord.xy + waver;
  s = surface(ivec2(at));
  float tooth = noise(pt * 1.1) * 0.6 + noise(pt * 0.31) * 0.4;
  float away = smoothstep(26.0, 120.0, s.far), beam = column(ray, s.tag == SKY ? 999.0 : s.far);
  vec2 e = edges(s, at, max(1.0, uPx * 0.62));
  float line = max(e.x, e.y * 0.72) * mix(1.0, 0.5, away);
  vec3 pen = NIB;
  if (s.tag == SKY) return mix(heaven(ray), pen, line * 0.7) + DAY * beam * 0.5;
  float g = grain(s), mark = 0.0, light = max(0.0, toSun(s)) * shade(s);
  vec3 c = uPal[LAND];
  // They carry a little light of their own.
  float near = uWho.w > 0.0 ? exp(-dot(s.p - uWho.xyz, s.p - uWho.xyz) / (7.0 * uWho.w * uWho.w)) : 0.0;
  if (s.tag == WATER || s.tag == POOL) {
    float d = max(0.0, -s.shore);
    c = mix(uPal[WATER], uPal[LAND] * 1.5, 0.8 * exp(-d * 0.9));
    float f = sqrt(d) * 3.2, i = floor(f + 0.5), gap = abs(f - i) * 2.0 * sqrt(d) / 3.2 / g;
    float broken = smoothstep(0.32, 0.5, noise(s.p.xz * 1.3 + i * 7.7) + 0.5 * exp(-d * 1.4));
    if (i > 0.5 && i < 8.5) mark = clamp(uPx * 0.42 + 0.5 - gap, 0.0, 1.0) * broken * (0.62 - i * 0.055);
    // The moon lies in broken strokes all the way across the harbour.
    vec2 view = normalize(ray.xz + 1e-5), moon = normalize(MOON.xz);
    float off = atan(view.x * moon.y - view.y * moon.x, dot(view, moon)) / 0.11;
    float glint = strokes(dot(s.p.xz, moon), g, 3.2, 1.3) * smoothstep(0.5, 0.62, noise(vec2(dot(s.p.xz, vec2(-moon.y, moon.x)) * 0.9, dot(s.p.xz, moon) * 2.6 + uTime * 0.35)));
    mark = max(mark, glint * exp(-off * off) * 0.95);
    vec2 q = s.p.xz * vec2(0.5, 1.3), cell = floor(q), f2 = fract(q) - 0.5;
    float h = hash(cell), wave = abs(f2.y + 0.1 * sin(f2.x * 9.0 + h * 6.0)) * 0.77 / g;
    mark = max(mark, step(0.72, h) * step(abs(f2.x), 0.24) * clamp(uPx * 0.4 + 0.5 - wave, 0.0, 1.0) * smoothstep(1.6, 4.0, d) * 0.4);
    for (int i = 0; i < 4; i++) {
      vec4 r = uRings[i];
      if (r.w <= 0.0) continue;
      float q = length(s.p.xz - r.xy), wob = 1.0 + 0.03 * sin(atan(s.p.z - r.y, s.p.x - r.x) * 5.0 + r.z);
      float e = min(abs(q * wob - r.z), min(abs(q * wob - r.z * 0.66), abs(q * wob - r.z * 0.36))) / g;
      mark = max(mark, clamp(uPx * 0.75 + 0.5 - e, 0.0, 1.0) * r.w);
    }
    vec2 behind = wake(s.p, g);
    c = mix(c, NIB * 0.34, behind.y * 0.7);
    mark = max(mark * (1.0 - 0.7 * behind.y), behind.x);
    Swirl w = swirl(s.p, g);
    if (w.k < 1.0) {
      c = mix(c, w.paint * 0.95, w.much * 0.9 * smoothstep(0.0, 0.3, w.k));
      mark = max(mark * smoothstep(0.7, 1.0, w.k), w.line * 0.9);
      c = mix(c, DAY, smoothstep(0.5, 0.1, w.k));
      mark *= smoothstep(0.2, 0.5, w.k);
    }
  } else if (s.dyed) {
    pen = mix(vec3(0.03, 0.04, 0.09), s.dye, 0.12);
    // Neon, and what it throws on the ground, look the same from every side.
    if (s.tag == FRAME) { c = s.dye * 1.04 + 0.06; line = 0.0; }
    else if (s.tag == PAVE) { c = s.dye * (0.97 + 0.06 * tooth); line = 0.0; }
    else {
      // Moonlight, with the night showing in the shadows.
      c = s.dye * mix(vec3(0.34, 0.37, 0.52), vec3(0.8, 0.79, 0.76), smoothstep(0.05, 0.75, light)) * (0.7 + 0.3 * hollow(s, 0.4)) * (0.95 + 0.07 * tooth);
      // Lit from inside, like the lanterns at Vivid.
      if (s.tag == WHITE) c = s.dye * mix(vec3(0.74, 0.74, 0.84), vec3(1.16, 1.13, 1.06), smoothstep(0.0, 0.7, light)) * (0.82 + 0.18 * hollow(s, 0.3));
      if (s.tag == GOLD) c = max(c, s.dye * 0.9);
      line *= 0.85;
    }
    near = 0.0;
  } else {
    float open = hollow(s, 0.7), dark = weightOf(s.tag);
    float tone = light * (0.9 - 0.62 * dark) * open;
    c *= 0.8 + 1.5 * light * open;
    vec2 f = onFace(s);
    if (built(s.tag) && abs(s.n.y) < 0.5) {
      // Somebody is still up here and there.
      vec3 w = panes(s, s.tag == GLASS ? vec2(0.13, 0.17) : vec2(0.17, 0.2), s.tag == GLASS ? vec2(0.12, 0.2) : vec2(0.26, 0.26));
      float on = step(s.tag == GLASS ? 0.5 : s.tag == TOWER ? 0.62 : 0.72, w.y);
      mark = w.x * w.z * on * (0.45 + 0.5 * fract(w.y * 13.0));
      tone *= 0.72;
    }
    if (s.tag == TREE || s.tag == PINE) {
      float n = noise(f * 9.0 + s.id) + 0.5 * noise(f * 19.0);
      mark = smoothstep(0.16, 0.05, abs(fract(n * 2.2 + 0.2 * light) - 0.5)) * (0.16 + 0.55 * light);
      tone *= 0.4;
    }
    if (s.tag == SAIL) {
      float r = abs(fract(s.uv.x * 14.0) - 0.5);
      mark = smoothstep(0.42, 0.5, r) * 0.5 * smoothstep(34.0, 12.0, s.far);
      c = mix(c, NIB * 0.55, 0.25 + 0.6 * light);
    }
    if (s.tag == PARK || s.tag == SAND) {
      vec2 q = s.p.xz * (s.tag == SAND ? 9.0 : 5.0), cell = floor(q);
      float h = hash(cell), d = length(fract(q) - 0.5 + (h - 0.5) * 0.5) / (s.tag == SAND ? 9.0 : 5.0) / g;
      mark = step(s.tag == SAND ? 0.55 : 0.68, h) * clamp(uPx * 0.62 - d + 0.5, 0.0, 1.0) * smoothstep(50.0, 16.0, s.far) * 0.55;
    }
    // Open ground stays black, or nothing would stand out from it.
    if (s.tag == LAND || s.tag == PARK || s.tag == SAND || s.tag == PAVE) tone *= 0.2;
    if (s.tag == FOYER) {
      float bars = max(smoothstep(0.4, 0.5, abs(fract(s.uv.x * 11.0) - 0.5)), smoothstep(0.43, 0.5, abs(fract(s.uv.y * 9.0) - 0.5)));
      c = mix(c, NIB * 0.8, 0.75 * (1.0 - bars * smoothstep(40.0, 10.0, s.far)));
    }
    if (s.tag == ROCK || s.tag == CLOTH) f = vec2(0.0, f.y);
    float slant = f.x * 0.72 + f.y * 0.7, back = f.x * 0.76 - f.y * 0.65;
    float a = strokes(slant, g, 3.6, 0.9) * smoothstep(0.14, 0.42, tone);
    float b = s.tag == ROCK || s.tag == CLOTH ? 0.0 : strokes(back, g, 3.6, 0.9) * smoothstep(0.46, 0.74, tone);
    mark = max(mark, mix(max(a, b) * 0.62, tone * 0.42, smoothstep(0.012, 0.045, g) * 0.85));
    mark *= mix(1.0, 0.5, away);
    if (s.tag == POOL) c = NIB * 0.3;
  }
  c *= 1.0 + 1.6 * near;
  float bite = 0.8 + 0.3 * tooth;
  c = mix(c, pen, clamp(max(mark * bite, line * (0.62 + 0.38 * near)), 0.0, 1.0) * 0.94);
  c = mix(c, HAZE * 1.4, smoothstep(46.0, 230.0, s.far) * 0.8);
  return c + DAY * beam * 0.5;
}`,
};
