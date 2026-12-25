import * as THREE from "three";
import { Builder, rng } from "../kit";
import { contourShapes, landField, slab, water, type Field } from "../land";
import { scatter, type MapDef } from "../geography";

const PAPER = "#faf6ec";
const INK = "#17171c";
const RED = "#e0301e";

/** White fill, black line, and pen hatching wherever the light does not reach. */
function hatched() {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 1.5, side: THREE.DoubleSide });
  hatch(material);
  return material;
}
function hatch(material: THREE.MeshLambertMaterial) {
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `#include <opaque_fragment>
       {
         float lum = max(gl_FragColor.r, max(gl_FragColor.g, gl_FragColor.b)) / max(.001, max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)));
         float k = abs(fract((gl_FragCoord.x + gl_FragCoord.y) / 9.) - .5) * 2.;
         float line = smoothstep(.62, .82, k) * (1. - smoothstep(.55, .62, lum));
         gl_FragColor.rgb = mix(diffuseColor.rgb, vec3(.012), line * .62);
       }`,
    );
  };
}
const builder = () => new Builder({ edge: INK, edgeWidth: 1.7, flat: true, material: hatched });
const W = PAPER;

function terraces(b: Builder) {
  for (let i = 0; i < 5; i += 1) {
    const x = -3.8 + i * 1.9;
    const y = i * 0.18;
    b.at(x, 0, -0.6, 0, () => {
      b.box(1.86, 4.1 + y, 3, W);
      b.box(1.9, 0.22, 0.5, W, 0, 4.1 + y, 1.4);
      b.plate([[-0.93, 0], [0.93, 0], [0.93, 0.35], [0.4, 0.5], [0, 0.95], [-0.4, 0.5], [-0.93, 0.35]], 0.25, W, 0, 4.32 + y, 1.25);
      // Iron lace balcony
      b.box(1.8, 0.1, 0.85, W, 0, 2.05, 1.9);
      b.box(1.8, 0.12, 0.95, W, 0, 3.75, 1.9);
      for (let k = 0; k <= 6; k += 1) b.line([-0.88 + k * 0.293, 2.15, 2.3], [-0.88 + k * 0.293, 2.65, 2.3], INK);
      b.line([-0.88, 2.65, 2.3], [0.88, 2.65, 2.3], INK);
      for (const s of [-0.88, 0.88]) b.line([s, 0, 2.3], [s, 3.75, 2.3], INK);
      b.box(0.55, 1.35, 0.06, i === 3 ? RED : INK, -0.4, 0.05, 1.51);
      b.box(0.55, 0.9, 0.06, W, 0.42, 0.5, 1.51);
      b.box(0.45, 1.25, 0.06, INK, 0.4, 2.2, 1.51);
      b.box(0.45, 1.25, 0.06, W, -0.4, 2.2, 1.51);
      b.box(0.4, 0.9, 0.5, W, 0.65, 4.2 + y, -0.8);
    });
  }
}

function qvb(b: Builder) {
  b.box(11, 3.6, 3.8, W, 0, 0, -0.4);
  b.box(11.3, 0.25, 4.1, W, 0, 3.6, -0.4);
  for (let i = 0; i < 9; i += 1) {
    if (i === 4) continue;
    b.arch(0.8, 1.35, INK, -4.8 + i * 1.2, 0, 1.53);
    b.arch(0.62, 1.4, W, -4.8 + i * 1.2, 1.8, 1.53, 0, { edges: true });
  }
  b.box(2.6, 4.4, 4.4, W, 0, 0, -0.4);
  b.arch(1.5, 2.9, INK, 0, 0, 1.83);
  b.cyl(1.55, 1.55, 0.9, W, 0, 4.4, -0.4, 16);
  b.dome(1.75, W, 0, 5.3, -0.4, 1.15, 10);
  b.cyl(0.32, 0.32, 0.7, W, 0, 7.2, -0.4, 8);
  b.dome(0.38, RED, 0, 7.9, -0.4, 1.2, 8);
  for (const x of [-5.1, -2.9, 2.9, 5.1]) for (const z of [-1.9, 1.1]) {
    b.cyl(0.4, 0.4, 0.5, W, x, 3.85, z, 10);
    b.dome(0.48, W, x, 4.35, z, 1.2, 10);
  }
}

