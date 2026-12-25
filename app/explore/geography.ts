import * as THREE from "three";
import type { Builder } from "./kit";
import type { Field } from "./land";

export type StopInfo = {
  id: string;
  district: string;
  color: string;
  title: string;
  year: string;
  line: string;
  page?: string;
  images: string[];
};

export type DistrictInfo = { id: string; label: string; color: string };

export type DistrictPlace = {
  /** Where the district's landmark stands. */
  x: number;
  z: number;
  /** Half-depth of the landmark, so the ball stays in front of it. */
  front?: number;
};

export type MapTheme = {
  sky: string;
  bg: string;
  fg: string;
  accent: string;
  accentInk: string;
  radius: string;
  border: string;
  font: string;
};

export type BuiltMap = {
  group: THREE.Group;
  field: Field;
  update?: (time: number, dt: number) => void;
};

/** Everything a viewing experience may rely on. Any view can run on any map. */
export type MapDef = {
  id: string;
  name: string;
  about: string;
  theme: MapTheme;
  shadows: boolean;
  /** Sun and ambient strength. */
  light?: [sun: number, ambient: number];
  districts: Record<string, DistrictPlace>;
  build: (layout: Layout) => BuiltMap;
  /** The frame around a project picture. Local space, facing +z, picture centre at PICTURE.y */
  stand: (b: Builder, color: string) => void;
  vehicle: (b: Builder) => void;
  vehicleHeight?: number;
  path: { color: string; width: number; dash?: boolean };
  builder: () => Builder;
};

export const PICTURE = { w: 3.2, h: 2, y: 2.1 };
export const SLOT_RADIUS = 5.8;
export const BALL_REACH = 9;

export type Slot = { pos: THREE.Vector3; out: THREE.Vector3; angle: number; stand: THREE.Vector3 };
export type DistrictSpot = { id: string; center: THREE.Vector3; face: THREE.Vector3; angle: number; front: number; stops: number[] };
export type Layout = {
  slots: Slot[];
  districts: DistrictSpot[];
  path: THREE.CatmullRomCurve3;
  /** Position of each stop along the path, 0 to 1. */
  stopU: number[];
  /** True where trees and houses may go without blocking a view. */
  free: (x: number, z: number, pad?: number) => boolean;
};

export function computeLayout(map: MapDef, stops: StopInfo[], order: DistrictInfo[]): Layout {
  const slots: Slot[] = [];
  const districts: DistrictSpot[] = [];
  const present = order.filter((d) => stops.some((s) => s.district === d.id));
  present.forEach((district, index) => {
    const place = map.districts[district.id] ?? { x: 0, z: 0 };
    const center = new THREE.Vector3(place.x, 0, place.z);
    const face = center.clone().multiplyScalar(-1).normalize();
    const angle = Math.atan2(face.x, face.z);
    const members = stops.map((s, i) => (s.district === district.id ? i : -1)).filter((i) => i >= 0);
    const step = Math.min(0.8, 2.1 / Math.max(1, members.length - 1));
    const build = (dir: number) =>
      members.map((_, k): Slot => {
        const a = angle + dir * (k - (members.length - 1) / 2) * step;
        const out = new THREE.Vector3(Math.sin(a), 0, Math.cos(a));
        const pos = center.clone().addScaledVector(out, SLOT_RADIUS);
        return { pos, out, angle: a, stand: pos.clone().addScaledVector(out, 2.7) };
      });
    // Walk each arc in whichever direction makes the shorter loop.
    const previous = map.districts[present[(index + present.length - 1) % present.length].id];
    const following = map.districts[present[(index + 1) % present.length].id];
    const cost = (list: Slot[]) =>
      Math.hypot(list[0].stand.x - previous.x, list[0].stand.z - previous.z) +
      Math.hypot(list[list.length - 1].stand.x - following.x, list[list.length - 1].stand.z - following.z);
    const [one, two] = [build(1), build(-1)];
    const chosen = cost(one) <= cost(two) ? one : two;
    members.forEach((stop, k) => {
      slots[stop] = chosen[k];
    });
    districts.push({ id: district.id, center, face, angle, front: place.front ?? 2.6, stops: members });
  });

  const points = slots.map((s) => s.stand);
  const path = new THREE.CatmullRomCurve3(points, true, "centripetal");
  const per = 60;
  const lengths = path.getLengths(per * points.length);
  const total = lengths[lengths.length - 1];
  const stopU = points.map((_, i) => lengths[i * per] / total);
  const samples = path.getSpacedPoints(160);

  const free = (x: number, z: number, pad = 0) => {
    if (Math.hypot(x, z) < 9) return false;
    for (const d of districts) {
      const dx = x - d.center.x;
      const dz = z - d.center.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 5.6 + pad) return false;
      if (dist < BALL_REACH + 2 + pad && dx * d.face.x + dz * d.face.z > -1.5) return false;
    }
    return !samples.some((p) => Math.hypot(p.x - x, p.z - z) < 1.9 + pad);
  };
  return { slots, districts, path, stopU, free };
}

/** Even, seeded scatter of small things over free land. */
export function scatter(
  layout: Layout,
  field: Field,
  random: () => number,
  count: number,
  gap: number,
  place: (x: number, z: number, r: number) => void,
  opts: { min?: number; max?: number; reach?: number; pad?: number } = {},
) {
  const { min = 1, max = 99, reach = 30, pad = 0 } = opts;
  const used: [number, number][] = [];
  for (let tries = 0; tries < count * 30 && used.length < count; tries += 1) {
    const x = (random() * 2 - 1) * reach;
    const z = (random() * 2 - 1) * reach;
    const d = field(x, z);
    if (d < min || d > max || Math.hypot(x, z) > reach || !layout.free(x, z, pad)) continue;
    if (used.some(([a, b]) => Math.hypot(a - x, b - z) < gap)) continue;
    used.push([x, z]);
    place(x, z, random());
  }
}
