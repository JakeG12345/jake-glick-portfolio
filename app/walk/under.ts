import type { StopInfo } from "../explore/geography";
import { Solids, TAG, type V3 } from "../sydney/solids";
import { EMBLEMS, gem } from "./emblems";
import { bearing, hanging } from "./fall";
import { placeOf, YAW, type Board, type Place, type Site } from "./places";
import { mix } from "./shapes";

// What hangs in the void under Sydney: the old projects, each on an island of
// its own, lit up like a neon sign with the year on top. First the wall that has
// all of them, then one after another into the past, and the light at the end.

const NIGHT = "#0c1122";

/** As a sign would glow: never dull, and never dark. */
export function neon(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const [hi, lo] = [Math.max(r, g, b), Math.min(r, g, b)];
  const l = (hi + lo) / 2;
  const s = hi === lo ? 0 : (hi - lo) / (1 - Math.abs(2 * l - 1));
  const h = hi === lo ? 220 : (60 * (hi === r ? (g - b) / (hi - lo) : hi === g ? 2 + (b - r) / (hi - lo) : 4 + (r - g) / (hi - lo)) + 360) % 360;
  const [s2, l2] = [Math.max(0.85, s), Math.min(0.68, Math.max(0.62, l))];
  const reach = s2 * Math.min(l2, 1 - l2);
  const part = (n: number) => { const k = (n + h / 30) % 12; return l2 - reach * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
  return `#${[0, 8, 4].map((n) => Math.round(part(n) * 255).toString(16).padStart(2, "0")).join("")}`;
}

/** A flat ring lying on the ground. */
function band(s: Solids, from: number, to: number, y: number, n = 56) {
  const at = (i: number, r: number) => { const a = (i / n) * Math.PI * 2; return [Math.cos(a) * r, y, -Math.sin(a) * r] as const; };
  for (let i = 0; i < n; i += 1) s.quad(at(i, from), at(i, to), at(i + 1, to), at(i + 1, from));
}

/** Light on the ground, brighter towards the middle, with a bright edge round it, and the rock that it floats on. */
function island(s: Solids, hex: string, r: number, seed: number) {
  const steps = 12;
  for (let i = 0; i < steps; i += 1) band(s.dye(mix(NIGHT, hex, 0.09 + 0.33 * (1 - i / steps) ** 1.7), TAG.PAVE), Math.max(0.001, (i / steps) * 0.965) * r, ((i + 1) / steps) * 0.965 * r, 0, 40);
  band(s.dye(hex, TAG.FRAME), 0.965 * r, r, 0.008);
  const n = 11;
  const rough = (i: number, j: number) => { const v = Math.sin((i % n) * 12.9 + j * 78.2 + seed * 37.7) * 43758.5; return v - Math.floor(v); };
  const rings = [[1, 0], [0.93, -0.42], [0.7, -1.25], [0.42, -2.15], [0.1, -3.2]].map(([k, y], j) => Array.from({ length: n }, (_, i): V3 => {
    const a = (i / n) * Math.PI * 2 + (j % 2) * 0.28;
    const out = r * k * (j && j < 4 ? 0.82 + 0.34 * rough(i, j) : 1);
    return [Math.cos(a) * out, y - (j ? 0.34 * rough(i, j + 9) : 0), -Math.sin(a) * out];
  }));
  for (let j = 1; j < rings.length; j += 1) for (let i = 0; i < n; i += 1) {
    const [a, b, c, d] = [rings[j][i], rings[j][(i + 1) % n], rings[j - 1][(i + 1) % n], rings[j - 1][i]];
    s.dye(mix("#1a2140", hex, 0.1 + 0.14 * rough(i, j + 3) - 0.02 * j)).tri(a, b, d);
    s.dye(mix("#1a2140", hex, 0.08 + 0.14 * rough(i, j + 5) - 0.02 * j)).tri(b, c, d);
  }
}

/** A screen in a tube of light, on two legs. */
function sign(s: Solids, hex: string, b: Required<Board>) {
  s.at(b.x, 0, b.z, b.turn, () => {
    for (const x of [-b.w * 0.36, b.w * 0.36]) s.dye("#2a3354").box(0.1, b.up + 0.1, 0.09, x, 0, -0.08);
    s.dye("#161d33").box(b.w + 0.3, b.h + 0.3, 0.12, 0, b.up - 0.15, -0.08);
    s.as(TAG.SHEET, 4).quad([-b.w / 2, b.up, 0], [b.w / 2, b.up, 0], [b.w / 2, b.up + b.h, 0], [-b.w / 2, b.up + b.h, 0]);
    s.dye(hex, TAG.FRAME);
    const [x, lo, hi, t] = [b.w / 2 + 0.1, b.up - 0.1, b.up + b.h + 0.1, 0.055];
    s.beam([-x, lo, 0.02], [x, lo, 0.02], t).beam([-x, hi, 0.02], [x, hi, 0.02], t).beam([-x, lo, 0.02], [-x, hi, 0.02], t).beam([x, lo, 0.02], [x, hi, 0.02], t);
  });
}

type Line = [x: number, y: number][];
const arc = (x: number, y: number, rx: number, ry: number, from: number, to: number): Line => Array.from({ length: 17 }, (_, i) => {
  const a = ((from + ((to - from) * i) / 16) * Math.PI) / 180;
  return [x + Math.cos(a) * rx, y + Math.sin(a) * ry];
});
/** The way a glass tube is bent into a number, in a box 0.6 wide and 1 high. */
const DIGITS: Line[][] = [
  [arc(0.3, 0.5, 0.27, 0.5, 90, 450)],
  [[[0.1, 0.8], [0.34, 1], [0.34, 0]]],
  [[...arc(0.3, 0.73, 0.26, 0.27, 165, -30), [0.03, 0], [0.58, 0]]],
  [arc(0.28, 0.76, 0.25, 0.24, 155, -90), arc(0.28, 0.27, 0.29, 0.27, 90, -155)],
  [[[0.45, 0], [0.45, 1], [0.01, 0.31], [0.6, 0.31]]],
  [[[0.53, 1], [0.1, 1], [0.06, 0.55], ...arc(0.28, 0.33, 0.29, 0.33, 125, -150)]],
  [arc(0.3, 0.31, 0.27, 0.31, 0, 360), [[0.03, 0.33], [0.07, 0.6], [0.2, 0.84], [0.46, 1]]],
  [[[0.03, 1], [0.57, 1], [0.2, 0]]],
  [arc(0.3, 0.76, 0.22, 0.24, 0, 360), arc(0.3, 0.27, 0.27, 0.27, 0, 360)],
  [arc(0.3, 0.69, 0.27, 0.31, 0, 360), [[0.57, 0.67], [0.53, 0.4], [0.4, 0.16], [0.14, 0]]],
];
/** A year in neon, standing on y with its middle at x. */
function year(s: Solids, hex: string, text: string, h: number, x: number, y: number, z: number) {
  const wide = 0.8 * h;
  s.dye(hex, TAG.FRAME);
  [...text].forEach((c, i) => DIGITS[+c]?.forEach((line) => line.slice(1).forEach((to, k) => {
    const at = ([u, v]: [number, number]): V3 => [x + (i - text.length / 2) * wide + (u + 0.1) * h, y + v * h, z];
    s.beam(at(line[k]), at(to), 0.075 * h);
  })));
}

/** The wall that has all of the old projects, each of them under the one after it, and then the light that leads back up. */
export function buildUnder(stops: StopInfo[]): Place[] {
  return stops.map((stop, i) => {
    const hole = i === stops.length - 1;
    const wall = i === 0;
    const colour = hole ? "#ffe9a8" : wall ? "#ff5b8a" : neon(stop.color);
    const { x, y, z, yaw } = hanging(i);
    const room = hole ? 4.6 : wall ? 4 : 3.7;
    const site: Site = {
      at: [x, z], y, yaw, face: bearing(i) - YAW, room, colour, hole,
      whole: wall,
      // On the left, clear of the screen in the middle and of what hangs on the right.
      aside: true,
      spot: [-1.9, 1.7],
      drop: [0, 4.1, 0],
      board: hole ? undefined : wall ? { x: 0.35, z: -0.9, w: 5, h: 2.82, up: 0.6 } : { x: 0.15, z: -0.8, w: 3.5, h: 1.97, up: 0.75 },
      float: hole || wall ? undefined : { at: [2.85, 1.35, 0.75], draw: (s) => { s.dyed = TAG.WHITE; s.at(0, 0, 0, 0, () => (EMBLEMS[stop.id] ?? gem)(s, colour), 1.36); } },
      draw: () => {},
    };
    return placeOf(stop, site, (p) => (s) => {
      if (p.hole) {
        // As bright as the day, and brightest in the middle.
        [[0, 1.5, "#ffffff"], [1.5, 2.6, "#fff6d8"], [2.6, 3.7, "#ffe9a8"], [3.7, 4.6, "#c99a4a"]].forEach(([from, to, hex]) => band(s.dye(hex as string, TAG.FRAME), Math.max(0.001, from as number), to as number, 0));
        return;
      }
      island(s, colour, p.room, i);
      if (!p.board) return;
      sign(s, colour, p.board);
      const { x: at, z: back, up, h } = p.board;
      if (!wall) year(s, mix(colour, "#ffffff", 0.35), stop.year.slice(0, 4), 0.95, at, up + h + 0.3, back);
    });
  });
}
