import type { StopInfo } from "../explore/geography";
import type { Plan } from "../sydney/city";
import { Solids, TAG, type V3 } from "../sydney/solids";
import { HOLE } from "./hole";
import { LOGOS } from "./logos";
import type { Part } from "./person";
import { roo } from "./pet";
import { ball, cut, INK, mix, panel, WHITE, word } from "./shapes";

// The places that belong to Jake, the only things in the city drawn in
// colour. Which ones appear, and their words and pictures, still comes from
// Studio. This file only says where each one stands and what it looks like.
// The old projects are in another city, down the hole: see under.ts.

/** Which way the camera faces the city, measured round from due south towards the east. */
export const YAW = (40 * Math.PI) / 180;
/** The lawn at Mrs Macquarie's Point, with the Opera House and the Bridge behind. Where it begins, and where it ends. */
export const LOOKOUT = { x: 13.6, z: 13.3 };

export type Board = { x: number; z?: number; w: number; h: number; turn?: number; /** Height of its lower edge. */ up?: number; /** Hanging from something, so it needs no posts. */ hung?: boolean };
export type Site = {
  /** World position: x runs east, z runs south. */
  at: [x: number, z: number];
  /** Radius of the cleared ground. */
  room: number;
  /** The colour you carry away, and which parts of you it fills. */
  colour: string;
  parts?: Part[];
  /** How much of it the camera should take in from top to bottom, for anything taller than the rest. */
  high?: number;
  /** How far round the camera goes to see it best, where something behind is in the way. */
  face?: number;
  /** Where you stand, seen from the camera: right, and towards us. */
  spot: [x: number, z: number];
  /** Where the paint drop hangs. */
  drop: V3;
  board?: Board;
  /** The board shows the wall of all the old projects. */
  whole?: boolean;
  /** Something that hangs in the air beside it, slowly turning, drawn round its own middle. */
  float?: { at: V3; draw: (s: Solids) => void };
  /** There is most to see from its left. */
  aside?: boolean;
  /** Not a place to stand at but a way through to the other city. */
  hole?: boolean;
  draw: (s: Solids, stop: StopInfo) => void;
};

export type Place = {
  stop: StopInfo;
  colour: string;
  parts: Part[];
  high: number;
  face: number;
  x: number;
  z: number;
  room: number;
  spot: { x: number; z: number };
  drop: V3;
  board?: Required<Board>;
  whole: boolean;
  aside: boolean;
  float?: { at: V3; draw: (s: Solids) => void };
  hole: boolean;
  /** The coloured model on its own, without its ground or its board. */
  draw: (s: Solids) => void;
  /** What it stands on, and the frame of its board. */
  ground: (s: Solids) => void;
  /** There is a small picture of it for the map. */
  pictured: boolean;
};

/** Someone from a game made of blocks. */
function blocky(s: Solids, shirt: string, legs: string) {
  for (const x of [-0.065, 0.065]) s.dye(legs).box(0.12, 0.24, 0.12, x, 0, 0);
  s.dye(shirt).box(0.26, 0.26, 0.13, 0, 0.24, 0);
  for (const x of [-0.185, 0.185]) s.dye("#ffd34d").box(0.1, 0.25, 0.11, x, 0.25, 0);
  s.dye("#ffd34d").cyl(0.1, 0.1, 0.18, 0, 0.51, 0, 12);
  for (const x of [-0.035, 0.035]) s.dye(INK).box(0.022, 0.045, 0.02, x, 0.6, 0.092);
  s.box(0.075, 0.018, 0.02, 0, 0.56, 0.092);
}

/** Spilt paint under each place, so the colour looks as if it is soaking into the paper. */
function puddle(s: Solids, hex: string, r: number, seed: number) {
  const outline = Array.from({ length: 56 }, (_, i) => {
    const a = -(i / 56) * Math.PI * 2;
    const k = r * (0.9 + 0.07 * Math.sin(a * 3 + seed) + 0.05 * Math.sin(a * 5 + seed * 2.3) + 0.03 * Math.sin(a * 9 + seed * 4.1));
    return [Math.cos(a) * k, Math.sin(a) * k] as const;
  });
  s.dye(mix(hex, "#fbf7ee", 0.62), TAG.PAVE).lid(outline, 0.02);
}

/** Two posts and a coloured frame. The screenshot itself is drawn on top later. */
function frame(s: Solids, hex: string, b: Required<Board>) {
  s.at(b.x, 0, b.z, b.turn, () => {
    if (!b.hung) for (const x of [-b.w * 0.36, b.w * 0.36]) s.dye("#8d5f3f").box(0.11, b.up + 0.1, 0.09, x, 0, -0.06);
    s.dye(hex).box(b.w + 0.22, b.h + 0.22, 0.13, 0, b.up - 0.11, -0.075);
    s.as(TAG.SHEET, 4).quad([-b.w / 2, b.up, 0], [b.w / 2, b.up, 0], [b.w / 2, b.up + b.h, 0], [-b.w / 2, b.up + b.h, 0]);
  });
}

