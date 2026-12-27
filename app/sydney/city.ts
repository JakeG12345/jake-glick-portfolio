import * as THREE from "three";
import { place, type Point } from "./geo";
import { BRIDGE, PLAIN, harbourBridge, operaHouse } from "./icons";
import {
  anzacBridge, bondi, cathedral, crownTower, cruiseShip, ferry, fortDenison, graves, icebergs, lighthouse, lunaPark, qvb,
  school, SKYLINE, slabTower, stadium, station, sydneyTower, townHall, warship, wharf, yacht,
} from "./landmarks";
import { rng, Solids, TAG, type V3 } from "./solids";
import { buildTerrain, type Terrain } from "./terrain";

/** Turn local +z towards a compass bearing in degrees. */
export const facing = (bearing: number) => Math.PI - (bearing * Math.PI) / 180;

export type Boat = { mesh: THREE.Object3D; path: THREE.CatmullRomCurve3; speed: number; at: number };
export type City = Terrain & { group: THREE.Group; boats: Boat[]; /** Everything that stands still. */ land: THREE.Mesh };
/** What else there will be in the city: ground to keep clear for it, and a hole in the sea. */
export type Plan = { clear: { x: number; z: number; r: number }[]; hole?: Hole };
export type Hole = { x: number; z: number; /** How wide, and how far down it goes. */ r: number; deep: number };

/** How far below the sea its surface is, a share `k` of the way out from the middle of a hole to its rim. */
export const dip = (hole: Hole, k: number) => -hole.deep * (1 - Math.min(1, k)) ** 3;

/** Open water that reaches the horizon, and maybe goes down a hole on the way. */
function sea(s: Solids, hole?: Hole) {
  const far = 620;
  s.as(TAG.WATER, 0);
  if (!hole) { s.quad([-far, 0, far], [far, 0, far], [far, 0, -far], [-far, 0, -far]); return; }
  const { x, z, r } = hole;
  // Eight pieces round a square, then from the square in to the rim.
  const [xs, zs] = [x, z].map((v) => [-far, v - r * 1.3, v + r * 1.3, far]);
  for (let i = 0; i < 3; i += 1) for (let j = 0; j < 3; j += 1) {
    if (i === 1 && j === 1) continue;
    s.quad([xs[i], 0, zs[j + 1]], [xs[i + 1], 0, zs[j + 1]], [xs[i + 1], 0, zs[j]], [xs[i], 0, zs[j]]);
  }
  const n = 64;
  const rim = (i: number): V3 => { const a = (i / n) * Math.PI * 2; return [x + Math.cos(a) * r, 0, z + Math.sin(a) * r]; };
  for (let q = 0; q < 4; q += 1) {
    const corner = (k: number): V3 => [[xs[2], zs[2]], [xs[1], zs[2]], [xs[1], zs[1]], [xs[2], zs[1]]].map(([a, b]): V3 => [a, 0, b])[k % 4];
    for (let i = 0; i < n / 4; i += 1) s.tri(corner(q), rim((q * n) / 4 + i), rim((q * n) / 4 + i + 1));
    s.tri(corner(q), rim(((q + 1) * n) / 4), corner(q + 1));
  }
  s.patch(n, 18, (u, v) => {
    const [a, k] = [u * Math.PI * 2, (1 - v) ** 1.25];
    return [x + Math.cos(a) * r * k, dip(hole, k), z + Math.sin(a) * r * k];
  }, true);
}

