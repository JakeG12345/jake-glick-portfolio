import type { StopInfo } from "../explore/geography";
import type { Plan } from "../sydney/city";
import { Solids, TAG, type V3 } from "../sydney/solids";
import type { Part } from "./person";

// The nine places that belong to Jake, the only things in the city drawn in
// colour. Which ones appear, and their words and pictures, still comes from
// Studio. This file only says where each one stands and what it looks like.

/** Which way the camera faces the city, measured round from due south towards the east. */
export const YAW = (40 * Math.PI) / 180;

type Board = { x: number; z?: number; w: number; h: number; turn?: number; /** Height of its lower edge. */ up?: number };
type Site = {
  /** World position: x runs east, z runs south. */
  at: [x: number, z: number];
  /** Radius of the cleared ground. */
  room: number;
  /** The colour you carry away, and which part of you it fills. */
  colour: string;
  part?: Part;
  /** Where you stand, seen from the camera: right, and towards us. */
  spot: [x: number, z: number];
  /** Where the paint drop hangs. */
  drop: V3;
  board?: Board;
  draw: (s: Solids, stop: StopInfo) => void;
};

export type Place = {
  stop: StopInfo;
  colour: string;
  part?: Part;
  x: number;
  z: number;
  room: number;
  spot: { x: number; z: number };
  drop: V3;
  board?: Required<Board>;
  /** The coloured model on its own, without its ground or its board. */
  draw: (s: Solids) => void;
  /** There is a small picture of it for the map. */
  pictured: boolean;
};

const INK = "#1b2440";
const WHITE = "#ffffff";
const mix = (hex: string, other: string, t: number) => {
  const [a, b] = [parseInt(hex.slice(1), 16), parseInt(other.slice(1), 16)];
  return `#${[16, 8, 0].map((k) => Math.round(((a >> k) & 255) * (1 - t) + ((b >> k) & 255) * t).toString(16).padStart(2, "0")).join("")}`;
};
const ball = (s: Solids, x: number, y: number, z: number, rx: number, ry = rx, rz = rx, seg = 14, rows = 9) =>
  s.patch(seg, rows, (u, v) => {
    const [a, b] = [u * Math.PI * 2, (v - 0.5) * Math.PI];
    return [x + Math.sin(a) * Math.cos(b) * rx, y + Math.sin(b) * ry, z + Math.cos(a) * Math.cos(b) * rz];
  });
/** A flat panel facing us, standing a little proud of whatever is behind it. */
const panel = (s: Solids, hex: string, x: number, y: number, z: number, w: number, h: number) => s.dye(hex).box(w, h, 0.05, x, y, z);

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
    for (const x of [-b.w * 0.36, b.w * 0.36]) s.dye("#8d5f3f").box(0.11, b.up + 0.1, 0.09, x, 0, -0.06);
    s.dye(hex).box(b.w + 0.22, b.h + 0.22, 0.13, 0, b.up - 0.11, -0.075);
    s.as(TAG.SHEET, 4).quad([-b.w / 2, b.up, 0], [b.w / 2, b.up, 0], [b.w / 2, b.up + b.h, 0], [-b.w / 2, b.up + b.h, 0]);
  });
}

