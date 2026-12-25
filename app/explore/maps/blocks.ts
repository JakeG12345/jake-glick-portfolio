import * as THREE from "three";
import { Builder, rng } from "../kit";
import { landField, water, EXTENT } from "../land";
import { scatter, type MapDef } from "../geography";

const builder = () => new Builder({ flat: true, material: () => new THREE.MeshLambertMaterial({ vertexColors: true }) });
const V = 0.4;

/** Little cubes, set by coordinate, drawn in one call. */
class Voxels {
  cells = new Map<string, [number, number, number, string]>();
  private m: [number, number, number, number, number] = [0, 0, 0, 1, 0];
  /** Quarter-turn placement so every cube stays on the grid. */
  place(x: number, y: number, z: number, angle: number) {
    const q = Math.round(angle / (Math.PI / 2));
    this.m = [Math.round(x / V), y, Math.round(z / V), [1, 0, -1, 0][((q % 4) + 4) % 4], [0, 1, 0, -1][((q % 4) + 4) % 4]];
  }
  set(x: number, y: number, z: number, color: string) {
    const [ox, oy, oz, c, s] = this.m;
    const wx = ox + x * c + z * s;
    const wz = oz - x * s + z * c;
    this.cells.set(`${wx},${y + oy},${wz}`, [wx, y + oy, wz, color]);
  }
  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, color: string | ((x: number, y: number, z: number) => string)) {
    for (let x = x0; x <= x1; x += 1) for (let y = y0; y <= y1; y += 1) for (let z = z0; z <= z1; z += 1) this.set(x, y, z, typeof color === "string" ? color : color(x, y, z));
  }
  sprite(rows: string[], palette: Record<string, string>, x0: number, y0: number, z0: number, depth: number) {
    rows.forEach((row, r) => [...row].forEach((ch, i) => {
      if (palette[ch]) for (let d = 0; d < depth; d += 1) this.set(x0 + i, y0 + rows.length - 1 - r, z0 - d, palette[ch]);
    }));
  }
  mesh() {
    const has = (x: number, y: number, z: number) => this.cells.has(`${x},${y},${z}`);
    const shown = [...this.cells.values()].filter(([x, y, z]) => !(has(x + 1, y, z) && has(x - 1, y, z) && has(x, y + 1, z) && (y === 0 || has(x, y - 1, z)) && has(x, y, z + 1) && has(x, y, z - 1)));
    return cubes(shown.map(([x, y, z, c]) => [x * V, (y + 0.5) * V, z * V, V, c]));
  }
}

function cubes(list: [number, number, number, number, string][], height = 1) {
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial(), list.length);
  const m = new THREE.Matrix4();
  const color = new THREE.Color();
  list.forEach(([x, y, z, s, c], i) => {
    mesh.setMatrixAt(i, m.makeScale(s, s * height, s).setPosition(x, y, z));
    mesh.setColorAt(i, color.set(c));
  });
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

const cream = "#fff1cf";

function lunaPark(v: Voxels) {
  // Two spired towers with the big smile between them
  for (const s of [-1, 1]) {
    const x = s * 9;
    v.box(x - 2, 0, -3, x + 2, 13, 1, (_, y) => (y % 5 === 4 ? "#ffd23f" : y % 5 === 2 ? "#ff5d8f" : cream));
    v.box(x - 1, 14, -2, x + 1, 17, 0, "#38b6c9");
    v.box(x, 18, -1, x, 22, -1, "#ffd23f");
  }
  const face = [
    "...r.r.r.r.r...",
    "..rrrrrrrrrrr..",
    ".rryyyyyyyyyrr.",
    ".ryybbyyybbyyr.",
    "ryywwwyyywwwyyr",
    "ryywkwyyywkwyyr",
    "ryywwwyyywwwyyr",
    "yyyyyypppyyyyyy",
    "ycccyyyyyyyccyy",
    "yyrrrrrrrrrrryy",
    "yrwwwwwwwwwwwry",
    "yrw.........wry",
    "yrw.........wry",
    ".r...........r.",
  ];
  v.sprite(face, { r: "#e5383b", y: "#ffd766", b: "#2f6fde", w: "#ffffff", k: "#20232e", p: "#ff9f6b", c: "#ff9f8a" }, -7, 0, 0, 2);
}

