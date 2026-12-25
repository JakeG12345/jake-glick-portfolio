import type { StyleDef } from "../painter";
import { palette } from "./tools";

// Loud harbour colour laid on with a fat brush.
export const PAINTED: StyleDef = {
  id: "painted",
  sharp: 1.5,
  name: "Painted",
  sun: { up: 42 },
  palette: palette("#f7c8a0", {
    WATER: "#1b6fd0", LAND: "#f6b26b", PARK: "#3fae5a", SAND: "#ffe07a", ROCK: "#e0662e", PAVE: "#f5c9b0", GLASS: "#3aa7d8", TOWER: "#f3a7b8", STONE: "#f2a33c", TILE: "#e8452f", SLATE: "#8a6fc0", WALL: "#fff0c9",
    STEEL: "#1a2a6c", DECK: "#22307a", SAIL: "#fffdf4", FOYER: "#2a48b0", PODIUM: "#ef7f6a", TREE: "#1f8f5a", PINE: "#127050", GOLD: "#ffc82e", WHITE: "#fffdf4", GREEN: "#0f8a5f", YELLOW: "#ffd23f", RED: "#e8303a",
    CLOTH: "#fffdf4", DARK: "#18205a", GRAVE: "#fffdf4", POOL: "#19c3d6", ACCENT: "#ff5a8a",
  }),
  ui: { bg: "#fffdf4", fg: "#16205c", accent: "#d92a60", accentInk: "#ffffff", sky: "#1b6fd0", radius: "18px", border: "2.5px solid #16205c", font: '"Avenir Next", Avenir, "Segoe UI", sans-serif' },
  glsl: /* glsl */ `
vec3 colour(Surf s) {
  if (s.tag == SKY) {
    float up = max(0.0, s.ray.y) + 0.05 * (noise(vec2(atan(s.ray.x, s.ray.z) * 6.0, s.ray.y * 9.0)) - 0.5);
    vec3 c = mix(vec3(1.0, 0.87, 0.42), vec3(1.0, 0.56, 0.36), smoothstep(0.02, 0.16, up));
    c = mix(c, vec3(0.98, 0.45, 0.58), smoothstep(0.14, 0.3, up));
    return mix(c, vec3(0.3, 0.55, 0.92), smoothstep(0.32, 0.6, up));
  }
  vec3 c = uPal[s.tag];
  float r = hash1(s.id * 2.7 + 0.3);
  if (s.tag == TOWER || s.tag == GLASS) {
    float h = r * 6.0;
    c = h < 1.0 ? vec3(1.0, 0.78, 0.2) : h < 2.0 ? vec3(0.98, 0.46, 0.55) : h < 3.0 ? vec3(0.15, 0.7, 0.78) : h < 4.0 ? vec3(0.98, 0.55, 0.22) : h < 5.0 ? vec3(0.62, 0.5, 0.86) : vec3(0.25, 0.5, 0.88);
  }
  float k = max(0.0, toSun(s)), sh = sunOn(s);
  float light = k * sh;
  if (s.tag == WATER) {
    float d = -s.shore;
    c = mix(vec3(0.16, 0.78, 0.8), vec3(0.1, 0.42, 0.84), smoothstep(0.2, 2.6, d + noise(s.p.xz * 0.8)));
    c = mix(c, vec3(0.1, 0.24, 0.68), smoothstep(3.0, 9.0, d + 3.0 * noise(s.p.xz * 0.35)) * 0.75);
    float h = noise(s.p.xz * vec2(1.3, 1.3) + 5.0), close = smoothstep(46.0, 20.0, s.far);
    c = mix(c, vec3(0.45, 0.88, 0.92), smoothstep(0.72, 0.8, h) * (0.35 + 0.65 * close));
    c = mix(c, vec3(1.0, 0.62, 0.66), smoothstep(0.82, 0.86, noise(s.p.xz * 1.1 + 40.0)) * 0.9 * close);
    return mix(c, vec3(0.12, 0.14, 0.5), (1.0 - sh) * 0.5);
  }
  if (s.tag == LAND) c = mix(c, vec3(0.99, 0.82, 0.45), noise(s.p.xz * 0.5));
  if (s.tag == PARK) c = mix(c, vec3(0.7, 0.84, 0.25), noise(s.p.xz * 0.7) * 0.8);
  if (s.tag == TREE) c = mix(c, vec3(0.45, 0.78, 0.2), r * 0.8);
  vec3 shade = s.tag == SAIL || s.tag == WHITE ? vec3(0.55, 0.62, 0.95) : mix(c * vec3(0.5, 0.42, 0.72), vec3(0.24, 0.2, 0.62), 0.35);
  c = mix(shade, c, smoothstep(0.04, 0.34, light));
  if (s.tag == SAIL) c = mix(c, vec3(1.0, 0.88, 0.55), smoothstep(0.7, 0.95, light) * 0.35);
  return mix(c, vec3(1.0, 0.72, 0.6), smoothstep(45.0, 170.0, s.far) * 0.62);
}
vec3 paint(Surf s, vec2 uv, vec3 ray) {
  vec2 pt = gl_FragCoord.xy / uPx;
  vec3 c = colour(s) * 0.9;
  float relief = 0.0;
  // A smaller brush for the view from high up.
  float high = smoothstep(10.0, 34.0, uEye.y);
  for (int layer = 0; layer < 2; layer++) {
    float size = layer == 0 ? mix(15.0, 8.0, high) : mix(8.0, 4.6, high);
    vec2 cell = floor(pt / size);
    float top = -1.0;
    vec3 best = c;
    float cover = 0.0, bump = 0.0;
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
      vec2 q = cell + vec2(i, j);
      float h = hash(q + float(layer) * 57.0), h2 = hash(q + 91.0 + float(layer) * 13.0);
      vec2 mid = (q + 0.5 + (vec2(h, h2) - 0.5) * 0.8) * size;
      Surf m = surface(ivec2(mid * uPx));
      // Which way the brush went: level on water, upright on towers, loose elsewhere.
      float turn = m.tag == WATER ? 0.12 : m.tag == SKY ? 0.25 + 0.5 * sin(mid.x * 0.012 + mid.y * 0.02) : built(m.tag) && abs(m.n.y) < 0.5 ? 1.5 : m.tag == SAIL ? 0.95 : m.tag == TREE ? h2 * 3.0 : 0.3;
      turn += (h2 - 0.5) * 0.5;
      vec2 dir = vec2(cos(turn), sin(turn)), off = pt - mid;
      vec2 l = vec2(dot(off, dir), dot(off, vec2(-dir.y, dir.x))) / (size * vec2(1.15, 0.46));
      float hair = noise(vec2(l.y * 7.0 + h * 40.0, l.x * 1.4));
      float in2 = smoothstep(1.0, 0.72, length(l) + (hair - 0.5) * 0.34);
      // Fine things such as cables and masts must not be painted over.
      if (layer == 0 && m.tag != s.tag && (s.tag == STEEL || s.tag == SAIL)) in2 = 0.0;
      if (m.tag != s.tag && layer == 1) in2 *= 0.35;
      if (in2 > 0.04 && h + in2 * 0.2 > top) {
        top = h + in2 * 0.2;
        best = colour(m) * (0.93 + 0.14 * hair + 0.08 * (h2 - 0.5));
        cover = in2;
        bump = hair;
      }
    }
    c = mix(c, best, cover * (layer == 0 ? 0.94 : 0.86));
    relief = mix(relief, bump, cover);
  }
  c *= 0.95 + 0.12 * relief;
  // Loose dark contour over the top.
  vec2 at = gl_FragCoord.xy + (vec2(noise(pt * 0.05), noise(pt * 0.05 + 20.0)) - 0.5) * 5.0 * uPx;
  Surf q = surface(ivec2(at));
  vec2 e = edges(q, at, max(1.0, uPx * 1.0));
  float dry = smoothstep(0.2, 0.5, noise(pt * 0.09 + 7.0));
  float line = max(e.x, e.y * 0.55 * smoothstep(34.0, 16.0, q.far)) * (0.55 + 0.45 * dry) * mix(1.0, 0.2, smoothstep(22.0, 80.0, q.far));
  return mix(c, vec3(0.08, 0.1, 0.36), line * 0.86);
}`,
};
