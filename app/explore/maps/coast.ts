import * as THREE from "three";
import { Builder, rng } from "../kit";
import { landField, slab, water } from "../land";
import { scatter, type MapDef } from "../geography";

const C = { white: "#fffdf6", roof: "#f0743e", navy: "#1f4e79", pool: "#35c5d9", rock: "#d99a5b", green: "#3f9b62", yellow: "#ffce3d", pink: "#ff7fa0", stone: "#ece6da", glass: "#bfeaf2" };

let ramp: THREE.DataTexture | null = null;
function toon() {
  if (!ramp) {
    ramp = new THREE.DataTexture(new Uint8Array([128, 176, 208]), 3, 1, THREE.RedFormat);
    ramp.minFilter = THREE.NearestFilter;
    ramp.magFilter = THREE.NearestFilter;
    ramp.needsUpdate = true;
  }
  return ramp;
}
const builder = () => new Builder({ material: () => new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toon(), side: THREE.DoubleSide }) });

function icebergs(b: Builder) {
  b.box(10, 0.7, 5, C.rock, 0, 0, -0.6);
  // The pool, hard against the sea
  b.box(8.8, 0.35, 2.3, C.white, 0, 0.6, 0.5);
  b.box(8.3, 0.06, 1.85, C.pool, 0, 0.92, 0.5, 0, { glow: true });
  for (let i = 1; i < 4; i += 1) b.box(8.2, 0.03, 0.06, "#e9fbff", 0, 0.97, -0.42 + i * 0.46, 0, { glow: true });
  b.at(0, 0.7, -2, 0, () => {
    b.box(8, 1.5, 1.9, C.white, 0, 0, 0);
    b.box(7.6, 0.75, 0.1, C.navy, 0, 0.4, 0.95);
    b.box(8.4, 0.18, 2.4, C.white, 0, 1.5, 0.15);
    b.box(6.6, 1.35, 1.7, C.white, -0.5, 1.68, -0.1);
    b.box(6.2, 0.75, 0.1, C.navy, -0.5, 2, 0.76);
    b.box(7, 0.18, 2.2, C.white, -0.5, 3.03, 0.1);
    b.box(2.4, 1, 1.4, C.white, -2, 3.2, -0.2);
    b.cyl(0.05, 0.05, 1.8, C.navy, 2, 3.2, 0, 6);
    b.plate([[0, 0], [1.2, 0.32], [0, 0.64]], 0.04, C.roof, 2, 4.3, 0);
  });
  for (const [x, c] of [[-2.8, C.yellow], [0.7, C.pink], [2.4, C.roof]] as const) b.ball(0.16, c, x, 1.05, 0.4);
}

function lighthouse(b: Builder) {
  b.cyl(3.4, 3.8, 0.5, "#8ccf6a", 0, 0, -0.3, 30);
  b.at(0, 0.5, -0.3, 0, () => {
    b.box(6, 1.5, 1.8, C.white, 0, 0, 0);
    b.box(6.3, 0.2, 2.1, C.stone, 0, 1.5, 0);
    for (const x of [-2.6, 2.6]) {
      b.box(1.5, 1.9, 2, C.white, x, 0, 0.1);
      b.dome(0.8, C.stone, x, 1.9, 0.1, 0.8);
    }
    b.cyl(0.85, 1.2, 6.2, C.white, 0, 0.5, 0, 26);
    b.cyl(1.25, 0.95, 0.4, C.stone, 0, 6.7, 0, 26);
    b.cyl(0.72, 0.72, 0.95, C.yellow, 0, 7.1, 0, 14, { glow: true });
    b.dome(0.92, C.roof, 0, 8.05, 0, 0.9);
    b.ball(0.16, C.roof, 0, 8.98, 0);
    b.arch(0.7, 1.2, C.navy, 0, 0, 1.22);
    for (const x of [-1.6, 1.6]) b.arch(0.5, 0.9, C.navy, x, 0.3, 0.9);
  });
}

function pavilion(b: Builder) {
  b.box(10.4, 0.25, 4.4, C.stone, 0, 0, -0.3);
  b.box(9.6, 1.9, 2.8, C.white, 0, 0.25, -0.6);
  b.gable(10, 0.95, 3.4, C.roof, 0, 2.15, -0.6);
  b.box(3.4, 3.1, 3.2, C.white, 0, 0.25, -0.4);
  b.gable(3.8, 1.05, 3.8, C.roof, 0, 3.35, -0.4, Math.PI / 2);
  for (let i = 0; i < 9; i += 1) if (Math.abs(i - 4) > 1) b.arch(0.72, 1.35, C.navy, -4.24 + i * 1.06, 0.3, 0.8);
  for (const x of [-1, 0, 1]) b.arch(0.75, 1.75, C.navy, x, 0.3, 1.2);
  b.ball(0.32, C.yellow, 0, 3.55, 1.48);
}