function ferryWharf(v: Voxels) {
  const green = "#1f7a4d";
  // Manly ferry, double-ended
  for (let x = -11; x <= 11; x += 1) {
    const w = Math.abs(x) > 9 ? 1 : Math.abs(x) > 7 ? 2 : 3;
    for (let z = -w; z <= w; z += 1) {
      for (let y = 0; y < 3; y += 1) v.set(x, y, z - 2, y === 2 ? "#ffd23f" : green);
      if (Math.abs(x) < 10) for (let y = 3; y < 6; y += 1) v.set(x, y, z - 2, y === 4 && Math.abs(x) % 2 === 1 ? "#2b3a55" : cream);
      if (Math.abs(x) < 10) v.set(x, 6, z - 2, green);
      if (Math.abs(x) < 8 && Math.abs(z) < 3) for (let y = 7; y < 9; y += 1) v.set(x, y, z - 2, y === 7 && Math.abs(x) % 2 === 1 ? "#2b3a55" : cream);
      if (Math.abs(x) < 8 && Math.abs(z) < 3) v.set(x, 9, z - 2, green);
    }
  }
  for (const s of [-1, 1]) v.box(s * 6 - 1, 10, -3, s * 6 + 1, 11, -1, cream);
  v.box(-1, 10, -3, 1, 14, -1, (_, y) => (y > 12 ? "#20232e" : "#ffd23f"));
  v.box(-12, 0, 3, 12, 0, 4, "#b98155");
  for (let x = -12; x <= 12; x += 4) v.box(x, 1, 4, x, 1, 4, "#7d5236");
}

function museum(v: Voxels) {
  const stone = "#e8c48b";
  v.box(-10, 0, -5, 10, 8, -1, (x, y) => (y === 8 ? "#f7e2b8" : (x + y * 3) % 7 === 0 ? "#ddb679" : stone));
  v.box(-11, 0, 0, 11, 0, 1, "#f7e2b8");
  for (let x = -9; x <= 9; x += 3) v.box(x, 1, 0, x, 7, 0, "#f7e2b8");
  for (let x = -8; x <= 8; x += 3) v.box(x, 2, -1, x + 1, 5, -1, "#4a5a7a");
  // A dinosaur on the roof
  const rex = [
    "..............wwww..",
    ".............wwkwww.",
    ".............wwwwwww",
    ".............wwww...",
    "w...........wwwwww..",
    "ww.........www......",
    ".wwww.....wwww......",
    "..wwwwwwwwwwwww.....",
    "....wwwwwwwww.w.....",
    "......wwwwww........",
    "......ww.ww.........",
    "......w...ww........",
    "......ww...w........",
    "......ww...ww.......",
  ];
  v.sprite(rex, { w: "#62c370", k: "#20232e" }, -10, 9, -2, 2);
}

function cockatooIsland(v: Voxels) {
  v.box(-11, 0, -5, 11, 0, 1, "#9aa3ad");
  v.box(-10, 1, -5, -2, 5, -1, (x, y) => (y === 5 ? "#c8553d" : x % 3 === 0 ? "#8d99a6" : "#b9c2cc"));
  v.box(-10, 6, -4, -2, 6, -2, "#c8553d");
  // Shipyard cranes
  for (const [x, h, len] of [[2, 14, 8], [8, 9, 5]] as const) {
    for (const [a, c] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) v.box(x + a, 1, -2 + c, x + a, 4, -2 + c, "#f4a72c");
    v.box(x - 1, 5, -3, x + 1, 5, -1, "#f4a72c");
    v.box(x, 6, -2, x, h, -2, "#f4a72c");
    v.box(x - len, h, -2, x + 4, h, -2, (cx) => (cx % 2 === 0 ? "#f4a72c" : "#d9851a"));
    v.box(x + 3, h - 1, -2, x + 4, h - 1, -2, "#5c6672");
    v.box(x, h + 1, -2, x, h + 2, -2, "#d9851a");
    v.box(x - len, h - 4, -2, x - len, h - 1, -2, "#3d4650");
  }
}

