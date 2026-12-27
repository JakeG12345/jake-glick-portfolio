import * as THREE from "three";

export type V3 = readonly [number, number, number];

/** What a surface is made of. Each drawing style decides how that looks. */
export const TAG = {
  SKY: 0, WATER: 1, LAND: 2, PARK: 3, SAND: 4, ROCK: 5, PAVE: 6, GLASS: 7, TOWER: 8, STONE: 9, TILE: 10, SLATE: 11,
  WALL: 12, STEEL: 13, DECK: 14, SAIL: 15, FOYER: 16, PODIUM: 17, TREE: 18, PINE: 19, GOLD: 20, WHITE: 21, GREEN: 22,
  YELLOW: 23, RED: 24, CLOTH: 25, DARK: 26, GRAVE: 27, POOL: 28, FRAME: 29, SHEET: 30, ACCENT: 31,
} as const;
export const TAGS = 32;

export function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Writes solids straight into typed arrays: position, normal, and four bytes
 * saying what the surface is (tag), which object it belongs to (seed) and where
 * on it we are (u, v). One city becomes a handful of draw calls.
 */
export class Solids {
  private pos = new Float32Array(3 * 4096);
  private nor = new Int8Array(4 * 4096);
  private inf = new Uint8Array(4 * 4096);
  private index: number[] = [];
  private n = 0;
  private m = { x: 0, y: 0, z: 0, c: 1, s: 0, k: 1 };
  private tip = { c: 1, s: 0, y: 0 };
  tag: number = TAG.WALL;
  /** What a dyed surface is made of, where nobody says. */
  dyed: number = TAG.WALL;
  seed = 1;
  /** Set while drawing a patch that closes on itself, such as a round tower. */
  wrap = false;
  /** Written into the spare bits of the tag: 32 for a curved surface, 96 for a full circle, and 128 for real colour. */
  private curve = 0;
  private rgb: readonly [number, number, number] | null = null;

  /** Draw inside a moved, turned and scaled frame. */
  at(x: number, y: number, z: number, ry: number, fn: () => void, k = 1) {
    const p = this.m;
    const [c, s] = [Math.cos(ry), Math.sin(ry)];
    this.m = {
      x: p.x + (x * p.c + z * p.s) * p.k,
      y: p.y + y * p.k,
      z: p.z + (-x * p.s + z * p.c) * p.k,
      c: p.c * c - p.s * s,
      s: p.s * c + p.c * s,
      k: p.k * k,
    };
    fn();
    this.m = p;
    return this;
  }

  /** Draw something that leans towards us from a height of y, by an angle. */
  lean(angle: number, y: number, fn: () => void) {
    const before = this.tip;
    this.tip = { c: Math.cos(angle), s: Math.sin(angle), y };
    fn();
    this.tip = before;
    return this;
  }

  as(tag: number, seed?: number) {
    this.rgb = null;
    this.tag = tag;
    if (seed !== undefined) this.seed = Math.floor(seed) % 256;
    return this;
  }

  /** Paint in one real colour until the next as(). The colour takes the place of the seed and of u and v. */
  dye(hex: string, tag: number = this.dyed) {
    this.tag = tag;
    const n = parseInt(hex.slice(1), 16);
    this.rgb = [n >> 16, (n >> 8) & 255, n & 255];
    return this;
  }

  private grow() {
    if ((this.n + 1) * 3 <= this.pos.length) return;
    const bigger = <T extends Float32Array | Int8Array | Uint8Array>(a: T): T => {
      const b = new (a.constructor as new (n: number) => T)(a.length * 2);
      b.set(a as never);
      return b;
    };
    this.pos = bigger(this.pos);
    this.nor = bigger(this.nor);
    this.inf = bigger(this.inf);
  }