function cemetery(b: Builder) {
  b.box(10, 0.4, 5.4, "#8ccf6a", 0, 0, -0.6);
  for (let r = 0; r < 3; r += 1) {
    for (let i = 0; i < 8; i += 1) {
      const x = -4.2 + i * 1.2 + (r % 2) * 0.3;
      const z = 1.1 - r * 1.5;
      const h = 0.8 + ((i * 7 + r * 5) % 5) * 0.16 + r * 0.2;
      b.arch(0.62, h, (i + r) % 4 === 0 ? "#cfd8dc" : C.white, x, 0.4, z);
      b.box(0.8, 0.14, 0.45, C.stone, x, 0.4, z);
    }
  }
  b.at(0, 0.4, -2.6, 0, () => {
    b.box(2.2, 0.4, 1.4, C.stone);
    b.box(1.5, 1.8, 1, C.white, 0, 0.4, 0);
    b.gable(1.9, 0.7, 1.4, C.stone, 0, 2.2, 0, Math.PI / 2);
    b.cyl(0.2, 0.28, 2, C.white, 0, 2.7, 0, 10);
    b.ball(0.34, C.white, 0, 4.9, 0);
  });
}

function pine(b: Builder, x: number, z: number, s: number) {
  b.cyl(0.09 * s, 0.13 * s, 3.4 * s, "#8b5a3c", x, 0, z, 6);
  for (let i = 0; i < 5; i += 1) b.add(new THREE.ConeGeometry((0.95 - i * 0.15) * s, 0.42 * s, 9).translate(x, (1 + i * 0.6) * s, z), C.green);
}

