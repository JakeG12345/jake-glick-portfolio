import type { StyleDef } from "../painter";
import { palette } from "./tools";

// Wet washes over loose pencil, with the paper left bare for the brightest parts.
export const WATERCOLOUR: StyleDef = {
  id: "watercolour",
  name: "Watercolour",
  sun: { up: 42 },
  palette: palette("#dcd3c4", {
    WATER: "#6fb2c9", LAND: "#ecdfc2", PARK: "#a9c274", SAND: "#f3dd9f", ROCK: "#cda878", PAVE: "#e9e0d0", GLASS: "#a9c3d2", TOWER: "#ded2c0", STONE: "#e3c393", TILE: "#dd8157", SLATE: "#b9b7b8", WALL: "#f3e7cf",
    STEEL: "#7a8797", DECK: "#8d8f97", SAIL: "#fbf8f0", FOYER: "#7189a3", PODIUM: "#dcae92", TREE: "#7ea457", PINE: "#5c8a62", GOLD: "#eebb4a", WHITE: "#fbf7ee", GREEN: "#4c9072", YELLOW: "#f6d05e", RED: "#dc5b46",
    CLOTH: "#fffdf6", DARK: "#5a5a66", GRAVE: "#f6f2e8", POOL: "#5ec3cb", ACCENT: "#ef7f55",
  }),
  ui: { bg: "rgba(253, 250, 242, 0.95)", fg: "#2f3b55", accent: "#2f7390", accentInk: "#ffffff", sky: "#f9f5ea", radius: "14px", border: "0", font: '"Iowan Old Style", Palatino, "Palatino Linotype", Georgia, serif' },
  glsl: /* glsl */ `
vec2 wander(vec2 q) { return vec2(noise(q), noise(q + 37.0)) - 0.5; }
vec3 paint(Surf s, vec2 uv, vec3 ray) {
  vec2 pt = gl_FragCoord.xy / uPx;
  vec2 at = gl_FragCoord.xy + (wander(pt * 0.028) * 7.0 + wander(pt * 0.13) * 2.4) * uPx;
  s = surface(ivec2(at));
  float tooth = noise(pt * 1.25) * 0.55 + noise(pt * 0.6 + 9.0) * 0.45;
  vec3 paper = vec3(0.988, 0.976, 0.945) * (0.965 + 0.05 * tooth);
  // Look around: colours run into each other, and pigment settles at the rim of a wash.
  vec3 near = vec3(0.0);
  float rim = 0.0;
  for (int i = 0; i < 6; i++) {
    float t = float(i) * 1.0472 + 0.3;
    Surf q = surface(ivec2(at + vec2(cos(t), sin(t)) * (i % 2 == 0 ? 3.0 : 7.5) * uPx));
    near += (q.tag == SKY ? vec3(0.93, 0.95, 0.95) : uPal[q.tag]) / 6.0;
    rim += (q.tag != s.tag || q.id != s.id ? 1.0 : 0.0) / 6.0;
  }
  vec3 col;
  float load = 1.0;
  float line = 0.0;
  if (s.tag == SKY) {
    float up = clamp(s.ray.y * 1.9, 0.0, 1.0);
    vec2 q = s.ray.xz / (max(0.0, s.ray.y) + 0.22);
    float cloud = smoothstep(0.42, 0.6, fbm(q * 1.15 + 5.0));
    col = mix(vec3(0.985, 0.9, 0.8), vec3(0.5, 0.72, 0.86), smoothstep(0.04, 0.75, up));
    load = mix(0.5, 1.05, up) * (1.0 - 0.86 * cloud) * (0.7 + 0.6 * fbm(pt * 0.011));
    load += 0.24 * smoothstep(0.09, 0.0, abs(fbm(q * 1.15 + 5.0) - 0.42)) * up;
    near = col;
    rim = 0.0;
  } else {
    col = uPal[s.tag];
    vec2 e = edges(s, at, max(1.0, uPx * 0.6));
    float away = smoothstep(24.0, 105.0, s.far);
    float broken = smoothstep(0.22, 0.6, noise(pt * 0.045 + 3.0));
    line = max(e.x * 0.72, e.y * 0.42) * (0.35 + 0.65 * broken) * mix(1.0, 0.3, away);
    vec2 f = onFace(s);
    float k = max(0.0, toSun(s));
    float sh = s.lamp ? 1.0 : lit(s.p + vec3(wander(s.p.xz * 1.4).x, 0.0, wander(s.p.xz * 1.4).y) * 0.16, s.n);
    float shade = 1.0 - smoothstep(0.02, 0.5, k * sh);
    if (s.tag == WATER) {
      float d = -s.shore;
      float pool = fbm(s.p.xz * vec2(0.22, 0.3) + 2.0);
      col = mix(vec3(0.6, 0.83, 0.8), col, smoothstep(0.0, 1.5, d));
      col = mix(col, vec3(0.28, 0.5, 0.68), smoothstep(1.0, 7.0, d) * 0.6);
      load = 0.5 + 0.95 * pool + 0.3 * exp(-d * 7.0);
      // Strokes of dry brush leave sparkles of paper.
      float dry = noise(vec2(dot(s.p.xz, normalize(vec2(-s.ray.z, s.ray.x))) * 0.9, dot(s.p.xz, normalize(s.ray.xz)) * 4.6));
      load *= 1.0 - 0.7 * smoothstep(0.72, 0.88, dry + 0.18 * tooth) * smoothstep(0.6, 2.4, d) * smoothstep(75.0, 30.0, s.far);
      load += (1.0 - sh) * 0.75;
      load *= mix(1.0, 0.5, away);
    } else {
      float r = hash1(s.id * 2.3 + float(s.tag));
      float vary = fbm(f * (s.tag == LAND || s.tag == PARK || s.tag == SAND || s.tag == PAVE ? 0.55 : 1.3) + s.id * 1.7);
      if (built(s.tag) || s.tag == TREE || s.tag == TILE) col = mix(col, col.brg * 0.25 + col * 0.78, r * 0.5);
      load = 0.45 + 1.05 * vary;
      if (abs(s.n.y) > 0.6 && sh > 0.5 && (built(s.tag) || s.tag == SLATE)) load *= 0.35;
      if (s.tag == SAIL || s.tag == WHITE || s.tag == CLOTH || s.tag == GRAVE) load *= 0.3;
      if (s.tag == TREE || s.tag == PINE) {
        float leaf = noise(f * 8.0 + s.id);
        load = 0.55 + 1.2 * leaf * (0.5 + 0.7 * shade);
      }
      if (built(s.tag) && abs(s.n.y) < 0.5) {
        vec3 w = panes(s, vec2(0.17, 0.2), vec2(0.27, 0.27));
        load += w.x * w.z * (0.25 + 0.75 * w.y) * 0.85;
      }
      if (s.tag == SAIL) line = max(line, smoothstep(0.44, 0.5, abs(fract(s.uv.x * 14.0) - 0.5)) * 0.16 * smoothstep(30.0, 10.0, s.far));
      if (s.tag == FOYER) load = 1.0 + 0.8 * s.uv.y + 0.5 * vary;
      load *= mix(1.0, 0.55, away);
    }
    // One cool transparent wash for every shadow.
    vec3 cool = mix(vec3(0.6, 0.64, 0.8), vec3(0.73, 0.77, 0.87), away);
    if (s.tag != WATER) {
      float w = shade * (0.72 + 0.5 * fbm(f * 0.9 + 11.0)) + (1.0 - hollow(s, 0.8)) * 0.5;
      paper *= pow(cool, vec3(w * (s.tag == SAIL ? 0.8 : 0.95)));
    }
  }
  vec3 tint = mix(col, near, 0.34 * smoothstep(0.0, 0.5, rim) + 0.08);
  float settle = rim * (1.0 - rim) * 4.0;
  float body = max(0.0, load + settle * 0.3 + (tooth - 0.5) * 0.42);
  vec3 c = paper * pow(tint, vec3(body * 1.12));
  c = mix(c, vec3(0.27, 0.27, 0.34), line * (0.6 + 0.5 * tooth));
  // Rough edge where the brush stopped.
  vec2 size = uRes / uPx, m = min(pt, size - pt);
  float edge = min(m.x, m.y) - 6.0 - 8.0 * noise(pt * 0.018) - 2.2 * noise(pt * 0.11);
  vec3 bare = vec3(0.988, 0.976, 0.945) * (0.965 + 0.05 * tooth);
  c *= 1.0 - 0.1 * smoothstep(5.0, 0.0, abs(edge - 1.5));
  return mix(bare, c, smoothstep(-1.2, 1.2, edge));
}`,
};
