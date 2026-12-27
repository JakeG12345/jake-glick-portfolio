import type { StopInfo } from "../explore/geography";
import { Solids, TAG } from "../sydney/solids";
import { EMBLEMS, gem } from "./emblems";
import { HOLE } from "./hole";
import { groundOf, placeOf, type Board, type Place, type Site } from "./places";
import { mix } from "./shapes";

// What stands in the black city under Sydney: the old projects, lit up like
// neon signs. Each one gets a screen and something to remember it by. They
// stand on the ground that the places up above have cleared, or out on the
// harbour, so the city is the same one everywhere else.

const NIGHT = "#0c1122";

type Ground = { at: [number, number]; face?: number; /** Floating on the water. */ raft?: boolean };
/** Taken one after another, in the order that the projects have in Studio. The rafts keep out of the way of the ferries and the yachts. */
const GROUNDS: Ground[] = [
  { at: [45, 7], raft: true },
  ...["what-the-puck", "jashby", "whatsapp-wrapped", "signal-shelf", "studio-kit", "roblox", "moriah-college", "idea-aid", "quantium-work-experience"].map(groundOf),
  { at: [68, 26], raft: true },
  { at: [44, 68.5], raft: true },
];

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

/** Light on the ground, brighter towards the middle, with a bright edge round it. */
function pool(s: Solids, hex: string, r: number, raft: boolean) {
  const y = raft ? 0.16 : 0.03;
  if (raft) s.dye(mix(NIGHT, hex, 0.16)).cyl(r, r * 0.97, y + 0.2, 0, -0.2, 0, 56);
  const steps = 12;
  for (let i = 0; i < steps; i += 1) band(s.dye(mix(NIGHT, hex, 0.09 + 0.33 * (1 - i / steps) ** 1.7), TAG.PAVE), Math.max(0.001, (i / steps) * 0.965) * r, ((i + 1) / steps) * 0.965 * r, y + 0.004, 40);
  band(s.dye(hex, TAG.FRAME), 0.965 * r, r, y + 0.012);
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

/** The old projects, after the wall that has all of them, and then the way back up. */
export function buildUnder(stops: StopInfo[]): Place[] {
  return stops.map((stop, i) => {
    const hole = i === stops.length - 1;
    const wall = i === 0;
    const colour = hole ? "#ffe9a8" : wall ? "#ff5b8a" : neon(stop.color);
    const { at, face, raft = false } = wall ? { at: [15.1, 9.6] as [number, number] } as Ground : hole ? { at: [HOLE.x, HOLE.z] as [number, number] } as Ground : GROUNDS[(i - 1) % GROUNDS.length];
    const room = hole ? HOLE.r : wall ? 2.7 : 3.1;
    const base = raft ? 0.16 : 0;
    const site: Site = {
      at, face, room, colour, hole,
      whole: wall,
      // On the left, clear of the screen in the middle and of what hangs on the right.
      aside: true,
      spot: wall ? [-2.0, 1.6] : [-1.85, 1.75],
      drop: [0, 4.1, 0],
      board: hole ? undefined : wall ? { x: 0.3, z: -0.5, w: 4.4, h: 2.48, up: 0.62 } : { x: 0, z: -0.45, w: 2.85, h: 1.6, up: 0.85 + base },
      float: hole || wall ? undefined : { at: [2.45, 1.6 + base, 0.3], draw: (s) => { s.dyed = TAG.WHITE; s.at(0, 0, 0, 0, () => (EMBLEMS[stop.id] ?? gem)(s, colour), 1.36); } },
      draw: () => {},
    };
    return placeOf(stop, site, (p) => (s) => {
      if (p.hole) return;
      pool(s, colour, p.room, raft);
      if (p.board) sign(s, colour, p.board);
    });
  });
}

