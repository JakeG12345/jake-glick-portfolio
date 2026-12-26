import * as THREE from "three";
import { LAND, place, type LngLat, type Point } from "./geo";
import { TAG, type Solids } from "./solids";

// A grid over the whole harbour holding the distance to the real shoreline.
// Water ripples, beaches, hills and where a house may stand all read from it.
export const GRID = { n: 480, x: -90, z: -84, size: 200 };
const CELL = GRID.size / GRID.n;
export const BASE = 0.3;
export const STEP = 0.34;

export type Terrain = {
  /** Distance to the shore: positive on land, negative on water. */
  shore: (x: number, z: number) => number;
  /** Height of the ground, 0 on the water. */
  height: (x: number, z: number) => number;
  /** Lawn, sand, paving and district ground, painted once. */
  zone: (x: number, z: number) => { park: boolean; beach: boolean; paved: boolean };
  field: THREE.DataTexture;
  zones: THREE.CanvasTexture;
};

const PARKS: LngLat[][] = [
  // Royal Botanic Garden and the Domain
  [[0.2137, 0.8602], [0.2178, 0.8586], [0.2195, 0.8645], [0.2212, 0.8582], [0.2248, 0.858], [0.2244, 0.864], [0.2217, 0.8692], [0.2186, 0.8716], [0.2151, 0.8706], [0.2145, 0.866], [0.2137, 0.863]],
  // Hyde Park
  [[0.2104, 0.8706], [0.2124, 0.8704], [0.2128, 0.8768], [0.2106, 0.8772]],
  // Centennial Park, Moore Park, Queens Park
  [[0.2292, 0.8938], [0.2368, 0.8922], [0.2424, 0.8962], [0.242, 0.903], [0.235, 0.9048], [0.2286, 0.9012]],
  [[0.2204, 0.8908], [0.2234, 0.8904], [0.2226, 0.903], [0.219, 0.903]],
  [[0.2436, 0.8982], [0.2512, 0.8976], [0.252, 0.903], [0.2448, 0.9036]],
  // Observatory Hill, Barangaroo Reserve, Balls Head, Goat Island
  [[0.2034, 0.8578], [0.2052, 0.8578], [0.2054, 0.8606], [0.2036, 0.8608]],
  [[0.1992, 0.8546], [0.2024, 0.8544], [0.2028, 0.8572], [0.2016, 0.859], [0.199, 0.8584]],
  [[0.191, 0.844], [0.1982, 0.8436], [0.1988, 0.8484], [0.191, 0.8484]],
  [[0.193, 0.85], [0.2, 0.85], [0.2, 0.8545], [0.193, 0.8545]],
  // Taronga, Bradleys Head, Middle Head, Balmoral
  [[0.238, 0.8406], [0.243, 0.8408], [0.2492, 0.842], [0.2494, 0.8542], [0.2438, 0.8542], [0.2424, 0.8474], [0.2388, 0.845]],
  [[0.2555, 0.8376], [0.264, 0.8386], [0.262, 0.8312], [0.2712, 0.8272], [0.27, 0.8222], [0.26, 0.8252], [0.2588, 0.833]],
  // Nielsen Park, South Head, North Head, Dobroyd Head
  [[0.2648, 0.8498], [0.2706, 0.8472], [0.27, 0.853], [0.2662, 0.8556]],
  [[0.2784, 0.8316], [0.283, 0.833], [0.2852, 0.842], [0.2816, 0.8424]],
  [[0.284, 0.8136], [0.2905, 0.811], [0.3, 0.804], [0.3094, 0.8076], [0.305, 0.825], [0.283, 0.825]],
  [[0.2596, 0.812], [0.276, 0.8052], [0.2756, 0.8126], [0.2614, 0.8184]],
  // Bondi golf links and Waverley Cemetery
  [[0.2852, 0.8826], [0.288, 0.883], [0.2874, 0.8926], [0.2846, 0.89]],
  [[0.2664, 0.9044], [0.2716, 0.905], [0.2726, 0.912], [0.2664, 0.9116]],
  // Malabar, La Perouse and Kurnell headlands
  [[0.2505, 0.9672], [0.262, 0.9655], [0.2545, 0.99], [0.249, 1.003], [0.2385, 1.002], [0.243, 0.985]],
  [[0.204, 1.0], [0.236, 1.0], [0.237, 1.02], [0.222, 1.037], [0.19, 1.036], [0.186, 1.018]],
];

