import type { StyleDef } from "../painter";
import { palette } from "./tools";

/** Only on the walk: the shadow of the little person, the rings they leave on the water, and the hole in the sea. */
export const WALKING = /* glsl */ `
uniform vec4 uWho; // Where the little person's feet are, and how tall they stand.
uniform vec4 uRings[4]; // Rings spreading over the water: the middle, how wide, and how dark.
uniform vec4 uBoat; // The boat: where it is, and which way it goes, longer the faster it goes.
/** What a boat leaves behind it: how dark the lines are that run apart from its bow, and how white the water between them is. */
vec2 wake(vec3 p, float g) {
  float v = length(uBoat.zw);
  if (v < 0.05) return vec2(0.0);
  vec2 to = p.xz - uBoat.xy, on = uBoat.zw / v;
  float back = 1.5 - dot(to, on), across = dot(to, vec2(-on.y, on.x)), side = abs(across), len = 3.0 + 12.0 * v;
  if (back < 0.0 || back > len) return vec2(0.0);
  float fade = (1.0 - smoothstep(0.35, 1.0, back / len)) * min(1.0, v * 3.0), lines = 0.0;
  for (int i = 0; i < 3; i++) {
    float k = float(i), at = (0.42 - 0.12 * k) * back + 0.05 * sin(back * 2.6 - uTime * 5.0 + k * 2.0);
    float whole = smoothstep(0.36, 0.5, noise(vec2(back * 0.8 + k * 9.0 + (across > 0.0 ? 4.0 : 0.0), k + 0.5)) + 0.3 - 0.1 * k);
    lines = max(lines, clamp(uPx * 0.8 + 0.5 - abs(side - at) / g, 0.0, 1.0) * whole * (1.0 - 0.2 * k));
  }
  float churn = noise(vec2(across * 2.6, dot(p.xz, on) * 1.1)) * 0.6 + noise(p.xz * 4.0) * 0.4;
  return vec2(lines * 0.85, smoothstep(0.42, 0.6, churn + 0.25 - 0.4 * back / len) * (1.0 - smoothstep(0.1, 0.42, side / max(0.2, back)))) * fade;
}
/** Their shadow, worked out from their shape because the city's own shadows are only drawn once. */
float figure(Surf s) {
  vec2 to = uWho.xz - s.p.xz, lean = uSun.xz / uSun.y;
  if (uWho.w <= 0.0 || (s.dyed && dot(to, to) < 0.244 * uWho.w * uWho.w)) return 0.0;
  float lo = max(0.0, uWho.y + 0.08 * uWho.w - s.p.y), hi = uWho.y + uWho.w * 0.82 - s.p.y;
  if (hi <= lo) return 0.0;
  float h = clamp(dot(to, lean) / dot(lean, lean), lo, hi);
  // The head is wider than the legs.
  float r = uWho.w * mix(0.1, 0.2, smoothstep(0.3, 0.6, (h + s.p.y - uWho.y) / uWho.w));
  return 1.0 - smoothstep(r - 0.024 * uWho.w, r + 0.024 * uWho.w, length(to - lean * h));
}
float shade(Surf s) { return min(sunOn(s), 1.0 - figure(s)); }
uniform vec4 uHole; // The hole in the sea: where, how wide, and how fast it turns.
uniform vec3 uArms[8];
struct Swirl { vec3 paint; float much; float line; float k; };
/** Paint going round and down the hole. k is 1 at its rim and 0 in the middle. */
Swirl swirl(vec3 p, float g) {
  const float TWIST = 2.4, ARMS = 8.0;
  vec2 d = p.xz - uHole.xy;
  float r = max(0.001, length(d));
  Swirl s = Swirl(vec3(1.0), 0.0, 0.0, min(1.0, r / uHole.z));
  if (s.k >= 1.0) return s;
  // Along a spiral this stays the same, so every arm keeps its shape all the way down.
  float turn = atan(d.y, d.x) + TWIST * log(s.k) + uTime * uHole.w, down = -log(s.k);
  vec2 q = vec2(cos(turn), sin(turn));
  float way = (turn + 0.4 * (noise(q * 1.7 + vec2(down * 1.4 - uTime * 0.3, 9.0)) - 0.5)) / 6.2832 * ARMS;
  float i = floor(way), f = way - i, wide = 6.2832 * r / (ARMS * sqrt(1.0 + TWIST * TWIST)) / g;
  s.paint = uArms[int(mod(i, ARMS))];
  float rim = smoothstep(1.0, 0.8, s.k);
  s.much = smoothstep(0.02, 0.14, f) * smoothstep(1.0, 0.72, f) * rim;
  // A pen line down the edge of each arm, and short ones that rush along between them.
  float edge = min(f, 1.0 - f) * wide, inner = abs(fract(f * 3.0) - 0.5) / 3.0 * wide;
  float rush = smoothstep(0.52, 0.66, noise(q * 5.0 + vec2(down * 5.0 - uTime * 1.6, i * 3.7)));
  s.line = max(clamp(uPx * 0.6 + 0.5 - edge, 0.0, 1.0), clamp(uPx * 0.4 + 0.5 - inner, 0.0, 1.0) * rush * 0.7) * rim * smoothstep(3.0, 9.0, wide / uPx);
  return s;
}
`;
/** How dark each material is, from paper to solid ink. */
export const WEIGHTS = /* glsl */ `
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
`;