const SITES: Record<string, Site> = {
  // Mrs Macquarie's Point, looking across Farm Cove to the Opera House and the Bridge.
  portfolio: {
    at: [15.1, 9.6], room: 2.7, colour: "#f3b53a", parts: ["head"], spot: [-0.7, 1.75], drop: [1.0, 3.7, 0],
    board: { x: 1.05, z: -0.35, w: 2.0, h: 2.0, up: 0.55 },
    draw: (s) => {
      // A desk with a laptop, a red post box, and the ball this map began with.
      s.at(-0.75, 0, -0.55, 0.25, () => {
        s.dye("#c98f5e").box(1.3, 0.07, 0.62, 0, 0.52, 0);
        for (const x of [-0.56, 0.56]) for (const z of [-0.23, 0.23]) s.dye("#a8724a").box(0.07, 0.52, 0.07, x, 0, z);
        s.dye("#c9d3e0").box(0.52, 0.03, 0.34, 0.12, 0.59, 0.04);
        s.dye(INK).box(0.52, 0.36, 0.03, 0.12, 0.6, -0.15);
        [["#25d366", 0.3, 0], ["#ff5b8a", 0.2, 1], ["#f7c948", 0.34, 2], ["#5fb2ea", 0.16, 3]].forEach(([hex, w, i]) => s.dye(hex as string).box(w as number, 0.035, 0.02, 0.12 - 0.19 + (w as number) / 2, 0.88 - (i as number) * 0.065, -0.13));
        s.dye("#e5383b").cyl(0.06, 0.055, 0.13, -0.38, 0.59, 0.08, 10);
      });
      // How to say hi, along the top of the photo.
      s.at(1.05, 2.66, -0.42, 0, () => {
        s.dye("#fff6e0").box(0.46, 0.33, 0.12, -0.78, 0.06, 0);
        s.dye("#e5383b").beam([-1.0, 0.375, 0.065], [-0.78, 0.2, 0.075], 0.035).beam([-0.56, 0.375, 0.065], [-0.78, 0.2, 0.075], 0.035);
        cut(s, "#0a66c2", LOGOS.linkedin, 0.42, 0.12, -0.24, 0.02, 0);
        cut(s, INK, LOGOS.x, 0.4, 0.12, 0.28, 0.02, 0);
        cut(s, "#24292f", LOGOS.github, 0.44, 0.12, 0.8, 0.02, 0);
      });
      s.dye("#d8262c").cyl(0.21, 0.21, 0.72, -1.72, 0, -0.35, 16);
      ball(s, -1.72, 0.72, -0.35, 0.235, 0.17);
      s.dye(INK).box(0.2, 0.045, 0.06, -1.7, 0.58, -0.16);
      s.dye(WHITE).box(0.16, 0.14, 0.05, -1.7, 0.36, -0.155);
      ball(s.dye(WHITE), 0.95, 0.2, 1.05, 0.2);
      for (const [a, b] of [[0.1, 0.35], [1.35, 0.1], [-1.1, 0.2], [0.5, -0.5], [-0.5, 1.1]]) ball(s.dye(INK), 0.95 + Math.sin(a) * Math.cos(b) * 0.165, 0.2 + Math.sin(b) * 0.165, 1.05 + Math.cos(a) * Math.cos(b) * 0.165, 0.062, 0.062, 0.062, 8, 6);
    },
  },
  // South Eveleigh, where the work experience really was. A bar chart you could live in, with the ring from their logo on the roof.
  "quantium-work-experience": {
    at: [-19.3, 50.4], room: 3.1, colour: "#2f9be0", parts: ["tie"], spot: [0.2, 1.9], drop: [-1.5, 5.1, -0.2], high: 5.8,
    board: { x: 1.42, z: -0.2, w: 2.6, h: 1.46, up: 0.62 },
    draw: (s) => {
      s.at(-1.4, 0, -0.3, 0.12, () => {
        s.dye("#0f2a4a").box(2.75, 0.62, 1.3, 0, 0.02, 0);
        word(s, WHITE, "quantium", 0.5, 0.05, 0, 0.03, 0.67);
        const bars = [0.75, 1.25, 1.0, 1.75, 2.35];
        bars.forEach((h, i) => {
          const x = -1.06 + i * 0.53;
          s.dye(["#8fd0f5", "#5db4ec", "#2f9be0", "#2379c4", "#1b5aa0"][i]).box(0.42, h, 0.62, x, 0.64, -0.1);
          for (let k = 0; k < Math.floor(h / 0.3); k += 1) for (const d of [-0.1, 0.1]) panel(s, i < 2 ? "#ffffff" : "#ffe9a8", x + d, 0.74 + k * 0.3, 0.21, 0.11, 0.15);
        });
        // The trend line runs across the roofs, up to the ring.
        const tops = bars.slice(0, 4).map((h, i): V3 => [-1.06 + i * 0.53, h + 0.98, -0.1]);
        [...tops, [0.72, 3.2, -0.1] as V3].forEach((p, i, all) => { if (i) s.dye("#ffb020").beam(all[i - 1], p, 0.06); });
        tops.forEach((p) => ball(s.dye("#ff7a2f"), ...p, 0.1, 0.1, 0.1, 10, 7));
        s.dye("#8aa0bd").box(0.12, 0.2, 0.12, 1.06, 2.99, -0.1);
        s.at(1.06, 3.76, -0.1, 0, () => {
          s.dye(WHITE).patch(30, 1, (u, v) => [Math.cos(u * Math.PI * 2) * 0.64 * v, Math.sin(u * Math.PI * 2) * 0.64 * v, 0.06]);
          s.patch(30, 1, (u, v) => [-Math.cos(u * Math.PI * 2) * 0.64 * v, Math.sin(u * Math.PI * 2) * 0.64 * v, -0.06]);
          s.dye("#c8d4e4").patch(30, 1, (u, v) => [Math.cos(u * Math.PI * 2) * 0.64, Math.sin(u * Math.PI * 2) * 0.64, 0.06 - v * 0.12]);
          cut(s, "#07070d", LOGOS.ring, 1.04, 0.1, 0, -0.52, 0.1);
          ball(s.dye(WHITE), 0.3, -0.3, 0.13, 0.155, 0.155, 0.07, 14, 7);
          ball(s.dye("#07070d"), 0.3, -0.3, 0.17, 0.105, 0.105, 0.07, 14, 7);
        });
      });
    },
  },
  // Hyde Park, in the middle of the city.
  "whatsapp-wrapped": {
    at: [-1.6, 30.3], room: 3.2, colour: "#25d366", parts: ["phones"], spot: [0.1, 2.0], drop: [-1.62, 4.8, -0.3], high: 5.4,
    board: { x: 1.35, z: -0.2, w: 2.8, h: 1.6, up: 0.6 },
    draw: (s) => {
      // Blackbird's startup camp: a tent with the light on, and their bird on the ridge.
      s.at(-1.62, 0, -0.4, 0.16, () => {
        const [w, h, f, b] = [1.24, 2.2, 0.8, -0.9];
        s.dye("#8b74f2");
        s.quad([-w, 0, b], [-w, 0, f], [0, h, f], [0, h, b]);
        s.quad([w, 0, f], [w, 0, b], [0, h, b], [0, h, f]);
        s.tri([w, 0, b], [-w, 0, b], [0, h, b]);
        // The same walls from the inside, in lamplight. A little smaller, so the two never touch.
        const [iw, ih, ib] = [w - 0.07, h - 0.1, b + 0.05];
        s.dye("#ffd35c").tri([-iw, 0, ib], [iw, 0, ib], [0, ih, ib]);
        s.quad([-iw, 0.02, f], [iw, 0.02, f], [iw, 0.02, ib], [-iw, 0.02, ib]);
        s.dye("#f7b733").quad([-iw, 0, f], [-iw, 0, ib], [0, ih, ib], [0, ih, f]);
        s.quad([iw, 0, ib], [iw, 0, f], [0, ih, f], [0, ih, ib]);
        // Two flaps, tied back, and the poles that cross above them.
        s.dye("#b3a2ff").tri([-w, 0, f + 0.02], [-w * 0.4, 0, f + 0.16], [0, h, f + 0.02]);
        s.tri([w * 0.4, 0, f + 0.16], [w, 0, f + 0.02], [0, h, f + 0.02]);
        for (const m of [-1, 1]) for (const z of [f + 0.05, b - 0.05]) s.dye(WHITE).beam([m * (w + 0.08), 0, z], [-m * 0.17, h + 0.3, z], 0.1, 0.1);
        cut(s, "#0a0a0a", LOGOS.legs, 1.75, 0.08, 0, h - 0.13, -0.05);
        cut(s, "#0a0a0a", LOGOS.bird, 1.75, 0.4, 0, h - 0.13, -0.05);
        cut(s, "#ffb400", LOGOS.beak, 1.75, 0.16, 0, h - 0.13, -0.05);
        for (const m of [-1, 1]) ball(s.dye(WHITE), 0.262, h + 1.15, -0.05 + m * 0.19, 0.075, 0.075, 0.045, 8, 5);
      });
      s.dye(WHITE).box(2.94, 0.66, 0.1, 1.35, 2.31, -0.27);
      word(s, "#0a0a0a", "blackbird", 0.44, 0.07, 1.35, 2.39, -0.19);
      // A fire to sit round.
      s.at(1.72, 0, 1.3, 0.2, () => {
        for (let i = 0; i < 8; i += 1) ball(s.dye(i % 2 ? "#c9c4b8" : "#aaa497"), Math.sin(i * 0.785) * 0.34, 0.07, Math.cos(i * 0.785) * 0.34, 0.1, 0.08, 0.1, 7, 5);
        for (const a of [0.3, 1.35, 2.4]) s.dye("#8a5a34").beam([Math.sin(a) * 0.28, 0.1, Math.cos(a) * 0.28], [-Math.sin(a) * 0.28, 0.16, -Math.cos(a) * 0.28], 0.1, 0.1);
        for (const [hex, r, h, x, z] of [["#ff6a33", 0.27, 0.82, 0, 0], ["#ffc93c", 0.17, 0.5, 0.05, 0.16]] as const) {
          s.dye(hex).patch(12, 7, (u, v) => {
            const [a, wide] = [u * Math.PI * 2, r * (1 - v) ** 0.7 * (0.65 + 1.2 * v)];
            return [x + Math.sin(a) * wide + 0.12 * v * v, 0.12 + v * h, z + Math.cos(a) * wide];
          });
        }
      });
      // What was built there: a group chat, on a phone.
      s.at(-2.72, 0, 1.02, 0.5, () => {
        s.dye("#12201a").box(0.8, 1.5, 0.14, 0, 0.02, 0);
        panel(s, "#e8f6e4", 0, 0.1, 0.07, 0.7, 1.34);
        panel(s, "#1fae54", 0, 1.24, 0.09, 0.7, 0.2);
        ([[-0.09, 0.42, 0], [0.12, 0.38, 1], [-0.12, 0.34, 0]] as const).forEach(([x, w, mine], i) => panel(s, mine ? "#25d366" : WHITE, x, 0.9 - i * 0.31, 0.1, w, 0.2));
        cut(s, "#25d366", LOGOS.whatsapp, 0.62, 0.16, 0, 1.55, 0);
      });
    },
  },
  // Barangaroo Reserve, on the point below the Bridge, and taller than anything else in the city.
  jashby: {
    at: [-16.4, 4.4], room: 3.0, colour: "#18a55c", parts: ["trousers"], spot: [0.1, 1.9], drop: [0.1, 4.3, 0.2], high: 10.4, face: -0.36,
    board: { x: 1.42, z: -0.2, w: 2.6, h: 1.4, up: 0.6 },
    draw: (s) => {
      // A tower that steps up like a column chart, with a spreadsheet for windows.
      s.at(-1.25, 0, -0.35, 0.14, () => {
        let y = 0.02;
        ([[1.96, 1.56, 2.5, 5, 8], [1.56, 1.24, 2.4, 4, 8], [1.16, 0.94, 2.1, 3, 7], [0.76, 0.64, 1.3, 2, 4]] as const).forEach(([w, d, h, across, up], tier) => {
          s.dye(tier % 2 ? "#4cc98a" : "#18a55c").box(w, h, d, 0, y, 0);
          s.dye("#f4fff6").box(w + 0.12, 0.09, d + 0.12, 0, y + h - 0.045, 0);
          const [cw, ch] = [(w - 0.14) / across, (h - 0.2) / up];
          for (let i = 0; i < across; i += 1) for (let j = 0; j < up; j += 1) {
            const head = i === 0 || j === up - 1;
            panel(s, head ? "#bff0d3" : WHITE, -w / 2 + 0.07 + (i + 0.5) * cw, y + 0.08 + j * ch, d / 2, cw - 0.06, ch - 0.06);
          }
          const deep = (d - 0.14) / 3;
          for (const m of [-1, 1]) for (let i = 0; i < 3; i += 1) for (let j = 0; j < up; j += 1) {
            s.dye(j === up - 1 ? "#bff0d3" : WHITE).box(0.05, ch - 0.06, deep - 0.06, (m * w) / 2, y + 0.08 + j * ch, -d / 2 + 0.07 + (i + 0.5) * deep);
          }
          y += h;
        });
        // Its logo on the roof: a little table with one cell filled in.
        s.at(0, y + 0.1, 0, 0, () => {
          s.dye("#0b5c33").box(0.14, 0.16, 0.14, 0, -0.06, 0);
          s.dye(WHITE).box(0.98, 0.92, 0.12, 0, 0.08, 0);
          for (const m of [1, -1]) s.dye("#18b96f").box(0.36, 0.33, 0.04, -0.27, 0.61, m * 0.07);
          for (const x of [-0.49, -0.06, 0.49]) s.dye("#123524").box(0.08, 1.0, 0.18, x, 0.04, 0);
          for (const h of [0.04, 0.54, 0.96]) s.dye("#123524").box(1.06, 0.08, 0.18, 0, h, 0);
        });
        // The selected cell, and the pointer about to click it.
        s.dye("#0b5c33").box(0.44, 0.35, 0.05, 0.0, 1.16, 0.82);
        s.dye("#ffd34d").box(0.34, 0.25, 0.06, 0.0, 1.21, 0.83);
        s.at(0.34, 0.84, 1.0, 0, () => { s.dye(INK).tri([0, 0.42, 0], [0.02, 0, 0], [0.32, 0.12, 0]); s.beam([0.14, 0.12, 0], [0.24, -0.1, 0], 0.08, 0.02); });
      });
    },
  },
  // Beside the harbour under the north end of the Bridge, with Luna Park behind.
  "what-the-puck": {
    at: [3.6, -13.4], room: 3.2, colour: "#ef3f3f", parts: ["shoes"], spot: [0.2, 2.35], drop: [-1.0, 3.2, 0.2],
    board: { x: 1.6, z: -0.75, w: 2.7, h: 1.52, up: 0.6 },
    draw: (s) => {
      // Golf crossed with ice hockey: a rink with a hole and a flag in it.
      const round = (w: number, d: number, r: number) => ([[w - r, d - r, 0], [r - w, d - r, 1], [r - w, r - d, 2], [w - r, r - d, 3]] as const).flatMap(([x, z, q]) => Array.from({ length: 6 }, (_, i) => { const a = ((q + i / 5) * Math.PI) / 2; return [x + Math.cos(a) * r, z + Math.sin(a) * r] as const; })).reverse();
      s.at(-0.95, 0, 0.35, 0.1, () => {
        s.dye("#2787f0").prism(round(1.72, 1.12, 0.55), 0.02, 0.16);
        s.dye("#eaf7ff").prism(round(1.62, 1.02, 0.5), 0.1, 0.18);
        s.dye("#ef3f3f").box(0.06, 0.012, 2.0, 0, 0.18, 0);
        for (const x of [-0.75, 0.75]) s.dye("#2787f0").box(0.06, 0.012, 1.98, x, 0.18, 0);
        const rail = round(1.7, 1.1, 0.54);
        rail.forEach(([x, z], i) => {
          const [x2, z2] = rail[(i + 1) % rail.length];
          s.dye(WHITE).beam([x, 0.27, z], [x2, 0.27, z2], 0.07, 0.2);
          s.dye("#ef3f3f").beam([x, 0.39, z], [x2, 0.39, z2], 0.08, 0.05);
        });
        // Net.
        for (const z of [-0.34, 0.34]) s.dye("#ef3f3f").box(0.06, 0.52, 0.06, -1.28, 0.18, z);
        s.box(0.06, 0.06, 0.74, -1.28, 0.68, 0);
        s.dye("#dfe8f2").quad([-1.5, 0.18, -0.34], [-1.5, 0.18, 0.34], [-1.3, 0.68, 0.34], [-1.3, 0.68, -0.34]);
        // Puck, stick, hole and flag.
        s.dye(INK).cyl(0.24, 0.24, 0.13, -0.25, 0.185, 0.3, 20);
        s.dye("#c98f5e").beam([0.02, 0.24, 0.42], [0.72, 1.34, 0.62], 0.075, 0.05).beam([0.04, 0.24, 0.42], [-0.3, 0.23, 0.52], 0.1, 0.05);
        s.dye(INK).cyl(0.14, 0.14, 0.012, 0.95, 0.18, -0.4, 16);
        s.dye("#f4f4f4").cyl(0.025, 0.025, 1.35, 0.95, 0.18, -0.4, 8);
        s.dye("#ffc21f").tri([0.96, 1.5, -0.4], [0.96, 1.12, -0.4], [1.5, 1.31, -0.36]);
      });
    },
  },
  // The school on Queens Park Road, where it really is.
  "moriah-college": {
    at: [37.2, 50.6], room: 3.5, colour: "#2f5fc0", parts: ["jacket", "belt"], spot: [0.3, 2.35], drop: [-1.3, 4.0, -0.7],
    board: { x: 1.75, z: 0.0, w: 2.5, h: 1.56, up: 0.55 },
    draw: (s) => {
      const [wall, brick, roof, glass] = ["#fbf0d9", "#d9895b", "#2f5fc0", "#a9dcf5"];
      s.at(-1.15, 0, -0.35, 0.12, () => {
        s.dye(wall).box(1.7, 0.95, 0.85, 0, 0.02, -0.65);
        s.dye(roof).gable(1.86, 0.4, 1.02, 0, 0.97, -0.65);
        for (const x of [-0.55, 0.55]) panel(s, glass, x, 0.36, -0.24, 0.32, 0.36);
        s.dye(wall).box(0.56, 1.75, 0.56, 0, 0.02, -0.42);
        panel(s, WHITE, 0, 1.3, -0.15, 0.32, 0.32);
        s.dye(INK).beam([0, 1.46, -0.09], [0, 1.57, -0.09], 0.03).beam([0, 1.46, -0.09], [0.08, 1.46, -0.09], 0.03);
        s.dye(roof).box(0.68, 0.07, 0.68, 0, 1.77, -0.42).pyramid(0.62, 0.62, 0.6, 0, 1.84, -0.42);
        panel(s, "#7a4a2b", 0, 0.02, -0.15, 0.26, 0.42);
        for (const m of [-1, 1]) {
          s.dye(brick).box(0.62, 0.7, 1.7, m * 1.15, 0.02, 0.0);
          s.dye(wall).box(0.72, 0.08, 1.8, m * 1.15, 0.72, 0.0);
          for (let i = 0; i < 4; i += 1) s.dye(glass).box(0.05, 0.28, 0.26, m * 1.15 + 0.31, 0.26, -0.6 + i * 0.4);
          panel(s, glass, m * 1.15, 0.26, 0.84, 0.34, 0.28);
        }
        // The jiu-jitsu mat in the yard, with a match going on, and the flag.
        s.dye("#ffcf4a").box(1.5, 0.05, 1.12, 0, 0.02, 0.62);
        s.dye("#2f68c8").box(1.22, 0.03, 0.84, 0, 0.065, 0.62);
        s.dye("#e8f1ff").cyl(0.31, 0.31, 0.012, 0, 0.095, 0.62, 20);
        s.at(-0.2, 0.1, 0.6, 1.35, () => blocky(s, WHITE, WHITE), 0.92);
        s.at(0.2, 0.1, 0.66, -1.5, () => blocky(s, "#2b4fae", "#2b4fae"), 0.92);
        for (const [x, z, hex] of [[-0.2, 0.6, INK], [0.2, 0.66, "#ff6a33"]] as const) s.dye(hex).box(0.27, 0.05, 0.27, x, 0.31, z);
        s.dye("#e9e9e9").cyl(0.022, 0.026, 2.2, -1.74, 0.02, 0.95, 8);
        s.dye(roof).quad([-1.72, 1.72, 0.95], [-1.08, 1.7, 1.01], [-1.08, 2.14, 1.01], [-1.72, 2.16, 0.95]);
        s.dye(WHITE).quad([-1.7, 1.88, 0.97], [-1.1, 1.865, 1.03], [-1.1, 1.965, 1.03], [-1.7, 1.98, 0.97]);
      });
    },
  },
  // At Bondi, between the Pavilion and the Icebergs pool.
  "idea-aid": {
    at: [53.8, 38.6], room: 2.9, colour: "#a35cf5", parts: ["pack"], spot: [0.1, 2.1], drop: [-1.35, 4.0, -0.2],
    board: { x: 1.35, z: -0.2, w: 2.7, h: 1.68, up: 0.55 },
    draw: (s) => {
      s.at(-1.35, 0, -0.2, 0.2, () => {
        s.dye("#a35cf5").box(1.6, 0.42, 1.2, 0, 0.02, 0);
        s.dye("#7d3cd0").box(1.76, 0.1, 1.36, 0, 0.02, 0);
        s.dye("#c9708f").cyl(0.16, 0.22, 0.4, 0.12, 0.44, -0.1, 12);
        // Two halves of a brain, folded all over.
        s.dye("#f59ab8");
        for (const m of [-1, 1]) s.patch(30, 18, (u, v) => {
          const [a, b] = [u * Math.PI * 2, (v - 0.5) * Math.PI];
          const [dx, dy, dz] = [Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b)];
          const fold = 1 + 0.07 * Math.sin(dx * 9 + Math.sin(dy * 7) * 1.6) * Math.cos(dy * 8 + dz * 5);
          return [m * 0.27 + dx * 0.42 * fold * (dx * m < 0 ? 0.62 : 1), 1.22 + dy * 0.5 * fold, -dz * 0.72 * fold];
        });
        ball(s.dye("#e0789c"), 0, 0.92, -0.46, 0.3, 0.2, 0.26);
        // It has passed.
        s.dye(INK).cyl(0.27, 0.3, 0.2, 0, 1.66, 0, 16);
        s.box(0.86, 0.06, 0.86, 0, 1.86, 0, 0.6);
        s.dye("#ffcf4a").cyl(0.05, 0.05, 0.04, 0, 1.92, 0, 8).beam([0, 1.94, 0], [0.42, 1.94, 0.3], 0.03).beam([0.42, 1.94, 0.3], [0.46, 1.58, 0.33], 0.05);
      });
      word(s, "#a51c30", "cs50", 0.56, 0.18, 1.35, 2.34, -0.27);
      // Harvard's banner, because it is their course.
      s.dye("#5b3a24").cyl(0.04, 0.05, 2.95, -2.55, 0.02, 0.35, 8);
      ball(s.dye("#ffcf4a"), -2.55, 3.0, 0.35, 0.09);
      s.dye("#a51c30").quad([-2.5, 1.62, 0.36], [-1.72, 1.62, 0.36], [-1.72, 2.82, 0.36], [-2.5, 2.82, 0.36]);
      s.tri([-2.5, 1.62, 0.36], [-2.11, 1.36, 0.36], [-1.72, 1.62, 0.36]);
      for (const [x, y] of [[-2.3, 2.42], [-1.92, 2.42], [-2.11, 1.95]]) { s.dye(WHITE).box(0.13, 0.2, 0.03, x - 0.07, y, 0.37).box(0.13, 0.2, 0.03, x + 0.07, y, 0.37); }
      // Ideas going off.
      for (const [x, y, z] of [[-0.42, 1.95, 0.2], [-0.62, 2.75, -0.3]]) {
        ball(s.dye("#ffd34d"), x, y, z, 0.15);
        s.dye("#9aa3b5").cyl(0.07, 0.06, 0.12, x, y - 0.25, z, 8);
      }
    },
  },
  // Darling Point, across the bay from the first place. Everything watched and listened to, on one shelf.
  "signal-shelf": {
    at: [30.4, 24.2], room: 3.1, colour: "#4a5cff", parts: ["book"], spot: [0.15, 2.0], drop: [-1.4, 4.45, -0.3],
    board: { x: 1.4, z: -0.2, w: 2.8, h: 1.57, up: 0.6 },
    draw: (s) => {
      s.at(-1.4, 0, -0.35, 0.16, () => {
        const [W, D] = [2.2, 0.66];
        s.dye("#d7dcff").box(W - 0.1, 2.72, 0.08, 0, 0.02, -D / 2 + 0.05);
        for (const x of [-1, 1]) s.dye("#3340c9").box(0.11, 2.74, D, x * (W / 2 - 0.055), 0.02, 0);
        for (const y of [0.02, 0.92, 1.82, 2.7]) s.dye("#4a5cff").box(W + (y > 2.6 ? 0.18 : 0), 0.1, D + (y > 2.6 ? 0.14 : 0), 0, y, 0.01);
        const spines = ["#ffc93c", "#ff5b8a", "#ffffff", "#25d366", "#ff7a2f", "#5fb2ea", "#a35cf5", "#ef3f3f"];
        const row = (y: number, from: number, to: number, first: number) => {
          for (let [x, i] = [from, first]; ; i += 1) {
            const [w, h, hex] = [0.115 + ((i * 7) % 5) * 0.02, 0.5 + ((i * 5) % 7) * 0.036, spines[(i * 3) % 8]];
            if (x + w > to) return;
            s.dye(hex).box(w - 0.014, h, 0.42, x + w / 2, y, 0.04);
            s.dye(mix(hex, INK, 0.45)).box(w - 0.012, 0.045, 0.43, x + w / 2, y + h * 0.74, 0.04);
            x += w;
          }
        };
        /** Something to watch. */
        const film = (x: number, y: number, hex: string) => {
          s.dye(hex).box(0.84, 0.56, 0.12, x, y, 0.1);
          s.dye(WHITE).tri([x - 0.11, y + 0.13, 0.17], [x + 0.17, y + 0.28, 0.17], [x - 0.11, y + 0.43, 0.17]);
        };
        row(0.12, -0.98, 0.08, 1);
        film(0.54, 0.12, "#ef3f3f");
        row(1.02, -0.98, -0.3, 4);
        film(0.16, 1.02, "#1b2440");
        row(1.02, 0.62, 0.98, 2);
        row(1.92, -0.98, 0.36, 9);
        // Something to listen to.
        s.dye(INK).cyl(0.17, 0.19, 0.05, 0.66, 1.92, 0.08, 14).cyl(0.03, 0.03, 0.2, 0.66, 1.96, 0.08, 8).cyl(0.13, 0.1, 0.2, 0.66, 2.12, 0.08, 14);
        ball(s.dye("#ff7a2f"), 0.66, 2.4, 0.08, 0.15);
        // Its own sign: how good was it, in five bars.
        for (let i = 0; i < 5; i += 1) s.dye("#2f6bff").box(0.24, 0.22 + i * 0.19, 0.3, -0.64 + i * 0.32, 2.8, 0);
        for (const x of [-0.96, -0.6]) s.dye("#c98f5e").beam([x, 0.02, 1.02], [x, 2.72, 0.42], 0.065);
        for (let i = 1; i < 8; i += 1) s.dye("#a8724a").beam([-0.96, i * 0.34, 1.02 - i * 0.0755], [-0.6, i * 0.34, 1.02 - i * 0.0755], 0.05);
        ([["#25d366", 0.1], ["#ffc93c", -0.2], ["#ff5b8a", 0.25]] as const).forEach(([hex, turn], i) => s.dye(hex).box(0.56, 0.1, 0.4, 0.1, 0.02 + i * 0.1, 0.8, turn));
      });
    },
  },
  // Up at the zoo in Taronga: a world made of blocks, with the logo over it, and someone in it who would like to come along.
  roblox: {
    at: [38.2, -17.6], room: 3.4, colour: "#12b5ab", parts: ["pet"], spot: [0.8, 2.55], drop: [0.6, 3.5, -0.4],
    board: { x: 1.75, z: -0.75, w: 2.8, h: 1.57, up: 0.6 },
    draw: (s) => {
      s.at(-1.2, 0, -0.05, 0.12, () => {
        s.dye("#57c06a").box(3.1, 0.17, 2.7, 0, 0.02, 0);
        const volcano = ([[1.6, 0.42], [1.22, 0.4], [0.86, 0.36], [0.52, 0.28]] as const);
        for (let i = 0; i < 10; i += 1) for (let j = 0; j < 9; j += 1) {
          const [x, z] = [-1.4 + i * 0.311, -1.2 + j * 0.3];
          if (z < 0.2 && (Math.abs(x + 0.68) < 0.85 || Math.abs(x - 0.86) < 0.6)) continue;
          s.cyl(0.085, 0.085, 0.045, x, 0.19, z, 8);
        }
        let y = 0.19;
        volcano.forEach(([w, h], k) => {
          const [x, z, d] = [-0.68, -0.52, w * 0.84];
          s.dye(k % 2 ? "#94705f" : "#7d5c4e").box(w, h, d, x, y, z);
          // Lava down the front, step by step.
          const flow = x + [0.16, 0.04, -0.06, 0][k];
          s.dye(k % 2 ? "#ff8a1f" : "#ff6a1f").box(0.24, h + 0.02, 0.05, flow, y, z + d / 2 + 0.01).box(0.24, 0.03, 0.2, flow, y + h, z + d / 2 - 0.09);
          y += h;
        });
        s.dye("#ffc21f").box(0.4, 0.07, 0.32, -0.68, y, -0.52);
        ([[-0.9, 0.34, 0.15], [-0.52, 0.52, 0.19], [-0.72, 0.86, 0.13], [-0.28, 0.24, 0.11], [-1.12, 0.66, 0.1]] as const).forEach(([x, h, k], i) => s.dye(i % 2 ? "#ffc21f" : "#ff6a1f").box(k, k, k, x, y + h, -0.52, i));
        // The card shop.
        s.at(0.86, 0.19, -0.66, 0, () => {
          s.dye("#6a3fd0").box(1.08, 0.86, 0.8, 0, 0, 0);
          panel(s, "#2a1b57", 0, 0.24, 0.41, 0.82, 0.42);
          s.dye("#fbefd6").box(0.94, 0.07, 0.22, 0, 0.2, 0.46);
          for (let i = 0; i < 6; i += 1) {
            const x = -0.6 + i * 0.2;
            s.dye(i % 2 ? WHITE : "#a06bf2").quad([x, 0.7, 0.72], [x + 0.2, 0.7, 0.72], [x + 0.2, 0.94, 0.36], [x, 0.94, 0.36]);
            s.quad([x, 0.6, 0.72], [x + 0.2, 0.6, 0.72], [x + 0.2, 0.7, 0.72], [x, 0.7, 0.72]);
          }
          // A pack of cards on the roof, torn open at the top.
          s.dye("#ff5b8a").box(0.5, 0.62, 0.12, 0, 0.86, 0);
          s.dye("#ffd34d").box(0.4, 0.2, 0.05, 0.02, 1.4, 0.0);
          ball(s.dye("#ffd34d"), 0, 1.16, 0.06, 0.13, 0.13, 0.03, 5, 4);
        });
        s.at(2.95, 2.27, -0.72, -0.12, () => cut(s, "#e2231a", LOGOS.roblox, 0.92, 0.22, 0, 0.02, 0));
        s.at(0.62, 0.19, 0.6, -0.12, () => roo(s, "#12b5ab"), 1.7);
        s.at(1.24, 0.19, 0.95, -0.5, () => roo(s, "#ffd34d"), 0.9);
        s.at(-0.35, 0.19, 0.72, 0.15, () => blocky(s, "#ef3f3f", "#2f5fc0"), 1.12);
        s.at(-1.05, 0.19, 0.95, 0.4, () => blocky(s, "#ffffff", "#1b2440"), 1.12);
      });
    },
  },
  // Pyrmont, where there is always something going up.
  "studio-kit": {
    at: [-25, 21.6], room: 3.2, colour: "#ffd91a", parts: ["megaphone"], spot: [0.45, 2.3], drop: [-1.75, 3.75, 0.2],
    board: { x: 0.3, z: 0.7, w: 2.4, h: 1.35, up: 0.95, hung: true },
    draw: (s) => {
      const [steel, slab] = ["#ffc414", "#ece6da"];
      const lattice = (a: V3, b: V3, r: number, n: number, bar = 0.05) => {
        // Four rails with a zigzag between them, along x or y.
        const up = Math.abs(b[1] - a[1]) > Math.abs(b[0] - a[0]);
        const at = (t: number, i: number, j: number): V3 => up ? [a[0] + i * r, a[1] + (b[1] - a[1]) * t, a[2] + j * r] : [a[0] + (b[0] - a[0]) * t, a[1] + i * r, a[2] + j * r];
        s.dye(steel);
        for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) s.beam(at(0, i, j), at(1, i, j), bar);
        for (let k = 0; k < n; k += 1) for (const j of [-1, 1]) {
          const m = k % 2 ? 1 : -1;
          s.beam(at(k / n, m, j), at((k + 1) / n, -m, j), bar * 0.7);
          if (up) s.beam(at(k / n, j, m), at((k + 1) / n, j, -m), bar * 0.7);
        }
      };
      s.at(0, 0, -0.35, 0.1, () => {
        // Three floors so far.
        s.at(-1.2, 0, 0, 0, () => {
          for (let f = 0; f < 3; f += 1) {
            s.dye(slab).box(2.3, 0.12, 1.6, 0, 0.02 + f * 0.8, 0);
            for (const x of [-1.02, 0, 1.02]) for (const z of [-0.66, 0.66]) {
              if (f === 2 && x > 0.5) continue;
              s.dye("#d8cfc0").box(0.15, f === 2 ? 0.4 : 0.68, 0.15, x, 0.14 + f * 0.8, z);
              if (f === 2) for (const d of [-0.04, 0.04]) s.dye("#8a5a3c").box(0.02, 0.24, 0.02, x + d, 2.14, z);
            }
          }
          // Brickwork, with the next course still to go on.
          s.dye("#e07a4b").box(0.88, 0.68, 0.1, -0.51, 0.14, 0.66).box(0.88, 0.36, 0.1, 0.51, 0.14, 0.66);
          s.dye("#f0a27c").box(0.44, 0.18, 0.1, 0.29, 0.5, 0.66).box(0.88, 0.4, 0.1, -0.51, 0.94, 0.66);
          s.dye("#7fd0ee").box(0.42, 0.38, 0.04, -0.51, 0.32, 0.7);
          s.dye(WHITE).box(0.035, 0.38, 0.05, -0.51, 0.32, 0.705).box(0.42, 0.035, 0.05, -0.51, 0.49, 0.705);
          // A film light, already up there.
          s.dye(INK).beam([-0.6, 1.74, 0.3], [-0.5, 2.3, 0.2], 0.035).beam([-0.32, 1.74, 0.3], [-0.5, 2.3, 0.2], 0.035).beam([-0.5, 1.74, -0.05], [-0.5, 2.3, 0.2], 0.035).box(0.34, 0.28, 0.26, -0.5, 2.26, 0.2);
          panel(s, "#fff0a8", -0.5, 2.3, 0.35, 0.27, 0.2);
        });
        // The crane, and what it is lowering.
        s.at(1.45, 0, -0.45, 0, () => {
          s.dye("#cfc8ba").box(0.95, 0.24, 0.95, 0, 0.02, 0);
          lattice([0, 0.26, 0], [0, 3.0, 0], 0.17, 7);
          s.dye("#ff8a1f").box(0.46, 0.12, 0.46, 0, 3.0, 0);
          s.at(0, 0, 0, 0.82, () => {
            s.dye(steel).box(0.36, 0.38, 0.4, 0.02, 3.12, 0.3);
            panel(s, "#bfe8f7", 0.02, 3.2, 0.5, 0.28, 0.22);
            lattice([-2.6, 3.36, 0], [1.05, 3.36, 0], 0.13, 12, 0.045);
            s.dye(steel).beam([-0.1, 3.44, 0], [0, 4.0, 0], 0.07).beam([0.1, 3.44, 0], [0, 4.0, 0], 0.07);
            s.dye(INK).beam([0, 3.98, 0], [-1.95, 3.5, 0], 0.025).beam([0, 3.98, 0], [0.95, 3.5, 0], 0.025);
            s.dye("#a9a294").box(0.42, 0.42, 0.4, 0.86, 2.9, 0);
            s.dye(INK).box(0.24, 0.1, 0.3, -1.89, 3.14, 0);
          });
        });
      });
      // The screen it is lowering into place.
      s.dye(INK).beam([0.3, 3.16, 0.7], [0.3, 2.86, 0.66], 0.03).beam([0.3, 2.88, 0.66], [-0.75, 2.4, 0.63], 0.025).beam([0.3, 2.88, 0.66], [1.35, 2.4, 0.63], 0.025);
      // Keep out, for now.
      for (const [x, z, turn] of [[-1.75, 1.35, 0.12], [1.75, 1.1, -0.2]] as const) s.at(x, 0, z, turn, () => {
        for (const m of [-0.5, 0.5]) s.dye("#8d5f3f").box(0.07, 0.62, 0.07, m, 0.02, 0).box(0.07, 0.05, 0.42, m, 0.02, 0);
        for (let i = 0; i < 6; i += 1) for (const y of [0.24, 0.48]) s.dye((i + (y > 0.3 ? 1 : 0)) % 2 ? WHITE : "#ef3f3f").box(0.21, 0.15, 0.06, -0.525 + i * 0.21, y, 0.04);
      });
      for (const [x, z] of [[-0.72, 1.45], [-2.55, 0.75], [2.55, 0.5]]) {
        s.dye("#ff6a1f").box(0.34, 0.04, 0.34, x, 0.02, z).cyl(0.035, 0.12, 0.42, x, 0.06, z, 10);
        s.dye(WHITE).cyl(0.071, 0.088, 0.09, x, 0.23, z, 10);
      }
    },
  },
  // Out at sea, off Bondi: the way down to the old projects.
  "project-graveyard": { at: [HOLE.x, HOLE.z], room: HOLE.r, colour: "#ff5b8a", parts: ["stripes"], spot: [0, 0], drop: [0, 5, 0], hole: true, draw: () => {} },
};

