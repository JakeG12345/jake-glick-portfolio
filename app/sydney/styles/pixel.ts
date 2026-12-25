import type { StyleDef } from "../painter";
import { palette } from "./tools";

// A 16-bit city game: chunky pixels, three shades each, checkerboard dithering.
export const PIXEL: StyleDef = {
  id: "pixel",
  name: "Pixel game",
  cell: 2,
  soft: 0,
  sun: { up: 42 },
  palette: palette("#c9c2b4", {
    WATER: "#2f7fd0", LAND: "#8fc85a", PARK: "#5fb04a", SAND: "#f6dd8c", ROCK: "#a8754a", PAVE: "#cfc9bd", GLASS: "#6fb0e6", TOWER: "#d9d4cc", STONE: "#d8a868", TILE: "#e2603c", SLATE: "#8b90a6", WALL: "#fbeccb",
    STEEL: "#5b6b8c", DECK: "#4b5168", SAIL: "#ffffff", FOYER: "#a5622c", PODIUM: "#d98d6c", TREE: "#3f9440", PINE: "#2a7048", GOLD: "#f8c23a", WHITE: "#ffffff", GREEN: "#1f7a52", YELLOW: "#ffd84a", RED: "#e23c36",
    CLOTH: "#ffffff", DARK: "#33354a", GRAVE: "#f2f2f8", POOL: "#4fdcf0", ACCENT: "#ff7a3a",
  }),
  ui: { bg: "#ffffff", fg: "#23263d", accent: "#cf2f2a", accentInk: "#ffffff", sky: "#5aa7ec", radius: "0px", border: "3px solid #23263d", font: 'ui-monospace, "SF Mono", Menlo, Consolas, monospace' },
  glsl: /* glsl */ `
const float DITHER[16] = float[16](0.0, 8.0, 2.0, 10.0, 12.0, 4.0, 14.0, 6.0, 3.0, 11.0, 1.0, 9.0, 15.0, 7.0, 13.0, 5.0);
vec3 snap(vec3 c, float d) { return floor(c * 13.0 + d) / 13.0; }
vec3 paint(Surf s, vec2 uv, vec3 ray) {
  ivec2 px = ivec2(gl_FragCoord.xy);
  float d = (DITHER[(px.y & 3) * 4 + (px.x & 3)] + 0.5) / 16.0;
  vec3 c;
  if (s.tag == SKY) {
    float up = clamp(ray.y * 1.8, 0.0, 1.0);
    c = mix(vec3(0.78, 0.92, 1.0), vec3(0.28, 0.58, 0.95), floor(up * 7.0 + d) / 7.0);
    vec2 q = vec2(atan(ray.x, ray.z) * 9.0, ray.y * 26.0);
    float puff = noise(q) * 0.6 + noise(q * 2.3 + 4.0) * 0.4;
    if (ray.y > 0.02 && puff > 0.6) c = puff > 0.66 ? vec3(1.0) : vec3(0.85, 0.93, 1.0);
    return c;
  }
  c = uPal[s.tag];
  float k = max(0.0, toSun(s)), sh = sunOn(s);
  if (s.tag == WATER) {
    float e = -s.shore;
    c = e < 0.16 + 0.1 * sin(uTime * 1.4 + s.p.x) ? vec3(0.93, 0.98, 1.0) : e < 0.7 + d * 0.5 ? vec3(0.36, 0.76, 0.88) : e < 2.4 + d * 1.6 ? vec3(0.24, 0.58, 0.87) : c;
    vec2 q = s.p.xz * vec2(1.1, 1.9);
    float h = hash(floor(q));
    if (h > 0.9 && fract(q.y) < 0.3 && sin(uTime * 1.2 + h * 60.0) > 0.2) c = vec3(0.6, 0.86, 0.98);
    if (sh < 0.5) c *= vec3(0.7, 0.76, 0.88);
  } else {
    float r = hash1(s.id * 2.1);
    if (s.tag == TOWER) c = r < 0.3 ? vec3(0.93, 0.86, 0.72) : r < 0.55 ? vec3(0.79, 0.83, 0.9) : r < 0.75 ? vec3(0.86, 0.72, 0.62) : c;
    if (s.tag == WALL) c = r < 0.25 ? vec3(0.98, 0.84, 0.76) : r < 0.5 ? vec3(0.83, 0.91, 0.95) : c;
    if (s.tag == TILE) c = r < 0.3 ? vec3(0.8, 0.36, 0.28) : r < 0.45 ? vec3(0.55, 0.6, 0.74) : c;
    if (s.tag == LAND || s.tag == PARK) { float t = hash(floor(s.p.xz * 3.2)); c *= t > 0.86 ? 0.88 : t < 0.1 ? 1.07 : 1.0; }
    float light = k * sh;
    float shade = light > 0.62 ? 1.08 : light > 0.28 + d * 0.16 ? 0.94 : light > 0.05 ? 0.76 : 0.6;
    if (s.tag == SAIL) shade = light > 0.5 + d * 0.2 ? 1.0 : light > 0.15 + d * 0.15 ? 0.9 : 0.74;
    c *= mix(vec3(0.72, 0.78, 1.02), vec3(1.0), smoothstep(0.55, 0.95, shade)) * shade;
    if (built(s.tag) && abs(s.n.y) < 0.5) {
      vec3 w = panes(s, vec2(0.2, 0.24), vec2(0.22, 0.24));
      vec3 glass = w.y > 0.72 ? vec3(1.0, 0.92, 0.55) : vec3(0.28, 0.42, 0.68);
      c = mix(c, glass * (0.75 + 0.3 * shade), step(0.5, w.x) * step(0.35, w.z));
    }
    vec2 e = edges(s, gl_FragCoord.xy, 1.0);
    c = mix(c, c * vec3(0.4, 0.4, 0.56), step(0.5, e.x) * smoothstep(110.0, 40.0, s.far));
    if (s.tag == TREE && hash(floor(onFace(s) * 9.0)) > 0.7) c *= 1.18;
  }
  float far2 = step(60.0, s.far + d * 14.0) * 0.16 + step(95.0, s.far + d * 24.0) * 0.2 + step(150.0, s.far + d * 40.0) * 0.3;
  c = mix(c, vec3(0.72, 0.88, 1.0), far2);
  return snap(clamp(c, 0.0, 1.0), d);
}`,
};
