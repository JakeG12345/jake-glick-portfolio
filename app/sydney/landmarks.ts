import { TAG, type Solids, type V3 } from "./solids";

const poly = (n: number, r: number, turn = 0) =>
  Array.from({ length: n }, (_, i) => {
    const a = -(i / n) * Math.PI * 2 + turn;
    return [Math.cos(a) * r, Math.sin(a) * r] as const;
  });

/** Gold turret on a cable-stayed stalk. */
export function sydneyTower(s: Solids) {
  s.as(TAG.TOWER, 3).box(2.3, 1.5, 1.7, 0, 0, 0);
  s.box(1.7, 0.4, 1.2, 0, 1.5, 0);
  s.as(TAG.STEEL, 4).cyl(0.1, 0.1, 4.4, 0, 1.7, 0, 10);
  for (let i = 0; i < 12; i += 1) {
    const [a, b] = [(i / 12) * Math.PI * 2, ((i + 2.6) / 12) * Math.PI * 2];
    s.beam([Math.cos(a) * 0.62, 1.88, Math.sin(a) * 0.62], [Math.cos(b) * 0.17, 5.5, Math.sin(b) * 0.17], 0.02);
  }
  s.as(TAG.GOLD, 5).cyl(0.62, 0.3, 0.5, 0, 5.55, 0, 20);
  s.as(TAG.DARK, 6).cyl(0.6, 0.6, 0.1, 0, 6.05, 0, 20);
  s.as(TAG.GOLD, 7).cyl(0.62, 0.64, 0.24, 0, 6.15, 0, 20);
  s.as(TAG.DARK, 8).cyl(0.5, 0.56, 0.09, 0, 6.39, 0, 20);
  s.as(TAG.GOLD, 9).cyl(0.3, 0.5, 0.2, 0, 6.48, 0, 20);
  s.cyl(0.22, 0.27, 0.3, 0, 6.68, 0, 14);
  s.as(TAG.WHITE, 10).cyl(0.02, 0.075, 1.25, 0, 6.98, 0, 8);
}

/** The twisting three-petal tower at Barangaroo. */
export function crownTower(s: Solids) {
  const h = 6.7;
  s.wrap = true;
  s.as(TAG.GLASS, 60).patch(36, 22, (u, v) => {
    const y = v * h;
    const a = u * Math.PI * 2;
    const body = 0.94 - 0.42 * v ** 1.7;
    const petal = 1 + 0.2 * Math.cos(3 * (a - v * 1.15));
    const r = body * petal;
    // Each petal stops at its own height.
    const slope = v > 0.93 ? ((v - 0.93) / 0.07) * 0.5 * Math.max(0, Math.cos(a - 2.4)) : 0;
    return [Math.cos(a) * r, y + slope, -Math.sin(a) * r];
  });
  s.wrap = false;
  s.as(TAG.WHITE, 61).cyl(0.36, 0.44, 0.12, 0, h - 0.06, 0, 16);
  s.as(TAG.STONE, 62).prism(poly(18, 1.45), 0, 0.62);
  s.prism(poly(18, 1.2), 0.62, 0.82);
}

export function slabTower(s: Solids, w: number, d: number, h: number, tag: number, seed: number, crown = 0) {
  s.as(tag, seed).box(w, h, d, 0, 0, 0, 0, TAG.SLATE);
  if (crown === 1) s.box(w * 0.74, h * 0.07, d * 0.74, 0, h, 0, 0, TAG.SLATE);
  if (crown === 2) {
    s.box(w * 0.8, h * 0.05, d * 0.8, 0, h, 0, 0, TAG.SLATE);
    s.box(w * 0.5, h * 0.05, d * 0.5, 0, h * 1.05, 0, 0, TAG.SLATE);
  }
  if (crown === 3) s.as(TAG.SLATE, seed + 1).box(w * 0.34, 0.16, d * 0.5, w * 0.12, h, 0);
  if (crown === 4) s.as(TAG.STEEL, seed + 1).cyl(0.012, 0.03, h * 0.18, 0, h, 0, 5);
}