/** Somewhere to put a stop that Studio adds later. */
const SPARE: [number, number][] = [[8.3, 51.6], [-9.5, 46], [45, 16], [14, -31], [-34, 42], [20, 36]];

const [C, D] = [Math.cos(YAW), Math.sin(YAW)];

export function placeOf(stop: StopInfo, site: Site, ground: (place: Omit<Place, "ground">) => Place["ground"]): Place {
  const [x, z] = site.at;
  const out = ([a, b]: readonly [number, number]) => ({ x: x + a * C + b * D, z: z - a * D + b * C });
  /** Beside it as we see it, to where that is in the city. */
  const hang = (p: V3): V3 => { const q = out([p[0], p[2]]); return [q.x, p[1], q.z]; };
  const place = {
    stop, x, z, room: site.room, colour: site.colour, parts: site.parts ?? [], high: site.high ?? 0, face: site.face ?? 0, spot: out(site.spot), drop: hang(site.drop),
    board: site.board && stop.images.length ? { z: 0, turn: 0, up: 0.6, hung: false, ...site.board } : undefined,
    whole: !!site.whole,
    aside: !!site.aside,
    float: site.float && { ...site.float, at: hang(site.float.at) },
    hole: !!site.hole,
    draw: (s: Solids) => site.draw(s, stop),
    pictured: stop.id in SITES && !site.whole,
  };
  return { ...place, ground: ground(place) };
}