function quadrangle(b: Builder) {
  for (const s of [-1, 1]) {
    b.box(4, 2.5, 2.2, W, s * 3.1, 0, -0.4);
    b.gable(4, 1.1, 2.4, W, s * 3.1, 2.5, -0.4);
    for (let i = 0; i < 4; i += 1) b.plate([[-0.26, 0], [0.26, 0], [0.26, 0.8], [0, 1.2], [-0.26, 0.8]], 0.06, INK, s * 3.1 - 1.4 + i * 0.93, 0.7, 0.71);
    b.box(0.8, 3.3, 2.6, W, s * 5.1, 0, -0.4);
    for (const z of [-1.4, 0.6]) b.pyramid(0.6, 0.8, W, s * 5.1, 3.3, z);
  }
  b.box(2.3, 5.8, 2.6, W, 0, 0, -0.4);
  b.plate([[-0.62, 0], [0.62, 0], [0.62, 1.3], [0, 2], [-0.62, 1.3]], 0.06, INK, 0, 0, 0.91);
  b.add(new THREE.CylinderGeometry(0.6, 0.6, 0.08, 20).rotateX(Math.PI / 2).translate(0, 4.4, 0.94), W);
  b.beam([0, 4.4, 1.02], [0, 4.8, 1.02], 0.07, RED, { edges: false });
  b.beam([0, 4.4, 1.02], [0.3, 4.3, 1.02], 0.07, RED, { edges: false });
  for (let i = 0; i < 4; i += 1) b.box(0.36, 0.42, 0.25, W, -0.83 + i * 0.55, 5.8, 0.78);
  for (const x of [-1.1, 1.1]) for (const z of [-1.6, 0.8]) {
    b.box(0.5, 6.4, 0.5, W, x, 0, z);
    b.pyramid(0.52, 1.3, W, x, 6.4, z);
  }
}

function central(b: Builder) {
  b.box(11, 2.3, 3, W, 0, 0, -0.3);
  b.box(11.3, 0.22, 3.3, W, 0, 2.3, -0.3);
  for (let i = 0; i < 9; i += 1) b.arch(0.8, 1.7, INK, -4.8 + i * 1.2, 0, 1.23);
  b.box(5, 1.3, 2.4, W, -2.4, 2.52, -0.4);
  b.gable(5.2, 1, 2.8, W, -2.4, 3.82, -0.4);
  b.box(1.9, 6.4, 1.9, W, 3, 0, -0.5);
  b.box(2.2, 0.22, 2.2, W, 3, 5.4, -0.5);
  b.add(new THREE.CylinderGeometry(0.66, 0.66, 0.08, 22).rotateX(Math.PI / 2).translate(3, 4.4, 0.49), W);
  b.beam([3, 4.4, 0.56], [3, 4.88, 0.56], 0.08, RED, { edges: false });
  b.beam([3, 4.4, 0.56], [2.68, 4.28, 0.56], 0.08, RED, { edges: false });
  b.box(1.4, 0.8, 1.4, W, 3, 6.4, -0.5);
  b.dome(0.8, W, 3, 7.2, -0.5, 1.1, 10);
  b.cyl(0.04, 0.04, 1.1, INK, 3, 8, -0.5, 5);
}