const BEACHES: LngLat[][] = [
  [[0.273, 0.895], [0.274, 0.8915], [0.277, 0.8884], [0.2806, 0.8884], [0.2824, 0.8906], [0.28, 0.893], [0.2766, 0.896]], // Bondi
  [[0.2708, 0.899], [0.2742, 0.8992], [0.2738, 0.9014], [0.271, 0.9014]], // Tamarama
  [[0.2666, 0.902], [0.27, 0.902], [0.2698, 0.9046], [0.2668, 0.9048]], // Bronte
  [[0.2566, 0.9196], [0.2606, 0.9198], [0.2604, 0.9244], [0.2568, 0.9244]], // Coogee
  [[0.2545, 0.944], [0.2602, 0.9442], [0.2594, 0.9556], [0.255, 0.955]], // Maroubra
  [[0.145, 0.954], [0.1625, 0.954], [0.1515, 0.99], [0.1425, 0.992]], // Brighton-Le-Sands
  [[0.155, 1.0425], [0.2, 1.036], [0.2, 1.043], [0.157, 1.056], [0.151, 1.054]], // Cronulla
  [[0.288, 0.7836], [0.2935, 0.784], [0.291, 0.796], [0.2935, 0.8], [0.29, 0.8], [0.2878, 0.796]], // Manly
  [[0.2508, 0.8196], [0.254, 0.8196], [0.2532, 0.8274], [0.2506, 0.8266]], // Balmoral
  [[0.2566, 0.8706], [0.2676, 0.8704], [0.265, 0.8748], [0.258, 0.8748]], // Rose Bay
  [[0.2656, 0.8508], [0.2682, 0.8484], [0.269, 0.85], [0.2668, 0.8536]], // Nielsen Park
];

const PAVED: LngLat[][] = [
  // The city, from the Quay to Central
  [[0.2, 0.8622], [0.2028, 0.8612], [0.2052, 0.8612], [0.2056, 0.8572], [0.2032, 0.8568], [0.2024, 0.8538], [0.2108, 0.8534], [0.211, 0.861], [0.2126, 0.861], [0.2132, 0.854], [0.218, 0.854], [0.2174, 0.8598], [0.2136, 0.86],
    [0.2136, 0.863], [0.2144, 0.866], [0.215, 0.8706], [0.2126, 0.8704], [0.2104, 0.8706], [0.2106, 0.8772], [0.2126, 0.878], [0.212, 0.8842], [0.203, 0.886], [0.2016, 0.876], [0.2034, 0.874], [0.2028, 0.868]],
  [[0.1972, 0.866], [0.1996, 0.8742], [0.2014, 0.877], [0.1996, 0.878], [0.1976, 0.875], [0.1962, 0.868]],
  [[0.2056, 0.8362], [0.2092, 0.836], [0.2096, 0.842], [0.206, 0.8424]],
  [[0.226, 0.8568], [0.2314, 0.8572], [0.2304, 0.8664], [0.2252, 0.866]],
  [[0.2478, 0.8898], [0.2524, 0.8896], [0.2526, 0.8926], [0.248, 0.8928]],
  // The airport
  [[0.166, 0.934], [0.19, 0.93], [0.2, 0.975], [0.186, 0.975], [0.184, 0.958], [0.176, 0.971], [0.167, 0.968]],
];

// Real high ground: longitude, latitude, terraces up, and how far it spreads.
const HILLS: [number, number, number, number][] = [
  [0.2247, 0.8722, 1.35, 4], [0.2386, 0.8722, 1.5, 4], [0.252, 0.8705, 1.3, 3], [0.257, 0.8808, 2.6, 9], [0.2505, 0.893, 2.6, 8], [0.2625, 0.8965, 2.9, 8],
  [0.279, 0.873, 3.4, 9], [0.278, 0.86, 2.7, 7], [0.283, 0.848, 2.3, 5], [0.2812, 0.837, 1.5, 3], [0.231, 0.8842, 1.8, 7], [0.2125, 0.887, 1.35, 6],
  [0.242, 0.914, 2.4, 10], [0.262, 0.911, 1.7, 5], [0.186, 0.8885, 1.5, 9], [0.193, 0.8685, 1.3, 3], [0.184, 0.8575, 1.35, 5], [0.17, 0.8615, 1.6, 8],
  [0.2076, 0.8385, 1.8, 6], [0.202, 0.826, 2.7, 12], [0.2196, 0.834, 2.1, 7], [0.2288, 0.8335, 2.4, 7], [0.2435, 0.829, 2.8, 9], [0.2462, 0.8472, 1.4, 3.4],
  [0.2566, 0.8322, 1.9, 5], [0.2655, 0.8262, 1.5, 3.5], [0.274, 0.7925, 2.2, 8], [0.2985, 0.8135, 3.2, 8], [0.2655, 0.806, 2.2, 7], [0.2045, 0.8592, 1.35, 2.1],
  [0.1885, 0.8425, 1.3, 4], [0.1966, 0.8523, 1.3, 1.9], [0.217, 0.8492, 1.2, 2.6], [0.231, 0.8445, 1.2, 2.4], [0.2008, 0.8568, 1.2, 1.7],
];