/** Named towers, at their real spots, with the tops people know them by. */
export const SKYLINE: [name: string, lng: number, lat: number, draw: (s: Solids) => void][] = [
  ["Salesforce", 0.2077, 0.8626, (s) => { slabTower(s, 1.05, 1.5, 6.2, TAG.GLASS, 71); s.box(0.8, 0.34, 1.2, 0, 6.2, 0); }],
  ["Chifley", 0.2118, 0.8658, (s) => {
    s.as(TAG.TOWER, 73).box(1.45, 4.5, 1.25, 0, 0, 0);
    s.box(1.15, 0.6, 1.0, 0, 4.5, 0);
    s.box(0.8, 0.45, 0.72, 0, 5.1, 0);
    s.as(TAG.STEEL, 74).cyl(0.02, 0.05, 1.0, 0, 5.55, 0, 6);
    s.as(TAG.GLASS, 75).patch(10, 1, (u, v) => { const a = u * Math.PI; return [Math.cos(a) * 0.74, v * 4.9, 0.6 + Math.sin(a) * 0.32]; });
  }],
  ["Deutsche Bank Place", 0.2108, 0.8676, (s) => {
    slabTower(s, 1.2, 1.1, 4.9, TAG.GLASS, 77);
    s.as(TAG.STEEL, 78);
    for (const [x, z] of [[-0.55, -0.5], [0.55, -0.5], [0.55, 0.5], [-0.55, 0.5]] as const) s.beam([x, 4.9, z], [x * 0.1, 6.5, z * 0.1], 0.05);
    s.box(0.75, 0.04, 0.7, 0, 5.4, 0);
    s.cyl(0.015, 0.03, 0.8, 0, 6.4, 0, 5);
  }],
  ["Aurora Place", 0.2124, 0.8638, (s) => {
    s.as(TAG.TOWER, 80).box(1.0, 4.6, 1.0, 0, 0, 0);
    // Glass sails that run on past the roof.
    s.as(TAG.GLASS, 81);
    for (const m of [1, -1]) s.patch(8, 6, (u, v) => [m * (0.54 + 0.1 * Math.sin(v * Math.PI)), v * (5.3 + 0.35 * u * m), (u - 0.5) * 1.35 * (1 + 0.08 * v)], m < 0);
    s.as(TAG.STEEL, 82).cyl(0.012, 0.03, 1.0, 0.1, 5.0, 0, 5);
  }],
  ["Governor Phillip", 0.2116, 0.8628, (s) => {
    slabTower(s, 1.15, 1.25, 5.1, TAG.TOWER, 84);
    s.as(TAG.STEEL, 85);
    for (let i = 0; i < 7; i += 1) s.box(1.2, 0.42, 0.04, 0, 5.1, -0.55 + i * 0.185);
  }],
  ["Quay Quarter", 0.2131, 0.8624, (s) => {
    [[0, 0, 1.4], [0.16, 0.12, 1.15], [-0.08, 0.2, 1.05], [0.14, -0.06, 0.95], [-0.02, 0.1, 0.8]].reduce((y, [x, z, h], i) => {
      s.as(TAG.TOWER, 87 + i).box(1.25 - i * 0.04, h, 1.15, x, y, z, i * 0.09);
      return y + h;
    }, 0);
  }],
  ["AMP", 0.2121, 0.8613, (s) => {
    // The curved 1962 tower that watches over the Quay.
    s.as(TAG.GLASS, 93).patch(12, 1, (u, v) => { const a = (u - 0.5) * 1.5; return [Math.sin(a) * 1.0, v * 2.8, -Math.cos(a) * 0.55 + 0.3]; }, true);
    s.box(1.36, 2.8, 0.5, 0, 0, 0.18);
  }],
  ["Australia Square", 0.2079, 0.8650, (s) => {
    s.as(TAG.TOWER, 95).cyl(0.72, 0.72, 4.1, 0, 0, 0, 20, TAG.SLATE);
    s.cyl(0.76, 0.76, 0.12, 0, 2.0, 0, 20);
    s.cyl(0.6, 0.6, 0.18, 0, 4.1, 0, 20);
  }],
  ["Grosvenor Place", 0.2070, 0.8636, (s) => {
    for (const m of [0, Math.PI]) s.at(0, 0, 0, m + 0.4, () => {
      s.as(TAG.GLASS, 97 + m).patch(10, 1, (u, v) => { const a = (u - 0.5) * 1.7; return [Math.sin(a) * 0.95, v * 4.2, 0.22 + Math.cos(a) * 0.32]; });
      s.lid(Array.from({ length: 11 }, (_, i) => { const a = -(i / 10 - 0.5) * 1.7; return [Math.sin(a) * 0.95, 0.22 + Math.cos(a) * 0.32] as const; }), 4.2);
    });
  }],
  ["MLC Centre", 0.2095, 0.8685, (s) => {
    s.as(TAG.WALL, 99).prism(poly(8, 0.76, 0.39), 0, 5.4, TAG.SLATE);
    s.prism(poly(8, 0.56, 0.39), 5.4, 5.6, TAG.SLATE);
  }],
  ["Citigroup", 0.2076, 0.8712, (s) => { slabTower(s, 1.15, 1.2, 5.3, TAG.GLASS, 101, 2); s.as(TAG.STEEL, 102).cyl(0.012, 0.03, 0.8, 0, 5.8, 0, 5); }],
  ["Greenland", 0.2068, 0.8748, (s) => slabTower(s, 0.95, 1.15, 5.7, TAG.GLASS, 103, 1)],
  ["World Tower", 0.2074, 0.8772, (s) => { slabTower(s, 1.2, 1.0, 5.4, TAG.TOWER, 105); s.box(0.7, 0.4, 0.7, 0, 5.4, 0); }],
  ["International 1", 0.2017, 0.8641, (s) => slabTower(s, 1.25, 1.55, 5.2, TAG.GLASS, 107, 1)],
  ["International 2", 0.2020, 0.8654, (s) => slabTower(s, 1.2, 1.5, 4.3, TAG.GLASS, 109, 1)],
  ["International 3", 0.2023, 0.8667, (s) => slabTower(s, 1.2, 1.45, 3.9, TAG.GLASS, 111, 1)],
  ["Suncorp", 0.2071, 0.8662, (s) => slabTower(s, 1.15, 1.1, 4.7, TAG.TOWER, 113, 4)],
  ["Martin Place", 0.2110, 0.8693, (s) => slabTower(s, 1.05, 1.0, 4.0, TAG.GLASS, 115, 3)],
  ["Blues Point", 0.2027, 0.8474, (s) => slabTower(s, 0.5, 0.62, 1.95, TAG.TOWER, 117, 3)],
  ["UTS", 0.2010, 0.8838, (s) => slabTower(s, 1.1, 1.0, 3.1, TAG.TOWER, 119, 1)],
];