const SITES: Record<string, Site> = {
  // Mrs Macquarie's Point, looking across Farm Cove to the Opera House and the Bridge.
  portfolio: {
    at: [15.1, 9.6], room: 2.7, colour: "#f3b53a", part: "head", spot: [-0.7, 1.75], drop: [1.0, 3.7, 0],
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
      s.dye("#d8262c").cyl(0.21, 0.21, 0.72, -1.72, 0, -0.35, 16);
      ball(s, -1.72, 0.72, -0.35, 0.235, 0.17);
      s.dye(INK).box(0.2, 0.045, 0.06, -1.7, 0.58, -0.16);
      s.dye(WHITE).box(0.16, 0.14, 0.05, -1.7, 0.36, -0.155);
      ball(s.dye(WHITE), 0.95, 0.2, 1.05, 0.2);
      for (const [a, b] of [[0.1, 0.35], [1.35, 0.1], [-1.1, 0.2], [0.5, -0.5], [-0.5, 1.1]]) ball(s.dye(INK), 0.95 + Math.sin(a) * Math.cos(b) * 0.165, 0.2 + Math.sin(b) * 0.165, 1.05 + Math.cos(a) * Math.cos(b) * 0.165, 0.062, 0.062, 0.062, 8, 6);
    },
  },
  // South Eveleigh, where the work experience really was. A bar chart you could live in.
  "quantium-work-experience": {
    at: [-19.3, 50.4], room: 3.1, colour: "#2f9be0", part: "tie", spot: [0.2, 1.9], drop: [0.6, 4.6, -0.2],
    draw: (s) => {
      s.dye("#1c3f66").box(3.9, 0.14, 1.7, 0, 0, -0.2);
      const bars = [0.95, 1.55, 1.25, 2.3, 3.1];
      bars.forEach((h, i) => {
        const x = -1.5 + i * 0.75;
        s.dye(["#8fd0f5", "#5db4ec", "#2f9be0", "#2379c4", "#1b5aa0"][i]).box(0.56, h, 0.72, x, 0.14, -0.35);
        for (let k = 0; k < Math.floor(h / 0.36); k += 1) for (const d of [-0.13, 0.13]) panel(s, i < 2 ? "#ffffff" : "#ffe9a8", x + d, 0.3 + k * 0.36, 0.01, 0.14, 0.17);
      });
      // The trend line runs across the roofs.
      const tops = bars.map((h, i): V3 => [-1.5 + i * 0.75, h + 0.52, -0.35]);
      tops.forEach((p, i) => { if (i) s.dye("#ffb020").beam(tops[i - 1], p, 0.07); });
      tops.forEach((p) => ball(s.dye("#ff7a2f"), ...p, 0.12, 0.12, 0.12, 10, 7));
    },
  },
  // Hyde Park, in the middle of the city.
  "whatsapp-wrapped": {
    at: [-1.6, 30.3], room: 3.2, colour: "#25d366", part: "phones", spot: [0.1, 2.0], drop: [-1.5, 4.5, -0.3],
    board: { x: 1.35, z: -0.2, w: 2.8, h: 1.6, up: 0.6 },
    draw: (s) => {
      s.at(-1.5, 0, -0.3, 0.16, () => {
        s.dye("#12201a").box(1.6, 3.15, 0.24, 0, 0.02, 0);
        panel(s, "#e8f6e4", 0, 0.16, 0.12, 1.42, 2.86);
        panel(s, "#1fae54", 0, 2.62, 0.14, 1.42, 0.4);
        ball(s.dye(WHITE), -0.48, 2.82, 0.19, 0.12, 0.12, 0.03, 10, 6);
        panel(s, WHITE, 0.08, 2.78, 0.16, 0.66, 0.09);
        ([[-0.2, 0.8, 0], [0.24, 0.72, 1], [-0.28, 0.62, 0], [0.16, 0.9, 1]] as const).forEach(([x, w, mine], i) => {
          const y = 2.14 - i * 0.5;
          panel(s, mine ? "#25d366" : WHITE, x, y, 0.15, w, 0.34);
          s.tri([x + (mine ? 1 : -1) * (w / 2 - 0.02), y + 0.12, 0.2], [x + (mine ? 1 : -1) * (w / 2 - 0.02) + (mine ? 0 : 0.16), y - 0.1, 0.2], [x + (mine ? 1 : -1) * (w / 2 - 0.02) + (mine ? -0.16 : 0), y + 0.01, 0.2]);
          panel(s, mine ? "#0e7a3a" : "#a8b5ac", x, y + 0.13, 0.17, w * 0.62, 0.07);
        });
      });
      // The recap: a podium of who talked the most.
      ([[0.3, "#ffc93c"], [0.52, "#25d366"], [0.2, "#5fb2ea"]] as const).forEach(([h, hex], i) => s.dye(hex).box(0.3, h, 0.3, -0.55 + i * 0.32, 0.02, 0.75));
    },
  },
  // Barangaroo Reserve, on the point below the Bridge.
  jashby: {
    at: [-16.4, 4.4], room: 3.0, colour: "#18a55c", part: "trousers", spot: [0.1, 1.9], drop: [-1.35, 4.7, -0.3],
    board: { x: 1.3, z: -0.2, w: 2.7, h: 1.45, up: 0.6 },
    draw: (s) => {
      // A tower that steps up like a column chart, with a spreadsheet for windows.
      s.at(-1.35, 0, -0.35, 0.14, () => {
        ([[1.7, 1.3, 1.35, 0.02, "#18a55c", 4, 4], [1.26, 1.0, 1.0, 1.37, "#4cc98a", 3, 3], [0.84, 0.72, 0.8, 2.37, "#18a55c", 2, 2]] as const).forEach(([w, d, h, y, hex, across, up]) => {
          s.dye(hex).box(w, h, d, 0, y, 0);
          s.dye("#f4fff6").box(w + 0.12, 0.08, d + 0.12, 0, y + h - 0.04, 0);
          for (let i = 0; i < across; i += 1) for (let j = 0; j < up; j += 1) {
            const [cw, ch] = [(w - 0.16) / across, (h - 0.2) / up];
            const head = i === 0 || j === up - 1;
            panel(s, head ? "#bff0d3" : WHITE, -w / 2 + 0.08 + (i + 0.5) * cw, y + 0.08 + j * ch, d / 2, cw - 0.07, ch - 0.07);
            s.dye(head ? "#bff0d3" : WHITE).box(0.05, ch - 0.07, (d - 0.16) / 3 - 0.07, w / 2, y + 0.08 + j * ch, -d / 2 + 0.08 + ((i % 3) + 0.5) * ((d - 0.16) / 3));
          }
        });
        // The selected cell, and the pointer about to click it.
        s.dye("#0b5c33").box(0.5, 0.33, 0.05, 0.03, 1.72, 0.52);
        s.dye("#ffd34d").box(0.4, 0.23, 0.06, 0.03, 1.77, 0.53);
        s.at(0.42, 1.36, 0.72, 0, () => { s.dye(INK).tri([0, 0.42, 0], [0.02, 0, 0], [0.32, 0.12, 0]); s.beam([0.14, 0.12, 0], [0.24, -0.1, 0], 0.08, 0.02); });
      });
    },
  },
  // Beside the harbour under the north end of the Bridge, with Luna Park behind.
  "what-the-puck": {
    at: [3.6, -13.4], room: 3.2, colour: "#ef3f3f", part: "shoes", spot: [0.2, 2.35], drop: [-1.0, 3.2, 0.2],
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
  // Centennial Park: a dojo on the lawn.
  "moriah-jiu-jitsu": {
    at: [22.6, 51.2], room: 3.2, colour: "#ff6a33", part: "belt", spot: [0.1, 2.3], drop: [-1.35, 3.7, -0.4],
    board: { x: 1.5, z: -0.3, w: 2.6, h: 1.8, up: 0.55 },
    draw: (s) => {
      s.at(-1.3, 0, -0.2, 0.14, () => {
        s.dye("#b77b4d").box(2.6, 0.12, 2.3, 0, 0.02, 0.1);
        s.dye("#fbefd6").box(2.0, 1.0, 0.95, 0, 0.14, -0.55);
        for (const x of [-0.72, 0.72]) panel(s, "#ffffff", x, 0.34, -0.08, 0.4, 0.5);
        panel(s, "#7a4a2b", 0, 0.14, -0.08, 0.6, 0.72);
        for (const x of [-1.02, -0.36, 0.36, 1.02]) s.dye("#8d4b26").box(0.09, 1.02, 0.09, x, 0.14, -0.04);
        // Sweeping roof with upturned corners.
        const eave = (w: number, d: number, y: number, h: number, hex: string) => {
          s.dye(hex);
          for (const m of [1, -1]) s.patch(10, 5, (u, v) => {
            const x = (u - 0.5) * 2;
            return [x * w * (1 - v * 0.34) * m, y + h * v ** 1.5 + 0.16 * (1 - v) * Math.abs(x) ** 3, -0.55 + m * d * (1 - v)];
          });
          for (const m of [1, -1]) s.patch(5, 4, (u, v) => [m * w * (1 - v * 0.34) * 0.995, y + h * v ** 1.5 + 0.16 * (1 - v), -0.55 - m * (u - 0.5) * 2 * d * (1 - v)]);
        };
        eave(1.5, 1.0, 1.1, 0.62, "#ff6a33");
        s.dye("#d9481a").box(2.05, 0.1, 0.14, 0, 1.68, -0.55);
        // Competition mat, blue against red.
        s.dye("#2f68c8").box(1.15, 0.05, 0.95, -0.6, 0.14, 0.62);
        s.dye("#ef3f3f").box(1.15, 0.05, 0.95, 0.6, 0.14, 0.62);
        s.dye(WHITE).cyl(0.34, 0.34, 0.03, 0, 0.18, 0.62, 20);
        s.dye("#ff6a33").beam([-0.2, 0.23, 0.68], [0.2, 0.23, 0.56], 0.09, 0.03).beam([-0.02, 0.24, 0.62], [0.1, 0.24, 0.8], 0.07, 0.03);
      });
    },
  },
  // The school on Queens Park Road, where it really is.
  "moriah-college": {
    at: [37.2, 50.6], room: 3.5, colour: "#2f5fc0", part: "jacket", spot: [0.3, 2.35], drop: [-1.3, 4.0, -0.7],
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
        // Basketball court and the flag.
        s.dye("#3aa676").box(1.36, 0.03, 0.95, 0, 0.02, 0.6);
        s.dye(WHITE).box(0.03, 0.012, 0.9, 0, 0.05, 0.6).cyl(0.2, 0.2, 0.012, 0, 0.05, 0.6, 18);
        s.dye("#3aa676").cyl(0.16, 0.16, 0.012, 0, 0.056, 0.6, 18);
        s.dye("#e9e9e9").cyl(0.022, 0.026, 2.2, -1.74, 0.02, 0.95, 8);
        s.dye(roof).quad([-1.72, 1.72, 0.95], [-1.08, 1.7, 1.01], [-1.08, 2.14, 1.01], [-1.72, 2.16, 0.95]);
        s.dye(WHITE).quad([-1.7, 1.88, 0.97], [-1.1, 1.865, 1.03], [-1.1, 1.965, 1.03], [-1.7, 1.98, 0.97]);
      });
    },
  },
  // At Bondi, between the Pavilion and the Icebergs pool.
  "idea-aid": {
    at: [53.8, 38.6], room: 2.9, colour: "#a35cf5", part: "pack", spot: [0.1, 2.1], drop: [-1.35, 4.0, -0.2],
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
      });
      // Harvard's banner, because it was made for CS50.
      s.dye("#5b3a24").cyl(0.04, 0.05, 2.95, -2.55, 0.02, 0.35, 8);
      ball(s.dye("#ffcf4a"), -2.55, 3.0, 0.35, 0.09);
      s.dye("#a51c30").quad([-2.5, 1.62, 0.36], [-1.72, 1.62, 0.36], [-1.72, 2.82, 0.36], [-2.5, 2.82, 0.36]);
      s.tri([-2.5, 1.62, 0.36], [-2.11, 1.36, 0.36], [-1.72, 1.62, 0.36]);
      for (const [x, y] of [[-2.3, 2.42], [-1.92, 2.42], [-2.11, 1.95]]) { s.dye(WHITE).box(0.13, 0.2, 0.03, x - 0.07, y, 0.37).box(0.13, 0.2, 0.03, x + 0.07, y, 0.37); }
      // Ideas going off.
      for (const [x, y, z] of [[-0.55, 2.3, 0.2], [-1.75, 2.45, -0.3]]) {
        ball(s.dye("#ffd34d"), x, y, z, 0.15);
        s.dye("#9aa3b5").cyl(0.07, 0.06, 0.12, x, y - 0.25, z, 8);
      }
    },
  },
  // Waverley Cemetery, on the cliffs. Every stone is the colour of an old project.
  "project-graveyard": {
    at: [48.4, 53.0], room: 3.4, colour: "#ff5b8a", part: "stripes", spot: [0.4, 2.6], drop: [0, 4.4, -1.0],
    board: { x: 0, z: -1.15, w: 4.4, h: 2.48, up: 0.4 },
    draw: () => {},
  },
};