/** North of the harbour the road comes down off the Bridge and runs on along the ridge, as the real one does. */
function highway(s: Solids, height: (x: number, z: number) => number, start: Point[]) {
  const line = [...start, { x: 3.3, z: -21.6 }, { x: 3.7, z: -27 }, { x: 3, z: -32.4 }, { x: 0.3, z: -37.4 }, ...([[0.209, 0.827], [0.2035, 0.8205], [0.196, 0.814], [0.187, 0.807]] as const).map(([lng, lat]) => place(lng, lat))];
  const path = new THREE.CatmullRomCurve3(line.map((p) => new THREE.Vector3(p.x, 0, p.z)), false, "centripetal");
  const steps = Math.round(path.getLength() / 0.6);
  const all = path.getSpacedPoints(steps);
  // Skip the short piece that only sets the direction.
  const points = all.filter((p) => p.z < start[1].z);
  points.unshift(new THREE.Vector3(start[1].x, 0, start[1].z));
  // Even out the steps in the land: the highest ground nearby, then the average of that.
  const around = (list: number[], i: number) => list.slice(Math.max(0, i - 5), i + 6);
  const high = points.map((p) => height(p.x, p.z)).map((_, i, list) => Math.max(...around(list, i)));
  let far = 0;
  const edge = points.map((p, i) => {
    if (i) far += p.distanceTo(points[i - 1]);
    const near = around(high, i);
    const y = Math.max(near.reduce((a, b) => a + b, 0) / near.length + 0.03, BRIDGE.deck - far * 0.2);
    const [from, to] = [points[Math.max(0, i - 1)], points[Math.min(points.length - 1, i + 1)]];
    const side = new THREE.Vector3(from.z - to.z, 0, to.x - from.x).normalize().multiplyScalar(Math.max(0.42, (BRIDGE.width + 0.34) / 2 - far * 0.02));
    return { l: [p.x - side.x, y, p.z - side.z] as V3, r: [p.x + side.x, y, p.z + side.z] as V3 };
  });
  const foot = (v: V3): V3 => [v[0], 0, v[2]];
  edge.forEach(({ l, r }, i) => {
    if (!i) { s.as(TAG.STONE, PLAIN).quad(foot(l), foot(r), r, l); return; }
    const last = edge[i - 1];
    s.as(TAG.DECK, 20).quad(last.l, last.r, r, l);
    s.as(TAG.STONE, PLAIN).quad(foot(last.l), foot(l), l, last.l);
    s.quad(foot(last.r), foot(r), r, last.r);
  });
  return points;
}