export function qvb(s: Solids) {
  s.as(TAG.STONE, 20).box(1.05, 0.8, 3.6, 0, 0, 0, 0, TAG.SLATE);
  for (const z of [-1.7, 1.7]) for (const x of [-0.42, 0.42]) { s.as(TAG.STONE, 21).box(0.22, 0.3, 0.22, x, 0.8, z); s.as(TAG.PINE, 22).dome(0.14, x, 1.1, z, 1.3, 10, 4); }
  s.as(TAG.STONE, 23).cyl(0.46, 0.46, 0.34, 0, 0.8, 0, 16);
  s.as(TAG.PINE, 24).dome(0.47, 0, 1.14, 0, 1.15, 16, 6);
  s.cyl(0.02, 0.08, 0.3, 0, 1.66, 0, 6);
}

export function townHall(s: Solids) {
  s.as(TAG.STONE, 25).box(1.15, 0.72, 1.9, 0, 0, 0, 0, TAG.SLATE);
  s.box(0.46, 1.45, 0.46, -0.45, 0, 0);
  s.box(0.34, 0.4, 0.34, -0.45, 1.45, 0);
  s.as(TAG.DARK, 26).cyl(0.13, 0.13, 0.5, -0.45, 1.4, 0, 12);
  s.as(TAG.SLATE, 27).dome(0.2, -0.45, 1.85, 0, 1.3, 10, 4);
  s.cyl(0.01, 0.03, 0.3, -0.45, 2.1, 0, 5);
}

