import { Solids, TAG, type V3 } from "../sydney/solids";
import { ball, cut, mix, WHITE } from "./shapes";

// One thing for each of the old projects, to hang in the air beside its screen
// down in the void. Each is drawn round its own middle, a little over one
// unit across, and faces us.

const TURN = Math.PI * 2;
const NIGHT = "#1a2036";

/** A wheel, or a button: round, and facing us. */
const disc = (s: Solids, r: number, thick: number, x: number, y: number, z: number, seg = 18) =>
  s.at(x, y, z, 0, () => { s.lean(Math.PI / 2, 0, () => { s.cyl(r, r, thick, 0, 0, 0, seg); }); });

/** Small blocks wherever the drawing has a #. */
function pixels(s: Solids, rows: string[], size: number, deep: number) {
  rows.forEach((row, j) => [...row].forEach((c, i) => {
    if (c === "#") s.box(size, size, deep, (i - (row.length - 1) / 2) * size, (rows.length / 2 - 1 - j) * size, 0);
  }));
}

/** A number the way a calculator shows it. */
function digit(s: Solids, on: string, x: number, y: number, z: number, h: number) {
  const [w, t] = [h * 0.5, h * 0.13];
  const bars: Record<string, [number, number, number, number]> = {
    a: [w, t, 0, h - t], d: [w, t, 0, 0], g: [w, t, 0, (h - t) / 2],
    b: [t, h / 2, (w - t) / 2, h / 2], c: [t, h / 2, (w - t) / 2, 0], e: [t, h / 2, (t - w) / 2, 0], f: [t, h / 2, (t - w) / 2, h / 2],
  };
  for (const k of on) { const [bw, bh, bx, by] = bars[k]; s.box(bw, bh, 0.02, x + bx, y + by, z); }
}

const LETTERS: Record<string, [number, number, number, number][]> = {
  K: [[-0.3, -0.5, -0.3, 0.5], [-0.3, -0.05, 0.32, 0.5], [-0.12, 0.12, 0.34, -0.5]],
  W: [[-0.44, 0.5, -0.22, -0.5], [-0.22, -0.5, 0, 0.25], [0, 0.25, 0.22, -0.5], [0.22, -0.5, 0.44, 0.5]],
  I: [[0, -0.5, 0, 0.5]],
  Z: [[-0.34, 0.44, 0.34, 0.44], [0.34, 0.44, -0.34, -0.44], [-0.34, -0.44, 0.34, -0.44]],
};

