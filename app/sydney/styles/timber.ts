import type { StyleDef } from "../painter";
import { palette } from "./tools";

// The model on an architect's table: laser-cut ply, white card sails, a resin harbour.
export const TIMBER: StyleDef = {
  id: "timber",
  name: "Timber model",
  mirror: true,
  tilt: 1,
  sun: { up: 46 },
  palette: palette("#e2c69a", {
    WATER: "#1d5a6b", LAND: "#d9b27f", PARK: "#c8a873", SAND: "#ecd3a6", ROCK: "#bd8c55", PAVE: "#dcbb8c", GLASS: "#d5b587", TOWER: "#e9cfa3", STONE: "#d6b283", TILE: "#c8935c", SLATE: "#e2c79c", WALL: "#efdcb9",
    STEEL: "#3c3a3a", DECK: "#4a4644", SAIL: "#fbfaf6", FOYER: "#5a3a22", PODIUM: "#c98f63", TREE: "#8d9a6a", PINE: "#76865c", GOLD: "#c99a3e", WHITE: "#fbfaf6", GREEN: "#b98a57", YELLOW: "#e6cda0", RED: "#b5643f",
    CLOTH: "#fdfcf8", DARK: "#5b4330", GRAVE: "#fbfaf6", POOL: "#3f97a6", ACCENT: "#c9603a", FRAME: "#6b4426",
  }),
  ui: { bg: "#fbf5e9", fg: "#3a2a1c", accent: "#3a2a1c", accentInk: "#fbf5e9", sky: "#e9ddc9", radius: "6px", border: "0", font: '"Avenir Next", Avenir, "Segoe UI", sans-serif' },
  glsl: /* glsl */ `
vec3 lin(vec3 c) { return pow(c, vec3(2.2)); }
vec3 room(vec3 r) {
  // A plain studio: pale wall, soft window overhead.
  float up = r.y;
  vec3 c = mix(vec3(1.02, 0.93, 0.82), vec3(0.86, 0.83, 0.79), smoothstep(-0.05, 0.6, up));
  c += vec3(1.2, 1.12, 1.0) * smoothstep(0.55, 0.8, dot(r, normalize(vec3(0.3, 0.8, -0.5))));
  return c;
}
float wood(vec2 q, float id) {
  q += id * 3.1;
  float ring = q.x * 2.6 + 1.5 * noise(vec2(q.x * 0.35, q.y * 0.07) + 5.0);
  float grain2 = noise(vec2(q.x * 26.0, q.y * 0.9)) * 0.5 + noise(vec2(q.x * 60.0, q.y * 2.0)) * 0.25;
  return 0.6 * (0.5 + 0.5 * sin(ring * 6.2832)) * 0.45 + grain2 * 0.7;
}
vec3 matter(Surf s, float open, bool near) {
  vec3 c = lin(uPal[s.tag]);
  float detail = smoothstep(70.0, 14.0, s.far);
  vec2 f = onFace(s);
  float gloss = 0.0;
  bool white2 = s.tag == SAIL || s.tag == WHITE || s.tag == GRAVE || s.tag == CLOTH;
  if (s.tag == LAND || s.tag == PARK || s.tag == SAND || s.tag == PAVE) c *= 0.84 + 0.3 * wood(s.p.zx * vec2(0.42, 0.42), floor(s.p.y * 3.0)) ;
  else if (s.tag == ROCK) {
    // Plies show at every cut edge.
    float ply = fract(s.p.y * 14.7);
    c *= mix(1.0, 0.62 + 0.5 * step(0.5, ply), detail);
  } else if (built(s.tag) || s.tag == TILE || s.tag == SLATE || s.tag == PODIUM || s.tag == GREEN || s.tag == YELLOW) {
    c *= 0.82 + 0.3 * hash1(s.id * 1.9) + 0.12 * (wood(f.yx * 1.5, s.id) - 0.4) * detail;
    if (built(s.tag) && abs(s.n.y) < 0.5) {
      // Floors are fine laser-cut score lines.
      float g = grain(s), line = abs(fract(s.p.y / 0.2) - 0.5) * 0.2;
      float cut = 1.0 - smoothstep(0.0, max(0.012, g), 0.1 - line);
      c *= 1.0 - 0.34 * cut * (1.0 - smoothstep(0.03, 0.1, g));
    }
  } else if (s.tag == TREE || s.tag == PINE) c *= 0.6 + 0.8 * noise(f * 12.0 + s.id);
  else if (s.tag == SAIL) c *= 1.0 - 0.12 * smoothstep(0.44, 0.5, abs(fract(s.uv.x * 14.0) - 0.5)) * detail;
  float k = max(0.0, toSun(s)), sh = sunOn(s);
  vec3 key = vec3(1.78, 1.6, 1.34) * k * sh;
  vec3 fill2 = mix(vec3(0.3, 0.24, 0.18), vec3(0.5, 0.51, 0.55), s.n.y * 0.5 + 0.5) * open;
  vec3 o2 = c * (key + fill2);
  if (s.tag == GOLD || s.tag == STEEL) o2 += c * room(reflect(s.ray, s.n)) * 0.5 * open + vec3(0.5) * pow(max(0.0, dot(reflect(s.ray, s.n), uSun)), 24.0) * sh;
  if (white2) o2 *= 1.06;
  return o2;
}
vec3 paint(Surf s, vec2 uv, vec3 ray) {
  vec3 c;
  if (s.tag == SKY) c = room(ray) * 0.92;
  else if (s.tag == WATER) {
    float d = -s.shore;
    // Poured resin: clear at the rim, deep in the channel, polished on top.
    vec3 deep = mix(lin(vec3(0.36, 0.68, 0.7)), lin(uPal[WATER]), 1.0 - exp(-d * 0.85));
    deep *= 0.92 + 0.16 * fbm(s.p.xz * 0.35);
    float sh = sunOn(s);
    c = deep * (0.62 + 1.1 * sh * uSun.y) * (0.5 + 0.5 * hollow(s, 0.9));
    vec3 r = s.ray, back = vec3(0.0);
    r.y = abs(r.y);
    float turn = hash(gl_FragCoord.xy) * 6.283;
    for (int i = 0; i < 4; i++) {
      float t = turn + float(i) * 2.4;
      Surf m = mirrored(s.p, vec2(cos(t), sin(t)) * (0.5 + float(i) * 0.7) / uRes.xy * uPx);
      back += (m.tag == SKY ? room(r) * 0.85 : matter(m, 0.9, false)) * 0.25;
    }
    float fres = 0.06 + 0.8 * pow(1.0 - abs(s.ray.y), 4.0);
    c = mix(c, back, fres);
    c += vec3(0.55) * pow(max(0.0, dot(reflect(s.ray, vec3(0, 1, 0)), uSun)), 90.0) * sh;
  } else c = matter(s, 0.3 + 0.7 * hollow(s, 0.9), true);
  float f = 1.0 - exp(-max(0.0, s.far - 52.0) * 0.0085);
  if (s.tag != SKY) c = mix(c, room(vec3(ray.x, 0.02, ray.z)) * 0.92, f);
  c = c / (1.0 + c * 0.32) * 1.24;
  c = pow(clamp(c, 0.0, 1.0), vec3(0.4545));
  vec2 v = uv - 0.5;
  return c * (1.0 - dot(v, v) * 0.3);
}`,
};