export function cathedral(s: Solids) {
  s.as(TAG.STONE, 28).box(0.9, 0.62, 2.9);
  s.as(TAG.SLATE, 29).gable(2.9, 0.42, 0.92, 0, 0.62, 0);
  s.at(0, 0, 0, Math.PI / 2, () => { s.as(TAG.SLATE, 29).gable(2.9, 0.44, 0.92, 0, 0.62, 0, TAG.STONE); });
  s.as(TAG.STONE, 30).box(1.7, 0.6, 0.72, 0, 0, -0.4);
  s.box(0.5, 1.5, 0.5, 0, 0, -0.4);
  for (const x of [-0.42, 0.42]) {
    s.as(TAG.STONE, 31).box(0.34, 1.25, 0.34, x, 0, 1.5);
    s.as(TAG.SLATE, 32).pyramid(0.34, 0.34, 1.05, x, 1.25, 1.5);
  }
}

export function station(s: Solids) {
  s.as(TAG.STONE, 33).box(3.3, 0.55, 1.0, 0, 0, 0, 0, TAG.SLATE);
  s.as(TAG.SLATE, 34);
  for (let i = 0; i < 4; i += 1) s.gable(3.2, 0.24, 0.55, 0, 0.42, 0.85 + i * 0.55, TAG.WALL);
  s.as(TAG.STONE, 35).box(0.46, 1.9, 0.46, -1.0, 0, -0.3);
  s.box(0.56, 0.1, 0.56, -1.0, 1.9, -0.3);
  s.as(TAG.WHITE, 36).cyl(0.15, 0.15, 0.49, -1.0, 1.4, -0.3, 14);
  s.as(TAG.SLATE, 37).dome(0.22, -1.0, 2.0, -0.3, 1.4, 10, 4);
}

/** Long gabled sheds on piles over the water. */
export function wharf(s: Solids, length: number, width: number, seed: number) {
  s.as(TAG.PAVE, seed).box(width + 0.24, 0.12, length + 0.2, 0, 0.1, 0);
  s.as(TAG.WALL, seed + 1).box(width, 0.36, length, 0, 0.22, 0);
  s.at(0, 0, 0, Math.PI / 2, () => {
    s.as(TAG.SLATE, seed + 2);
    s.gable(length + 0.08, 0.17, width / 2, 0, 0.58, -width / 4, TAG.WALL);
    s.gable(length + 0.08, 0.17, width / 2, 0, 0.58, width / 4, TAG.WALL);
  });
}

/** One of the green and gold harbour ferries. Bow towards +z. */
export function ferry(s: Solids, seed: number) {
  const hull = [[0, 0.78], [-0.17, 0.52], [-0.21, 0.1], [-0.21, -0.3], [-0.15, -0.62], [0, -0.76], [0.15, -0.62], [0.21, -0.3], [0.21, 0.1], [0.17, 0.52]] as const;
  s.as(TAG.GREEN, seed).prism(hull, -0.05, 0.17, TAG.DECK);
  s.as(TAG.YELLOW, seed + 1).prism(hull.map(([x, z]) => [x * 0.9, z * 0.84] as const), 0.17, 0.34, TAG.WHITE);
  s.as(TAG.DARK, seed).box(0.385, 0.075, 0.92, 0, 0.22, 0);
  s.as(TAG.YELLOW, seed + 2).box(0.31, 0.15, 0.82, 0, 0.34, 0, 0, TAG.WHITE);
  s.as(TAG.DARK, seed).box(0.32, 0.06, 0.7, 0, 0.39, 0);
  s.as(TAG.GREEN, seed + 3).box(0.2, 0.12, 0.15, 0, 0.49, 0.34, 0, TAG.WHITE);
  s.box(0.2, 0.12, 0.15, 0, 0.49, -0.34, 0, TAG.WHITE);
  s.as(TAG.YELLOW, seed + 4).cyl(0.05, 0.06, 0.24, 0, 0.49, 0, 8, TAG.DARK);
}