export const EMBLEMS: Record<string, (s: Solids, colour: string) => void> = {
  "blender-donut": (s) => {
    s.lean(0.95, 0, () => {
      const [R, r] = [0.44, 0.24];
      const ring = (hex: string, thick: number, from: (a: number) => number, to: (a: number) => number) => s.dye(hex).patch(44, 12, (u, v) => {
        const a = u * TURN;
        const b = from(a) + (to(a) - from(a)) * v;
        return [Math.cos(a) * (R + Math.cos(b) * thick), Math.sin(b) * thick * 0.9, -Math.sin(a) * (R + Math.cos(b) * thick)];
      });
      ring("#dc9d55", r, () => 0, () => TURN);
      ring("#ff86c2", r * 1.09, (a) => 0.22 + 0.2 * Math.sin(a * 5) + 0.1 * Math.sin(a * 11 + 1), (a) => Math.PI - 0.1 - 0.14 * Math.sin(a * 4 + 2));
      ["#ffffff", "#ffe14d", "#6fe3ff", "#7dff9b", "#ff5a5a"].forEach((hex, k) => {
        s.dye(hex);
        for (let i = 0; i < 7; i += 1) {
          const [a, b, t] = [(i * 5 + k) * 0.7181, 0.85 + ((i * 3 + k * 2) % 7) * 0.24, i * 1.9 + k];
          const c: V3 = [Math.cos(a) * (R + Math.cos(b) * r * 1.13), Math.sin(b) * r * 1.02, -Math.sin(a) * (R + Math.cos(b) * r * 1.13)];
          s.beam([c[0] - Math.cos(t) * 0.045, c[1], c[2] - Math.sin(t) * 0.045], [c[0] + Math.cos(t) * 0.045, c[1], c[2] + Math.sin(t) * 0.045], 0.032);
        }
      });
    });
  },
  degree6: (s) => {
    const nodes: [number, number, number, number, string][] = [
      [0, 0, 0.05, 0.17, "#9c84ff"], [0.5, 0.22, 0.1, 0.12, "#ff6fb5"], [0.18, 0.55, -0.12, 0.13, "#5fd6ff"], [-0.42, 0.4, 0.12, 0.11, "#ffc83d"],
      [-0.56, -0.12, -0.1, 0.13, "#66e59a"], [-0.2, -0.52, 0.1, 0.12, "#ff8a5c"], [0.4, -0.38, -0.05, 0.14, "#5fd6ff"], [0.74, -0.08, -0.12, 0.08, "#ffc83d"], [-0.72, 0.24, -0.05, 0.075, "#ff6fb5"], [0.12, -0.74, -0.1, 0.075, "#66e59a"],
    ];
    s.dye("#cfd6ff", TAG.FRAME);
    for (const [a, b] of [[0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6], [1, 2], [3, 4], [5, 6], [1, 7], [6, 7], [4, 8], [3, 8], [5, 9]]) s.beam([nodes[a][0], nodes[a][1], nodes[a][2]], [nodes[b][0], nodes[b][1], nodes[b][2]], 0.022);
    for (const [x, y, z, r, hex] of nodes) ball(s.dye(hex), x, y, z, r);
  },
  "city-sights": (s) => {
    s.at(0, -0.42, 0.05, 0, () => s.lean(-0.95, 0, () => {
      // A map with two folds, some water, a park and the way there.
      const y = (x: number) => 0.09 * (1 - Math.abs(((x / 0.44 + 9) % 2) - 1) * 2) * 0.6;
      [-0.66, -0.22, 0.22].forEach((x, i) => {
        s.dye(i === 1 ? "#f4ead0" : "#e6d9b8").quad([x, -0.42, y(x)], [x + 0.44, -0.42, y(x + 0.44)], [x + 0.44, 0.42, y(x + 0.44)], [x, 0.42, y(x)]);
        const [a, b] = [x + 0.06, x + 0.36];
        const up = (px: number) => y(x) + ((y(x + 0.44) - y(x)) * (px - x)) / 0.44 + 0.012;
        s.dye(["#7fd1a0", "#6cc3f2", "#7fd1a0"][i]).quad([a, 0.08 - i * 0.1, up(a)], [b, 0.02, up(b)], [b, 0.32, up(b)], [a, 0.34, up(a)]);
        s.dye("#ff6b57").quad([a, -0.3 + i * 0.06, up(a)], [b, -0.24 + i * 0.08, up(b)], [b, -0.18 + i * 0.08, up(b)], [a, -0.24 + i * 0.06, up(a)]);
      });
    }));
    s.dye("#ff4f5e").patch(24, 16, (u, v) => {
      const a = u * TURN;
      const r = v < 0.5 ? 0.3 * Math.sin(v * Math.PI) ** 1.35 : 0.3 * Math.sin(v * Math.PI);
      return [Math.sin(a) * r, 0.3 - 0.3 * Math.cos(v * Math.PI) - (v < 0.5 ? 0.42 * (1 - v * 2) ** 1.4 : 0), Math.cos(a) * r + 0.05];
    });
    disc(s.dye(WHITE), 0.115, 0.05, 0, 0.36, 0.31);
  },
  "dungeon-game": (s) => {
    const spike = (u: number) => 1 - Math.abs(((u * 6) % 1) - 0.5) * 2;
    s.lean(0.22, 0, () => {
      for (const inner of [false, true]) s.dye(inner ? "#b97d12" : "#ffc531").patch(72, 6, (u, v) => {
        const [a, r] = [u * TURN, (inner ? 0.46 : 0.5) + 0.1 * v];
        return [Math.sin(a) * r, -0.36 + v * (0.3 + 0.46 * spike(u) ** 1.25), Math.cos(a) * r];
      }, inner);
      s.dye("#ffe48a").patch(40, 4, (u, v) => { const [a, r] = [u * TURN, 0.53 + 0.02 * Math.sin(v * Math.PI)]; return [Math.sin(a) * r, -0.36 + v * 0.11, Math.cos(a) * r]; });
      for (let i = 0; i < 6; i += 1) {
        const a = ((i + 0.5) / 6) * TURN;
        ball(s.dye("#fff0b8"), Math.sin(a) * 0.6, 0.43, Math.cos(a) * 0.6, 0.065);
        ball(s.dye(["#ff4d6d", "#4db8ff", "#5ce68a"][i % 3]), Math.sin(a) * 0.545, -0.1, Math.cos(a) * 0.545, 0.075, 0.09);
      }
    });
  },
  "decentralised-twitter": (s) => {
    cut(s, "#a06bff", "M5 2h14a4 4 0 0 1 4 4v7a4 4 0 0 1-4 4h-6l-6 5.4V17H5a4 4 0 0 1-4-4V6a4 4 0 0 1 4-4z", 1.35, 0.24, 0, -0.72, 0);
    // Blocks in a chain, instead of three dots.
    s.dye(WHITE).beam([-0.34, 0.12, 0.17], [0.34, 0.12, 0.17], 0.05);
    [["#ffd84d", -0.34], ["#ffffff", 0], ["#6fe3ff", 0.34]].forEach(([hex, x]) => s.dye(hex as string).box(0.23, 0.23, 0.16, x as number, 0.005, 0.2));
  },
  "car-lifestory-web": (s) => {
    s.at(0, -0.2, 0, -0.45, () => {
      const side: [number, number][] = [[-0.72, 0], [0.72, 0], [0.74, 0.2], [0.42, 0.29], [0.2, 0.56], [-0.42, 0.58], [-0.66, 0.3], [-0.74, 0.24]];
      for (const [z, flip] of [[0.32, false], [-0.32, true]] as const) {
        const at = side.map(([x, y]): V3 => [x, y, z]);
        s.dye("#22d3ff");
        for (const [a, b, c] of [[0, 1, 2], [0, 2, 3], [0, 3, 6], [0, 6, 7], [3, 4, 5], [3, 5, 6]]) { if (flip) s.tri(at[a], at[c], at[b]); else s.tri(at[a], at[b], at[c]); }
        s.dye("#0e2a44");
        const glass = [[-0.52, 0.32], [-0.1, 0.32], [-0.1, 0.51], [-0.38, 0.51]].map(([x, y]): V3 => [x, y, z * 1.03]);
        const front = [[-0.02, 0.32], [0.33, 0.32], [0.16, 0.51], [-0.02, 0.51]].map(([x, y]): V3 => [x, y, z * 1.03]);
        for (const g of [glass, front]) { if (flip) g.reverse(); s.quad(g[0], g[1], g[2], g[3]); }
      }
      side.forEach(([x, y], i) => {
        const [p, q] = side[(i + 1) % side.length];
        s.dye(i === 3 || i === 5 ? "#123454" : i === 4 ? "#7be7ff" : "#22d3ff").quad([x, y, 0.32], [x, y, -0.32], [p, q, -0.32], [p, q, 0.32]);
      });
      for (const x of [-0.44, 0.44]) for (const z of [0.23, -0.35]) {
        disc(s.dye(NIGHT), 0.17, 0.13, x, 0, z);
        disc(s.dye("#dfe6ff"), 0.08, 0.15, x, 0, z);
      }
      for (const z of [-0.21, 0.21]) s.dye("#fff3b0", TAG.FRAME).box(0.03, 0.09, 0.13, 0.735, 0.1, z).dye("#ff4d5e", TAG.FRAME).box(0.03, 0.09, 0.13, -0.735, 0.13, z);
    });
  },
  kwizi: (s) => {
    [["K", "#6a5cff"], ["W", "#ff5a4f"], ["I", "#35b8ff"], ["Z", "#ffc21f"], ["I", "#3ddc84"]].forEach(([letter, hex], i) => {
      const x = (i - 2) * 0.34;
      s.at(x, -0.16 + 0.1 * Math.cos((i - 2) * 0.7) + (i % 2) * 0.07, 0.03 * (i % 2), -(i - 2) * 0.1, () => {
        s.dye(hex).box(0.31, 0.42, 0.18);
        s.dye(WHITE);
        for (const [x0, y0, x1, y1] of LETTERS[letter]) s.beam([x0 * 0.23, 0.21 + y0 * 0.25, 0.1], [x1 * 0.23, 0.21 + y1 * 0.25, 0.1], 0.042);
      });
    });
    // If you know, you know.
    [["#ffc21f", -0.52, 0.42], ["#35b8ff", 0.05, 0.5], ["#ff5a4f", 0.56, 0.4]].forEach(([hex, x, y]) => ball(s.dye(hex as string), x as number, y as number, 0, 0.05));
  },
  "the-internet": (s) => {
    ball(s.dye("#143d7a"), 0, 0, 0, 0.5, 0.5, 0.5, 24, 14);
    const on = (a: number, b: number): V3 => [Math.sin(a) * Math.cos(b) * 0.52, Math.sin(b) * 0.52, Math.cos(a) * Math.cos(b) * 0.52];
    s.dye("#46e0e6", TAG.FRAME);
    for (let i = 0; i < 8; i += 1) for (let j = -6; j < 6; j += 1) s.beam(on((i / 8) * TURN, (j / 12) * Math.PI), on((i / 8) * TURN, ((j + 1) / 12) * Math.PI), 0.02);
    for (const b of [-0.7, 0, 0.7]) for (let i = 0; i < 28; i += 1) s.beam(on((i / 28) * TURN, b), on(((i + 1) / 28) * TURN, b), 0.02);
    // Something on its way round it.
    const orbit = (i: number): V3 => { const a = (i / 40) * TURN; return [Math.cos(a) * 0.74, Math.sin(a) * 0.3, Math.sin(a) * -0.66]; };
    s.dye("#ffc531", TAG.FRAME);
    for (let i = 0; i < 40; i += 1) s.beam(orbit(i), orbit(i + 1), 0.018);
    ball(s.dye("#ffc531"), ...orbit(33), 0.085);
    ball(s.dye("#ff7a4d"), ...orbit(14), 0.06);
  },
  "swiftui-foundations-data": (s) => {
    s.at(-0.1, 0, 0, 0.5, () => s.lean(0.85, 0, () => {
      s.dye("#46507a").cyl(0.56, 0.44, 0.13, 0, -0.06, 0, 32);
      s.dye("#232a47").cyl(0.5, 0.5, 0.012, 0, 0.066, 0, 32);
      s.dye("#8d5f3f").beam([0.5, 0.02, 0], [1.12, 0.1, 0], 0.13, 0.09);
      s.dye("#fffaf0").lid(Array.from({ length: 40 }, (_, i) => { const a = (-i / 40) * TURN; const r = 0.33 + 0.05 * Math.sin(a * 3 + 1) + 0.03 * Math.sin(a * 5); return [Math.cos(a) * r - 0.04, Math.sin(a) * r] as const; }), 0.09);
      s.dye("#ffb91f").dome(0.15, -0.06, 0.09, 0.01, 0.75, 20, 6);
      for (const [x, z] of [[0.24, 0.3], [-0.33, -0.24], [0.28, -0.28], [-0.36, 0.2]]) ball(s.dye("#ff5a4f"), x, 0.1, z, 0.055);
      for (const [x, z] of [[0.05, 0.38], [0.39, 0.02], [-0.08, -0.4]]) s.dye("#5ce68a").box(0.09, 0.02, 0.045, x, 0.09, z, x * 4);
    }));
  },
  "space-invaders": (s) => {
    s.dye("#8dff63");
    pixels(s, ["..#.....#..", "...#...#...", "..#######..", ".##.###.##.", "###########", "#.#######.#", "#.#.....#.#", "...##.##..."], 0.118, 0.2);
    // What is left of the last one, and what got it.
    s.dye("#ff5a7a", TAG.FRAME).box(0.05, 0.16, 0.05, 0.1, -0.78, 0);
    s.dye("#6fd0ff", TAG.FRAME).box(0.05, 0.16, 0.05, -0.36, -0.7, 0);
  },
  "quant-trading-bot": (s) => {
    const days: [number, number, number, number][] = [[-0.5, -0.24, -0.6, -0.16], [-0.32, -0.02, -0.4, 0.08], [-0.02, -0.2, -0.3, 0.1], [-0.2, 0.12, -0.28, 0.22], [0.12, 0.36, 0.02, 0.44], [0.36, 0.22, 0.12, 0.46], [0.22, 0.58, 0.14, 0.68]];
    days.forEach(([from, to, low, high], i) => {
      const x = (i - 3) * 0.21;
      s.dye(to > from ? "#3ee58f" : "#ff5470").box(0.13, Math.abs(to - from), 0.16, x, Math.min(from, to) - 0.05, 0);
      s.box(0.025, high - low, 0.025, x, low - 0.05, 0);
    });
    s.dye("#ffe066", TAG.FRAME);
    const line: V3[] = days.map(([a, b], i) => [(i - 3) * 0.21, (a + b) / 2 - 0.02 + (i % 2 ? 0.1 : -0.12), 0.16]);
    line.slice(1).forEach((p, i) => s.beam(line[i], p, 0.034));
  },
  "bellevue-mower": (s) => {
    // Cut in stripes.
    for (let i = 0; i < 5; i += 1) s.dye(i % 2 ? "#4fc26a" : "#2f9b4e").box(0.32, 0.09, 0.95, (i - 2) * 0.32, -0.55, 0);
    s.at(0, -0.4, 0.05, -0.55, () => {
      s.dye("#ff5043").box(0.52, 0.16, 0.66, 0, 0.06, 0);
      s.dye("#ff7a63").box(0.4, 0.07, 0.5, 0, 0.22, 0);
      s.dye("#2b3352").cyl(0.13, 0.15, 0.17, 0, 0.29, 0.04, 16);
      s.dye("#dfe6ff").cyl(0.07, 0.07, 0.05, 0, 0.46, 0.04, 12);
      for (const x of [-0.3, 0.3]) for (const [z, r] of [[0.24, 0.1], [-0.26, 0.13]]) s.at(x, r, z, Math.PI / 2, () => {
        disc(s.dye(NIGHT), r, 0.08, 0, 0, -0.04, 16);
        disc(s.dye("#ffd84d"), r * 0.45, 0.1, 0, 0, -0.05, 12);
      });
      for (const x of [-0.2, 0.2]) s.dye("#aab4d8").beam([x, 0.2, -0.3], [x, 0.98, -0.86], 0.045);
      s.dye(NIGHT).beam([-0.23, 0.98, -0.86], [0.23, 0.98, -0.86], 0.08);
    });
    s.dye("#8dff63");
    [[-0.5, 0.05, 0.3], [-0.62, 0.22, 0.1], [-0.42, 0.3, 0.2], [-0.7, 0.0, 0.05]].forEach(([x, y, z], i) => s.beam([x, y, z], [x + 0.06, y + 0.07 * (i % 2 ? -1 : 1), z], 0.026));
  },
  "ios-calculator": (s) => {
    s.dye("#2b3352").box(0.96, 1.42, 0.16, 0, -0.71, 0);
    s.dye("#0a0d18").box(0.88, 1.34, 0.02, 0, -0.67, 0.08);
    s.dye(WHITE, TAG.FRAME);
    digit(s, "abged", 0.08, 0.36, 0.1, 0.22);
    digit(s, "fgbc", 0.27, 0.36, 0.1, 0.22);
    for (let j = 0; j < 4; j += 1) for (let i = 0; i < 4; i += 1) {
      const orange = i === 3;
      disc(s.dye(orange ? "#ff9f0a" : j === 0 ? "#b9c0d6" : "#59617f", orange ? TAG.FRAME : undefined), 0.083, 0.05, (i - 1.5) * 0.21, 0.17 - j * 0.22, 0.09, 18);
    }
  },
  pragma: (s) => {
    s.dye("#ffd54a", TAG.FRAME);
    const w = 0.12;
    s.beam([-0.36, 0.38, 0], [-0.74, 0, 0], w).beam([-0.74, 0, 0], [-0.36, -0.38, 0], w);
    s.beam([0.36, 0.38, 0], [0.74, 0, 0], w).beam([0.74, 0, 0], [0.36, -0.38, 0], w);
    s.dye("#8f7bff", TAG.FRAME).beam([0.14, 0.5, 0], [-0.14, -0.5, 0], w);
  },
  simplesheets: (s) => {
    s.dye("#e8efff").box(1.34, 1.04, 0.12, 0, -0.52, 0);
    const [w, h] = [0.255, 0.16];
    for (let j = 0; j < 6; j += 1) for (let i = 0; i < 5; i += 1) {
      const hex = j === 0 ? "#2f8cff" : i === 0 ? "#9fc4ff" : ({ "2,2": "#5ce68a", "3,2": "#5ce68a", "2,3": "#5ce68a", "4,4": "#ffc531", "1,4": "#ff86c2" } as Record<string, string>)[`${i},${j}`] ?? WHITE;
      s.dye(hex).box(w - 0.025, h - 0.022, 0.03, (i - 2) * w, 0.33 - j * h, 0.065);
    }
    s.dye("#2f8cff", TAG.FRAME);
    for (const [x0, y0, x1, y1] of [[-0.135, -0.16, 0.385, -0.16], [-0.135, 0.17, 0.385, 0.17], [-0.135, -0.16, -0.135, 0.17], [0.385, -0.16, 0.385, 0.17]]) s.beam([x0, y0, 0.11], [x1, y1, 0.11], 0.028);
  },
  "atari-breakout": (s) => {
    ["#ff5470", "#ff9b3d", "#ffd84d", "#4fdc84", "#4db8ff"].forEach((hex, j) => {
      for (let i = 0; i < 6; i += 1) if (!(j > 2 && (i + j) % 4 === 1) && !(j === 4 && i > 3)) s.dye(hex).box(0.215, 0.1, 0.14, (i - 2.5) * 0.235, 0.52 - j * 0.125, 0);
    });
    ball(s.dye(WHITE, TAG.FRAME), 0.3, -0.26, 0, 0.065);
    s.dye("#dfe6ff", TAG.FRAME).box(0.44, 0.075, 0.12, 0.12, -0.62, 0);
  },
};