export const ink: MapDef = {
  id: "ink",
  name: "Ink",
  about: "Black line, one red. Paddington terraces, the QVB, Sydney Uni, Central Station.",
  shadows: true,
  theme: { sky: PAPER, bg: "#ffffff", fg: INK, accent: RED, accentInk: "#ffffff", radius: "2px", border: `1.5px solid ${INK}`, font: "'Helvetica Neue', Helvetica, Arial, sans-serif" },
  districts: { about: { x: -12.5, z: 12, front: 3 }, flagship: { x: -11.5, z: -12.5 }, education: { x: 12.5, z: -11.5 }, old: { x: 12, z: 12.5 } },
  builder,
  path: { color: RED, width: 0.16 },
  stand: (b) => {
    b.box(3.5, 2.3, 0.1, W, 0, 0.95, -0.1);
    for (const x of [-1.5, 1.5]) b.box(0.12, 1, 0.12, INK, x, 0, -0.1);
  },
  vehicle: (b) => {
    // Red rattler
    for (const z of [-1.15, 1.15]) {
      b.box(1, 1.05, 2.1, RED, 0, 0.25, z);
      b.box(1.1, 0.14, 2.2, W, 0, 1.3, z);
      for (const x of [-0.51, 0.51]) for (const k of [-0.6, 0, 0.6]) b.box(0.03, 0.42, 0.42, W, x, 0.7, z + k);
    }
    b.box(0.7, 0.4, 0.05, W, 0, 0.72, 2.22);
  },
  build: (layout) => {
    const random = rng(41);
    const field = landField(
      [[-12.5, 12, -12, -12, 9.5], [-12, -12.5, 12, -12, 9.5], [12.5, -12, 12, 12, 9.5], [12, 12.5, 4, 14, 9], [-6, -4, 6, -4, 7]],
      0.9,
      [[-1, 22, 0, 9, 3.2]],
    );
    const group = new THREE.Group();
    const sea = water(field, { mode: 3, near: PAPER, far: PAPER, foam: "#7d8796", y: -0.35, radius: 120 });
    group.add(sea.mesh);
    const ground = new THREE.MeshLambertMaterial({ color: "#ffffff" });
    hatch(ground);
    group.add(slab(field, 0, 0, 0.3, ground));
    const shore = builder();
    for (const shape of slabOutline(field)) shape.forEach((p, i) => {
      const q = shape[(i + 1) % shape.length];
      shore.line([p.x, 0.01, -p.y], [q.x, 0.01, -q.y], INK);
    });
    const b = builder();
    const heroes: Record<string, (b: Builder) => void> = { about: terraces, flagship: qvb, education: quadrangle, old: central };
    for (const d of layout.districts) b.at(d.center.x, 0, d.center.z, d.angle, () => heroes[d.id]?.(b));
    scatter(layout, field, random, 26, 2.7, (x, z, r) => {
      if (r < 0.62) {
        // Lollipop trees
        b.line([x, 0, z], [x, 1.3, z], INK);
        b.add(new THREE.IcosahedronGeometry(0.62 + r * 0.4, 1).translate(x, 1.7 + r * 0.3, z), W, { edges: false });
        ring(b, x, 1.7 + r * 0.3, z, 0.63 + r * 0.4);
      } else {
        const h = 1.1 + (r - 0.6) * 2.4;
        b.at(x, 0, z, Math.round(r * 13) * (Math.PI / 4), () => {
          b.box(1.7, h, 1.4, W);
          b.gable(1.8, 0.7, 1.6, W, 0, h, 0);
        });
      }
    });
    group.add(b.finish(), shore.finish(false));
    return { group, field, update: (t) => { sea.uniforms.time.value = t; } };
  },
};

function ring(b: Builder, x: number, y: number, z: number, r: number) {
  // Three crossed circles read as a scribbled crown from any side
  for (const turn of [0, Math.PI / 3, (Math.PI * 2) / 3]) {
    for (let i = 0; i < 20; i += 1) {
      const [a, c] = [(i / 20) * Math.PI * 2, ((i + 1) / 20) * Math.PI * 2];
      b.line([x + Math.cos(a) * r * Math.cos(turn), y + Math.sin(a) * r, z + Math.cos(a) * r * Math.sin(turn)], [x + Math.cos(c) * r * Math.cos(turn), y + Math.sin(c) * r, z + Math.cos(c) * r * Math.sin(turn)], INK);
    }
  }
}

function slabOutline(field: Field) {
  return contourShapes(field, 0).flatMap((shape) => [shape.getPoints(), ...shape.holes.map((hole) => hole.getPoints())]);
}