  vert(p: V3, n: V3, u = 0, v = 0) {
    this.grow();
    if (this.tip.s) {
      const { c, s, y } = this.tip;
      p = [p[0], y + (p[1] - y) * c - p[2] * s, (p[1] - y) * s + p[2] * c];
      n = [n[0], n[1] * c - n[2] * s, n[1] * s + n[2] * c];
    }
    const { x, y, z, c, s, k } = this.m;
    const i = this.n;
    this.pos[i * 3] = x + (p[0] * c + p[2] * s) * k;
    this.pos[i * 3 + 1] = y + p[1] * k;
    this.pos[i * 3 + 2] = z + (-p[0] * s + p[2] * c) * k;
    this.nor[i * 4] = Math.round((n[0] * c + n[2] * s) * 127);
    this.nor[i * 4 + 1] = Math.round(n[1] * 127);
    this.nor[i * 4 + 2] = Math.round((-n[0] * s + n[2] * c) * 127);
    this.inf[i * 4] = this.tag | this.curve | (this.rgb ? 128 : 0);
    this.inf[i * 4 + 1] = this.rgb ? this.rgb[0] : this.seed;
    this.inf[i * 4 + 2] = this.rgb ? this.rgb[1] : Math.max(0, Math.min(255, Math.round(u * 255)));
    this.inf[i * 4 + 3] = this.rgb ? this.rgb[2] : Math.max(0, Math.min(255, Math.round(v * 255)));
    this.n += 1;
    return i;
  }

  tri(a: V3, b: V3, c: V3) {
    const n = normal(a, b, c);
    this.index.push(this.vert(a, n, 0, 0), this.vert(b, n, 1, 0), this.vert(c, n, 0.5, 1));
  }

  /** Corners run anticlockwise seen from outside. u runs a to b, v runs a to d. */
  quad(a: V3, b: V3, c: V3, d: V3) {
    const n = normal(a, b, c, d);
    const [i, j, k, l] = [this.vert(a, n, 0, 0), this.vert(b, n, 1, 0), this.vert(c, n, 1, 1), this.vert(d, n, 0, 1)];
    this.index.push(i, j, k, i, k, l);
  }

  /** Box standing on y, without a floor. `top` can be a different material. */
  box(w: number, h: number, d: number, x = 0, y = 0, z = 0, ry = 0, top?: number) {
    if (ry) return this.at(x, y, z, ry, () => { this.box(w, h, d, 0, 0, 0, 0, top); });
    const [l, r, b, f, t] = [x - w / 2, x + w / 2, z - d / 2, z + d / 2, y + h];
    this.quad([l, y, f], [r, y, f], [r, t, f], [l, t, f]);
    this.quad([r, y, b], [l, y, b], [l, t, b], [r, t, b]);
    this.quad([r, y, f], [r, y, b], [r, t, b], [r, t, f]);
    this.quad([l, y, b], [l, y, f], [l, t, f], [l, t, b]);
    const tag = this.tag;
    if (top !== undefined) this.tag = top;
    this.quad([l, t, f], [r, t, f], [r, t, b], [l, t, b]);
    this.tag = tag;
    return this;
  }

  /** A flat outline (anticlockwise from above, as x, z pairs) pulled up into a solid, optionally tapering. */
  prism(outline: readonly (readonly [number, number])[], y0: number, y1: number, top?: number, taper = 1, shift: readonly [number, number] = [0, 0]) {
    const up = outline.map(([x, z]) => [x * taper + shift[0], z * taper + shift[1]] as const);
    outline.forEach(([x, z], i) => {
      const j = (i + 1) % outline.length;
      this.quad([x, y0, z], [outline[j][0], y0, outline[j][1]], [up[j][0], y1, up[j][1]], [up[i][0], y1, up[i][1]]);
    });
    const tag = this.tag;
    if (top !== undefined) this.tag = top;
    this.lid(up, y1);
    this.tag = tag;
    return this;
  }

