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
uniform vec3 uEye, uSun;
uniform vec2 uRes;
uniform float uPx, uTime, uFar, uNear, uGlow;
uniform vec4 uGrid;
uniform vec3 uPal[32];
uniform vec4 uZoneAt[4];
uniform vec3 uZoneCol[4];

const int SKY = 0, WATER = 1, LAND = 2, PARK = 3, SAND = 4, ROCK = 5, PAVE = 6, GLASS = 7, TOWER = 8, STONE = 9, TILE = 10, SLATE = 11,
  WALL = 12, STEEL = 13, DECK = 14, SAIL = 15, FOYER = 16, PODIUM = 17, TREE = 18, PINE = 19, GOLD = 20, WHITE = 21, GREEN = 22,
  YELLOW = 23, RED = 24, CLOTH = 25, DARK = 26, GRAVE = 27, POOL = 28, FRAME = 29, SHEET = 30, ACCENT = 31;

struct Surf {
  int tag;     // what it is made of
  float id;    // which object
  vec2 uv;     // where on it
  vec3 n;      // which way it faces
  vec3 p;      // where it is
  float far;   // how far away
  vec3 ray;    // direction we are looking
  float shore; // distance to the shoreline, for ground and water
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
  s.tag = d >= 1.0 ? SKY : int(b.x * 255.0 + 0.5);
  s.id = floor(b.y * 255.0 + 0.5);
  s.uv = b.zw;
  s.n = openN(a);
  s.shore = 0.0;
  if (s.tag == LAND || s.tag == WATER || s.tag == ROCK) {
    s.shore = shoreAt(p.xz);
    if (s.tag == LAND) {
      vec2 q = (p.xz - uGrid.xy) / uGrid.z;
      if (q.x > 0.0 && q.y > 0.0 && q.x < 1.0 && q.y < 1.0) {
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
/** x: outline against something further off, y: a crease or a change of material. */
vec2 edges(Surf s, float w) {
  ivec2 px = ivec2(gl_FragCoord.xy);
  int r = max(1, int(w + 0.5));
  ivec2 step4[4] = ivec2[4](ivec2(r, 0), ivec2(-r, 0), ivec2(0, r), ivec2(0, -r));
  float sil = 0.0, crease = 0.0;
  for (int i = 0; i < 4; i++) {
    Surf q = surface(px + step4[i]);
    if (q.tag == SKY && s.tag == SKY) continue;
    if (q.tag == SKY || s.tag == SKY) { sil = 1.0; continue; }
    float gap = abs(dot(s.n, q.p - s.p));
    float reach = s.far * 0.012 + 0.03;
    float jump = smoothstep(reach, reach * 2.2, gap);
    sil = max(sil, jump);
    float turn = smoothstep(0.12, 0.45, 1.0 - dot(s.n, q.n));
    float swap = s.tag != q.tag || s.id != q.id ? 1.0 : 0.0;
    crease = max(crease, max(turn, swap));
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
vec3 mixs(vec3 a, vec3 b, float t) { return mix(a, b, clamp(t, 0.0, 1.0)); }
`;
