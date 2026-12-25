import type { StyleDef } from "../painter";
import { palette } from "./tools";

// Low warm light over one shoulder, and the pink sky that stands opposite it.
export const GOLDEN: StyleDef = {
  id: "golden",
  name: "Golden hour",
  mirror: true,
  glow: 0.42,
  glowFrom: 0.88,
  sun: { up: 19 },
  palette: palette("#cbbfae", {
    LAND: "#a9ac78", PARK: "#6f9148", SAND: "#f0dcae", ROCK: "#b98f66", PAVE: "#c0b6a8", GLASS: "#54748f", TOWER: "#cbbfb0", STONE: "#d2a873", TILE: "#c4552f", SLATE: "#83838c", WALL: "#efe4d2",
    STEEL: "#474c55", DECK: "#43444c", SAIL: "#fbf6ec", FOYER: "#6b4322", PODIUM: "#c4937c", TREE: "#5d8240", PINE: "#3c6444", GOLD: "#dba43a", WHITE: "#f6f2ea", GREEN: "#22624a", YELLOW: "#efc04a",
    RED: "#d0402e", CLOTH: "#fffaf0", DARK: "#2c2a2e", GRAVE: "#f3eee4", POOL: "#3fb3bd", ACCENT: "#f28a3a", WATER: "#0f3d4a", FRAME: "#f4e6d0",
  }),
  ui: { bg: "rgba(45, 29, 52, 0.86)", fg: "#fff0e4", accent: "#ffa04a", accentInk: "#2c1508", sky: "#c98f9c", radius: "16px", border: "0", font: '-apple-system, "Segoe UI", Roboto, sans-serif' },
  glsl: /* glsl */ `
vec3 lin(vec3 c) { return c * c * (0.3 * c + 0.7); }
vec3 heaven(vec3 r) {
  float up = clamp(r.y, 0.0, 1.0);
  vec2 flat2 = normalize(r.xz + 1e-5), toward = normalize(uSun.xz);
  float west = 0.5 + 0.5 * dot(flat2, toward);
  // Opposite the sun: a rose band over violet, then clear blue.
  vec3 away = mix(vec3(0.98, 0.52, 0.42), vec3(0.8, 0.42, 0.5), smoothstep(0.0, 0.09, up));
  away = mix(away, vec3(0.42, 0.35, 0.62), smoothstep(0.07, 0.24, up));
  away = mix(away, vec3(0.1, 0.21, 0.5), smoothstep(0.2, 0.62, up));
  vec3 near2 = mix(vec3(1.7, 0.72, 0.2), vec3(1.05, 0.5, 0.3), smoothstep(0.0, 0.16, up));
  near2 = mix(near2, vec3(0.1, 0.19, 0.42), smoothstep(0.12, 0.6, up));
  vec3 c = mix(away, near2, smoothstep(0.3, 0.95, west));
  // Long clouds, lit from underneath.
  vec2 q = r.xz / (up + 0.13);
  float cloud = smoothstep(0.5, 0.82, fbm(vec2(q.x * 0.55 + q.y * 0.25, q.y * 1.9 - q.x * 0.35) + 3.7)) * smoothstep(0.02, 0.14, up) * smoothstep(0.75, 0.3, up);
  c = mix(c, mix(vec3(1.25, 0.62, 0.5), vec3(1.5, 0.78, 0.36), west), cloud * 0.62);
  float d = max(0.0, dot(r, uSun));
  return c + vec3(1.6, 0.8, 0.3) * (pow(d, 9.0) * 0.4 + pow(d, 160.0) * 1.4) + vec3(9.0, 5.5, 2.5) * smoothstep(0.9993, 0.9997, d);
}
vec3 air(vec3 c, Surf s) {
  float west = max(0.0, dot(normalize(vec3(s.ray.x, 0.0, s.ray.z)), normalize(vec3(uSun.x, 0.0, uSun.z))));
  float f = 1.0 - exp(-max(0.0, s.far - 34.0) * 0.0062);
  return mix(c, mix(vec3(0.78, 0.44, 0.44), vec3(1.2, 0.56, 0.2), west), f * 0.86);
}
vec3 matter(Surf s, float open) {
  vec3 c = lin(uPal[s.tag]);
  float r = hash1(s.id * 1.7 + float(s.tag));
  if (built(s.tag) || s.tag == TILE || s.tag == TREE) c *= 0.82 + 0.36 * r;
  vec3 extra = vec3(0.0);
  float shine = 0.0;
  if (built(s.tag) && abs(s.n.y) < 0.5) {
    vec3 w = panes(s, s.tag == GLASS ? vec2(0.12, 0.15) : vec2(0.16, 0.19), s.tag == GLASS ? vec2(0.06, 0.13) : vec2(0.24, 0.24));
    float glass = s.tag == GLASS ? mix(0.75, w.x, w.z) : w.x * w.z;
    vec3 bounce = reflect(s.ray, normalize(s.n + (w.y - 0.5) * 0.05));
    float fres = 0.22 + 0.78 * pow(1.0 - abs(dot(s.n, s.ray)), 4.0);
    extra = heaven(vec3(bounce.x, abs(bounce.y) + 0.03, bounce.z)) * glass * fres * (0.55 + 0.45 * w.y);
    c *= 1.0 - glass * 0.7;
    shine = glass;
    // Somebody is already home.
    extra += vec3(1.4, 0.72, 0.24) * step(0.93, w.y) * w.x * w.z * 0.75;
  }
  if (s.tag == FOYER) {
    float bars = smoothstep(0.36, 0.46, abs(fract(s.uv.x * 11.0) - 0.5)) + smoothstep(0.4, 0.47, abs(fract(s.uv.y * 8.0) - 0.5));
    extra = vec3(1.5, 0.72, 0.24) * (0.75 - 0.5 * s.uv.y) * (1.0 - 0.55 * min(1.0, bars));
  }
  if (s.tag == SAIL) {
    float rib = smoothstep(0.42, 0.5, abs(fract(s.uv.x * 14.0) - 0.5));
    float row = smoothstep(0.42, 0.5, abs(fract(s.uv.y * 18.0 + abs(fract(s.uv.x * 14.0) - 0.5) * 1.2) - 0.5));
    c *= 1.0 - (0.13 * rib + 0.06 * row) * smoothstep(30.0, 8.0, s.far);
  }
  if (s.tag == PARK) c *= 0.8 + 0.4 * fbm(s.p.xz * 1.4);
  if (s.tag == SAND) c *= 0.93 + 0.14 * noise(s.p.xz * 7.0);
  if (s.tag == TREE || s.tag == PINE) c *= 0.62 + 0.76 * noise(onFace(s) * 7.0 + s.id);
  float k = max(0.0, toSun(s));
  float sh = sunOn(s);
  vec3 sunny = vec3(4.2, 2.35, 1.08) * k * sh;
  if (s.lamp) sunny = vec3(2.1, 1.75, 1.35);
  vec3 sky2 = mix(vec3(0.17, 0.13, 0.2), vec3(0.2, 0.25, 0.5), s.n.y * 0.5 + 0.5) * open;
  vec3 bounce2 = vec3(0.3, 0.17, 0.09) * max(0.0, -s.n.y * 0.5 + 0.5) * open;
  // Light glows through leaves and canvas.
  if (s.tag == TREE || s.tag == CLOTH) sunny += vec3(0.9, 0.62, 0.2) * sh * pow(max(0.0, dot(s.ray, uSun)), 3.0);
  return c * (sunny + sky2 + bounce2) * (1.0 - shine * 0.25) + extra;
}
vec3 sea(Surf s) {
  float d = -s.shore;
  vec2 q = s.p.xz;
  float calm = 1.0 / (1.0 + s.far * 0.035);
  float t = uTime * 0.22;
  vec2 ripple = vec2(noise(q * vec2(2.1, 4.4) + t) - 0.5, noise(q * vec2(4.8, 2.4) - t + 7.0) - 0.5) + 0.5 * vec2(noise(q * 9.0 + t * 2.0) - 0.5, noise(q * 9.0 - t * 2.0 + 3.0) - 0.5);
  vec3 n = normalize(vec3(ripple.x * 0.16, 1.0, ripple.y * 0.16));
  vec3 r = reflect(s.ray, n);
  r.y = abs(r.y) + 0.01;
  vec3 back = vec3(0.0);
  for (int i = 0; i < 3; i++) {
    Surf m = mirrored(s.p, (ripple * vec2(0.012, 0.045) + vec2(0.0, (float(i) - 0.8) * 0.007)) * calm);
    back += (m.tag == SKY ? heaven(normalize(r)) : air(matter(m, 0.9), m)) / 3.0;
  }
  float fres = 0.045 + 0.955 * pow(1.0 - max(0.0, dot(-s.ray, n)), 4.2);
  vec3 deep = mix(vec3(0.05, 0.19, 0.19), vec3(0.012, 0.055, 0.085), 1.0 - exp(-d * 0.6));
  deep *= 0.55 + 0.45 * lit(s.p, vec3(0.0, 1.0, 0.0));
  vec3 c = mix(deep, back, fres * 0.92);
  // Broken path of light under the sun.
  vec3 h = normalize(uSun - s.ray);
  float glint = pow(max(0.0, dot(normalize(vec3(ripple.x * 0.34, 1.0, ripple.y * 0.34)), h)), 420.0);
  c += vec3(7.0, 3.6, 1.4) * glint * lit(s.p, vec3(0.0, 1.0, 0.0));
  // Foam where the water meets the land.
  c += vec3(0.5, 0.4, 0.34) * smoothstep(0.16, 0.02, d) * (0.4 + 0.6 * noise(q * 6.0 + t * 3.0)) * 0.55;
  return c;
}
vec3 paint(Surf s, vec2 uv, vec3 ray) {
  vec3 c;
  if (s.tag == SKY) c = heaven(ray);
  else if (s.tag == WATER) c = air(sea(s), s);
  else c = air(matter(s, 0.35 + 0.65 * hollow(s, 0.9)), s);
  c *= 0.92;
  c = (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14);
  c = pow(clamp(c, 0.0, 1.0), vec3(0.4545));
  vec2 v = uv - 0.5;
  return c * (1.0 - dot(v, v) * 0.28);
}`,
};
