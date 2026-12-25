import * as THREE from "three";
import { Builder, rng } from "../kit";
import { landField, slab, water } from "../land";
import { scatter, type MapDef } from "../geography";

const N = { cyan: "#49dcff", pink: "#ff4f9e", amber: "#ffb648", dim: "#2b4f8f", violet: "#8f7bff", ink: "#0b1128" };

const builder = () =>
  new Builder({ edge: "self", edgeWidth: 1.6, glow: true, fill: N.ink, flat: true, material: () => new THREE.MeshBasicMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 1.5, side: THREE.DoubleSide }) });

/** A tower drawn as a stack of floor outlines. */
function floors(b: Builder, count: number, height: number, color: string, outline: (t: number) => [number, number][], glowEvery = 0) {
  let previous: [number, number][] | null = null;
  for (let i = 0; i <= count; i += 1) {
    const t = i / count;
    const ring = outline(t);
    const y = t * height;
    ring.forEach((p, k) => {
      const q = ring[(k + 1) % ring.length];
      b.line([p[0], y, p[1]], [q[0], y, q[1]], glowEvery && i % glowEvery === 0 ? N.amber : color);
      if (previous) {
        const [u, v] = [previous[k], previous[(k + 1) % ring.length]];
        const y0 = ((i - 1) / count) * height;
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.Float32BufferAttribute([u[0], y0, u[1], v[0], y0, v[1], q[0], y, q[1], u[0], y0, u[1], q[0], y, q[1], p[0], y, p[1]].map((n, m) => (m % 3 === 1 ? n : n * 0.985)), 3));
        b.add(g, color, { edges: false });
      }
    });
    previous = ring;
  }
}

function sydneyTower(b: Builder) {
  b.box(5.4, 1.6, 4, N.dim, 0, 0, 0);
  b.box(3.6, 0.9, 2.8, N.dim, 0, 1.6, 0);
  b.cyl(0.38, 0.38, 7, N.cyan, 0, 2.5, 0, 8);
  for (let i = 0; i < 14; i += 1) {
    const a = (i / 14) * Math.PI * 2;
    const c = a + 1.5;
    b.line([Math.cos(a) * 1.35, 2.5, Math.sin(a) * 1.35], [Math.cos(c) * 0.95, 9.3, Math.sin(c) * 0.95], N.cyan);
  }
  b.cyl(1.55, 1.05, 0.7, N.amber, 0, 9.3, 0, 18);
  b.cyl(1.55, 1.55, 0.55, N.amber, 0, 10, 0, 18);
  b.cyl(1.0, 1.5, 0.6, N.amber, 0, 10.55, 0, 18);
  b.cyl(1.5, 1.5, 0.16, "#ffdf9a", 0, 10.2, 0, 18, { glow: true });
  b.cyl(0.06, 0.3, 3, N.cyan, 0, 11.15, 0, 6);
  b.ball(0.14, "#ff5b5b", 0, 14.2, 0, 1, { glow: true });
}

function crown(b: Builder) {
  const petal = (t: number): [number, number][] => {
    const twist = t * 1.1;
    const size = 1.75 * (1 + 0.32 * Math.sin(Math.min(1, t * 1.05) * Math.PI)) * (1 - 0.38 * t);
    return Array.from({ length: 24 }, (_, k) => {
      const a = (k / 24) * Math.PI * 2;
      const r = size * (1 + 0.26 * Math.cos(3 * a));
      return [Math.cos(a + twist) * r, Math.sin(a + twist) * r];
    });
  };
  b.at(0, 1.1, -0.4, 0, () => floors(b, 22, 11, N.pink, petal, 11));
  b.box(8, 1.1, 3.6, N.pink, 0, 0, -0.2);
  for (const [x, h, w] of [[-3.4, 6.4, 1.5], [3.3, 5.2, 1.7], [4.9, 3.8, 1.2]] as const) b.box(w, h, 1.6, N.dim, x, 1.1, -1);
}

function businessSchool(b: Builder) {
  const wave = (t: number): [number, number][] =>
    Array.from({ length: 28 }, (_, k) => {
      const a = (k / 28) * Math.PI * 2;
      const corner = 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)) * 1.45);
      const r = 2.9 * Math.min(corner, 1.16) + 0.42 * Math.sin(a * 5 + t * 5) * (0.35 + t) + 0.2 * Math.sin(a * 3 - t * 7);
      return [Math.cos(a) * r, Math.sin(a) * r];
    });
  floors(b, 13, 6.2, N.violet, wave);
  b.arch(1.3, 1.5, "#ffd48a", 0, 0, 2.62, 0, { glow: true });
}

function powerStation(b: Builder) {
  b.box(8.4, 3, 3.6, N.amber, 0, 0, 0);
  b.gable(8.4, 1.2, 3.6, N.amber, 0, 3, 0);
  b.box(3, 4.6, 3, N.amber, -1.6, 0, -2);
  for (const x of [1.6, 3.4]) {
    b.cyl(0.36, 0.52, 9.4, N.pink, x, 0, -2.3, 12);
    b.cyl(0.4, 0.4, 0.12, "#ff7a5c", x, 9.4, -2.3, 12, { glow: true });
  }
  for (let i = 0; i < 7; i += 1) b.arch(0.62, 1.9, i % 3 === 1 ? "#ffcf80" : "#6b4a2a", -3.45 + i * 1.15, 0.5, 1.81, 0, { glow: true });
}