export const coast: MapDef = {
  id: "coast",
  name: "Beach",
  about: "Bright and sunny. Icebergs pool, Macquarie Lighthouse, Bondi Pavilion, Waverley Cemetery.",
  shadows: true,
  theme: { sky: "#aee6f2", bg: "#ffffff", fg: "#163a52", accent: "#ff6f3c", accentInk: "#ffffff", radius: "22px", border: "0", font: "ui-rounded, 'SF Pro Rounded', 'Nunito', system-ui, sans-serif" },
  districts: { about: { x: 12.5, z: 11.5, front: 2.3 }, flagship: { x: 11.5, z: -12.5, front: 3 }, education: { x: -12.5, z: -10.5 }, old: { x: -11, z: 12.5, front: 2.6 } },
  builder,
  path: { color: "#c98f55", width: 0.5 },
  stand: (b, color) => {
    b.box(3.5, 2.3, 0.14, C.white, 0, 0.95, -0.12);
    // Two surfboards for legs
    for (const x of [-1.15, 1.15]) b.add(new THREE.SphereGeometry(1, 14, 10).scale(0.34, 1.5, 0.08).translate(x, 1.25, -0.32), color);
  },
  vehicle: (b) => {
    // Kombi
    b.box(1.3, 0.62, 2.5, C.pool, 0, 0.3, 0);
    b.box(1.22, 0.62, 2.35, C.white, 0, 0.92, -0.03);
    b.box(1.1, 0.4, 0.06, C.navy, 0, 1.02, 1.16);
    for (const x of [-0.62, 0.62]) b.box(0.04, 0.36, 1.8, C.navy, x, 1.04, -0.05);
    for (const x of [-0.6, 0.6]) for (const z of [-0.8, 0.8]) b.add(new THREE.CylinderGeometry(0.3, 0.3, 0.2, 14).rotateZ(Math.PI / 2).translate(x, 0.3, z), "#2c3440");
    for (const x of [-0.42, 0.42]) b.ball(0.13, C.yellow, x, 0.62, 1.26, 1, { glow: true });
    b.add(new THREE.SphereGeometry(1, 14, 10).scale(0.3, 0.07, 1.35).translate(0.15, 1.64, 0), C.roof);
  },
  build: (layout) => {
    const random = rng(23);
    // Land to the west, one crescent bay opening east
    const field = landField(
      [[-14, -22, -14, 22, 11], [-12.5, -10.5, 11.5, -13, 8.6], [-11, 12.5, 12.5, 12, 8.6], [11, -20, 14, -22, 6], [-6, -2, -6, 4, 6]],
      0.6,
      [[13, 0, 30, 0, 2.5]],
    );
    const group = new THREE.Group();
    const lam = (color: string) => new THREE.MeshToonMaterial({ color, gradientMap: toon() });
    const sea = water(field, { mode: 0, near: "#6fe3e1", far: "#159fc4", foam: "#ffffff", y: -0.75, radius: 120 });
    group.add(sea.mesh);
    group.add(slab(field, -0.5, -0.45, 0.6, lam("#cf8a4e")));
    group.add(slab(field, 0, 0, 0.5, lam("#fbe3b0")));
    const lawn = (x: number, z: number) => Math.min(field(x, z) - 2.6, (Math.hypot((x - 12) * 0.75, z) - 13.5) * 0.7);
    group.add(slab(lawn, 0, 0.05, 0.05, lam("#97d672")));

    const b = builder();
    const heroes: Record<string, (b: Builder) => void> = { about: icebergs, flagship: lighthouse, education: pavilion, old: cemetery };
    for (const d of layout.districts) b.at(d.center.x, 0, d.center.z, d.angle, () => heroes[d.id]?.(b));
    scatter(layout, (x, z) => lawn(x, z), random, 24, 2.5, (x, z, r) => {
      if (r < 0.5) pine(b, x, z, 0.8 + r * 0.7);
      else {
        const h = 1.1 + (r - 0.5) * 1.6;
        b.at(x, 0, z, Math.round(r * 9) * 0.5, () => {
          b.box(1.7, h, 1.4, r > 0.8 ? "#ffe3c2" : C.white);
          b.gable(1.95, 0.75, 1.7, r > 0.7 ? C.roof : C.navy, 0, h, 0);
        });
      }
    }, { min: 0.7 });
    // Umbrellas and towels along the sand
    const colours = [C.roof, C.yellow, C.pink, C.navy, C.pool];
    let n = 0;
    for (let i = 0; i < 90 && n < 13; i += 1) {
      const x = 1 + random() * 14;
      const z = (random() * 2 - 1) * 9;
      const d = field(x, z);
      if (d < 0.8 || d > 2.6 || Math.hypot(x, z) < 3 || layout.districts.some((p) => Math.hypot(x - p.center.x, z - p.center.z) < 11.6 && (x - p.center.x) * p.face.x + (z - p.center.z) * p.face.z > 0) || layout.slots.some((s) => s.pos.distanceTo(new THREE.Vector3(x, 0, z)) < 3.6 || s.stand.distanceTo(new THREE.Vector3(x, 0, z)) < 1.6)) continue;
      const c = colours[n % colours.length];
      b.box(0.55, 0.04, 1.2, colours[(n + 2) % 5], x + 0.6, 0, z, random() * 3);
      if (n % 2 === 0) {
        b.cyl(0.03, 0.03, 1.3, C.white, x, 0, z, 6);
        b.add(new THREE.ConeGeometry(0.85, 0.4, 10).translate(x, 1.4, z), c);
      }
      n += 1;
    }
    group.add(b.finish());

    const s = builder();
    s.add(new THREE.SphereGeometry(1, 14, 8).scale(0.28, 0.07, 1.05), C.white);
    s.ball(0.17, "#8a5a3b", 0, 0.82, 0);
    s.box(0.26, 0.6, 0.22, C.navy, 0, 0.06, 0);
    const surfer = s.finish(false);
    const surfers = [[18, 2.5], [21, -3], [24, 5]].map(([x, z], i) => {
      const one = surfer.clone();
      one.position.set(x, -0.7, z);
      one.rotation.y = -1.4 - i * 0.2;
      group.add(one);
      return one;
    });
    const birds = new THREE.Group();
    for (let i = 0; i < 5; i += 1) {
      const g = builder();
      g.plate([[0, 0], [0.7, 0.32], [1.3, 0.2], [0.7, 0.2]], 0.03, C.white);
      g.plate([[0, 0], [-0.7, 0.32], [-1.3, 0.2], [-0.7, 0.2]], 0.03, C.white);
      const bird = g.finish(false);
      bird.position.set(9 + i * 1.7, 9 + (i % 3), -4 + i * 1.3);
      birds.add(bird);
    }
    group.add(birds);
    return {
      group,
      field,
      update: (t) => {
        sea.uniforms.time.value = t;
        surfers.forEach((one, i) => {
          one.position.y = -0.68 + Math.sin(t * 1.4 + i * 2) * 0.1;
          one.position.x = [18, 21, 24][i] - ((t * 0.35 + i) % 4) * 0.5;
        });
        birds.rotation.y = t * 0.07;
      },
    };
  },
};
