// Shared by every drawing style.
export const COMMON = /* glsl */ `
precision highp float;
precision highp int;
precision highp sampler2DShadow;
in vec2 uv0;
out vec4 o;
uniform sampler2D tN, tI, tD, mN, mI, mD, tField, tZone;
uniform sampler2DShadow tShade;
uniform mat4 uInv, uVP, uInvM, uMVP, uSunVP;
uniform vec3 uEye, uSun, uLook;
uniform vec2 uRes;
uniform float uPx, uTime, uFar, uNear, uUnit;
uniform vec4 uGrid;
uniform vec3 uPal[32];

const int SKY = 0, WATER = 1, LAND = 2, PARK = 3, SAND = 4, ROCK = 5, PAVE = 6, GLASS = 7, TOWER = 8, STONE = 9, TILE = 10, SLATE = 11,
  WALL = 12, STEEL = 13, DECK = 14, SAIL = 15, FOYER = 16, PODIUM = 17, TREE = 18, PINE = 19, GOLD = 20, WHITE = 21, GREEN = 22,
  YELLOW = 23, RED = 24, CLOTH = 25, DARK = 26, GRAVE = 27, POOL = 28, FRAME = 29, SHEET = 30, ACCENT = 31;

struct Surf {
  int tag;     // what it is made of
  int curve;   // 0 flat, 1 an arc, 3 a full circle
  float id;    // which object
  vec2 uv;     // where on it
  vec3 n;      // which way it faces
  vec3 p;      // where it is
  float far;   // how far away
  vec3 ray;    // direction we are looking
  float shore; // distance to the shoreline, for ground and water
  bool lamp;   // lit from within: picture frames, the school flag and the face of Luna Park
  bool dyed;   // drawn in its own real colour
  vec3 dye;    // that colour
};

float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float hash1(float p) { p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * noise(p); p = p * 2.03 + 17.1; a *= 0.5; } return s; }

vec3 openN(vec4 g) {
  vec2 e = vec2(g.x * 255.0 * 256.0 + g.y * 255.0, g.z * 255.0 * 256.0 + g.w * 255.0) / 65535.0 * 2.0 - 1.0;
  vec3 n = vec3(e.x, 1.0 - abs(e.x) - abs(e.y), e.y);
  float t = max(-n.y, 0.0);
  n.x += n.x >= 0.0 ? -t : t;
  n.z += n.z >= 0.0 ? -t : t;
  return normalize(n);
}
vec3 unproject(mat4 inv, vec2 uv, float d) { vec4 q = inv * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); return q.xyz / q.w; }
float shoreAt(vec2 xz) { return texture(tField, (xz - uGrid.xy) / uGrid.z).r; }

Surf fill(vec4 a, vec4 b, vec3 p, vec3 ray, float d) {
  Surf s;
  s.ray = ray;
  s.p = p;
  s.far = length(p - uEye);
  int raw = int(b.x * 255.0 + 0.5);
  s.tag = d >= 1.0 ? SKY : raw & 31;
  s.dyed = d < 1.0 && raw > 127;
  s.dye = b.yzw;
  s.curve = s.dyed ? 0 : (raw >> 5) & 3;
  s.id = s.dyed ? floor(dot(b.yzw, vec3(255.0, 97.0, 31.0))) : floor(b.y * 255.0 + 0.5);
  s.uv = b.zw;
  s.lamp = !s.dyed && (s.tag == FRAME || s.tag == SHEET || (s.tag == ACCENT && s.id == 2.0) || (s.id >= 156.0 && s.id <= 165.0 && (s.tag == YELLOW || s.tag == RED || s.tag == GOLD || s.tag == WHITE || s.tag == POOL)));
  s.n = openN(a);
  s.shore = 0.0;
  if (s.tag == LAND || s.tag == WATER || s.tag == ROCK) {
    vec2 q = (p.xz - uGrid.xy) / uGrid.z;
    bool known = q.x > 0.0 && q.y > 0.0 && q.x < 1.0 && q.y < 1.0;
    // Past the edge of the map it is simply sea, or simply land.
    s.shore = s.tag == WATER ? (known ? min(0.0, shoreAt(p.xz)) : -9.0) : (known ? shoreAt(p.xz) : 9.0);
    if (s.tag == LAND) {
      if (known) {
        vec3 z = texture(tZone, q).rgb;
        if (z.g > 0.5 && s.shore < 1.25) s.tag = SAND;
        else if (z.r > 0.5) s.tag = PARK;
        else if (z.b > 0.5) s.tag = PAVE;
      }
    }
  }
  return s;
}
Surf surface(ivec2 px) {
  px = clamp(px, ivec2(0), ivec2(uRes) - 1);
  vec2 uv = (vec2(px) + 0.5) / uRes;
  float d = texelFetch(tD, px, 0).r;
  vec3 far = unproject(uInv, uv, 1.0);
  vec3 ray = normalize(far - uEye);
  return fill(texelFetch(tN, px, 0), texelFetch(tI, px, 0), unproject(uInv, uv, d), ray, d);
}
/** What the water at p reflects, nudged by ripples. */
Surf mirrored(vec3 p, vec2 nudge) {
  vec4 q = uMVP * vec4(p.x, 0.0, p.z, 1.0);
  vec2 uv = clamp(q.xy / q.w * 0.5 + 0.5 + nudge, 0.002, 0.998);
  ivec2 px = ivec2(uv * vec2(textureSize(mD, 0)));
  float d = texelFetch(mD, px, 0).r;
  vec3 at = unproject(uInvM, uv, d);
  vec3 ray = normalize(p - uEye);
  ray.y = abs(ray.y);
  return fill(texelFetch(mN, px, 0), texelFetch(mI, px, 0), at, ray, d);
}
float lit(vec3 p, vec3 n) {
  vec4 q = uSunVP * vec4(p + n * 0.07, 1.0);
  vec3 c = q.xyz / q.w * 0.5 + 0.5;
  if (c.x < 0.0 || c.y < 0.0 || c.x > 1.0 || c.y > 1.0 || c.z > 1.0) return 1.0;
  c.z -= 0.0012;
  float t = 1.0 / 2048.0, s = 0.0;
  s += texture(tShade, vec3(c.xy + vec2(-0.6, -0.6) * t, c.z));
  s += texture(tShade, vec3(c.xy + vec2(0.6, -0.6) * t, c.z));
  s += texture(tShade, vec3(c.xy + vec2(-0.6, 0.6) * t, c.z));
  s += texture(tShade, vec3(c.xy + vec2(0.6, 0.6) * t, c.z));
  return s * 0.25;
}
float toSun(Surf s) { return s.lamp ? 0.92 : dot(s.n, uSun); }
float sunOn(Surf s) { return s.lamp ? 1.0 : lit(s.p, s.n); }
/** x: outline against something further off, y: a crease or a change of material. */
vec2 edges(Surf s, vec2 at, float w) {
  ivec2 px = ivec2(at);
  int r = max(1, int(w + 0.5));
  ivec2 step4[4] = ivec2[4](ivec2(r, 0), ivec2(-r, 0), ivec2(0, r), ivec2(0, -r));
  float sil = 0.0, crease = 0.0;
  for (int i = 0; i < 4; i++) {
    Surf q = surface(px + step4[i]);
    if (q.tag == SKY && s.tag == SKY) continue;
    if (q.tag == SKY || s.tag == SKY) { sil = 1.0; continue; }
    float gap = abs(dot(s.n, q.p - s.p));
    float reach = s.far * 0.012 + 0.03;
    sil = max(sil, smoothstep(reach, reach * 2.2, gap));
    // Curved things such as sails and leaves only show their outline.
    bool same = s.tag == q.tag && s.id == q.id;
    float turn = smoothstep(0.12, 0.45, 1.0 - dot(s.n, q.n)) * (same && (s.tag == SAIL || s.tag == TREE) ? 0.0 : 1.0);
    crease = max(crease, max(turn, same ? 0.0 : 1.0));
  }
  return vec2(sil, crease);
}
/** Soft contact shadow from nearby geometry. */
float hollow(Surf s, float radius) {
  float a = 0.0;
  float turn = hash(gl_FragCoord.xy) * 6.283;
  float reach = clamp(radius / s.far * uRes.y * 0.9, 3.0 * uPx, 42.0 * uPx);
  for (int i = 0; i < 9; i++) {
    float r = (float(i) + 0.7) / 9.0, t = turn + float(i) * 2.4;
    ivec2 px = clamp(ivec2(gl_FragCoord.xy + vec2(cos(t), sin(t)) * r * reach), ivec2(0), ivec2(uRes) - 1);
    float d = texelFetch(tD, px, 0).r;
    if (d >= 1.0) continue;
    vec3 v = unproject(uInv, (vec2(px) + 0.5) / uRes, d) - s.p;
    float l = length(v) + 1e-4;
    a += max(0.0, dot(v / l, s.n) - 0.08) * smoothstep(radius * 2.0, radius * 0.4, l);
  }
  return clamp(1.0 - a / 9.0 * 2.4, 0.0, 1.0);
}
/** Along a wall and up it; flat ground uses east and south. */
vec2 onFace(Surf s) {
  if (abs(s.n.y) > 0.7) return s.p.xz;
  if (s.curve > 0) return vec2(s.uv.x * (s.curve == 3 ? 4.8 : 1.6), s.p.y);
  vec2 t = normalize(vec2(-s.n.z, s.n.x));
  return vec2(dot(s.p.xz, t), s.p.y);
}
/** World size of one screen pixel on this surface. */
float grain(Surf s) { return s.far * uUnit / max(0.12, abs(dot(s.n, s.ray))); }
/** Windows: x is glass, y is a random number for that window, z fades out when they get too small to draw. */
vec3 panes(Surf s, vec2 pitch, vec2 frame) {
  if (s.id < 0.5) return vec3(0.0, 0.0, 1.0); // Solid stone, such as the pylons of the Bridge.
  vec2 c = onFace(s) / pitch;
  float g = grain(s);
  vec2 w = g / pitch, f = abs(fract(c) - 0.5);
  vec2 m = smoothstep(0.5 - frame + w, 0.5 - frame - w, f);
  return vec3(m.x * m.y, hash(floor(c) + s.id * 3.7), 1.0 - smoothstep(0.35, 0.8, max(w.x, w.y)));
}
/**
 * Pen strokes locked to the surface but a steady distance apart on the page.
 * c runs across the strokes; every second one fades as we move away.
 */
float strokes(float c, float g, float gap, float weight) {
  float l = log2(max(1e-6, gap * uPx * g)), k = exp2(floor(l)), t = fract(l);
  float x = c / k, i = floor(x + 0.5), d = abs(x - i) * k / g;
  float w = weight * uPx * (mod(i, 2.0) > 0.5 ? 1.0 - t : 1.0);
  return w < 0.05 ? 0.0 : clamp(w * 0.5 + 0.5 - d, 0.0, 1.0) * min(1.0, w);
}
vec3 mixs(vec3 a, vec3 b, float t) { return mix(a, b, clamp(t, 0.0, 1.0)); }
float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
bool built(int t) { return t == GLASS || t == TOWER || t == STONE || t == WALL; }
`;