/** Two rows of headstones, one in the colour of each old project. */
function graves(s: Solids, stones: string[]) {
  stones.slice(0, 12).forEach((hex, k) => {
    const [a, b] = [-2.3 + (k % 6) * 0.92 + (k > 5 ? 0.42 : 0), k > 5 ? 0.95 : 0.1];
    s.at(a, 0.02, b, Math.sin(k * 2.7) * 0.16, () => {
      s.dye(hex).box(0.42, 0.42, 0.13);
      s.patch(10, 1, (u, v) => { const t = u * Math.PI; return [Math.cos(t) * 0.21, 0.42 + Math.sin(t) * 0.17, v * 0.13 - 0.065]; });
      for (const m of [1, -1]) s.patch(10, 1, (u, v) => { const t = (m > 0 ? u : 1 - u) * Math.PI; return [Math.cos(t) * 0.21 * v, 0.42 + Math.sin(t) * 0.17 * v, m * 0.065]; });
      s.dye(mix(hex, "#ffffff", 0.7)).box(0.24, 0.05, 0.02, 0, 0.38, 0.065).box(0.16, 0.05, 0.02, 0, 0.26, 0.065);
      s.dye(mix(hex, INK, 0.35)).box(0.54, 0.07, 0.24);
    });
  });
}