// Pen and one pale wash of blue, so the shape of the harbour does the talking.
export const INK: StyleDef = {
  id: "ink",
  name: "Ink",
  palette: palette("#f6f1e6", { WATER: "#bcd9e2" }),
  sun: { up: 42 },
  ui: { bg: "#fbf8f0", fg: "#16203a", accent: "#16203a", accentInk: "#fbf8f0", sky: "#f6f1e6", radius: "4px", border: "1.5px solid #16203a", font: 'Georgia, "Iowan Old Style", serif' },
  glsl: /* glsl */ `
const vec3 PEN = vec3(0.09, 0.12, 0.2);
#ifdef WALKER
${WALKING}
#else
float shade(Surf s) { return sunOn(s); }
#endif
${WEIGHTS}vec3 paint(Surf s, vec2 uv, vec3 ray) {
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
    float dark = 1.0 - shade(s);
    mark = max(mark, dark * strokes(s.p.z * 0.94 + s.p.x * 0.34, g, 3.4, 0.7) * 0.6);
    // Little wavelets on the open sea.
    vec2 q = s.p.xz * vec2(0.5, 1.3), cell = floor(q);
    vec2 f2 = fract(q) - 0.5;
    float h = hash(cell);
    float wave = abs(f2.y + 0.1 * sin(f2.x * 9.0 + h * 6.0)) * 0.77 / g;
    mark = max(mark, step(0.72, h) * step(abs(f2.x), 0.24) * clamp(uPx * 0.4 + 0.5 - wave, 0.0, 1.0) * smoothstep(1.6, 4.0, d) * 0.45);
#ifdef WALKER
    for (int i = 0; i < 4; i++) {
      vec4 r = uRings[i];
      if (r.w <= 0.0) continue;
      float q = length(s.p.xz - r.xy), wob = 1.0 + 0.03 * sin(atan(s.p.z - r.y, s.p.x - r.x) * 5.0 + r.z);
      float e = min(abs(q * wob - r.z), min(abs(q * wob - r.z * 0.66), abs(q * wob - r.z * 0.36))) / g;
      mark = max(mark, clamp(uPx * 0.75 + 0.5 - e, 0.0, 1.0) * r.w);
    }
    vec2 behind = wake(s.p, g);
    c = mix(c, paper * 1.02, behind.y * 0.85);
    mark = max(mark * (1.0 - 0.7 * behind.y), behind.x);
    Swirl w = swirl(s.p, g);
    if (w.k < 1.0) {
      // The colours of the old projects run down the hole, into the dark.
      float wash = noise(s.p.xz * 1.9) * 0.5 + noise(s.p.xz * 5.3) * 0.5;
      c = mix(c, mix(w.paint, paper, 0.34 * wash), w.much * 0.92);
      mark = max(mark * smoothstep(0.7, 1.0, w.k), w.line * 0.85);
      c = mix(c, PEN * 0.6, smoothstep(0.5, 0.14, w.k));
      mark *= smoothstep(0.14, 0.4, w.k);
    }
#endif
  } else if (s.dyed) {
    // Real colour, laid on like watercolour under the same pen.
    float light = max(0.0, toSun(s)) * shade(s);
    float tone = (1.0 - smoothstep(0.02, 0.5, light)) * 0.52 + (1.0 - hollow(s, 0.4)) * 0.3;
    vec2 f = onFace(s);
#ifdef WALKER
    // Round, and on the move: strokes straight across, as seen from here, that go along with the body.
    if (s.tag == ACCENT) { vec3 q = s.p - uWho.xyz; f = vec2(dot(q.xz, normalize(vec2(-uLook.z, uLook.x))), q.y); g = s.far * uUnit; }
#endif
    float pool = noise(f * 1.7 + s.id) * 0.65 + noise(f * 5.0 + 3.0) * 0.35;
    c = mix(s.dye, paper, 0.2 * smoothstep(0.52, 0.9, pool)) * (0.95 + 0.07 * tooth);
    // White paper stays white, even in the shade.
    float blank = smoothstep(0.8, 1.0, min(s.dye.r, min(s.dye.g, s.dye.b)));
    c *= mix(vec3(1.0), mix(vec3(0.7, 0.73, 0.84), vec3(0.87, 0.885, 0.925), blank), min(1.0, tone * 1.15));
    mark = strokes(f.x * 0.72 + f.y * 0.7, g, 4.2, 0.8) * smoothstep(0.3, 0.6, tone) * mix(0.4, 0.24, blank) * (1.0 - smoothstep(0.012, 0.045, g));
    mark *= mix(1.0, 0.4, away);
  } else {
    float k = max(0.0, toSun(s)), sh = shade(s);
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