/** The bird on the first app anyone makes, as two strokes of its wings. */
EMBLEMS.swift = (s) => {
  s.dye("#2b3352").box(0.98, 1.5, 0.15, 0, -0.75, 0);
  s.dye("#0d1226").box(0.9, 1.42, 0.02, 0, -0.71, 0.075);
  s.dye("#2b3352").box(0.28, 0.06, 0.02, 0, 0.6, 0.09);
  // Three rows of apps, and the one that matters over two of them.
  const apps = ["#4db8ff", "#5ce68a", "#ffc531", "#ff5a7a", "#a78bff", "#46e0e6"];
  apps.forEach((hex, i) => s.dye(hex).box(0.22, 0.22, 0.06, (i % 3 - 1) * 0.28, -0.35 - Math.floor(i / 3) * 0.28, 0.1));
  s.dye("#ff7a3d", TAG.FRAME).box(0.66, 0.62, 0.1, 0, -0.06, 0.12);
  cut(s, WHITE, "M3 17.5c5.4 3.6 11.2 3.4 14.2 1.4 2-.9 3.4.2 4 1.2.4-2-.3-3.7-1.3-4.9 1.2-4.5-1.3-9-5.9-12.2 2 3.100 2.500 6 1.600 8.600C12 9.200 8.500 6.200 6.400 3.900c1.300 2.200 3.600 5 5.400 6.900C9 9 6 6.500 4 4.500c2.300 3.700 6 7.300 9.300 9.800-3 1.700-6.900 1.600-10.300 3.200z", 0.5, 0.06, 0, -0.01, 0.2);
};
EMBLEMS.arduino = (s) => {
  s.at(0, -0.12, 0, 0.55, () => s.lean(0.62, 0, () => {
    s.dye("#12a5ab").box(1.5, 0.07, 1.06, 0, 0, 0);
    s.dye("#d6dbe8").box(0.3, 0.22, 0.32, -0.62, 0.07, -0.26);
    s.dye("#22262f").box(0.32, 0.22, 0.24, -0.6, 0.07, 0.32);
    for (const z of [-0.47, 0.47]) for (const [x, w] of [[-0.02, 0.6], [0.52, 0.42]]) s.dye("#22262f").box(w, 0.16, 0.09, x, 0.07, z);
    s.dye("#22262f").box(0.66, 0.1, 0.2, 0.22, 0.09, 0.22);
    for (let i = 0; i < 8; i += 1) for (const z of [0.1, 0.34]) s.dye("#d6dbe8").box(0.035, 0.07, 0.04, -0.06 + i * 0.08, 0.07, z);
    s.dye("#d6dbe8").box(0.14, 0.05, 0.14, -0.2, 0.07, -0.24).dye("#ff5a4f").cyl(0.045, 0.045, 0.05, -0.2, 0.12, -0.24, 12);
    // The first thing anyone makes it do.
    s.dye("#ffd23d", TAG.FRAME).cyl(0.12, 0.12, 0.16, 0.42, 0.34, -0.16, 18);
    ball(s, 0.42, 0.5, -0.16, 0.12);
    s.dye("#d6dbe8").box(0.02, 0.3, 0.02, 0.38, 0.07, -0.16).box(0.02, 0.3, 0.02, 0.46, 0.07, -0.16);
  }));
};
EMBLEMS.youtube = (s) => {
  cut(s, "#ff3d3d", "M6 5h12a4 4 0 0 1 4 4v6a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V9a4 4 0 0 1 4-4z", 1.5, 0.26, 0, -0.72, 0);
  cut(s, WHITE, "M9.700 8.600l6 3.400-6 3.400z", 1.5, 0.08, 0, -0.72, 0.16);
};

/** For a project that has nothing of its own yet: something cut, in its colour. */
export const gem = (s: Solids, colour: string) => {
  const n = 8;
  for (let i = 0; i < n; i += 1) {
    const at = (k: number, r: number, y: number): V3 => [Math.sin((k / n) * TURN) * r, y, Math.cos((k / n) * TURN) * r];
    s.dye(i % 2 ? colour : mix(colour, WHITE, 0.25)).tri(at(i, 0.56, 0.12), at(i + 1, 0.56, 0.12), [0, 0.56, 0]);
    s.dye(i % 2 ? mix(colour, NIGHT, 0.25) : colour).tri(at(i + 1, 0.56, 0.12), at(i, 0.56, 0.12), [0, -0.66, 0]);
  }
};