/** Somewhere to put a stop that Studio adds later. */
const SPARE: [number, number][] = [[8.3, 51.6], [-9.5, 46], [33, -14], [23.5, 30], [-26, 22], [46, 14]];

export function buildPlaces(stops: StopInfo[], stones: string[]): { places: Place[]; plan: Plan } {
  let spare = 0;
  const sites = stops.map((stop) => ({
    stop,
    site: SITES[stop.id] ?? {
      at: SPARE[spare++ % SPARE.length], room: 2.6, colour: stop.color, spot: [0, 1.8], drop: [0, 3.9, 0],
      board: { x: 0, w: 2.8, h: 1.75 }, draw: () => {},
    } satisfies Site,
  }));
  const [c, d] = [Math.cos(YAW), Math.sin(YAW)];
  const places = sites.map(({ stop, site }): Place => {
    const [x, z] = site.at;
    const out = ([a, b]: readonly [number, number]) => ({ x: x + a * c + b * d, z: z - a * d + b * c });
    const hang = out([site.drop[0], site.drop[2]]);
    return {
      stop, x, z, room: site.room, colour: site.colour, part: site.part, spot: out(site.spot), drop: [hang.x, site.drop[1], hang.z],
      board: site.board && stop.images.length ? { z: 0, turn: 0, up: 0.6, ...site.board } : undefined,
      draw: (s) => { site.draw(s, stop); if (stop.id === "project-graveyard") graves(s, stones); },
      pictured: stop.id in SITES,
    };
  });
  const plan: Plan = {
    clear: places.map(({ x, z, room }) => ({ x, z, r: room + 0.7 })),
    draw: (s, ground) => places.forEach(({ x, z, room, board, colour, draw }, i) => {
      s.at(x, ground.height(x, z), z, YAW, () => {
        puddle(s, colour, room, i * 1.7);
        if (board) frame(s, colour, board);
        draw(s);
      });
    }),
  };
  return { places, plan };
}
