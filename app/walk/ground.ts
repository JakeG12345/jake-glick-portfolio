import type * as THREE from "three";
import { TAG } from "../sydney/solids";

// What a small person can stand on. The whole city is drawn once from straight
// above into a grid that keeps the highest surface at every point, so paths,
// roofs, terraces, wharves and the road over the Bridge all work the same way.
// What stands at the places goes on top of that, once for each of the two cities.

const CELL = 0.14;
/** The part of the map you can walk: x runs east, z runs south. */
export const AREA = { x: -46, z: -46, size: 124 };
const N = Math.round(AREA.size / CELL);

/** Things you brush past instead of standing on: leaves, cables, flags, sails, and the sea itself. */
const SOFT = new Set<number>([TAG.WATER, TAG.TREE, TAG.PINE, TAG.STEEL, TAG.CLOTH, TAG.GRAVE]);

export type Ground = {
  /** Height underfoot for someone at height y. You can pass under a bridge if you are on the water. */
  under: (x: number, z: number, y: number) => number;
  /** The top of whatever stands here. */
  top: (x: number, z: number) => number;
  /** Is there a bridge or raised road here? */
  deck: (x: number, z: number) => boolean;
  /** The same ground with something more standing on it. */
  with: (shape: THREE.BufferGeometry) => Ground;
};

export function buildGround(shape: THREE.BufferGeometry, low = new Float32Array(N * N), over = new Float32Array(N * N)): Ground {
  const pos = shape.attributes.position.array as Float32Array;
  const info = shape.attributes.info.array as Uint8Array;
  const index = shape.index!.array;
  const cell = (v: number, from: number) => (v - from) / CELL;

  const line = (grid: Float32Array, a: number, b: number) => {
    const [ax, ay, az, bx, by, bz] = [cell(pos[a], AREA.x), pos[a + 1], cell(pos[a + 2], AREA.z), cell(pos[b], AREA.x), pos[b + 1], cell(pos[b + 2], AREA.z)];
    if (Math.max(ax, bx) < 0 || Math.max(az, bz) < 0 || Math.min(ax, bx) >= N || Math.min(az, bz) >= N) return;
    const steps = Math.min(4 * N, Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(bz - az))) || 1);
    for (let s = 0; s <= steps; s += 1) {
      const t = s / steps;
      const [i, j] = [Math.floor(ax + (bx - ax) * t), Math.floor(az + (bz - az) * t)];
      if (i < 0 || j < 0 || i >= N || j >= N) continue;
      const y = ay + (by - ay) * t;
      if (y > grid[j * N + i]) grid[j * N + i] = y;
    }
  };

  for (let t = 0; t < index.length; t += 3) {
    const tag = info[index[t] * 4] & 31;
    if (SOFT.has(tag)) continue;
    const grid = tag === TAG.DECK ? over : low;
    const [a, b, c] = [index[t] * 3, index[t + 1] * 3, index[t + 2] * 3];
    const [ax, ay, az] = [cell(pos[a], AREA.x), pos[a + 1], cell(pos[a + 2], AREA.z)];
    const [bx, by, bz] = [cell(pos[b], AREA.x), pos[b + 1], cell(pos[b + 2], AREA.z)];
    const [cx, cy, cz] = [cell(pos[c], AREA.x), pos[c + 1], cell(pos[c + 2], AREA.z)];
    const [z0, z1] = [Math.min(az, bz, cz), Math.max(az, bz, cz)];
    if (z1 < 0 || z0 >= N || Math.max(ax, bx, cx) < 0 || Math.min(ax, bx, cx) >= N) continue;
    const flat = (bx - ax) * (cz - az) - (cx - ax) * (bz - az);
    if (Math.abs(flat) > 0.02) {
      const gx = ((by - ay) * (cz - az) - (cy - ay) * (bz - az)) / flat;
      const gz = ((cy - ay) * (bx - ax) - (by - ay) * (cx - ax)) / flat;
      for (let j = Math.max(0, Math.ceil(z0 - 0.5)); j <= Math.min(N - 1, Math.floor(z1 - 0.5)); j += 1) {
        const z = j + 0.5;
        let [from, to] = [Infinity, -Infinity];
        for (const [px, pz, qx, qz] of [[ax, az, bx, bz], [bx, bz, cx, cz], [cx, cz, ax, az]]) {
          if (pz > z === qz > z) continue;
          const x = px + ((qx - px) * (z - pz)) / (qz - pz);
          from = Math.min(from, x);
          to = Math.max(to, x);
        }
        for (let i = Math.max(0, Math.ceil(from - 0.5)); i <= Math.min(N - 1, Math.floor(to - 0.5)); i += 1) {
          const y = ay + gx * (i + 0.5 - ax) + gz * (z - az);
          if (y > grid[j * N + i]) grid[j * N + i] = y;
        }
      }
    }
    // Thin walls fall between the squares, so their edges are drawn in as well.
    if (tag !== TAG.LAND && tag !== TAG.SAND) { line(grid, a, b); line(grid, b, c); line(grid, c, a); }
  }

  const at = (grid: Float32Array, x: number, z: number) => {
    const [i, j] = [Math.floor(cell(x, AREA.x)), Math.floor(cell(z, AREA.z))];
    return i < 0 || j < 0 || i >= N || j >= N ? 0 : grid[j * N + i];
  };
  return {
    under: (x, z, y) => {
      const [g, d] = [at(low, x, z), at(over, x, z)];
      return d > g && !(g < 0.02 && y < d - 0.9) ? d : g;
    },
    top: (x, z) => Math.max(at(low, x, z), at(over, x, z)),
    deck: (x, z) => at(over, x, z) > at(low, x, z),
    with: (more) => buildGround(more, low.slice(), over.slice()),
  };
}