export function cruiseShip(s: Solids) {
  const hull = [[0, 3.1], [-0.3, 2.35], [-0.42, 1.4], [-0.42, -2.5], [-0.32, -2.9], [0.32, -2.9], [0.42, -2.5], [0.42, 1.4], [0.3, 2.35]] as const;
  s.as(TAG.WHITE, 140).prism(hull, -0.05, 0.46, TAG.DECK);
  s.as(TAG.ACCENT, 1).prism(hull.map(([x, z]) => [x * 1.012, z * 1.004] as const), 0.02, 0.09);
  for (let i = 0; i < 5; i += 1) {
    s.as(TAG.WHITE, 141 + (i % 2)).box(0.8, 0.13, 4.5 - i * 0.28, 0, 0.46 + i * 0.16, -0.35 - i * 0.04);
    s.as(TAG.DARK, 143).box(0.74, 0.03, 4.4 - i * 0.28, 0, 0.59 + i * 0.16, -0.35 - i * 0.04);
  }
  s.as(TAG.WHITE, 144).box(0.88, 0.14, 0.34, 0, 1.12, 1.35);
  s.as(TAG.POOL, 145).box(0.36, 0.015, 0.8, 0, 1.26, 0.1);
  s.as(TAG.RED, 146).at(0, 1.25, -1.5, 0, () => { s.prism([[-0.17, -0.34], [0.17, -0.34], [0.15, 0.22], [-0.15, 0.22]].reverse() as [number, number][], 0, 0.44, TAG.DARK, 0.86, [0, -0.1]); });
}

/** Sailing yacht heading along +z. */
export function yacht(s: Solids, seed: number, bright: boolean) {
  const hull = [[0, 0.4], [-0.075, 0.1], [-0.07, -0.3], [0.07, -0.3], [0.075, 0.1]] as const;
  s.as(TAG.WHITE, seed).prism(hull, -0.03, 0.07);
  s.as(TAG.STEEL, seed).beam([0, 0.05, 0.04], [0, 0.98, 0.0], 0.014);
  s.as(TAG.CLOTH, seed);
  const belly = (y: number) => 0.07 * Math.sin(y * Math.PI);
  s.patch(4, 5, (u, v) => [belly(v) * Math.sin(u * Math.PI) + 0.012, 0.12 + v * 0.84, 0.02 - (1 - v) * 0.31 * u] as V3);
  if (bright) s.as(TAG.ACCENT, seed);
  s.patch(4, 5, (u, v) => [belly(v) * (bright ? 2.6 : 1.1) * Math.sin(u * Math.PI) + 0.012, 0.1 + v * 0.72, 0.04 + (1 - v) * (bright ? 0.42 : 0.31) * u] as V3);
}

