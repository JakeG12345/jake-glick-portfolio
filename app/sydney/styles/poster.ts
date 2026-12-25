import type { StyleDef } from "../painter";
import { palette } from "./tools";

// A 1930s railway poster: few colours, big shapes, long flat shadows, no lines.
export const POSTER: StyleDef = {
  id: "poster",
  name: "Travel poster",
  sun: { up: 36 },
  palette: palette("#eccf9c", {
    WATER: "#1f7f86", LAND: "#e3bd7f", PARK: "#7f9a55", SAND: "#f8e3b0", ROCK: "#c2783f", PAVE: "#ecd0a0", GLASS: "#d9a066", TOWER: "#f0cf98", STONE: "#e9b36c", TILE: "#dd6235", SLATE: "#d58a4a", WALL: "#f7e2b8",
    STEEL: "#2b5a66", DECK: "#24505d", SAIL: "#fdf3dc", FOYER: "#133648", PODIUM: "#dd8f5c", TREE: "#5b8450", PINE: "#3c6b4f", GOLD: "#f0a52f", WHITE: "#fdf3dc", GREEN: "#1f6b58", YELLOW: "#f4b942", RED: "#d8452b",
    CLOTH: "#fffaf0", DARK: "#133648", GRAVE: "#fdf3dc", POOL: "#5fc0b8", ACCENT: "#e2542c",
  }),
  ui: { bg: "#fbe9c4", fg: "#12384a", accent: "#c03a20", accentInk: "#fff6e0", sky: "#1f7f86", radius: "2px", border: "0", font: 'Futura, "Avenir Next", "Century Gothic", sans-serif' },
  glsl: /* glsl */ `
const vec3 INKY = vec3(0.075, 0.2, 0.29);
vec3 bands(float up) {
  // Sky printed in steps, warm at the horizon.
  vec3 c = vec3(0.985, 0.84, 0.58);
  c = mix(c, vec3(0.97, 0.7, 0.4), step(0.05, up));
  c = mix(c, vec3(0.93, 0.55, 0.32), step(0.13, up));
  c = mix(c, vec3(0.55, 0.62, 0.55), step(0.24, up));
  c = mix(c, vec3(0.2, 0.5, 0.54), step(0.37, up));
  return mix(c, vec3(0.1, 0.33, 0.42), step(0.54, up));
}
vec3 paint(Surf s, vec2 uv, vec3 ray) {
  vec2 pt = gl_FragCoord.xy / uPx;
  vec3 c;
  if (s.tag == SKY) {
    float up = max(0.0, ray.y);
    vec3 wide = normalize(vec3(ray.x, 0.0, ray.z));
    float swell = 0.012 * sin(atan(ray.x, ray.z) * 7.0) + 0.008 * sin(atan(ray.x, ray.z) * 17.0 + 1.0);
    c = bands(up + swell);
    // One big low sun, straight out to sea.
    vec3 disc = normalize(vec3(0.72, 0.17, 0.69));
    c = mix(c, vec3(1.0, 0.94, 0.76), smoothstep(0.9925, 0.9927, dot(ray, disc)));
  } else if (s.tag == WATER) {
    float d = -s.shore;
    c = uPal[WATER];
    c = mix(c, vec3(0.27, 0.62, 0.6), step(d, 1.15 + 0.35 * noise(s.p.xz * 0.6)));
    c = mix(c, vec3(0.55, 0.78, 0.68), step(d, 0.42 + 0.12 * noise(s.p.xz * 1.3)));
    // Lozenges of light, longer as they come closer.
    vec2 ahead = normalize(uLook.xz);
    float size = exp2(floor(log2(max(s.far, 4.0) / 11.0)));
    vec2 q = vec2(dot(s.p.xz, vec2(-ahead.y, ahead.x)) * 0.5, dot(s.p.xz, ahead) * 1.9) / size;
    q.x += 0.5 * mod(floor(q.y), 2.0);
    vec2 i = floor(q);
    float h = hash(i);
    vec2 f = abs(fract(q) - 0.5);
    float leaf = step(f.x * 0.95 + f.y * 1.5, 0.42 * h) * step(0.62, h);
    c = mix(c, vec3(0.5, 0.75, 0.68), leaf * step(1.0, d) * step(s.far, 90.0));
    c = mix(c, vec3(0.07, 0.31, 0.38), (1.0 - step(0.5, sunOn(s))) * 0.85);
  } else {
    c = uPal[s.tag];
    float k = toSun(s);
    float light = step(0.04, k) * step(0.5, sunOn(s));
    // The sails stay mostly white from every side.
    if (s.tag == SAIL) light = step(-0.2, k) * (k > 0.25 ? step(0.5, sunOn(s)) : 1.0);
    vec3 dark = mix(INKY, c * vec3(0.5, 0.52, 0.66), s.tag == PARK || s.tag == LAND || s.tag == PAVE || s.tag == SAND ? 0.72 : s.tag == SAIL || s.tag == WHITE ? 0.6 : 0.42);
    if (s.tag == SAIL) dark = vec3(0.42, 0.6, 0.64);
    vec3 half3 = mix(c, vec3(0.86, 0.5, 0.29), built(s.tag) ? 0.42 : 0.16);
    if (s.tag == FRAME) return uPal[WHITE];
    c = light < 0.5 ? dark : abs(s.n.y) > 0.6 || k > 0.62 ? c : s.tag == SAIL ? mix(c, vec3(0.97, 0.8, 0.55), step(k, 0.42)) : half3;
    if (built(s.tag) && abs(s.n.y) < 0.5) {
      vec3 w = panes(s, vec2(0.22, 0.26), vec2(0.27, 0.24));
      c = mix(c, light < 0.5 ? vec3(0.96, 0.68, 0.33) : INKY, w.x * w.z * (light < 0.5 ? step(0.62, w.y) : 0.72) * smoothstep(40.0, 26.0, s.far));
    }
    if (s.tag == FOYER) c = mix(INKY, vec3(0.94, 0.6, 0.27), step(s.uv.y, 0.34));
  }
  // Distance goes in flat steps towards the colour of the horizon.
  if (s.tag != SKY) {
    float z = s.far + 5.0 * noise(s.p.xz * 0.12);
    if (z > (s.tag == WATER ? 170.0 : 205.0)) return bands(0.0);
    float step3 = (step(46.0, z) + step(66.0, z) + step(92.0, z) + step(130.0, z)) * 0.2;
    c = mix(c, s.tag == WATER ? vec3(0.62, 0.74, 0.62) : vec3(0.96, 0.74, 0.47), step3);
  }
  // Litho grain.
  float g = hash(floor(pt * 1.6));
  return c + (g - 0.5) * 0.045 + (noise(pt * 0.02) - 0.5) * 0.02;
}`,
};
