// The buildings that make Sydney Sydney. Shapes follow the real ones: the Opera
// House roof is cut from one sphere, the Bridge has 28 panels.
import { cross, len, sub, TAG, type Solids, type V3 } from "./solids";

/** Centre of the sphere of radius r through three points, on the side away from `out`. */
function sphere(a: V3, b: V3, c: V3, r: number, out: V3): V3 {
  const [ab, ac] = [sub(b, a), sub(c, a)];
  const n = cross(ab, ac);
  const n2 = n[0] ** 2 + n[1] ** 2 + n[2] ** 2;
  const [ab2, ac2] = [len(ab) ** 2, len(ac) ** 2];
  const p = cross(n, ab);
  const q = cross(ac, n);
  const o: V3 = [0, 1, 2].map((i) => a[i] + (p[i] * ac2 + q[i] * ab2) / (2 * n2)) as unknown as V3;
  const h = Math.sqrt(Math.max(0, r * r - len(sub(o, a)) ** 2)) / Math.sqrt(n2);
  const side = n[0] * out[0] + n[1] * out[1] + n[2] * out[2] > 0 ? -1 : 1;
  return [o[0] + n[0] * h * side, o[1] + n[1] * h * side, o[2] + n[2] * h * side];
}

type Shell = { foot: number; w: number; tip: V3; back: V3 };
const RADIUS = 1.5;

/**
 * One pair of mirrored sails. Ribs fan out from the foot like Utzon's, so u is
 * the rib (back edge to mouth) and v runs from the foot up to the ridge.
 */
function sails(s: Solids, shell: Shell, seed: number) {
  const foot: V3 = [shell.w, 0, shell.foot];
  const c = sphere(foot, shell.tip, shell.back, RADIUS, [1, 0.6, 0]);
  const [t0, t1] = [Math.atan2(shell.back[1] - c[1], shell.back[2] - c[2]), Math.atan2(shell.tip[1] - c[1], shell.tip[2] - c[2])];
  let span = t1 - t0;
  if (span > Math.PI) span -= Math.PI * 2;
  if (span < -Math.PI) span += Math.PI * 2;
  const ridge = Math.sqrt(RADIUS ** 2 - c[0] ** 2);
  const from = sub(foot, c);
  const point = (u: number, v: number, mirror: number): V3 => {
    const a = t0 + span * u;
    const to: V3 = [-c[0], Math.sin(a) * ridge, Math.cos(a) * ridge];
    const angle = Math.acos(Math.max(-1, Math.min(1, (from[0] * to[0] + from[1] * to[1] + from[2] * to[2]) / RADIUS ** 2)));
    const [k0, k1] = [Math.sin((1 - v) * angle) / Math.sin(angle), Math.sin(v * angle) / Math.sin(angle)];
    return [(c[0] + from[0] * k0 + to[0] * k1) * mirror, c[1] + from[1] * k0 + to[1] * k1, c[2] + from[2] * k0 + to[2] * k1];
  };
  s.as(TAG.SAIL, seed);
  s.patch(14, 12, (u, v) => point(u, v, 1));
  s.as(TAG.SAIL, seed + 1);
  s.patch(14, 12, (u, v) => point(u, v, -1), true);
  // The thick concrete edge round the mouth.
  s.as(TAG.SAIL, seed + 2);
  for (const m of [1, -1]) {
    s.patch(1, 12, (u, v) => {
      const p = point(1, v, m);
      return [p[0] * (1 - 0.055 * u), p[1] - 0.012 * u, p[2] - 0.03 * u];
    }, m < 0);
  }
  // The glass wall hangs just inside, and flares out over the foyer.
  s.as(TAG.FOYER, seed + 3);
  s.patch(8, 8, (u, v) => {
    const e = point(0.94, 0.04 + v * 0.96, 1);
    const across = u * 2 - 1;
    const flare = (1 - v) ** 2.2 * 0.17 * (1 - across ** 2 * 0.55);
    return [e[0] * across * 0.95, e[1] * 0.965, e[2] + flare - 0.03];
  });
  return { foot, back: shell.back };
}