/** The laughing face, its two towers, the big wheel and the Big Top. Looks along +z. */
export function lunaPark(s: Solids) {
  s.as(TAG.PAVE, 150).box(4.6, 0.12, 2.6, 0.2, 0, -0.9);
  for (const x of [-0.98, 0.98]) {
    s.as(TAG.WALL, 151).box(0.42, 1.5, 0.42, x, 0.1, 0.1);
    s.as(TAG.POOL, 152).box(0.34, 0.5, 0.34, x, 1.6, 0.1);
    s.as(TAG.RED, 153).pyramid(0.36, 0.36, 0.8, x, 2.1, 0.1);
    for (let i = 0; i < 3; i += 1) s.as(TAG.RED, 154).box(0.44, 0.07, 0.44, x, 0.42 + i * 0.4, 0.1);
  }
  const disc = (r: number, x: number, y: number, z: number, tag: number, seed: number, sx = 1, sy = 1) => {
    s.as(tag, seed);
    s.patch(20, 3, (u, v) => { const a = u * Math.PI * 2; const k = Math.cos((v * Math.PI) / 2); return [x + Math.cos(a) * r * sx * k, y + Math.sin(a) * r * sy * k, z + Math.sin((v * Math.PI) / 2) * 0.1]; });
  };
  // Rays behind the head.
  for (let i = 0; i < 9; i += 1) {
    const a = (i / 8) * Math.PI;
    const [c, n] = [Math.cos(a), Math.sin(a)];
    s.as(i % 2 ? TAG.RED : TAG.GOLD, 156).quad([c * 0.6 - n * 0.13, 1.3 + n * 0.6 + c * 0.13, 0.05], [c * 0.6 + n * 0.13, 1.3 + n * 0.6 - c * 0.13, 0.05], [c * 1.06, 1.3 + n * 1.06, 0.05], [c * 1.06, 1.3 + n * 1.06, 0.05]);
  }
  disc(0.76, 0, 1.25, 0.1, TAG.YELLOW, 157, 1, 1.05);
  for (const x of [-0.27, 0.27]) {
    disc(0.18, x, 1.46, 0.18, TAG.WHITE, 158, 1, 1.15);
    disc(0.1, x, 1.45, 0.25, TAG.POOL, 159);
    disc(0.05, x, 1.45, 0.32, TAG.DARK, 160);
    disc(0.13, x * 1.75, 1.12, 0.15, TAG.RED, 161, 1, 0.8);
  }
  disc(0.1, 0, 1.24, 0.24, TAG.YELLOW, 162);
  // Open mouth: the way in.
  s.as(TAG.RED, 163);
  s.patch(16, 1, (u, v) => { const a = Math.PI + u * Math.PI; const r = 0.52 - v * 0.09; return [Math.cos(a) * r, 0.96 + Math.sin(a) * r * 1.12, 0.26]; }, true);
  s.box(1.04, 0.09, 0.12, 0, 0.92, 0.2);
  s.as(TAG.DARK, 164).patch(16, 1, (u, v) => { const a = Math.PI + u * Math.PI; const r = 0.44 * (1 - v); return [Math.cos(a) * r, 0.94 + Math.sin(a) * r * 1.12, 0.235]; }, true);
  s.as(TAG.WHITE, 165).box(0.8, 0.1, 0.06, 0, 0.84, 0.24);
  // Ferris wheel.
  const [wx, wy, wz, wr] = [2.15, 1.55, -1.1, 1.3];
  for (const z of [-0.13, 0.13]) {
    s.as(TAG.WHITE, 166);
    for (let i = 0; i < 24; i += 1) {
      const [a, b] = [(i / 24) * Math.PI * 2, ((i + 1) / 24) * Math.PI * 2];
      s.beam([wx + Math.cos(a) * wr, wy + Math.sin(a) * wr, wz + z], [wx + Math.cos(b) * wr, wy + Math.sin(b) * wr, wz + z], 0.045);
      if (i % 2 === 0) s.beam([wx, wy, wz + z], [wx + Math.cos(a) * wr, wy + Math.sin(a) * wr, wz + z], 0.02);
    }
    for (const x of [-0.6, 0.6]) s.as(TAG.RED, 167).beam([wx + x, 0.1, wz + z * 2.4], [wx, wy, wz + z], 0.06);
  }
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2;
    s.as([TAG.RED, TAG.YELLOW, TAG.POOL][i % 3], 168 + i).box(0.17, 0.17, 0.22, wx + Math.cos(a) * wr, wy + Math.sin(a) * wr - 0.16, wz);
  }
  // Coney Island and the Big Top.
  s.as(TAG.WALL, 182).box(1.6, 0.6, 1.1, -0.3, 0.1, -1.5);
  s.as(TAG.RED, 183).gable(1.7, 0.36, 1.2, -0.3, 0.7, -1.5, TAG.WALL);
  for (const x of [-0.95, 0.35]) s.as(TAG.POOL, 184).dome(0.19, x, 0.95, -1.5, 1.5, 10, 4);
  // Coaster.
  s.as(TAG.RED, 185);
  let last: V3 | null = null;
  for (let i = 0; i <= 26; i += 1) {
    const t = i / 26;
    const p: V3 = [-1.3 - Math.sin(t * Math.PI * 2) * 0.75, 0.55 + 0.5 * Math.abs(Math.sin(t * Math.PI * 3)), -1.35 + Math.cos(t * Math.PI * 2) * 0.95];
    if (last) s.beam(last, p, 0.045);
    if (i % 3 === 0) s.beam([p[0], 0.1, p[2]], p, 0.025);
    last = p;
  }
}