export function buildPlaces(stops: StopInfo[]): Place[] {
  let spare = 0;
  return stops.map((stop, i) => placeOf(stop, SITES[stop.id] ?? {
    at: SPARE[spare++ % SPARE.length], room: 2.6, colour: stop.color, spot: [0, 1.8], drop: [0, 3.9, 0],
    board: { x: 0, w: 2.8, h: 1.75 }, draw: () => {},
  }, ({ colour, room, board, hole }) => (s) => {
    if (!hole) puddle(s, colour, room, i * 1.7);
    if (board) frame(s, colour, board);
  }));
}

/** The ground that a place up here has cleared, for something else to stand on down there. */
export const groundOf = (id: string) => { const { at, face } = SITES[id]; return { at, face }; };

/** What the city has to make room for: these places, whoever stops at them, and the hole. */
export function planFor(places: Place[]): Plan {
  const solid = places.filter((p) => !p.hole);
  return {
    clear: [
      ...solid.map(({ x, z, room }) => ({ x, z, r: room + 0.7 })),
      // Nothing between the camera and whoever has stopped there.
      ...solid.map(({ x, z, room }) => ({ x: x - 0.5 * C + (room + 1.7) * D, z: z + 0.5 * D + (room + 1.7) * C, r: 2 })),
      { x: LOOKOUT.x, z: LOOKOUT.z + 0.4, r: 2.2 },
    ],
    hole: solid.length < places.length ? HOLE : undefined,
  };
}

/** Everything that stands at these places, as one shape. */
export function standing(places: Place[], height: (x: number, z: number) => number) {
  const s = new Solids();
  places.forEach((p) => s.at(p.x, height(p.x, p.z), p.z, YAW, () => { p.ground(s); p.draw(s); }));
  return s.geometry();
}