const inside = (points: Point[], x: number, z: number) => {
  let hit = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i, i += 1) {
    const [a, b] = [points[i], points[j]];
    if (a.z > z !== b.z > z && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) hit = !hit;
  }
  return hit;
};
const world = (list: LngLat[][]) => list.map((ring) => ring.map(([a, b]) => place(a, b)));

function shoreGrid() {
  const { n, x: ox, z: oz } = GRID;
  const near = new Float32Array(n * n * 2).fill(1e6);
  const best = new Float32Array(n * n).fill(1e12);
  const land = new Uint8Array(n * n);
  const offer = (i: number, j: number, px: number, pz: number) => {
    if (i < 0 || j < 0 || i >= n || j >= n) return;
    const [dx, dz] = [ox + (i + 0.5) * CELL - px, oz + (j + 0.5) * CELL - pz];
    const d = dx * dx + dz * dz;
    const k = j * n + i;
    if (d < best[k]) {
      best[k] = d;
      near[k * 2] = px;
      near[k * 2 + 1] = pz;
    }
  };
  for (const ring of LAND) {
    const rows: number[][] = Array.from({ length: n }, () => []);
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length];
      const long = Math.hypot(b.x - a.x, b.z - a.z);
      if (long < 60) {
        const steps = Math.ceil(long / (CELL * 0.4)) || 1;
        for (let s = 0; s < steps; s += 1) {
          const [px, pz] = [a.x + ((b.x - a.x) * s) / steps, a.z + ((b.z - a.z) * s) / steps];
          const [ci, cj] = [Math.floor((px - ox) / CELL), Math.floor((pz - oz) / CELL)];
          for (let dj = -1; dj <= 1; dj += 1) for (let di = -1; di <= 1; di += 1) offer(ci + di, cj + dj, px, pz);
        }
      }
      const [lo, hi] = a.z < b.z ? [a, b] : [b, a];
      const from = Math.max(0, Math.ceil((lo.z - oz) / CELL - 0.5));
      const to = Math.min(n - 1, Math.ceil((hi.z - oz) / CELL - 0.5) - 1);
      for (let j = from; j <= to; j += 1) {
        const z = oz + (j + 0.5) * CELL;
        rows[j].push(lo.x + ((hi.x - lo.x) * (z - lo.z)) / (hi.z - lo.z));
      }
    });
    rows.forEach((cuts, j) => {
      cuts.sort((p, q) => p - q);
      for (let c = 0; c + 1 < cuts.length; c += 2) {
        const from = Math.max(0, Math.ceil((cuts[c] - ox) / CELL - 0.5));
        const to = Math.min(n - 1, Math.floor((cuts[c + 1] - ox) / CELL - 0.5));
        for (let i = from; i <= to; i += 1) land[j * n + i] = 1;
      }
    });
  }
  // Two sweeps carry the nearest shoreline point across the grid.
  const pull = (i: number, j: number, di: number, dj: number) => {
    const [a, b] = [i + di, j + dj];
    if (a < 0 || b < 0 || a >= n || b >= n) return;
    const k = (b * n + a) * 2;
    if (near[k] < 1e5) offer(i, j, near[k], near[k + 1]);
  };
  for (let j = 0; j < n; j += 1) {
    for (let i = 0; i < n; i += 1) { pull(i, j, -1, 0); pull(i, j, 0, -1); pull(i, j, -1, -1); pull(i, j, 1, -1); }
    for (let i = n - 1; i >= 0; i -= 1) pull(i, j, 1, 0);
  }
  for (let j = n - 1; j >= 0; j -= 1) {
    for (let i = n - 1; i >= 0; i -= 1) { pull(i, j, 1, 0); pull(i, j, 0, 1); pull(i, j, 1, 1); pull(i, j, -1, 1); }
    for (let i = 0; i < n; i += 1) pull(i, j, -1, 0);
  }
  return best.map((d, k) => Math.sqrt(d) * (land[k] ? 1 : -1));
}