export function fortDenison(s: Solids) {
  s.as(TAG.STONE, 190).prism([[-0.95, 0.3], [0.75, 0.38], [0.95, 0], [0.75, -0.36], [-0.95, -0.28]], -0.1, 0.36, TAG.PAVE);
  s.as(TAG.STONE, 191).cyl(0.34, 0.38, 0.62, 0.52, 0.3, 0, 16, TAG.PAVE);
  s.cyl(0.38, 0.36, 0.07, 0.52, 0.9, 0, 16, TAG.PAVE);
  s.as(TAG.WALL, 192).box(0.7, 0.26, 0.26, -0.35, 0.36, 0);
  s.as(TAG.TILE, 193).gable(0.76, 0.14, 0.34, -0.35, 0.62, 0, TAG.WALL);
  s.as(TAG.WHITE, 194).beam([0.52, 0.95, 0], [0.52, 1.5, 0], 0.02);
}

/** Two tall pylons and a fan of stays. Local +x runs along the deck. */
export function anzacBridge(s: Solids, length: number) {
  const deck = 0.85;
  s.as(TAG.DECK, 200).box(length, 0.09, 0.62, 0, deck, 0);
  for (const e of [-1, 1]) {
    const x = e * length * 0.19;
    s.as(TAG.TOWER, 201 + e);
    for (const z of [-1, 1]) {
      s.beam([x, 0, z * 0.36], [x, deck, z * 0.46], 0.15);
      s.beam([x, deck, z * 0.46], [x, 2.5, z * 0.06], 0.13);
    }
    s.box(0.14, 0.75, 0.2, x, 2.4, 0);
    s.as(TAG.STEEL, 203 + e);
    for (let i = 1; i <= 9; i += 1) for (const d of [-1, 1]) for (const z of [-0.28, 0.28]) s.beam([x + d * i * length * 0.0205, deck + 0.05, z], [x, 2.45 + i * 0.07, z * 0.15], 0.016);
  }
  for (let i = -3; i <= 3; i += 1) if (Math.abs(i) !== 1) s.as(TAG.TOWER, 206).box(0.16, deck, 0.4, i * length * 0.155, 0, 0);
}

/** White stone tower on the cliffs at Vaucluse, or striped at South Head. */
export function lighthouse(s: Solids, striped: boolean) {
  s.as(TAG.WALL, 210).box(1.3, 0.34, 0.5);
  s.dome(0.24, -0.62, 0.34, 0, 0.8, 10, 4).dome(0.24, 0.62, 0.34, 0, 0.8, 10, 4);
  if (striped) for (let i = 0; i < 6; i += 1) s.as(i % 2 ? TAG.WHITE : TAG.RED, 211 + i).cyl(0.17 - i * 0.008, 0.178 - i * 0.008, 0.2, 0, i * 0.2, 0, 12);
  else s.as(TAG.WHITE, 211).cyl(0.17, 0.24, 1.25, 0, 0.2, 0, 14);
  const y = striped ? 1.2 : 1.45;
  s.as(TAG.WHITE, 218).cyl(0.23, 0.23, 0.05, 0, y, 0, 14);
  s.as(TAG.YELLOW, 219).cyl(0.13, 0.13, 0.2, 0, y + 0.05, 0, 10);
  s.as(TAG.GREEN, 220).dome(0.15, 0, y + 0.25, 0, 1, 10, 4);
}

export function stadium(s: Solids, rx: number, rz: number, wave: number, seed: number) {
  const n = 36;
  s.as(TAG.TOWER, seed).patch(n, 1, (u, v) => { const a = u * Math.PI * 2; return [Math.cos(a) * rx * (0.98 + v * 0.06), v * 0.42, -Math.sin(a) * rz * (0.98 + v * 0.06)]; });
  s.as(TAG.WHITE, seed + 1).patch(n, 3, (u, v) => {
    const a = u * Math.PI * 2;
    const k = 1.06 - v * 0.38;
    return [Math.cos(a) * rx * k, 0.42 + 0.22 * Math.sin(v * 2.2) + wave * Math.cos(2 * a) * (1 - v * 0.4), -Math.sin(a) * rz * k];
  });
  s.as(TAG.PARK, seed + 2).cyl(1, 1, 0.05, 0, 0.0, 0, 28);
}