export const blocks: MapDef = {
  id: "blocks",
  name: "Blocks",
  about: "Built from cubes at sunset. Luna Park, a Manly ferry, the Australian Museum, Cockatoo Island.",
  shadows: true,
  theme: { sky: "#ffb48f", bg: "#fff6e6", fg: "#2a2140", accent: "#6b4fd8", accentInk: "#ffffff", radius: "0px", border: "3px solid #2a2140", font: "ui-monospace, 'SFMono-Regular', Menlo, Consolas, monospace" },
  districts: { about: { x: 0, z: 16.4, front: 2.6 }, flagship: { x: 16.4, z: 0, front: 2 }, education: { x: 0, z: -16.4, front: 2 }, old: { x: -16.4, z: 0, front: 2 } },
  builder,
  path: { color: "#6b4fd8", width: 0.4, dash: true },
  stand: (b, color) => {
    b.box(3.6, 0.25, 0.3, color, 0, 3.05, -0.12);
    b.box(3.6, 0.25, 0.3, color, 0, 0.9, -0.12);
    for (const x of [-1.7, 1.7]) b.box(0.25, 3.1, 0.3, color, x, 0, -0.12);
    b.box(3.2, 2, 0.1, "#2a2140", 0, 1.1, -0.12);
  },
  vehicle: (b) => {
    // Yellow double-decker
    b.box(1.2, 0.9, 2.8, "#ffd23f", 0, 0.3, 0);
    b.box(1.2, 0.8, 2.8, "#ffd23f", 0, 1.2, 0);
    b.box(1.24, 0.38, 2.4, "#2b3a55", 0, 0.68, 0);
    b.box(1.24, 0.38, 2.6, "#2b3a55", 0, 1.42, 0);
    b.box(1, 0.4, 0.06, "#2b3a55", 0, 0.68, 1.4);
    b.box(1, 0.4, 0.06, "#2b3a55", 0, 1.42, 1.4);
    for (const x of [-0.52, 0.52]) for (const z of [-0.85, 0.85]) b.box(0.24, 0.5, 0.5, "#20232e", x, 0, z);
  },
  build: (layout) => {
    const random = rng(77);
    const field = landField(
      [[0, 17, 0, 9, 9], [17, 0, 9, 0, 9], [0, -17, 0, -9, 9], [-17, 0, -9, 0, 9], [-22, -16, -14, -22, 5], [15, -19, 20, -14, 5], [18, 17, 14, 20, 4], [-18, 18, -16, 20, 3.5]],
      0.5,
    );
    const group = new THREE.Group();
    const sea = water(field, { mode: 2, near: "#7f8df0", far: "#4a4fc4", foam: "#ffe3d2", y: -0.7, radius: 120 });
    group.add(sea.mesh);
    const list: [number, number, number, number, string][] = [];
    const grass = ["#8fce5f", "#86c557", "#97d568"];
    for (let x = -EXTENT; x <= EXTENT; x += 1) {
      for (let z = -EXTENT; z <= EXTENT; z += 1) {
        const d = field(x, z);
        if (d <= 0) continue;
        const shade = Math.floor(random() * 3);
        list.push([x, -0.5, z, 1, d < 1.2 ? ["#ffe0a3", "#fbd897", "#ffe6b3"][shade] : grass[shade]]);
      }
    }
    group.add(cubes(list));

    const v = new Voxels();
    const heroes: Record<string, (v: Voxels) => void> = { about: ferryWharf, flagship: lunaPark, education: museum, old: cockatooIsland };
    for (const d of layout.districts) {
      v.place(d.center.x, 0, d.center.z, d.angle);
      heroes[d.id]?.(v);
    }
    scatter(layout, field, random, 34, 2.4, (x, z, r) => {
      v.place(x, 0, z, 0);
      if (r < 0.6) {
        const h = 2 + Math.floor(r * 4);
        v.box(0, 0, 0, 0, h, 0, "#8a5a3b");
        v.box(-1, h, -1, 1, h + 2, 1, r < 0.3 ? "#3f9d57" : "#59b75b");
        v.set(0, h + 3, 0, "#59b75b");
      } else {
        const wall = r > 0.8 ? "#ffd9c2" : cream;
        v.box(-2, 0, -1, 2, 2, 2, (cx, cy, cz) => (cz === 2 && cy === 1 && Math.abs(cx) === 1 ? "#4a5a7a" : wall));
        v.box(-2, 3, -1, 2, 3, 2, r > 0.75 ? "#e5383b" : "#6b4fd8");
        v.box(-2, 4, 0, 2, 4, 1, r > 0.75 ? "#e5383b" : "#6b4fd8");
      }
    }, { min: 1.5 });
    group.add(v.mesh());

    // Ferris wheel beside Luna Park
    const w = new Voxels();
    const hues = ["#e5383b", "#ffd23f", "#38b6c9", "#ff5d8f"];
    for (let i = 0; i < 96; i += 1) {
      const a = (i / 96) * Math.PI * 2;
      w.set(Math.round(Math.cos(a) * 8), Math.round(Math.sin(a) * 8), 0, cream);
      if (i % 12 === 0) for (let r = 1; r < 8; r += 1) w.set(Math.round(Math.cos(a) * r), Math.round(Math.sin(a) * r), 0, "#c9b8ff");
      if (i % 12 === 6) w.box(Math.round(Math.cos(a) * 9), Math.round(Math.sin(a) * 9), 0, Math.round(Math.cos(a) * 9), Math.round(Math.sin(a) * 9), 1, hues[(i / 6) % 4 | 0]);
    }
    const wheel = w.mesh();
    const holder = new THREE.Group();
    holder.position.set(17.5, 4.2, -8.2);
    holder.rotation.y = -Math.PI / 3;
    holder.add(wheel);
    group.add(holder);
    return {
      group,
      field,
      update: (t) => {
        sea.uniforms.time.value = t;
        wheel.rotation.z = t * 0.15;
      },
    };
  },
};
