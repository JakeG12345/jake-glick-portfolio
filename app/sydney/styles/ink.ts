import type { StyleDef } from "../painter";
import { palette } from "./tools";

// Pen and one pale wash of blue, so the shape of the harbour does the talking.
export const INK: StyleDef = {
  id: "ink",
  name: "Ink",
  palette: palette("#f6f1e6", { WATER: "#bcd9e2" }),
  sun: { up: 42 },
  ui: { bg: "#fbf8f0", fg: "#16203a", accent: "#16203a", accentInk: "#fbf8f0", sky: "#f6f1e6", radius: "4px", border: "1.5px solid #16203a", font: 'Georgia, "Iowan Old Style", serif' },
  glsl: /* glsl */ `
const vec3 PEN = vec3(0.09, 0.12, 0.2);
float weightOf(int t) {
  if (t == DARK) return 1.0;
  if (t == STEEL || t == DECK) return 0.62;
  if (t == TILE || t == SLATE || t == PINE) return 0.5;
  if (t == TREE || t == GREEN || t == RED) return 0.42;
  if (t == GLASS) return 0.36;
  if (t == FOYER) return 0.8;
  if (t == PODIUM || t == ROCK || t == GOLD || t == YELLOW || t == ACCENT) return 0.26;
  if (t == STONE) return 0.18;
  if (t == TOWER || t == PARK) return 0.12;
  return 0.0;
}
vec3 paint(Surf s, vec2 uv, vec3 ray) {
  vec2 pt = gl_FragCoord.xy / uPx;
  vec2 waver = (vec2(noise(pt * 0.04), noise(pt * 0.04 + 40.0)) - 0.5) * 2.6 * uPx;
  vec2 at = gl_FragCoord.xy + waver;
  s = surface(ivec2(at));
  float tooth = noise(pt * 1.1) * 0.6 + noise(pt * 0.31) * 0.4;
  vec3 paper = uPal[LAND] * (0.975 + 0.035 * tooth);
  float away = smoothstep(26.0, 120.0, s.far);
  vec2 e = edges(s, at, max(1.0, uPx * 0.62));
  float line = max(e.x, e.y * 0.72) * mix(1.0, 0.34, away);
  if (s.tag == SKY) {
    // Engraved sky: long broken rules that thin out towards the horizon.
    float up = clamp(s.ray.y * 2.4, 0.0, 1.0);
    float rule = smoothstep(0.62, 0.35, abs(fract(pt.y / 7.0 + noise(vec2(pt.x * 0.006, pt.y * 0.05)) * 1.6) - 0.5) * 7.0 * 0.5);
    rule *= smoothstep(0.46, 0.7, noise(vec2(pt.x * 0.008 + 3.0, pt.y * 0.055))) * up;
    return mix(paper, PEN, max(rule * 0.36, line));
  }
  float g = grain(s);
  vec3 c = paper;
  float mark = 0.0;
  if (s.tag == WATER || s.tag == POOL) {
    float d = max(0.0, -s.shore);
    float pool = noise(s.p.xz * 0.35) * 0.5 + noise(s.p.xz * 0.12 + 9.0) * 0.5;
    c = mix(paper, uPal[WATER], (0.62 + 0.34 * exp(-d * 0.8) + 0.24 * (pool - 0.5)) * mix(1.0, 0.45, away));
    // Rules that follow the shore, spreading out as they leave it.
    float f = sqrt(d) * 3.2, i = floor(f + 0.5);
    float gap = abs(f - i) * 2.0 * sqrt(d) / 3.2 / g;
    float broken = smoothstep(0.32, 0.5, noise(s.p.xz * 1.3 + i * 7.7) + 0.5 * exp(-d * 1.4));
    if (i > 0.5 && i < 8.5) mark = clamp(uPx * 0.42 + 0.5 - gap, 0.0, 1.0) * broken * (0.7 - i * 0.065);
    // The city leaves a shadow of level strokes on the water.
    float dark = 1.0 - sunOn(s);
    mark = max(mark, dark * strokes(s.p.z * 0.94 + s.p.x * 0.34, g, 3.4, 0.7) * 0.6);
    // Little wavelets on the open sea.
    vec2 q = s.p.xz * vec2(0.5, 1.3), cell = floor(q);
    vec2 f2 = fract(q) - 0.5;
    float h = hash(cell);
    float wave = abs(f2.y + 0.1 * sin(f2.x * 9.0 + h * 6.0)) * 0.77 / g;
    mark = max(mark, step(0.72, h) * step(abs(f2.x), 0.24) * clamp(uPx * 0.4 + 0.5 - wave, 0.0, 1.0) * smoothstep(1.6, 4.0, d) * 0.45);
  } else {
    float k = max(0.0, toSun(s)), sh = sunOn(s);
    float light = k * sh;
    float weight = weightOf(s.tag);
    float tone = weight * 0.78 + (1.0 - smoothstep(0.02, 0.55, light)) * (s.tag == SAIL ? 0.34 : 0.42);
    tone += (1.0 - hollow(s, 0.7)) * 0.34;
    vec2 f = onFace(s);
    if (built(s.tag)) {
      vec3 w = panes(s, s.tag == GLASS ? vec2(0.13, 0.17) : vec2(0.17, 0.2), s.tag == GLASS ? vec2(0.12, 0.2) : vec2(0.26, 0.26));
      if (abs(s.n.y) < 0.5) mark = w.x * w.z * (s.tag == GLASS ? 0.5 + 0.4 * step(0.6, w.y) : 0.62);
    }
    if (s.tag == TREE || s.tag == PINE) {
      // Leaves are loops of the pen.
      float n = noise(f * 9.0 + s.id) + 0.5 * noise(f * 19.0);
      mark = smoothstep(0.16, 0.05, abs(fract(n * 2.2 + 0.2 * light) - 0.5)) * (0.35 + 0.5 * tone);
      tone *= 0.72;
    }
    if (s.tag == SAIL) {
      // Tile ribs fan up from the foot.
      float r = abs(fract(s.uv.x * 14.0) - 0.5);
      mark = smoothstep(0.42, 0.5, r) * 0.24 * smoothstep(34.0, 12.0, s.far);
      tone *= 0.8;
    }
    if (s.tag == TILE) mark = strokes(f.x * 0.9 + f.y * 0.43, g, 2.7, 0.8) * 0.6;
    if (s.tag == PARK || s.tag == SAND) {
      vec2 q = s.p.xz * (s.tag == SAND ? 9.0 : 5.0), cell = floor(q);
      float h = hash(cell), d = length(fract(q) - 0.5 + (h - 0.5) * 0.5) / (s.tag == SAND ? 9.0 : 5.0) / g;
      mark = step(s.tag == SAND ? 0.55 : 0.68, h) * clamp(uPx * 0.62 - d + 0.5, 0.0, 1.0) * smoothstep(50.0, 16.0, s.far) * 0.7;
      tone *= 0.55;
    }
    if (s.tag == CLOTH) tone *= 0.4;
    if (s.tag == FOYER) {
      // Mullions left as bare paper between the panes.
      float bars = max(smoothstep(0.4, 0.5, abs(fract(s.uv.x * 11.0) - 0.5)), smoothstep(0.43, 0.5, abs(fract(s.uv.y * 9.0) - 0.5)));
      mark = 0.86 - 0.6 * bars * smoothstep(40.0, 10.0, s.far);
    }
    // The sea wall curves, so it only gets level strokes.
    if (s.tag == ROCK || s.tag == CLOTH) f = vec2(0.0, f.y);
    float slant = f.x * 0.72 + f.y * 0.7, back = f.x * 0.76 - f.y * 0.65;
    float a = strokes(slant, g, 3.6, 0.95) * smoothstep(0.16, 0.44, tone);
    float b = strokes(back, g, 3.6, 0.95) * smoothstep(0.46, 0.72, tone);
    float d = s.tag == ROCK || s.tag == CLOTH ? 0.0 : strokes(f.x + 0.13, g, 2.6, 1.0) * smoothstep(0.74, 0.98, tone);
    if (s.tag == ROCK || s.tag == CLOTH) b = 0.0;
    float hatch = max(a, max(b, d));
    // Far off, hatching becomes an even grey.
    float even = smoothstep(0.012, 0.045, g);
    mark = max(mark, mix(hatch * 0.86, tone * 0.5, even * 0.85));
    if (s.tag == DARK) mark = max(mark, 0.78);
    mark *= mix(1.0, 0.4, away);
    if (s.tag == POOL) c = uPal[WATER];
  }
  float bite = 0.8 + 0.3 * tooth;
  vec3 pen = mix(PEN, vec3(0.42, 0.5, 0.6), away * 0.6);
  c = mix(c, pen, clamp(max(mark * bite, line), 0.0, 1.0) * 0.94);
  return mix(c, paper, smoothstep(70.0, 260.0, s.far) * 0.7);
}`,
};
