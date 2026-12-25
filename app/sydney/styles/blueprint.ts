import type { StyleDef } from "../painter";
import { palette } from "./tools";

// White lines on blue. Depth lines in the harbour, floor lines on the towers.
export const BLUEPRINT: StyleDef = {
  id: "blueprint",
  name: "Blueprint",
  sun: { up: 42 },
  palette: palette("#1b4fa0", { WATER: "#123a80" }),
  ui: { bg: "#0d3478", fg: "#eaf3ff", accent: "#eaf3ff", accentInk: "#0d3478", sky: "#123c85", radius: "0px", border: "1px solid rgba(234, 243, 255, 0.65)", font: 'ui-monospace, "SF Mono", Menlo, Consolas, monospace' },
  glsl: /* glsl */ `
vec3 paint(Surf s, vec2 uv, vec3 ray) {
  vec2 pt = gl_FragCoord.xy / uPx;
  vec3 sheet = vec3(0.07, 0.235, 0.52) * (0.94 + 0.1 * noise(pt * 0.9) + 0.1 * (noise(pt * 0.012) - 0.5));
  vec3 chalk = vec3(0.9, 0.95, 1.0);
  float away = smoothstep(24.0, 110.0, s.far);
  vec2 e = edges(s, gl_FragCoord.xy, max(1.0, uPx * 0.55));
  float line = max(e.x, e.y * 0.62) * mix(1.0, 0.36, away);
  float ink = 0.0;
  vec3 c = sheet;
  if (s.tag == SKY) {
    vec2 g = abs(fract(pt / 26.0) - 0.5) * 26.0;
    ink = max(step(12.5, g.x), step(12.5, g.y)) * 0.1;
    return mix(c * 0.92, chalk, max(ink, line));
  }
  float g = grain(s);
  if (s.tag == WATER) {
    float d = -s.shore;
    c = sheet * mix(0.92, 0.6, 1.0 - exp(-d * 0.5));
    // Soundings: one line for every step deeper.
    float f = pow(d, 0.62) * 2.4, i = floor(f + 0.5);
    float gap = abs(f - i) / (2.4 * 0.62 * pow(max(d, 0.02), -0.38)) / g;
    if (i > 0.5 && i < 12.5) ink = clamp(uPx * 0.42 + 0.5 - gap, 0.0, 1.0) * (0.55 - 0.035 * i) * (mod(i, 4.0) < 0.5 ? 1.35 : 0.8);
    ink = max(ink, (1.0 - sunOn(s)) * strokes(s.p.x * 0.7 + s.p.z * 0.7, g, 4.0, 0.6) * 0.4);
  } else {
    float k = max(0.0, toSun(s)) * sunOn(s);
    vec2 f = onFace(s);
    c = sheet * (s.tag == LAND || s.tag == PAVE || s.tag == SAND ? 1.12 : s.tag == PARK ? 1.02 : 1.2) + vec3(0.02, 0.05, 0.1) * k;
    if (s.tag == SAIL || s.tag == WHITE) c = mix(c, vec3(0.42, 0.62, 0.9), 0.4 + 0.35 * k);
    if (built(s.tag) && abs(s.n.y) < 0.5) {
      float floors = strokes(f.y, g, 3.2, 0.6);
      float bays = strokes(f.x, g, 5.0, 0.5);
      ink = max(floors * 0.42, bays * 0.22);
      c = mix(c, vec3(0.2, 0.42, 0.76), 0.3 * k);
    }
    if (s.tag == SAIL) {
      float ribs = smoothstep(0.44, 0.5, abs(fract(s.uv.x * 14.0) - 0.5)), rows = smoothstep(0.45, 0.5, abs(fract(s.uv.y * 10.0) - 0.5));
      ink = max(ribs, rows * 0.6) * 0.5 * smoothstep(40.0, 10.0, s.far);
    }
    if (s.tag == PARK) ink = strokes(s.p.x * 0.7 - s.p.z * 0.7, g, 5.0, 0.5) * 0.22;
    if (s.tag == FOYER || s.tag == DARK) c = sheet * 0.55;
    if (s.tag == FOYER) ink = max(smoothstep(0.42, 0.5, abs(fract(s.uv.x * 11.0) - 0.5)), smoothstep(0.44, 0.5, abs(fract(s.uv.y * 9.0) - 0.5))) * 0.5;
    if (s.tag == TILE || s.tag == SLATE) ink = strokes(f.x + f.y * 0.3, g, 3.4, 0.5) * 0.3;
    if (s.tag == TREE || s.tag == PINE) { c = sheet * 1.06; ink = smoothstep(0.62, 0.7, noise(f * 11.0 + s.id)) * 0.2; }
    ink = max(ink, (1.0 - smoothstep(0.0, 0.3, k)) * strokes(f.x * 0.7 + f.y * 0.7, g, 4.0, 0.6) * 0.3 * (abs(s.n.y) > 0.6 ? 1.0 : 0.0));
    ink *= mix(1.0, 0.35, away);
  }
  // Survey grid over the ground and the water.
  if (abs(s.n.y) > 0.7 && s.p.y < 1.6) {
    vec2 q = abs(fract(s.p.xz / 8.0) - 0.5) * 8.0;
    float w = 4.0 - max(q.x, q.y);
    ink = max(ink, clamp(uPx * 0.45 + 0.5 - w / g, 0.0, 1.0) * 0.26);
  }
  c = mix(c, chalk, clamp(max(ink, line) * (0.86 + 0.2 * noise(pt * 0.7)), 0.0, 1.0));
  return mix(c, sheet * 0.92, smoothstep(80.0, 240.0, s.far) * 0.8);
}`,
};