export const neon: MapDef = {
  id: "neon",
  name: "Night",
  about: "Light on black. Sydney Tower, Barangaroo, UTS, White Bay Power Station.",
  shadows: false,
  theme: { sky: "#050816", bg: "#0a1026", fg: "#e9f3ff", accent: "#49dcff", accentInk: "#04101c", radius: "6px", border: "1px solid rgba(73,220,255,.4)", font: "ui-monospace, 'SFMono-Regular', Menlo, Consolas, monospace" },
  districts: { about: { x: 2, z: -16.5 }, flagship: { x: -16.5, z: 1.5 }, education: { x: -0.5, z: 16.5, front: 3 }, old: { x: 16.5, z: 0.5 } },
  builder,
  path: { color: "#ff4f9e", width: 0.14 },
  stand: (b, color) => {
    b.box(3.5, 2.3, 0.14, color, 0, 0.95, -0.12);
    b.cyl(0.07, 0.07, 0.95, color, -1.2, 0, -0.1, 6);
    b.cyl(0.07, 0.07, 0.95, color, 1.2, 0, -0.1, 6);
  },
  vehicle: (b) => {
    // Light rail
    for (const z of [-1.05, 1.05]) b.box(0.95, 1.05, 1.95, N.cyan, 0, 0.2, z);
    b.box(0.7, 0.4, 0.06, "#fff2c9", 0, 0.65, 2.03, 0, { glow: true });
    for (const z of [-1.05, 1.05]) for (const x of [-0.485, 0.485]) b.box(0.02, 0.35, 1.6, "#ffd48a", x, 0.7, z, 0, { glow: true });
  },
  build: (layout) => {
    const random = rng(5);
    const field = landField(
      [[2, -17, -2, -10, 9], [14, -20, 20, -14, 6], [-16.5, 1.5, -10, 1, 8.5], [-18, -12, -12, -16, 6], [-0.5, 17, -0.5, 10, 9], [-18, 14, -10, 19, 6], [16.5, 0.5, 9, 0.5, 8.5], [14, 15, 20, 10, 6], [-3, -5, 0, 5, 5]],
      0.7,
    );
    const group = new THREE.Group();
    const sea = water(field, { mode: 1, near: "#0a1c3f", far: "#050816", foam: "#2fb8ff", y: -0.5, radius: 120 });
    group.add(sea.mesh);
    group.add(slab(field, 0, 0, 0.6, new THREE.MeshBasicMaterial({ color: "#0c1330" })));
    const b = builder();
    const heroes: Record<string, (b: Builder) => void> = { about: sydneyTower, flagship: crown, education: businessSchool, old: powerStation };
    for (const d of layout.districts) b.at(d.center.x, 0, d.center.z, d.angle, () => heroes[d.id]?.(b));
    // City blocks with a few lit windows
    scatter(layout, field, random, 40, 2.9, (x, z, r) => {
      const h = 1.4 + r * r * 5.5;
      const w = 1.3 + ((r * 7) % 1) * 0.7;
      b.at(x, 0, z, r > 0.5 ? 0.12 : -0.2, () => {
        b.box(w, h, w, N.dim, 0, 0, 0);
        for (let y = 0.5; y < h - 0.4; y += 0.55) {
          for (let k = 0; k < 3; k += 1) {
            if (random() > 0.24) continue;
            const side = random() > 0.5;
            b.box(side ? 0.2 : 0.03, 0.2, side ? 0.03 : 0.2, random() > 0.3 ? "#ffcf80" : "#9fe8ff", side ? (k - 1) * 0.4 : w / 2 + 0.02, y, side ? w / 2 + 0.02 : (k - 1) * 0.4, 0, { glow: true });
          }
        }
      });
    });
    // Anzac Bridge across the western water
    b.at(-15.5, 0, 12.5, 0.9, () => {
      b.box(15, 0.16, 1, N.cyan, 0, 0.7, 0);
      for (const s of [-1, 1]) {
        b.beam([s * 3.6, 0, -0.9], [s * 3.6, 5.6, 0], 0.2, N.cyan);
        b.beam([s * 3.6, 0, 0.9], [s * 3.6, 5.6, 0], 0.2, N.cyan);
        for (let i = 1; i <= 7; i += 1) for (const e of [-1, 1]) b.line([s * 3.6, 5.5 - i * 0.2, 0], [s * 3.6 + e * i * 0.5, 0.85, 0], "#2a86a8");
      }
    });
    group.add(b.finish(false));

    // Darling Harbour's wheel turns slowly
    const w = builder();
    const ring = Array.from({ length: 24 }, (_, i) => [Math.cos((i / 24) * Math.PI * 2) * 2.5, Math.sin((i / 24) * Math.PI * 2) * 2.5]);
    ring.forEach((p, i) => {
      const q = ring[(i + 1) % 24];
      for (const z of [-0.2, 0.2]) w.line([p[0], p[1], z], [q[0], q[1], z], N.pink);
      if (i % 2 === 0) {
        w.line([0, 0, 0], [p[0], p[1], 0], "#7c2f63");
        w.ball(0.15, i % 4 ? N.cyan : N.amber, p[0], p[1], 0, 1, { glow: true });
      }
    });
    const wheel = w.finish(false);
    wheel.position.set(14, 3.1, 13.5);
    wheel.rotation.y = -2.4;
    group.add(wheel);
    return {
      group,
      field,
      update: (t) => {
        sea.uniforms.time.value = t;
        wheel.rotation.z = t * 0.12;
      },
    };
  },
};
