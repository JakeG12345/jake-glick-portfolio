import type { StyleDef } from "../painter";
import { palette } from "./tools";

// Sydney during the Vivid festival: colour thrown onto the sails, the Bridge
// outlined in light, and all of it doubled in the harbour.
export const NIGHT: StyleDef = {
  id: "night",
  name: "Vivid night",
  mirror: true,
  glow: 0.95,
  sun: { up: 48, bearing: 70 },
  palette: palette("#2a3054", {
    WATER: "#070d24", LAND: "#1a2040", PARK: "#152a35", SAND: "#3a3a52", ROCK: "#20233f", PAVE: "#232846", GLASS: "#111a3a", TOWER: "#232a4e", STONE: "#3a3350", TILE: "#33233d", SLATE: "#1a2040", WALL: "#2c3054",
    STEEL: "#1a2344", DECK: "#1d2445", SAIL: "#8d93c4", FOYER: "#ffb14d", PODIUM: "#3b3355", TREE: "#17323a", PINE: "#122a34", GOLD: "#ffc65c", WHITE: "#5c659a", GREEN: "#1b4a48", YELLOW: "#c69a3c",
    RED: "#a23350", CLOTH: "#8c97cf", DARK: "#090d20", GRAVE: "#757fb5", POOL: "#35c9e0", ACCENT: "#ff5fa2",
  }),
  ui: { bg: "rgba(15, 17, 50, 0.88)", fg: "#eef0ff", accent: "#d6247a", accentInk: "#ffffff", sky: "#0a0f2a", radius: "16px", border: "0", font: '-apple-system, "Segoe UI", Roboto, sans-serif' },
  glsl: /* glsl */ `
vec3 hue(float h) { return 0.5 + 0.5 * cos(6.2832 * (h + vec3(0.0, 0.33, 0.67))); }
/** Festival colours only: magenta, orange, cyan, violet. */
vec3 party(float h) {
  h = fract(h) * 4.0;
  vec3 a = vec3(1.0, 0.16, 0.55), b = vec3(1.0, 0.48, 0.1), c = vec3(0.1, 0.8, 1.0), d = vec3(0.52, 0.24, 1.0);
  return h < 1.0 ? mix(a, b, smoothstep(0.2, 0.8, h)) : h < 2.0 ? mix(b, c, smoothstep(0.2, 0.8, h - 1.0)) : h < 3.0 ? mix(c, d, smoothstep(0.2, 0.8, h - 2.0)) : mix(d, a, smoothstep(0.2, 0.8, h - 3.0));
}
vec3 heaven(vec3 r) {
  float up = clamp(r.y, 0.0, 1.0);
  vec3 c = mix(vec3(0.24, 0.13, 0.33), vec3(0.055, 0.075, 0.2), smoothstep(0.0, 0.26, up));
  c = mix(c, vec3(0.018, 0.026, 0.085), smoothstep(0.2, 0.8, up));
  c += vec3(0.16, 0.09, 0.12) * exp(-up * 16.0);
  vec2 q = vec2(atan(r.x, r.z) * 60.0, r.y * 95.0), i = floor(q);
  float h = hash(i);
  float d = length(fract(q) - vec2(0.3 + 0.4 * hash(i + 3.0), 0.3 + 0.4 * hash(i + 8.0)));
  c += vec3(0.85, 0.9, 1.0) * step(0.965, h) * smoothstep(0.13, 0.02, d) * smoothstep(0.03, 0.25, up) * (0.6 + 0.4 * sin(uTime * 1.4 + h * 90.0));
  return c;
}
vec3 air(vec3 c, Surf s) {
  float f = 1.0 - exp(-max(0.0, s.far - 22.0) * 0.0085);
  return mix(c, vec3(0.13, 0.09, 0.23), f * 0.92);
}
vec3 matter(Surf s, float open) {
  vec3 c = uPal[s.tag];
  float moon = max(0.0, toSun(s)) * sunOn(s);
  vec3 o2 = c * (0.42 + 0.95 * moon * vec3(0.8, 0.92, 1.25)) * (0.45 + 0.55 * open);
  // Glow from the streets climbs the lower floors.
  if (built(s.tag)) o2 += vec3(0.34, 0.17, 0.09) * exp(-max(0.0, s.p.y - 0.3) * 1.5) * open;
  if (built(s.tag) && abs(s.n.y) < 0.5) {
    bool tall = s.tag == GLASS || s.tag == TOWER;
    vec3 w = panes(s, tall ? vec2(0.13, 0.15) : vec2(0.16, 0.19), tall ? vec2(0.12, 0.2) : vec2(0.25, 0.27));
    float mood = hash1(s.id * 3.1), on = step(s.tag == GLASS ? 0.5 : s.tag == WALL ? 0.3 : 0.56, w.y);
    vec3 lamp = mix(vec3(1.0, 0.7, 0.34), mix(vec3(0.72, 0.86, 1.0), vec3(1.0, 0.86, 0.62), mood), step(0.35, mood));
    vec3 lights = lamp * (w.x * on * (0.45 + 0.75 * fract(w.y * 13.0)));
    o2 += mix(lamp * 0.2, lights, w.z);
    // A few towers wear a wash of festival colour.
    if (tall && mood > 0.58) o2 += party(mood * 5.0 + s.p.y * 0.05 + uTime * 0.02) * (0.1 + 0.5 * pow(s.uv.y, 5.0)) * 0.75;
  }
  if (s.tag == SAIL) {
    // Projection: petals of colour that open from the foot of every sail.
    float a = s.uv.x, b = s.uv.y;
    float flow = fbm(vec2(a * 3.0 + s.id * 0.13, b * 2.6 - uTime * 0.12));
    float bands = sin((a * 3.0 + b * 2.2 + flow * 2.4) * 5.0 - uTime * 0.5);
    vec3 art = party(flow * 1.5 + s.id * 0.021 + uTime * 0.03);
    art = mix(art, party(flow * 1.5 + 0.4 + uTime * 0.03), smoothstep(-0.1, 0.25, bands));
    float rib = smoothstep(0.42, 0.5, abs(fract(a * 14.0) - 0.5));
    o2 = art * (0.62 + 0.4 * moon + 0.22 * bands) * (1.0 - 0.28 * rib * smoothstep(34.0, 10.0, s.far));
  }
  if (s.tag == FOYER) {
    float bars = smoothstep(0.36, 0.46, abs(fract(s.uv.x * 11.0) - 0.5)) + smoothstep(0.4, 0.47, abs(fract(s.uv.y * 8.0) - 0.5));
    o2 = vec3(1.0, 0.63, 0.26) * (1.0 - 0.5 * s.uv.y) * (1.0 - 0.5 * min(1.0, bars));
  }
  if (s.tag == GOLD) o2 = vec3(1.0, 0.74, 0.3) * (0.55 + 0.45 * open);
  if (s.tag == STONE || s.tag == PODIUM) o2 += vec3(0.5, 0.3, 0.16) * exp(-max(0.0, s.p.y - 0.3) * 0.9) * 0.5 * open;
  if (s.tag == LAND || s.tag == PAVE) {
    // Street lamps as warm dots.
    vec2 q = s.p.xz * 0.9, i = floor(q);
    float h = hash(i), g = grain(s);
    float d = length(fract(q) - 0.5 - (vec2(hash(i + 5.0), hash(i + 9.0)) - 0.5) * 0.7) / 0.9;
    float size = max(0.03, g * 0.9);
    o2 += vec3(1.0, 0.66, 0.32) * step(s.tag == PAVE ? 0.3 : 0.5, h) * smoothstep(95.0, 45.0, s.far) * (smoothstep(size * 1.6, size * 0.4, d) * 1.1 + 0.2 * exp(-d * 8.0));
  }
  if (s.tag == TREE) {
    // Fairy lights in the Botanic Garden.
    vec2 q = onFace(s) * 5.5, i = floor(q);
    float h = hash(i + s.id), size = max(0.09, grain(s) * 4.6);
    float d = length(fract(q) - 0.5 - (vec2(hash(i + 3.0), hash(i + 6.0)) - 0.5) * 0.6);
    o2 += party(h * 3.0 + s.id * 0.1) * step(0.5, h) * smoothstep(size * 1.3, size * 0.4, d) * smoothstep(34.0, 14.0, s.far) * (0.75 + 0.35 * sin(uTime * 2.0 + h * 50.0));
  }
  if (s.tag == STEEL && s.p.y > 1.2 && s.id >= 9.0 && s.id <= 15.0) {
    // Light runs along the arch of the Bridge.
    float run = s.p.x * 0.16 - s.p.z * 0.09;
    vec3 tint = party(run * 0.9 - uTime * 0.07);
    float outer = s.id == 9.0 || s.id == 11.0 ? 1.0 : 0.32;
    o2 = tint * outer * (0.75 + 0.35 * sin(run * 30.0 - uTime * 3.0)) + c * 0.3;
  }
  if (s.tag == RED || s.tag == YELLOW || s.tag == POOL || s.tag == ACCENT) o2 = max(o2, c * 0.85);
  if (s.tag == WHITE && s.id >= 165.0 && s.id < 168.0) o2 = party(atan(s.p.y - 1.9, s.p.x) * 0.3 + uTime * 0.1);
  return o2;
}
vec3 sea(Surf s) {
  vec2 q = s.p.xz;
  float t = uTime * 0.25, calm = 1.0 / (1.0 + s.far * 0.03);
  vec2 rip = vec2(noise(q * vec2(1.8, 5.0) + t) - 0.5, noise(q * vec2(5.2, 1.9) - t + 7.0) - 0.5) + 0.6 * vec2(noise(q * 11.0 + t * 2.0) - 0.5, noise(q * 10.0 - t * 2.0 + 3.0) - 0.5);
  vec3 c = vec3(0.0);
  // Light smears straight down the page on dark water.
  for (int i = 0; i < 4; i++) {
    float f = float(i) - 1.2;
    Surf m = mirrored(s.p, vec2(rip.x * 0.008, rip.y * 0.03 + f * 0.012) * calm);
    c += (m.tag == SKY ? heaven(m.ray) : air(matter(m, 1.0), m)) * (i == 1 ? 0.4 : 0.2);
  }
  float fres = 0.34 + 0.66 * pow(1.0 - abs(s.ray.y), 3.0);
  vec3 deep = mix(vec3(0.03, 0.085, 0.19), vec3(0.02, 0.036, 0.11), 1.0 - exp(s.shore * 0.5));
  c = deep + c * fres * 0.9;
  return c + vec3(0.28, 0.2, 0.3) * smoothstep(0.12, 0.0, -s.shore) * 0.4;
}
vec3 paint(Surf s, vec2 uv, vec3 ray) {
  vec3 c = s.tag == SKY ? heaven(ray) : s.tag == WATER ? air(sea(s), s) : air(matter(s, hollow(s, 0.8)), s);
  if (s.tag == SKY || s.far > 40.0) {
    // Two slow beams from the tower.
    vec3 from = vec3(-5.4, 7.2, 25.9) - uEye;
    vec2 a = normalize(from.xz), b = normalize(ray.xz + 1e-5);
    float off = atan(a.x * b.y - a.y * b.x, dot(a, b)), rise = ray.y - from.y / length(from.xz);
    for (int i = 0; i < 2; i++) {
      float lean = 0.42 * sin(uTime * 0.11 + float(i) * 2.4);
      float d = abs(off - lean * rise) / (0.006 + 0.02 * max(0.0, rise));
      c += party(0.55 + float(i) * 0.4 + uTime * 0.01) * exp(-d * d) * smoothstep(0.0, 0.02, rise) * exp(-rise * 3.4) * 0.34;
    }
  }
  return pow(clamp(c, 0.0, 1.0), vec3(0.88));
}`,
};