  /** Any simple outline laid flat, facing up. */
  lid(outline: readonly (readonly [number, number])[], y: number) {
    const flat = outline.map(([x, z]) => new THREE.Vector2(x, -z));
    const base = outline.map(([x, z]) => this.vert([x, y, z], [0, 1, 0], 0.5, 0.5));
    const turn = THREE.ShapeUtils.area(flat) > 0;
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(flat, [])) {
      const cross = (flat[b].x - flat[a].x) * (flat[c].y - flat[a].y) - (flat[b].y - flat[a].y) * (flat[c].x - flat[a].x);
      if (cross >= 0 || turn === false && cross === 0) this.index.push(base[a], base[b], base[c]);
      else this.index.push(base[a], base[c], base[b]);
    }
    return this;
  }

  /** Flat ground from shared corners. */
  sheet(points: readonly V3[], faces: number[][]) {
    const base = points.map((p) => this.vert(p, [0, 1, 0], 0.5, 0.5));
    for (const [a, b, c] of faces) this.index.push(base[a], base[b], base[c]);
    return this;
  }

  /** The upright edge of an outline, with soft corners so a coast reads as one line. */
  wall(outline: readonly (readonly [number, number])[], y0: number, y1: number) {
    const n = outline.length;
    const low: number[] = [];
    const high: number[] = [];
    outline.forEach(([x, z], i) => {
      const [p, q] = [outline[(i + n - 1) % n], outline[(i + 1) % n]];
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
      const nor: V3 = [-(q[1] - p[1]) / l, 0, (q[0] - p[0]) / l];
      low.push(this.vert([x, y0, z], nor, 0, 0));
      high.push(this.vert([x, y1, z], nor, 0, 1));
    });
    for (let i = 0; i < n; i += 1) {
      const j = (i + 1) % n;
      this.index.push(low[i], low[j], high[j], low[i], high[j], high[i]);
    }
    return this;
  }

  /** Round column or cone, with soft sides. */
  cyl(rt: number, rb: number, h: number, x = 0, y = 0, z = 0, seg = 12, top?: number) {
    const lean = (rb - rt) / h;
    const l = Math.hypot(1, lean);
    const ringOf = (r: number, yy: number, v: number) =>
      Array.from({ length: seg + 1 }, (_, i) => {
        const a = (i / seg) * Math.PI * 2;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        return this.vert([x + c * r, yy, z - s * r], [c / l, lean / l, -s / l], i / seg, v);
      });
    this.curve = 96;
    const low = ringOf(rb, y, 0);
    const high = ringOf(Math.max(rt, 0.0001), y + h, 1);
    this.curve = 0;
    for (let i = 0; i < seg; i += 1) this.index.push(low[i], low[i + 1], high[i + 1], low[i], high[i + 1], high[i]);
    if (rt > 0.001) {
      const tag = this.tag;
      if (top !== undefined) this.tag = top;
      const mid = this.vert([x, y + h, z], [0, 1, 0], 0.5, 0.5);
      const rim = Array.from({ length: seg + 1 }, (_, i) => {
        const a = (i / seg) * Math.PI * 2;
        return this.vert([x + Math.cos(a) * rt, y + h, z - Math.sin(a) * rt], [0, 1, 0], 0.5, 0.5);
      });
      for (let i = 0; i < seg; i += 1) this.index.push(mid, rim[i], rim[i + 1]);
      this.tag = tag;
    }
    return this;
  }

  /** Smooth patch from a function of u and v, each 0 to 1. Normals follow the shape. */
  patch(nu: number, nv: number, f: (u: number, v: number) => V3, flip = false) {
    const e = 0.002;
    this.curve = this.wrap ? 96 : 32;
    const rows: number[][] = [];
    for (let j = 0; j <= nv; j += 1) {
      rows.push([]);
      for (let i = 0; i <= nu; i += 1) {
        const [u, v] = [i / nu, j / nv];
        const du = sub(f(Math.min(1, u + e), v), f(Math.max(0, u - e), v));
        const dv = sub(f(u, Math.min(1, v + e)), f(u, Math.max(0, v - e)));
        let n = cross(du, dv);
        // At a pole one direction collapses, so borrow the normal from just beside it.
        if (len(n) < 1e-9) {
          const w = v < 0.5 ? v + 0.02 : v - 0.02;
          const q = u < 0.5 ? u + 0.02 : u - 0.02;
          n = cross(sub(f(Math.min(1, q + e), w), f(Math.max(0, q - e), w)), sub(f(q, w + e), f(q, w - e)));
        }
        const l = (len(n) || 1) * (flip ? -1 : 1);
        rows[j].push(this.vert(f(u, v), [n[0] / l, n[1] / l, n[2] / l], u, v));
      }
    }
    this.curve = 0;
    for (let j = 0; j < nv; j += 1) {
      for (let i = 0; i < nu; i += 1) {
        const [a, b, c, d] = [rows[j][i], rows[j][i + 1], rows[j + 1][i + 1], rows[j + 1][i]];
        if (flip) this.index.push(a, c, b, a, d, c);
        else this.index.push(a, b, c, a, c, d);
      }
    }
    return this;
  }

  dome(r: number, x = 0, y = 0, z = 0, sy = 1, seg = 14, rows = 5) {
    return this.patch(seg, rows, (u, v) => {
      const [a, b] = [u * Math.PI * 2, (v * Math.PI) / 2];
      return [x + Math.cos(a) * Math.cos(b) * r, y + Math.sin(b) * r * sy, z - Math.sin(a) * Math.cos(b) * r];
    });
  }

  ball(r: number, x = 0, y = 0, z = 0, sy = 1, seg = 14, rows = 8) {
    return this.patch(seg, rows, (u, v) => {
      const [a, b] = [u * Math.PI * 2, (v - 0.5) * Math.PI];
      return [x + Math.cos(a) * Math.cos(b) * r, y + Math.sin(b) * r * sy, z - Math.sin(a) * Math.cos(b) * r];
    });
  }

  /** Gable roof, ridge along x, resting at y. */
  gable(w: number, h: number, d: number, x = 0, y = 0, z = 0, end?: number) {
    const [l, r, b, f] = [x - w / 2, x + w / 2, z - d / 2, z + d / 2];
    this.quad([l, y, f], [r, y, f], [r, y + h, z], [l, y + h, z]);
    this.quad([r, y, b], [l, y, b], [l, y + h, z], [r, y + h, z]);
    const tag = this.tag;
    if (end !== undefined) this.tag = end;
    this.tri([r, y, f], [r, y, b], [r, y + h, z]);
    this.tri([l, y, b], [l, y, f], [l, y + h, z]);
    this.tag = tag;
    return this;
  }

  pyramid(w: number, d: number, h: number, x = 0, y = 0, z = 0) {
    const [l, r, b, f] = [x - w / 2, x + w / 2, z - d / 2, z + d / 2];
    const t: V3 = [x, y + h, z];
    this.tri([l, y, f], [r, y, f], t);
    this.tri([r, y, f], [r, y, b], t);
    this.tri([r, y, b], [l, y, b], t);
    this.tri([l, y, b], [l, y, f], t);
    return this;
  }

  /** Square bar from a to b. */
  beam(a: V3, b: V3, w: number, h = w) {
    const dir = sub(b, a);
    const l = len(dir) || 1;
    const t: V3 = [dir[0] / l, dir[1] / l, dir[2] / l];
    let side = cross([0, 1, 0], t);
    if (len(side) < 0.01) side = [1, 0, 0];
    const sl = len(side);
    side = [side[0] / sl, side[1] / sl, side[2] / sl];
    const up = cross(t, side);
    const corner = (p: V3, i: number, j: number): V3 => [
      p[0] + (side[0] * i * w + up[0] * j * h) / 2, p[1] + (side[1] * i * w + up[1] * j * h) / 2, p[2] + (side[2] * i * w + up[2] * j * h) / 2,
    ];
    const ring = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    ring.forEach(([i, j], k) => {
      const [p, q] = ring[(k + 1) % 4];
      this.quad(corner(a, i, j), corner(a, p, q), corner(b, p, q), corner(b, i, j));
    });
    this.quad(corner(b, -1, -1), corner(b, 1, -1), corner(b, 1, 1), corner(b, -1, 1));
    this.quad(corner(a, 1, -1), corner(a, -1, -1), corner(a, -1, 1), corner(a, 1, 1));
    return this;
  }

  get size() {
    return this.index.length / 3;
  }

  /** Corners written so far. */
  get corners() {
    return this.n;
  }

  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(this.pos.slice(0, this.n * 3), 3));
    g.setAttribute("normal", new THREE.BufferAttribute(this.nor.slice(0, this.n * 4), 4, true));
    g.setAttribute("info", new THREE.BufferAttribute(this.inf.slice(0, this.n * 4), 4));
    g.setIndex(new THREE.BufferAttribute(new Uint32Array(this.index), 1));
    g.computeBoundingSphere();
    return g;
  }
}

export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a: V3) => Math.hypot(a[0], a[1], a[2]);
function normal(a: V3, b: V3, c: V3, d?: V3): V3 {
  let n = cross(sub(b, a), sub(c, a));
  if (d && len(n) < 1e-9) n = cross(sub(c, a), sub(d, a));
  const l = len(n) || 1;
  return [n[0] / l, n[1] / l, n[2] / l];
}