/** Closed loops around everything above `level`, ready to triangulate. */
function contours(value: (x: number, z: number) => number, level: number, step: number) {
  const reach = GRID.size + 24;
  const n = Math.ceil(reach / step);
  const [ox, oz] = [GRID.x - 12, GRID.z - 12];
  const row = n + 1;
  const v = new Float32Array(row * row);
  for (let j = 0; j <= n; j += 1) {
    for (let i = 0; i <= n; i += 1) v[j * row + i] = i === 0 || j === 0 || i === n || j === n ? -1 : value(ox + i * step, oz + j * step) - level;
  }
  const next = new Map<number, { to: number; x: number; z: number }>();
  const cut = (a: number, b: number) => {
    const t = v[a] / (v[a] - v[b]);
    const [ax, az, bx, bz] = [a % row, Math.floor(a / row), b % row, Math.floor(b / row)];
    return { key: Math.min(a, b) * row * row + Math.max(a, b), x: ox + (ax + (bx - ax) * t) * step, z: oz + (az + (bz - az) * t) * step };
  };
  const triangle = (a: number, b: number, c: number) => {
    const count = Number(v[a] > 0) + Number(v[b] > 0) + Number(v[c] > 0);
    if (count === 0 || count === 3) return;
    const flip = count === 2;
    let [p, q, r] = [a, b, c];
    while (v[p] > 0 === flip) [p, q, r] = [q, r, p];
    const [e1, e2] = [cut(p, q), cut(r, p)];
    const [from, to] = flip ? [e2, e1] : [e1, e2];
    next.set(from.key, { to: to.key, x: from.x, z: from.z });
  };
  for (let j = 0; j < n; j += 1) {
    for (let i = 0; i < n; i += 1) {
      const a = j * row + i;
      triangle(a, a + 1, a + row + 1);
      triangle(a, a + row + 1, a + row);
    }
  }
  const loops: THREE.Vector2[][] = [];
  while (next.size) {
    let key = next.keys().next().value as number;
    const loop: THREE.Vector2[] = [];
    while (next.has(key)) {
      const node = next.get(key)!;
      next.delete(key);
      const last = loop[loop.length - 1];
      if (!last || Math.hypot(last.x - node.x, last.y + node.z) > step * 0.35) loop.push(new THREE.Vector2(node.x, -node.z));
      key = node.to;
    }
    if (loop.length > 5) loops.push(loop);
  }
  return loops;
}

/** Outer loops with the holes that sit inside them. */
function nest(loops: THREE.Vector2[][]) {
  const info = loops.map((pts) => ({ pts, area: Math.abs(THREE.ShapeUtils.area(pts)), holes: [] as THREE.Vector2[][] })).filter((l) => l.area > 1.2);
  info.sort((a, b) => a.area - b.area);
  const contains = (poly: THREE.Vector2[], p: THREE.Vector2) => {
    let hit = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i, i += 1) {
      const [a, b] = [poly[i], poly[j]];
      if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) hit = !hit;
    }
    return hit;
  };
  const depth = info.map((l, i) => info.filter((o, k) => k > i && contains(o.pts, l.pts[0])).length);
  info.forEach((l, i) => {
    if (depth[i] % 2) info.find((o, k) => k > i && depth[k] === depth[i] - 1 && contains(o.pts, l.pts[0]))?.holes.push(l.pts);
  });
  return info.filter((_, i) => depth[i] % 2 === 0);
}

/** A flat-topped slab from an outline and its holes. */
function slab(s: Solids, pts: THREE.Vector2[], holes: THREE.Vector2[][], y0: number, y1: number) {
  const outer = THREE.ShapeUtils.area(pts) < 0 ? [...pts].reverse() : pts;
  const inner = holes.map((h) => (THREE.ShapeUtils.area(h) > 0 ? [...h].reverse() : h));
  const all = [outer, ...inner];
  const flat = all.flat();
  s.as(TAG.LAND, 1);
  s.sheet(flat.map((p) => [p.x, y1, -p.y] as const), THREE.ShapeUtils.triangulateShape(outer, inner));
  s.as(TAG.ROCK, 1);
  for (const ring of all) s.wall(ring.map((p) => [p.x, -p.y] as const), y0, y1);
}

