import { ShapeUtils, Vector2 } from "three";
import { Solids } from "../sydney/solids";
import { outlines, WORDS } from "./logos";

// Shapes that more than one place is made of.

export const INK = "#1b2440";
export const WHITE = "#ffffff";
/** One colour on its way to another. */
export const mix = (hex: string, other: string, t: number) => {
  const [a, b] = [parseInt(hex.slice(1), 16), parseInt(other.slice(1), 16)];
  return `#${[16, 8, 0].map((k) => Math.round(((a >> k) & 255) * (1 - t) + ((b >> k) & 255) * t).toString(16).padStart(2, "0")).join("")}`;
};
export const ball = (s: Solids, x: number, y: number, z: number, rx: number, ry = rx, rz = rx, seg = 14, rows = 9) =>
  s.patch(seg, rows, (u, v) => {
    const [a, b] = [u * Math.PI * 2, (v - 0.5) * Math.PI];
    return [x + Math.sin(a) * Math.cos(b) * rx, y + Math.sin(b) * ry, z + Math.cos(a) * Math.cos(b) * rz];
  });
/** A flat panel facing us, standing a little proud of whatever is behind it. */
export const panel = (s: Solids, hex: string, x: number, y: number, z: number, w: number, h: number) => s.dye(hex).box(w, h, 0.05, x, y, z);

/** A logo or a word cut out of something thick. Its foot is at y, its middle at x, and it faces us. `h` is the height of the square it was drawn in. */
export function cut(s: Solids, hex: string, d: string, h: number, deep: number, x: number, y: number, z: number, wide = 24, edge = mix(hex, INK, 0.3)) {
  const k = h / 24;
  const rings = outlines(d).map((ring) => ring.map(([a, b]) => new Vector2(x + (a - wide / 2) * k, y + (24 - b) * k)));
  const within = (p: Vector2, ring: Vector2[]) => ring.reduce((on, a, i) => {
    const b = ring[(i + 1) % ring.length];
    return a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x ? !on : on;
  }, false);
  // A ring inside another one is a hole, and a ring inside that is solid again.
  const depth = rings.map((r, i) => rings.filter((q, j) => j !== i && within(r[0], q)).length);
  const [front, back] = [z + deep / 2, z - deep / 2];
  rings.forEach((r, i) => { if (ShapeUtils.area(r) > 0 === depth[i] % 2 > 0) r.reverse(); });
  rings.forEach((outer, i) => {
    if (depth[i] % 2) return;
    const holes = rings.filter((r, j) => depth[j] === depth[i] + 1 && within(r[0], outer));
    const points = [outer, ...holes].flat();
    s.dye(hex);
    for (const corners of ShapeUtils.triangulateShape(outer, holes)) {
      const [p, q, r] = corners.map((c) => points[c]);
      const [a, b] = (q.x - p.x) * (r.y - p.y) > (q.y - p.y) * (r.x - p.x) ? [q, r] : [r, q];
      s.tri([p.x, p.y, front], [a.x, a.y, front], [b.x, b.y, front]);
      s.tri([p.x, p.y, back], [b.x, b.y, back], [a.x, a.y, back]);
    }
  });
  s.dye(edge);
  for (const ring of rings) ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length]; s.quad([p.x, p.y, back], [q.x, q.y, back], [q.x, q.y, front], [p.x, p.y, front]); });
}
export const word = (s: Solids, hex: string, name: keyof typeof WORDS, h: number, deep: number, x: number, y: number, z: number) => cut(s, hex, WORDS[name].d, h, deep, x, y, z, WORDS[name].wide);