/** Everything stands where it really stands. Heights are metres / 40. */
export function buildCity(plan?: Plan): City {
  const s = new Solids();
  const terrain = buildTerrain(s, plan?.clear);
  const { shore, height, zone } = terrain;
  const random = rng(20261225);
  const taken: { x: number; z: number; r: number }[] = [];
  const free = (x: number, z: number, r: number) => taken.every((t) => (t.x - x) ** 2 + (t.z - z) ** 2 > (t.r + r) ** 2);
  const hold = (x: number, z: number, r: number) => { taken.push({ x, z, r }); };
  plan?.clear.forEach((c) => hold(c.x, c.z, c.r));
  /** Put something down at real coordinates, on the ground (or the water). */
  const on = (lng: number, lat: number, bearing: number, r: number, fn: () => void, k = 1, y?: number) => {
    const p = place(lng, lat);
    if (plan?.clear.some((c) => Math.hypot(c.x - p.x, c.z - p.z) < c.r + r * 0.4)) return;
    s.at(p.x, y ?? height(p.x, p.z), p.z, facing(bearing), fn, k);
    if (r) hold(p.x, p.z, r);
  };

  sea(s, plan?.hole);

  // The two everyone knows.
  on(0.21545, 0.8571, 20, 3.4, () => operaHouse(s));
  const [south, north] = [place(0.2095, 0.8545), place(0.2119, 0.8502)];
  const along = Math.atan2(-(north.z - south.z), north.x - south.x);
  s.at((south.x + north.x) / 2, 0, (south.z + north.z) / 2, along, () => harbourBridge(s));
  for (let t = -1; t <= 1; t += 0.1) {
    const d = t * (BRIDGE.span / 2 + BRIDGE.approach);
    hold((south.x + north.x) / 2 + Math.cos(along) * d, (south.z + north.z) / 2 - Math.sin(along) * d, 1.15);
  }
  const onBridge = (t: number) => ({ x: (south.x + north.x) / 2 + Math.cos(along) * t, z: (south.z + north.z) / 2 - Math.sin(along) * t });
  const road = highway(s, height, [onBridge(BRIDGE.span / 2 + BRIDGE.approach - 1), onBridge(BRIDGE.span / 2 + BRIDGE.approach)]);
  /** Where the road meets the Bridge. Checked only when drawing, so the rest of the city stays where it is. */
  const onRoad = (x: number, z: number) => {
    const [dx, dz] = [x - (south.x + north.x) / 2, z - (south.z + north.z) / 2];
    const t = dz * Math.sin(along) - dx * Math.cos(along) - BRIDGE.span / 2 - BRIDGE.approach;
    if (t > -0.8 && t < BRIDGE.ramp + 0.6 && Math.abs(dx * Math.sin(along) + dz * Math.cos(along)) < 1.15) return true;
    return z < -14 && road.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < 1.1);
  };

  // City.
  on(0.209, 0.8705, 8, 1.5, () => sydneyTower(s));
  on(0.2011, 0.8611, 0, 1.6, () => crownTower(s));
  SKYLINE.forEach(([, lng, lat, draw]) => on(lng, lat, 6, 0.95, () => draw(s)));
  on(0.2067, 0.8718, 4, 1.9, () => qvb(s), 0.86);
  on(0.2061, 0.8733, 4, 1.1, () => townHall(s), 0.95);
  on(0.2134, 0.8713, 8, 1.6, () => cathedral(s), 0.95);
  on(0.2066, 0.8834, 60, 2.6, () => station(s));
  on(0.2091, 0.8599, 80, 0.8, () => { s.as(TAG.STONE, 250).box(1.5, 0.62, 0.72, 0, 0, 0, 0, TAG.SLATE).box(0.4, 0.9, 0.5, 0, 0, 0.05); });
  // Circular Quay station and the Cahill Expressway across the head of the cove.
  const [q0, q1] = [place(0.2098, 0.8616), place(0.2135, 0.8615)];
  s.as(TAG.STONE, 251).beam([q0.x, 0.72, q0.z], [q1.x, 0.72, q1.z], 0.42, 0.16);
  for (let i = 0; i <= 8; i += 1) s.box(0.14, 0.7, 0.3, q0.x + ((q1.x - q0.x) * i) / 8, 0.1, q0.z + ((q1.z - q0.z) * i) / 8);
  for (let i = 0; i <= 8; i += 1) hold(q0.x + ((q1.x - q0.x) * i) / 8, q0.z + ((q1.z - q0.z) * i) / 8, 0.4);
  // Ferry wharves.
  for (let i = 0; i < 5; i += 1) {
    const p = place(0.2106 + i * 0.00042, 0.86105);
    s.at(p.x, 0, p.z, 0, () => wharf(s, 1.0, 0.32, 60 + i * 3), 1);
  }
  on(0.2098, 0.8588, 2, 0, () => cruiseShip(s), 0.86, 0);

  // Walsh Bay finger wharves, Woolloomooloo, Garden Island.
  [0.2031, 0.2043, 0.2056, 0.2069, 0.2082].forEach((lng, i) => on(lng, 0.8538, 8, 0, () => wharf(s, 2.0, 0.62, 80 + i * 3), 1, 0));
  on(0.2217, 0.8672, 20, 0, () => wharf(s, 3.6, 0.8, 98), 1, 0);
  on(0.2292, 0.8562, 60, 0, () => warship(s, 100), 1, 0);
  on(0.2318, 0.861, 12, 0, () => warship(s, 102), 0.92, 0);
  on(0.2322, 0.8642, 12, 0, () => warship(s, 104), 0.8, 0);

  // Darling Harbour and the west.
  const [a0, a1] = [place(0.182, 0.8691), place(0.1895, 0.8685)];
  s.at((a0.x + a1.x) / 2, 0, (a0.z + a1.z) / 2, Math.atan2(-(a1.z - a0.z), a1.x - a0.x), () => anzacBridge(s, Math.hypot(a1.x - a0.x, a1.z - a0.z) + 3));
  const [p0, p1] = [place(0.198, 0.8701), place(0.2028, 0.8697)];
  s.as(TAG.DECK, 252).beam([p0.x, 0.5, p0.z], [p1.x, 0.5, p1.z], 0.34, 0.1);
  for (let i = 1; i < 8; i += 1) s.as(TAG.STEEL, 253).box(0.09, 0.5, 0.26, p0.x + ((p1.x - p0.x) * i) / 8, 0, p0.z + ((p1.z - p0.z) * i) / 8);
  on(0.1953, 0.8688, 10, 1.6, () => slabTower(s, 1.4, 1.1, 1.7, TAG.TOWER, 120, 2));
  on(0.1995, 0.8765, 0, 1.7, () => { s.as(TAG.GLASS, 122).box(2.2, 0.75, 1.3, 0, 0, 0, 0, TAG.WHITE); });

  // North side.
  on(0.21, 0.8472, 186, 2.5, () => lunaPark(s));
  const northTowers: [number, number, number, number][] = [
    [0.2066, 0.8386, 3.5, 1], [0.2078, 0.8378, 3.9, 0], [0.2089, 0.8391, 2.9, 1], [0.206, 0.8369, 2.7, 0], [0.2072, 0.84, 2.6, 1], [0.2082, 0.841, 2.0, 0], [0.2096, 0.8375, 2.2, 0], [0.2074, 0.836, 3.0, 1], [0.2056, 0.84, 1.9, 0],
  ];
  northTowers.forEach(([lng, lat, h, glass], i) => on(lng, lat, 12, 0.85, () => slabTower(s, 0.95, 0.9, h * 0.82, glass ? TAG.GLASS : TAG.TOWER, 124 + i * 2, i % 4)));
  // St Leonards, Chatswood and Bondi Junction stand up on the ridges behind.
  ([[0.193, 0.8232, 2.6], [0.1946, 0.8225, 2.0], [0.1962, 0.8238, 1.7], [0.182, 0.7965, 2.4], [0.1838, 0.7952, 2.8], [0.1853, 0.7968, 2.0], [0.1828, 0.794, 2.0],
    [0.2484, 0.8909, 2.2], [0.2494, 0.8916, 2.7], [0.2506, 0.8908, 2.4], [0.2514, 0.8918, 1.9], [0.25, 0.8925, 1.7], [0.2478, 0.8918, 1.5],
    [0.2228, 0.8735, 1.7], [0.2236, 0.8748, 1.9], [0.2222, 0.8752, 1.4], [0.238, 0.8695, 1.9], [0.2388, 0.8712, 1.3], [0.204, 0.9065, 1.8], [0.2052, 0.9078, 1.5], [0.2032, 0.908, 1.4]] as const)
    .forEach(([lng, lat, h], i) => on(lng, lat, 10 + i * 7, 0.7, () => slabTower(s, 0.72, 0.68, h * 0.85, i % 3 ? TAG.TOWER : TAG.GLASS, 146 + i * 2, i % 4)));
  // Blocks of flats along Kirribilli and the ferry points.
  for (const [lng, lat] of [[0.2145, 0.8492], [0.2163, 0.8505], [0.2178, 0.8512], [0.2152, 0.8478], [0.2033, 0.8472], [0.229, 0.8432], [0.2313, 0.846]] as const) {
    const p = place(lng, lat);
    if (!plan || free(p.x, p.z, 0.4)) on(lng, lat, 30, 0.6, () => slabTower(s, 0.62, 0.5, 0.95 + random() * 0.5, TAG.WALL, 190 + random() * 30));
  }

  // Harbour islands.
  on(0.2256, 0.8547, 100, 0, () => fortDenison(s), 0.95, 0.04);

  // Eastern suburbs, Moore Park and the coast.
  on(0.2253, 0.889, 10, 2.1, () => stadium(s, 1.5, 1.8, 0.14, 160));
  on(0.2247, 0.8925, 10, 1.9, () => stadium(s, 1.5, 1.6, 0, 164));
  if (!plan) {
    const college = place(0.2522, 0.9008);
    s.at(college.x, height(college.x, college.z), college.z, facing(150), () => school(s), 1.1);
    hold(college.x, college.z, 3.4);
  }
  on(0.2776, 0.8896, 160, 1.9, () => bondi(s), 0.95);
  on(0.2744, 0.8951, 60, 1.2, () => icebergs(s), 0.95);
  on(0.2853, 0.8536, 90, 1.2, () => lighthouse(s, false), 1.05);
  on(0.2812, 0.8336, 60, 0.9, () => lighthouse(s, true), 0.8);
  // Taronga's sky safari and the big roof of the ferry wharf.
  on(0.2412, 0.8455, 200, 1, () => { s.as(TAG.TILE, 254).box(0.9, 0.34, 0.6).gable(1.0, 0.26, 0.7, 0, 0.34, 0); });

  // Headstones on the cliff at Waverley, facing the sea.
  const yard: { x: number; y: number; z: number; r: number }[] = [];
  const centre = place(0.2694, 0.9074);
  for (let i = -9; i <= 9; i += 1) {
    for (let j = -11; j <= 11; j += 1) {
      const [x, z] = [centre.x + i * 0.44 + (random() - 0.5) * 0.1, centre.z + j * 0.5 + (random() - 0.5) * 0.12];
      if (shore(x, z) < 0.42 || Math.abs(i) === 3 || random() < 0.1) continue;
      if (!zone(x, z).park || (plan && !free(x, z, 0))) continue;
      yard.push({ x, y: height(x, z), z, r: random() });
    }
  }
  graves(s, yard);
  hold(centre.x, centre.z, 4.4);

  // Generic towers fill the blocks between the named ones.
  const [c0, c1] = [place(0.2086, 0.8655), place(0.2072, 0.8758)];
  for (let i = -8; i <= 8; i += 1) {
    for (let j = -13; j <= 13; j += 1) {
      const [u, v] = [i * 1.42 + (random() - 0.5) * 0.4, j * 1.42 + (random() - 0.5) * 0.4];
      const [x, z] = [-7.5 + u * 0.995 + v * -0.1, 25 + v * 0.995 + u * 0.1];
      const ground = zone(x, z);
      if (!ground.paved || shore(x, z) < 0.75 || !free(x, z, 0.5)) continue;
      const near = Math.max(Math.exp(-((x - c0.x) ** 2 + (z - c0.z) ** 2) / 52), 0.92 * Math.exp(-((x - c1.x) ** 2 + (z - c1.z) ** 2) / 44));
      const h = 0.55 + near * (1.1 + 2.5 * random() ** 1.5) + random() * 0.4;
      const [w, d] = [0.72 + random() * 0.4, 0.72 + random() * 0.4];
      const pick = random();
      if (!onRoad(x, z)) s.at(x, height(x, z), z, -0.1, () => slabTower(s, w, d, h, h < 1.2 ? (pick < 0.5 ? TAG.STONE : TAG.WALL) : pick < 0.42 ? TAG.GLASS : TAG.TOWER, Math.floor(random() * 240) + 1, h > 1.6 ? Math.floor(random() * 5) : 0));
      hold(x, z, 0.46);
    }
  }

  // The Rocks and Garden Island: low sandstone, brick and sheds.
  const low = (x0: number, z0: number, x1: number, z1: number, turn: number, step: number) => {
    for (let x = x0; x <= x1; x += step) {
      for (let z = z0; z <= z1; z += step * 0.86) {
        const [px, pz] = [x + (random() - 0.5) * 0.3, z + (random() - 0.5) * 0.3];
        if (shore(px, pz) < 0.62 || !free(px, pz, 0.5) || !zone(px, pz).paved || random() < 0.12) continue;
        const [r1, r2] = [random(), random()];
        if (!onRoad(px, pz)) s.at(px, height(px, pz), pz, turn, () => {
          const [w, d, h] = [0.72 + r1 * 0.34, 0.56 + r2 * 0.2, 0.3 + r1 * 0.34];
          s.as(r2 < 0.55 ? TAG.STONE : TAG.WALL, 30 + r1 * 200).box(w, h, d, 0, 0, 0, 0, TAG.SLATE);
          s.as(r1 < 0.6 ? TAG.TILE : TAG.SLATE, 30 + r2 * 200).gable(w + 0.06, 0.2, d + 0.06, 0, h, 0, TAG.WALL);
        });
        hold(px, pz, 0.4);
      }
    }
  };
  low(-16, 0.8, -5, 7.4, 0.15, 1.16);
  low(17, 5, 26, 21, -0.22, 1.5);

  // Red-roofed suburbs. Fewer, larger houses read better than thousands of specks.
  const pitch = 1.62;
  const field = { x: -86, z: -84, size: 176 };
  const span = Math.floor(field.size / pitch);
  for (let j = 0; j < span; j += 1) {
    for (let i = 0; i < span; i += 1) {
      const x = field.x + (i + (j % 2) * 0.5 + (random() - 0.5) * 0.55) * pitch;
      const z = field.z + (j + (random() - 0.5) * 0.55) * pitch;
      const far = Math.hypot(x, z);
      const [r1, r2, r3] = [random(), random(), random()];
      if (far > 78 || r1 < 0.1 + Math.max(0, far - 40) * 0.012) continue;
      if (shore(x, z) < 0.7 || !free(x, z, 0.42)) continue;
      const ground = zone(x, z);
      if (ground.park || ground.beach || ground.paved || onRoad(x, z)) continue;
      const y = height(x, z);
      if (Math.abs(height(x + 0.4, z) - y) + Math.abs(height(x - 0.4, z) - y) + Math.abs(height(x, z + 0.4) - y) + Math.abs(height(x, z - 0.4) - y) > 0.01) continue;
      const seed = Math.floor(r2 * 250) + 1;
      s.at(x, y, z, Math.round(r3 * 3) * 0.5 + 0.2, () => {
        if (r2 < 0.2) { s.as(TAG.WALL, seed).box(0.56, 0.42 + r3 * 0.4, 0.46, 0, 0, 0, 0, TAG.SLATE); return; }
        s.as(TAG.WALL, seed).box(0.56, 0.22, 0.42);
        s.as(TAG.TILE, seed).gable(0.66, 0.2, 0.52, 0, 0.22, 0, TAG.WALL);
      });
    }
  }

  // Trees: thick along the edges of the parks, open lawn in the middle, a few in every street.
  const tree = (x: number, z: number, k: number, pine: boolean) => {
    const y = height(x, z);
    const seed = Math.floor(random() * 250) + 1;
    if (onRoad(x, z) || plan?.clear.some((c) => (c.x - x) ** 2 + (c.z - z) ** 2 < c.r ** 2)) return;
    if (pine) {
      s.as(TAG.PINE, seed);
      s.cyl(0.02, 0.27 * k, 0.62 * k, x, y + 0.12 * k, z, 6);
      s.cyl(0.0, 0.2 * k, 0.6 * k, x, y + 0.55 * k, z, 6);
    } else s.as(TAG.TREE, seed).ball(0.34 * k, x, y + 0.3 * k, z, 0.88, 7, 4);
  };
  const tp = 0.98;
  const ts = Math.floor(field.size / tp);
  for (let j = 0; j < ts; j += 1) {
    for (let i = 0; i < ts; i += 1) {
      const x = field.x + (i + (random() - 0.5) * 0.9) * tp;
      const z = field.z + (j + (random() - 0.5) * 0.9) * tp;
      const [r1, r2] = [random(), random()];
      const far = Math.hypot(x, z);
      if (far > 74) continue;
      const d = shore(x, z);
      if (d < 0.38) continue;
      const ground = zone(x, z);
      if (ground.beach || ground.paved) continue;
      const clump = Math.sin(x * 0.55 + 1.3) * Math.cos(z * 0.62 - 0.4) + Math.sin((x + z) * 0.31);
      const chance = ground.park ? (far > 45 ? 0.42 : 0.3 + clump * 0.34) : 0.12;
      if (r1 > chance || !free(x, z, 0.3)) continue;
      tree(x, z, 0.72 + r2 * 0.62, r2 > 0.9);
    }
  }
  // Norfolk pines on the beachfronts.
  for (const [lng, lat] of [[0.276, 0.891], [0.2768, 0.8901], [0.2792, 0.8892], [0.2806, 0.8894], [0.2817, 0.8903], [0.288, 0.787], [0.2878, 0.7895], [0.2876, 0.792]] as const) {
    const p = place(lng, lat);
    tree(p.x - 0.5, p.z - 0.5, 1.25, true);
  }

  const group = new THREE.Group();
  const land = new THREE.Mesh(s.geometry());
  group.add(land);

  // Boats move, so each one is its own small mesh.
  const boats: Boat[] = [];
  const route = (points: readonly (readonly [number, number])[], make: (b: Solids) => void, speed: number, at: number, k = 1) => {
    const b = new Solids();
    b.at(0, 0, 0, 0, () => make(b), k);
    const mesh = new THREE.Mesh(b.geometry());
    group.add(mesh);
    const path = new THREE.CatmullRomCurve3(points.map(([lng, lat]) => { const p = place(lng, lat); return new THREE.Vector3(p.x, 0, p.z); }), true, "centripetal");
    boats.push({ mesh, path, speed: speed / path.getLength(), at });
  };
  const manly = [[0.2114, 0.8596], [0.2119, 0.8566], [0.214, 0.8536], [0.2185, 0.8545], [0.2245, 0.8562], [0.232, 0.8552], [0.244, 0.8562], [0.255, 0.85], [0.268, 0.838], [0.2755, 0.827], [0.268, 0.8365], [0.254, 0.8515], [0.244, 0.8575], [0.232, 0.8566], [0.2245, 0.8575], [0.2185, 0.8535], [0.214, 0.8526], [0.2123, 0.8566]] as const;
  route(manly, (b) => ferry(b, 10), 0.62, 0.115, 1.25);
  route(manly, (b) => ferry(b, 20), 0.62, 0.93, 1.25);
  const west = [[0.2118, 0.8592], [0.2121, 0.8562], [0.2115, 0.853], [0.2085, 0.8516], [0.204, 0.8518], [0.1985, 0.8528], [0.1955, 0.8562], [0.1985, 0.86], [0.1975, 0.8568], [0.1985, 0.8536], [0.204, 0.8526], [0.2085, 0.8526], [0.2108, 0.8538], [0.2114, 0.8566]] as const;
  route(west, (b) => ferry(b, 30), 0.5, 0.2, 1.05);
  route(west, (b) => ferry(b, 40), 0.5, 0.66, 1.05);
  const spots: [number, number, number, boolean][] = [
    [0.221, 0.8532, 0.05, true], [0.2235, 0.8515, 0.3, false], [0.2295, 0.8528, 0.6, true], [0.236, 0.8595, 0.2, false], [0.2392, 0.8612, 0.7, true], [0.2345, 0.8655, 0.4, false],
    [0.2458, 0.8628, 0.9, false], [0.246, 0.8575, 0.15, true], [0.2595, 0.8625, 0.5, true], [0.2612, 0.8668, 0.8, false], [0.261, 0.8455, 0.35, false], [0.2575, 0.8545, 0.65, true], [0.1962, 0.8538, 0.4, false],
    [0.201, 0.8516, 0.75, false], [0.1875, 0.8478, 0.2, true], [0.2745, 0.8422, 0.55, false], [0.2905, 0.8345, 0.1, true], [0.295, 0.852, 0.45, false], [0.2925, 0.868, 0.85, true], [0.2085, 0.8506, 0.3, false], [0.2168, 0.8541, 0.62, false],
  ];
  spots.forEach(([lng, lat, at, bright], i) => {
    const r = 0.0011 + (i % 3) * 0.0004;
    route([[lng - r, lat], [lng, lat - r * 0.6], [lng + r, lat], [lng, lat + r * 0.6]], (b) => yacht(b, (i % 4) + 1 + (bright ? 0 : 4), bright), 0.16, at, 1.0 + (i % 3) * 0.16);
  });
  sail(boats, 0);
  return { ...terrain, group, boats, land };
}

const [p, t] = [new THREE.Vector3(), new THREE.Vector3()];
export function sail(boats: Boat[], time: number) {
  for (const b of boats) {
    const u = (b.at + time * b.speed) % 1;
    b.path.getPointAt(u, p);
    b.path.getTangentAt(u, t);
    b.mesh.position.set(p.x, Math.sin(time * 1.3 + b.at * 20) * 0.015, p.z);
    b.mesh.rotation.y = Math.atan2(t.x, t.z);
    b.mesh.rotation.z = Math.sin(time * 0.9 + b.at * 31) * 0.03;
  }
}