/** One hall: three sails to the harbour and one back towards the city. */
function hall(s: Solids, seed: number) {
  sails(s, { foot: -0.04, w: 0.52, tip: [0, 1, 0.34], back: [0, 0.2, -0.6] }, seed);
  sails(s, { foot: 0.6, w: 0.43, tip: [0, 0.74, 0.98], back: [0, 0.2, 0.1] }, seed + 6);
  sails(s, { foot: 1.14, w: 0.33, tip: [0, 0.45, 1.5], back: [0, 0.12, 0.74] }, seed + 12);
  s.at(0, 0, -0.6, Math.PI, () => { sails(s, { foot: 0.26, w: 0.44, tip: [0, 0.64, 0.7], back: [0, 0.2, 0] }, seed + 18); });
  // Side shells close the gap where the two directions meet.
  for (const m of [1, -1]) {
    s.as(TAG.SAIL, seed + 24 + m);
    s.patch(6, 6, (u, v) => {
      const a: V3 = [0.44 * m, 0, -0.86];
      const b: V3 = [0.52 * m, 0, -0.04];
      const p: V3 = [a[0] + (b[0] - a[0]) * u, 0, a[2] + (b[2] - a[2]) * u];
      const lift = Math.sin(v * Math.PI * 0.5);
      return [p[0] * (1 - v * 0.82) + 0.05 * m * Math.sin(v * Math.PI), lift * 0.3, p[2] * (1 - v) + -0.6 * v];
    }, m > 0);
  }
}

/** Sits on Bennelong Point. Local +z points to the harbour. */
export function operaHouse(s: Solids) {
  const size = 2.05;
  const base = 0.42;
  // Broadwalk, then the granite podium with its shadow line.
  s.as(TAG.PODIUM, 40).prism([[-2.45, -2.9], [2.45, -2.9], [2.62, 0.6], [2.3, 2.7], [1.1, 3.35], [-1.0, 3.1], [-2.3, 2.2], [-2.6, 0.4]].reverse() as [number, number][], 0, 0.12);
  s.as(TAG.PODIUM, 41).prism([[-2.05, -1.75], [2.05, -1.75], [2.25, 0.5], [2.02, 2.25], [1.1, 2.75], [0.35, 2.4], [-0.3, 2.3], [-0.95, 2.35], [-1.85, 1.75], [-2.2, 0.3]].reverse() as [number, number][], 0.12, base);
  // The monumental steps.
  for (let i = 0; i < 7; i += 1) s.as(TAG.PODIUM, 42 + (i % 2)).box(3.7, (base - 0.12) * (1 - (i + 1) / 8), 0.17, 0, 0.12, -1.83 - i * 0.155);
  s.at(1.0, base, -0.16, 0.07, () => hall(s, 50), size);
  s.at(-0.96, base, -0.3, -0.07, () => hall(s, 90), size * 0.84);
  // Bennelong restaurant.
  s.at(1.72, base, -1.28, 0.0, () => {
    sails(s, { foot: 0.1, w: 0.42, tip: [0, 0.78, 0.5], back: [0, 0.16, -0.3] }, 130);
    s.at(0, 0, -0.3, Math.PI, () => { sails(s, { foot: 0.2, w: 0.42, tip: [0, 0.78, 0.6], back: [0, 0.16, 0] }, 136); });
  }, 0.62);
}

export const BRIDGE = { span: 10.8, rise: 3.35, deck: 1.36, width: 0.98, approach: 6.4, ramp: 5 };

/** Seed for stone that has no windows. */
const PLAIN = 0;

