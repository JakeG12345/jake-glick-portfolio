import * as THREE from "three";
import { Builder, rng, type V3 } from "../kit";
import { landField, slab, EXTENT } from "../land";
import { scatter, type MapDef } from "../geography";

const C = { cream: "#fbf1dd", white: "#fffaf0", coral: "#e76f51", mustard: "#e9b44c", sand: "#eccf9f", green: "#8fb07f", dark: "#4f7a63", teal: "#2a6f86", copper: "#6fae9b", rust: "#c9583f" };

const builder = () =>
  new Builder({ flat: true, material: () => new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }) });

/** One Opera House sail: a curved fan from two feet up to a leaning ridge. */
function sail(b: Builder, w: number, h: number, l: number, lean: number, color: string) {
  const T = 9;
  const S = 6;
  const pos: number[] = [];
  for (const side of [-1, 1]) {
    const point = (t: number, s: number): V3 => {
      const rz = -l + (l + lean) * t;
      const ry = h * Math.pow(Math.sin((t * Math.PI) / 2), 0.85);
      const bulge = Math.sin(s * Math.PI) * 0.16 * h * (0.35 + t * 0.65);
      return [side * w * (1 - s) + side * bulge * 0.75, ry * s + bulge * 0.45, rz * s];
    };
    for (let i = 0; i < T; i += 1) {
      for (let j = 0; j < S; j += 1) {
        const [a, c, d, e] = [point(i / T, j / S), point((i + 1) / T, j / S), point((i + 1) / T, (j + 1) / S), point(i / T, (j + 1) / S)];
        pos.push(...a, ...c, ...d, ...a, ...d, ...e);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  b.add(g, color);
}

function operaHouse(b: Builder) {
  b.box(9.6, 0.5, 6.6, C.sand, 0, 0, -0.4);
  b.box(8.8, 0.45, 5.6, C.cream, 0, 0.5, -0.5);
  for (const [x, s] of [[-2.1, 1], [2.1, 0.84]] as const) {
    b.at(x, 0.95, 0, x < 0 ? 0.1 : -0.1, () => {
      b.at(0, 0, 1.2, 0, () => sail(b, 1.5, 3.4, 1.6, 1.3, C.white));
      b.at(0, 0, -0.5, 0, () => sail(b, 1.75, 4.9, 2, 1.2, C.white));
      b.at(0, 0, -2.2, Math.PI, () => sail(b, 1.4, 3, 1.4, 1, C.white));
      b.plate([[-1.1, 0], [1.1, 0], [0, 2.3]], 0.05, C.coral, 0, 0, 1.25);
    }, s);
  }
  b.at(4.3, 0.95, 1.6, 0.2, () => sail(b, 0.8, 1.5, 0.8, 0.6, C.white));
}

function harbourBridge(b: Builder) {
  const span = 6.6;
  const top = (x: number) => 6.2 - 4.4 * (x / span) ** 2;
  const low = (x: number) => 4.9 - 4.4 * (x / span) ** 2;
  b.box(17.5, 0.28, 1.9, C.teal, 0, 1.9, 0);
  for (const z of [-0.85, 0.85]) {
    const n = 12;
    for (let i = 0; i < n; i += 1) {
      const x = -span + (i * span * 2) / n;
      const x2 = x + (span * 2) / n;
      b.beam([x, top(x), z], [x2, top(x2), z], 0.24, C.teal);
      b.beam([x, low(x), z], [x2, low(x2), z], 0.24, C.teal);
      b.beam([x, top(x), z], [x2, low(x2), z], 0.12, C.teal);
      if (i) b.beam([x, 2, z], [x, top(x), z], 0.11, C.teal);
    }
  }
  for (const x of [-7.1, 7.1]) {
    for (const z of [-1.25, 1.25]) {
      b.box(1.1, 3.9, 0.8, C.sand, x, 0, z);
      b.box(0.85, 0.5, 0.6, C.cream, x, 3.9, z);
    }
    b.box(1.6, 1.9, 2.6, C.sand, x * 1.13, 0, 0);
  }
}

function observatory(b: Builder) {
  b.cyl(4.2, 4.6, 0.45, C.green, 0, 0, 0, 28);
  b.cyl(3.6, 3.9, 0.45, "#a5c193", 0, 0.45, 0, 28);
  b.at(0, 0.9, 0, 0, () => {
    b.box(4, 2, 2.6, C.sand, 0.3, 0, 0);
    b.box(4.3, 0.2, 2.9, C.white, 0.3, 2, 0);
    b.box(1.7, 4.3, 1.7, C.sand, -2, 0, 0.1);
    b.box(2, 0.22, 2, C.white, -2, 4.3, 0.1);
    b.cyl(0.05, 0.05, 1.8, C.teal, -2, 4.5, 0.1, 5);
    b.ball(0.42, C.mustard, -2, 5.6, 0.1);
    b.cyl(1.25, 1.25, 0.8, C.sand, 1.2, 2.2, 0);
    b.dome(1.35, C.copper, 1.2, 3, 0);
    b.box(0.35, 1.2, 0.25, C.teal, 1.2, 3.05, 1.15);
    for (const x of [-0.6, 0.6, 1.8]) b.arch(0.5, 1.1, C.teal, x, 0.45, 1.32);
    b.arch(0.6, 1.2, C.coral, -2, 0, 0.97);
  });
}

function fortDenison(b: Builder) {
  b.box(9, 0.9, 3.6, C.sand, 0, 0, -0.4);
  b.box(8.4, 0.12, 3, "#dcbb86", 0, 0.9, -0.4);
  for (let i = 0; i < 9; i += 1) b.box(0.55, 0.35, 0.35, C.cream, -4 + i, 0.9, 1.2);
  b.cyl(1.7, 2.1, 3.6, C.sand, -2, 0.9, -0.5, 20);
  b.cyl(1.95, 1.8, 0.35, C.cream, -2, 4.5, -0.5, 20);
  b.cyl(1.55, 1.55, 0.2, C.rust, -2, 4.85, -0.5, 20);
  b.box(3.4, 1.3, 1.7, C.cream, 2, 1, -0.8);
  b.gable(3.7, 0.8, 2.1, C.coral, 2, 2.3, -0.8);
  b.cyl(0.05, 0.05, 2.6, C.teal, -2, 5, -0.5, 5);
  b.plate([[0, 0], [1.3, 0.35], [0, 0.7]], 0.04, C.coral, -2, 6.8, -0.5);
}

export const paper: MapDef = {
  id: "paper",
  name: "Paper",
  about: "Cut paper. Opera House, Harbour Bridge, Observatory, Fort Denison.",
  shadows: true,
  light: [1.2, 2.7],
  theme: { sky: "#f0dfc4", bg: "#fffaf0", fg: "#2b3a3f", accent: "#e76f51", accentInk: "#ffffff", radius: "14px", border: "0", font: "Georgia, 'Iowan Old Style', serif" },
  districts: { about: { x: 12, z: 11.5 }, flagship: { x: -16, z: 2.5, front: 2.6 }, education: { x: -2, z: -17 }, old: { x: 16, z: -8.5, front: 2.4 } },
  builder,
  path: { color: "#e76f51", width: 0.22, dash: true },
  stand: (b, color) => {
    b.box(3.6, 2.4, 0.1, C.white, 0, 0.9, -0.08);
    b.beam([-1.1, 1.6, -0.15], [-1.4, 0, -1], 0.12, C.sand);
    b.beam([1.1, 1.6, -0.15], [1.4, 0, -1], 0.12, C.sand);
    b.box(3.6, 0.9, 0.1, color, 0, 0, -0.08);
  },
  vehicle: (b) => {
    // Paper plane
    const wing = (side: number) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 1.5, side * 1.15, 0.25, -1.1, side * 0.12, 0.05, -1.1, 0, 0, 1.5, side * 0.12, 0.05, -1.1, 0, -0.5, -1], 3));
      b.add(g, side > 0 ? "#ffffff" : "#f3e3c8");
    };
    wing(1);
    wing(-1);
  },
  vehicleHeight: 1.3,
  build: (layout) => {
    const random = rng(11);
    const field = landField(
      [[9.4, 9, 16, 15, 7.8], [16, 17, 2, 22, 6], [-12, 1.8, -13, 1.9, 8], [-17, -8, -20, -12, 6], [-17, 13, -20, 16, 6], [-13, -18, 12, -21, 6.5], [-1.4, -12, -2, -17, 8], [11.8, -6.3, 15, -8, 6.6]],
      0.6,
      [[-40, 8, -17.4, 2.7, 3.2], [24, -2, 30, 4, 2]],
    );

    const group = new THREE.Group();
    const lam = (color: string) => new THREE.MeshLambertMaterial({ color });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(EXTENT + 1, EXTENT + 1, 0.8, 72), lam("#1f5a70"));
    base.position.y = -2.2;
    base.receiveShadow = true;
    group.add(base);
    // The sea is stacked card, darker with depth, each sheet dropping a shadow.
    ([[-6.4, -1.35, "#2c7389"], [-4.1, -1.0, "#458fa1"], [-2.2, -0.65, "#74b3bb"], [-0.8, -0.3, "#a9d2cf"]] as const).forEach(([level, top, color]) =>
      group.add(slab(field, level, top, 0.3, lam(color), 0.9)),
    );
    group.add(slab(field, 0, 0, 0.35, lam("#f7e8ca")));
    const hills = (x: number, z: number) => Math.min(field(x, z) - 2.4, layout.free(x, z, 0.6) ? 3 : -1);
    group.add(slab(hills, 0, 0.4, 0.4, lam("#bcd0a4"), 0.8));
    group.add(slab((x, z) => hills(x, z) - 0.01 + Math.min(0, field(x, z) - 4.4), 0, 0.8, 0.45, lam("#a3bf8e"), 0.8));

    const b = builder();
    const heroes: Record<string, (b: Builder) => void> = { about: operaHouse, flagship: harbourBridge, education: observatory, old: fortDenison };
    for (const d of layout.districts) b.at(d.center.x, 0, d.center.z, d.angle, () => heroes[d.id]?.(b));
    scatter(layout, field, random, 34, 2.3, (x, z, r) => {
      const y = field(x, z) > 4.4 ? 0.8 : field(x, z) > 2.4 ? 0.4 : 0;
      if (r < 0.62) {
        const h = 1.7 + r * 1.6;
        b.box(0.16, 0.6, 0.16, C.rust, x, y, z);
        for (const turn of [0, Math.PI / 2]) b.at(x, y + 0.4, z, turn + r * 6, () => b.plate([[-0.8, 0], [0.8, 0], [0, h]], 0.05, r < 0.3 ? C.dark : C.green));
      } else {
        const h = 0.9 + (r - 0.6) * 2;
        b.at(x, y, z, r * 9, () => {
          b.box(1.5, h, 1.2, r > 0.8 ? C.white : C.cream);
          b.gable(1.7, 0.7, 1.4, r > 0.85 ? C.mustard : C.coral, 0, h, 0);
        });
      }
    });
    group.add(b.finish());

    // Paper boats and hanging clouds
    const boats = builder();
    boats.plate([[-0.9, 0], [0.9, 0], [1.35, 0.6], [-1.35, 0.6]], 0.5, C.white, 0, 0, -0.25);
    boats.plate([[-0.75, 0.6], [0.75, 0.6], [0, 1.9]], 0.08, C.coral, 0, 0, -0.04);
    const boat = boats.finish();
    const fleet = [[-9, 15, 0.4], [27, 2, 1.8], [-29, -4, 2.6], [22, -21, 5]].map(([x, z, turn]) => {
      const one = boat.clone();
      one.position.set(x, -0.6, z);
      one.rotation.y = turn;
      group.add(one);
      return one;
    });
    const sky = builder();
    for (const [x, y, z, s] of [[-21, 11, -20, 1.5], [6, 13, -26, 1.9], [26, 10, 12, 1.2]] as const) {
      sky.at(x, y, z, 0.35, () => {
        for (const [cx, cy, r] of [[-1.1, 0, 0.8], [0, 0.35, 1.1], [1.2, 0, 0.75]] as const) sky.add(new THREE.CylinderGeometry(r, r, 0.12, 24).rotateX(Math.PI / 2).translate(cx, cy, cx * 0.02), C.white);
        sky.beam([0, 1.4, 0], [0, 9, 0], 0.025, C.sand);
      }, s);
    }
    const clouds = sky.finish(false);
    group.add(clouds);
    return {
      group,
      field,
      update: (t) => {
        fleet.forEach((one, i) => {
          one.position.y = -0.6 + Math.sin(t * 1.1 + i * 2) * 0.08;
          one.rotation.z = Math.sin(t * 0.9 + i) * 0.06;
        });
        clouds.position.x = Math.sin(t * 0.12) * 1.2;
      },
    };
  },
};