/** `level` lists round pieces of ground to keep flat, for anything too wide to stand across a step in the land. */
export function buildTerrain(s: Solids, level: { x: number; z: number; r: number }[] = []): Terrain {
  const grid = shoreGrid();
  const { n, x: ox, z: oz } = GRID;
  const shore = (x: number, z: number) => {
    const u = Math.max(0, Math.min(n - 1.001, (x - ox) / CELL - 0.5));
    const v = Math.max(0, Math.min(n - 1.001, (z - oz) / CELL - 0.5));
    const [i, j] = [Math.floor(u), Math.floor(v)];
    const [a, b] = [u - i, v - j];
    const k = j * n + i;
    return (grid[k] * (1 - a) + grid[k + 1] * a) * (1 - b) + (grid[k + n] * (1 - a) + grid[k + n + 1] * a) * b;
  };
  const hills = HILLS.map(([lng, lat, h, r]) => ({ ...place(lng, lat), h, r: r * r }));
  const flat: { x: number; z: number; r: number; h: number }[] = [];
  const rise = (x: number, z: number) => {
    const d = shore(x, z);
    if (d <= 0.2) return 0;
    for (const f of flat) if ((f.x - x) ** 2 + (f.z - z) ** 2 < f.r ** 2) return f.h;
    let h = 0;
    for (const hill of hills) {
      // Pushed about a little so no hill is a perfect circle.
      const q = (((x - hill.x) ** 2 + (z - hill.z) ** 2) / hill.r) * (1 + 0.3 * Math.sin(x * 0.33 + z * 0.19 + hill.x) + 0.24 * Math.sin(z * 0.41 - x * 0.23 + hill.z));
      if (q < 6) h = Math.max(h, hill.h * Math.exp(-q * 0.75));
    }
    // The ocean side drops away as a cliff; the harbour side slopes.
    const cliff = x > 52 && z > -40 && z < 34 && shore(x + 3, z) < 0 ? 0.55 : 2.6;
    return h * Math.min(1, (d - 0.2) / cliff);
  };
  // Level with its south-east edge, the side it is seen from, so nothing stands in front of it.
  flat.push(...level.map((l) => ({ ...l, h: Math.min(rise(l.x, l.z), rise(l.x + l.r * 0.5, l.z + l.r * 0.6)) })));
  const height = (x: number, z: number) => {
    if (shore(x, z) <= 0) return 0;
    const h = rise(x, z);
    return BASE + STEP * ((h > 0.75 ? 1 : 0) + (h > 1.5 ? 1 : 0) + (h > 2.25 ? 1 : 0));
  };
  for (const ring of LAND) slab(s, ring.map((p) => new THREE.Vector2(p.x, -p.z)), [], -0.4, BASE);
  [0.75, 1.5, 2.25].forEach((level, i) => {
    for (const { pts, holes } of nest(contours(rise, level, 0.72))) slab(s, pts, holes, BASE + STEP * i, BASE + STEP * (i + 1));
  });

  const [parks, beaches, paved] = [world(PARKS), world(BEACHES), world(PAVED)];
  // Beaches run down into the water instead of ending in a wall.
  const inBeach = (q: Point) => beaches.some((ring) => inside(ring, q.x, q.z));
  for (const ring of LAND) {
    let run: Point[] = [];
    const lay = () => {
      if (run.length > 3) {
        // Even steps along the sand, so the slope and the waves are smooth.
        const long = [0];
        for (let i = 1; i < run.length; i += 1) long.push(long[i - 1] + Math.hypot(run[i].x - run[i - 1].x, run[i].z - run[i - 1].z));
        const n = Math.max(12, Math.round(long[long.length - 1] / 0.22));
        const line = Array.from({ length: n + 1 }, (_, k) => {
          const d = (k / n) * long[long.length - 1];
          const i = Math.max(1, long.findIndex((l) => l >= d - 1e-6));
          const f = (d - long[i - 1]) / Math.max(1e-6, long[i] - long[i - 1]);
          return { x: run[i - 1].x + (run[i].x - run[i - 1].x) * f, z: run[i - 1].z + (run[i].z - run[i - 1].z) * f };
        });
        const out = line.map((q, i) => {
          const [a, b] = [line[Math.max(0, i - 3)], line[Math.min(n, i + 3)]];
          const l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
          const [nx, nz] = [-(b.z - a.z) / l, (b.x - a.x) / l];
          const side = shore(q.x + nx, q.z + nz) < shore(q.x - nx, q.z - nz) ? 1 : -1;
          return { x: nx * side, z: nz * side };
        });
        const ribbon = (a: number, b: number, edge: (k: number) => [near: number, far: number], y0: number, y1: number, tag: number, seed: number) => {
          s.as(tag, seed);
          const at = (k: number, d: number, y: number) => [line[k].x + out[k].x * d, y, line[k].z + out[k].z * d] as const;
          const steps = Array.from({ length: b - a + 1 }, (_, i) => a + i);
          s.sheet(steps.flatMap((k) => { const [f, g] = edge(k); return [at(k, f, y0), at(k, g, y1)]; }), steps.slice(1).flatMap((_, i) => [[i * 2, i * 2 + 1, i * 2 + 2], [i * 2 + 1, i * 2 + 3, i * 2 + 2]]));
        };
        const end = (k: number) => Math.min(1, Math.min(k, n - k) / 6);
        ribbon(0, n, () => [-0.3, 0.03], BASE + 0.012, BASE + 0.012, TAG.SAND, 1);
        ribbon(0, n, (k) => [0.03, 0.03 + 0.8 * end(k)], BASE + 0.012, 0.12, TAG.SAND, 1);
        ribbon(0, n, (k) => [0.03 + 0.8 * end(k), 0.03 + 1.8 * end(k)], 0.12, -0.03, TAG.SAND, 1);
        // Waves: rows of foam that thin out at both ends, and stop short of the rocks.
        const foam = (from: number, to: number, d: number, wide: number, seed: number) => {
          let [a, b] = [Math.round(from * n), Math.round(to * n)];
          const [px, pz] = [(k: number) => line[k].x + out[k].x * d, (k: number) => line[k].z + out[k].z * d];
          // In open water, and not where a tight bay would fold the line back on itself.
          const clear = (k: number) => {
            const [i, j] = [Math.max(0, k - 1), Math.min(n, k + 1)];
            const [ux, uz] = [line[j].x - line[i].x, line[j].z - line[i].z];
            return shore(px(k), pz(k)) < -d * 0.62 && (px(j) - px(i)) * ux + (pz(j) - pz(i)) * uz > 0.3 * (ux * ux + uz * uz);
          };
          while (a < b && !clear(a)) a += 1;
          while (b > a && !clear(b)) b -= 1;
          if (b - a < 4) return;
          const bend = (k: number) => d + 0.13 * Math.sin(k * 0.55 + seed * 2.1) + 0.07 * Math.sin(k * 1.3 + seed);
          ribbon(a, b, (k) => { const w = wide * Math.max(0, Math.sin((Math.PI * (k - a)) / (b - a))) ** 0.6; return [bend(k) - w * 0.35, bend(k) + w]; }, 0.024, 0.05, TAG.CLOTH, seed);
        };
        foam(0.03, 0.97, 1.62, 0.17, 2);
        foam(0.08, 0.52, 2.35, 0.13, 3);
        foam(0.55, 0.95, 2.6, 0.14, 4);
        foam(0.22, 0.8, 3.5, 0.12, 5);
        foam(0.1, 0.42, 4.7, 0.1, 6);
      }
      run = [];
    };
    for (const q of ring) { if (inBeach(q)) run.push(q); else lay(); }
    lay();
  }

  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1024;
  const c = canvas.getContext("2d")!;
  c.fillStyle = "#000";
  c.fillRect(0, 0, 1024, 1024);
  c.globalCompositeOperation = "lighter";
  const paint = (rings: Point[][], color: string) => {
    c.fillStyle = color;
    for (const ring of rings) {
      c.beginPath();
      ring.forEach((p) => c.lineTo(((p.x - ox) / GRID.size) * 1024, ((p.z - oz) / GRID.size) * 1024));
      c.closePath();
      c.fill();
    }
  };
  paint(parks, "#f00");
  paint(beaches, "#0f0");
  paint(paved, "#00f");
  const zones = new THREE.CanvasTexture(canvas);
  zones.flipY = false;
  zones.generateMipmaps = false;
  zones.minFilter = THREE.LinearFilter;

  const half = new Uint16Array(n * n);
  grid.forEach((d, k) => { half[k] = THREE.DataUtils.toHalfFloat(d); });
  const field = new THREE.DataTexture(half, n, n, THREE.RedFormat, THREE.HalfFloatType);
  field.minFilter = field.magFilter = THREE.LinearFilter;
  field.needsUpdate = true;

  const zone = (x: number, z: number) => ({
    park: parks.some((r) => inside(r, x, z)),
    beach: beaches.some((r) => inside(r, x, z)) && shore(x, z) < 1.3,
    paved: paved.some((r) => inside(r, x, z)),
  });
  return { shore, height, zone, field, zones };
}