/** Local +x runs north along the deck, centred on the arch, y = 0 at the water. */
export function harbourBridge(s: Solids) {
  const { span, rise, deck, width, approach, ramp } = BRIDGE;
  const half = span / 2;
  const metre = rise / 134;
  const panels = 28;
  const lower = (t: number) => (14 + 102 * (1 - t * t)) * metre;
  const upper = (t: number) => lower(t) + (18 + 38 * Math.abs(t) ** 4.2) * metre;
  const at = (i: number) => (i / panels) * 2 - 1;
  for (const side of [-1, 1]) {
    const z = (side * width) / 2;
    for (let i = 0; i <= panels; i += 1) {
      const t = at(i);
      const x = t * half;
      s.as(TAG.STEEL, 10 + side);
      if (i < panels) {
        const n = at(i + 1);
        s.beam([x, lower(t), z], [n * half, lower(n), z], 0.11, 0.13);
        s.beam([x, upper(t), z], [n * half, upper(n), z], 0.11, 0.12);
        // Diagonals lean in towards the crown.
        s.as(TAG.STEEL, 12 + side);
        if (i < panels / 2) s.beam([x, upper(t), z], [n * half, lower(n), z], 0.05);
        else s.beam([x, lower(t), z], [n * half, upper(n), z], 0.05);
      }
      s.as(TAG.STEEL, 12 + side).beam([x, lower(t), z], [x, upper(t), z], 0.055);
      // Hangers hold the deck up in the middle; posts carry it near the ends.
      if (Math.abs(lower(t) - deck) > 0.08) s.beam([x, deck, z], [x, lower(t), z], lower(t) > deck ? 0.032 : 0.05);
    }
  }
  for (let i = 0; i < panels; i += 1) {
    const [a, b] = [at(i), at(i + 1)];
    const w = width / 2;
    s.as(TAG.STEEL, 15);
    s.beam([a * half, upper(a), -w], [a * half, upper(a), w], 0.05);
    s.beam([a * half, upper(a), i % 2 ? -w : w], [b * half, upper(b), i % 2 ? w : -w], 0.035);
    if (lower(a) > deck + 0.5) s.beam([a * half, lower(a), -w], [a * half, lower(a), w], 0.045);
  }
  // Deck from shore to shore, with the approach spans on stone piers.
  const reach = half + approach;
  s.as(TAG.DECK, 20).box(reach * 2, 0.09, width + 0.34, 0, deck - 0.09, 0);
  s.as(TAG.STEEL, 21).box(reach * 2, 0.13, 0.05, 0, deck - 0.2, -(width + 0.3) / 2);
  s.box(reach * 2, 0.13, 0.05, 0, deck - 0.2, (width + 0.3) / 2);
  for (const side of [-1, 1]) {
    s.as(TAG.STEEL, 22).box(reach * 2, 0.05, 0.025, 0, deck + 0.05, (side * (width + 0.3)) / 2);
    for (const end of [-1, 1]) {
      for (let i = 0; i < 4; i += 1) {
        const x = end * (half + 1.7 + i * 1.35);
        s.as(TAG.STONE, PLAIN).box(0.16, deck - 0.2, 0.3, x, 0, side * (width / 2 - 0.08));
      }
      // Granite pylons, stepped in towards the top.
      const [px, pz] = [end * (half + 0.48), side * (width / 2 + 0.36)];
      s.as(TAG.STONE, PLAIN);
      s.box(0.98, deck + 0.02, 0.62, px, 0, pz);
      s.box(0.8, 0.72, 0.5, px, deck, pz);
      s.box(0.9, 0.07, 0.58, px, deck + 0.7, pz);
      s.box(0.68, 0.24, 0.42, px, deck + 0.77, pz);
      s.box(0.5, 0.1, 0.32, px, deck + 1.01, pz);
      s.as(TAG.DARK, 34).box(0.2, 0.34, 0.52, px, deck + 0.28, pz);
      s.box(0.82, 0.34, 0.12, px, deck + 0.28, pz);
    }
  }
  // Beyond the last pier the road comes down to the streets between stone walls.
  for (const end of [-1, 1]) {
    const [a, b, w] = [end * reach, end * (reach + ramp), (width + 0.34) / 2];
    s.as(TAG.DECK, 20).quad([a, deck, -w], [b, 0.3, -w], [b, 0.3, w], [a, deck, w]);
    s.as(TAG.STONE, PLAIN).quad([a, 0, -w], [a, 0, w], [a, deck - 0.05, w], [a, deck - 0.05, -w]);
    for (const z of [-w, w]) {
      s.as(TAG.STONE, PLAIN).quad([a, 0, z], [b, 0, z], [b, 0.3, z], [a, deck, z]);
      s.beam([a, deck + 0.03, z], [b, 0.33, z], 0.07, 0.1);
    }
  }
  // Abutment faces under the deck, where the arch pushes back.
  for (const end of [-1, 1]) s.as(TAG.STONE, PLAIN).box(0.94, deck - 0.12, width + 0.1, end * (half + 0.48), 0, 0);
  // Two flags at the crown.
  for (const side of [-1, 1]) {
    s.as(TAG.WHITE, 46).beam([0, rise, side * 0.3], [0, rise + 0.62, side * 0.3], 0.028);
    s.as(side < 0 ? TAG.RED : TAG.ACCENT, 47).quad([0, rise + 0.38, side * 0.3], [0.36, rise + 0.4, side * 0.3 + 0.05], [0.36, rise + 0.61, side * 0.3 + 0.05], [0, rise + 0.6, side * 0.3]);
  }
}