/** Classrooms round a courtyard, a hall and a playing field. */
export function school(s: Solids) {
  const block = (x: number, z: number, w: number, d: number, h: number, seed: number) => {
    s.as(TAG.STONE, seed).box(w, h, d, x, 0, z, 0, TAG.SLATE);
    s.as(TAG.DARK, seed).box(w * 0.94, 0.1, d + 0.012, x, h * 0.22, z).box(w * 0.94, 0.1, d + 0.012, x, h * 0.62, z);
    s.as(TAG.WHITE, seed).box(w + 0.1, 0.05, d + 0.1, x, h, z, 0, TAG.SLATE);
  };
  block(-1.25, -0.9, 0.62, 2.2, 0.62, 222);
  block(0.35, -1.75, 2.5, 0.6, 0.78, 224);
  block(1.75, -0.7, 0.6, 1.7, 0.55, 226);
  s.as(TAG.WALL, 228).box(1.0, 0.6, 0.8, 0.2, 0, -0.55);
  s.as(TAG.SLATE, 229).gable(1.1, 0.3, 0.94, 0.2, 0.6, -0.55, TAG.WALL);
  s.as(TAG.WHITE, 230).beam([-0.55, 0, 0.3], [-0.55, 1.35, 0.3], 0.03);
  s.as(TAG.ACCENT, 2).quad([-0.55, 1.05, 0.3], [-0.1, 1.05, 0.34], [-0.1, 1.33, 0.34], [-0.55, 1.33, 0.3]);
}

/** Rows of white headstones above the ocean. */
export function graves(s: Solids, spots: { x: number; y: number; z: number; r: number }[]) {
  for (const { x, y, z, r } of spots) {
    s.at(x, y, z, (r - 0.5) * 0.3, () => {
      s.as(TAG.GRAVE, 40 + Math.floor(r * 200));
      const h = 0.24 + ((r * 7) % 1) * 0.16;
      if (r > 0.86) { s.box(0.07, h + 0.2, 0.05); s.box(0.24, 0.07, 0.05, 0, h, 0); s.box(0.24, 0.07, 0.18, 0, 0, 0); }
      else if (r > 0.8) { s.box(0.2, 0.18, 0.2); s.pyramid(0.12, 0.12, 0.6, 0, 0.18, 0); }
      else { s.box(0.22, h, 0.06); s.at(0, h, 0, 0, () => { s.patch(6, 1, (u, v) => { const a = u * Math.PI; return [Math.cos(a) * 0.11, Math.sin(a) * 0.08, v * 0.06 - 0.03]; }); }); }
    });
  }
}

export function bondi(s: Solids) {
  // The Pavilion: a low cream arcade with terracotta roofs.
  s.as(TAG.WALL, 240).box(2.3, 0.34, 0.8);
  s.as(TAG.TILE, 241).gable(2.4, 0.2, 0.92, 0, 0.34, 0, TAG.WALL);
  s.as(TAG.WALL, 242).box(0.6, 0.55, 0.96);
  s.as(TAG.TILE, 243).gable(0.7, 0.24, 1.06, 0, 0.55, 0, TAG.WALL);
  s.as(TAG.DARK, 244);
  for (let i = -5; i <= 5; i += 1) if (Math.abs(i) > 1) s.box(0.11, 0.2, 0.83, i * 0.2, 0, 0);
}

export function icebergs(s: Solids) {
  s.as(TAG.WHITE, 246).box(1.5, 0.24, 0.72, 0, 0, 0);
  s.as(TAG.POOL, 247).box(1.34, 0.02, 0.5, 0, 0.23, 0);
  s.as(TAG.WHITE, 248).box(1.2, 0.5, 0.34, 0, 0.1, -0.66, 0, TAG.SLATE);
  s.as(TAG.DARK, 249).box(1.1, 0.12, 0.35, 0, 0.32, -0.655);
}

export function warship(s: Solids, seed: number) {
  const hull = [[0, 1.5], [-0.17, 0.9], [-0.2, -1.2], [0.2, -1.2], [0.17, 0.9]] as const;
  s.as(TAG.STEEL, seed).prism(hull, -0.05, 0.2, TAG.DECK);
  s.box(0.28, 0.18, 0.9, 0, 0.2, -0.1).box(0.22, 0.2, 0.34, 0, 0.38, 0.12).box(0.14, 0.34, 0.16, 0, 0.38, -0.32);
  s.beam([0, 0.5, 0.05], [0, 1.0, 0.0], 0.03);
}
