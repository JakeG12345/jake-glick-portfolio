import * as THREE from "three";

// Coastlines are described as a union of soft capsules. One signed field gives
// the coast, the paper layers, the beach, the foam and the voxel terrain.
export type Capsule = [x1: number, z1: number, x2: number, z2: number, r: number];
export type Field = (x: number, z: number) => number;

export const EXTENT = 36;

export function landField(capsules: Capsule[], wobble = 0.8, cuts: Capsule[] = []): Field {
  const distance = ([ax, az, bx, bz, r]: Capsule, x: number, z: number) => {
    const dx = bx - ax;
    const dz = bz - az;
    const len = dx * dx + dz * dz;
    const t = len === 0 ? 0 : Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / len));
    return r - Math.hypot(x - ax - dx * t, z - az - dz * t);
  };
  const smoothMax = (a: number, b: number, k: number) => {
    const h = Math.max(k - Math.abs(a - b), 0) / k;
    return Math.max(a, b) + (h * h * k) / 4;
  };
  return (x, z) => {
    let d = -99;
    for (const capsule of capsules) d = smoothMax(d, distance(capsule, x, z), 3);
    for (const cut of cuts) d = -smoothMax(-d, distance(cut, x, z), 1.5);
    return d + wobble * (Math.sin(x * 0.55 + 1.3) * Math.cos(z * 0.6) * 0.7 + Math.sin(x * 1.25 + z * 1.05) * 0.3);
  };
}

/** Closed loops where field > level. Outer loops wind one way, holes the other. */
export function contourShapes(field: Field, level: number, step = 0.7): THREE.Shape[] {
  const n = Math.ceil((EXTENT * 2 + 4) / step);
  const start = -(n * step) / 2;
  const row = n + 1;
  const values = new Float32Array(row * row);
  for (let j = 0; j < row; j += 1) {
    for (let i = 0; i < row; i += 1) {
      const x = start + i * step;
      const z = start + j * step;
      const rim = EXTENT - Math.hypot(x, z);
      values[j * row + i] = i === 0 || j === 0 || i === n || j === n ? -1 : Math.min(field(x, z) - level, rim);
    }
  }
  const next = new Map<string, { to: string; x: number; y: number }>();
  const cross = (a: number, b: number) => {
    const t = values[a] / (values[a] - values[b]);
    const ax = start + (a % row) * step;
    const ay = start + Math.floor(a / row) * step;
    const bx = start + (b % row) * step;
    const by = start + Math.floor(b / row) * step;
    return { key: a < b ? `${a}_${b}` : `${b}_${a}`, x: ax + (bx - ax) * t, y: ay + (by - ay) * t };
  };
  const triangle = (a: number, b: number, c: number) => {
    const inside = [a, b, c].filter((v) => values[v] > 0).length;
    if (inside === 0 || inside === 3) return;
    const flip = inside === 2;
    let [p, q, r] = [a, b, c];
    while (values[p] > 0 === flip) [p, q, r] = [q, r, p];
    const e1 = cross(p, q);
    const e2 = cross(r, p);
    const [from, to] = flip ? [e2, e1] : [e1, e2];
    next.set(from.key, { to: to.key, x: from.x, y: from.y });
  };
  for (let j = 0; j < n; j += 1) {
    for (let i = 0; i < n; i += 1) {
      const a = j * row + i;
      triangle(a, a + 1, a + row + 1);
      triangle(a, a + row + 1, a + row);
    }
  }
  const outers: { pts: THREE.Vector2[]; shape: THREE.Shape; area: number }[] = [];
  const holes: THREE.Vector2[][] = [];
  while (next.size) {
    const first = next.keys().next().value as string;
    const pts: THREE.Vector2[] = [];
    let key = first;
    while (next.has(key)) {
      const node = next.get(key)!;
      next.delete(key);
      const last = pts[pts.length - 1];
      // World z becomes -y so the shape lands the right way up once laid flat.
      if (!last || Math.hypot(last.x - node.x, last.y + node.y) > 0.12) pts.push(new THREE.Vector2(node.x, -node.y));
      key = node.to;
    }
    if (pts.length < 4) continue;
    const area = THREE.ShapeUtils.area(pts);
    if (Math.abs(area) < 1.5) continue;
    if (area < 0) outers.push({ pts, shape: new THREE.Shape(pts), area: -area });
    else holes.push(pts);
  }
  const contains = (poly: THREE.Vector2[], p: THREE.Vector2) => {
    let hit = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i, i += 1) {
      const a = poly[i];
      const b = poly[j];
      if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) hit = !hit;
    }
    return hit;
  };
  outers.sort((a, b) => a.area - b.area);
  for (const hole of holes) outers.find((outer) => contains(outer.pts, hole[0]))?.shape.holes.push(new THREE.Path(hole));
  return outers.map((outer) => outer.shape);
}

/** A flat slab of land whose top sits at `top`. */
export function slab(field: Field, level: number, top: number, depth: number, material: THREE.Material, step?: number) {
  const geometry = new THREE.ExtrudeGeometry(contourShapes(field, level, step), { depth, bevelEnabled: false });
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, top - depth, 0);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.receiveShadow = true;
  mesh.castShadow = true;
  return mesh;
}

export function fieldTexture(field: Field, size = 192) {
  const data = new Uint16Array(size * size);
  for (let j = 0; j < size; j += 1) {
    for (let i = 0; i < size; i += 1) {
      const x = ((i + 0.5) / size - 0.5) * EXTENT * 4;
      const z = ((j + 0.5) / size - 0.5) * EXTENT * 4;
      data[j * size + i] = THREE.DataUtils.toHalfFloat(Math.max(-60, field(x, z)));
    }
  }
  const texture = new THREE.DataTexture(data, size, size, THREE.RedFormat, THREE.HalfFloatType);
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

export type WaterStyle = {
  /** 0 smooth beach foam, 1 glowing scan lines, 2 blocky, 3 engraved ink lines */
  mode: 0 | 1 | 2 | 3;
  near: string;
  far: string;
  foam: string;
  y: number;
  radius?: number;
};

export function water(field: Field, style: WaterStyle) {
  const uniforms = {
    field: { value: fieldTexture(field) },
    time: { value: 0 },
    near: { value: new THREE.Color(style.near) },
    far: { value: new THREE.Color(style.far) },
    foam: { value: new THREE.Color(style.foam) },
  };
  const bodies = {
    0: `float s = -d;
        vec3 c = mix(near, far, smoothstep(0.5, 9.0, s));
        float w = sin(s * 1.9 - time * 0.9 + sin(p.x * .5) * .7 + sin(p.y * .4) * .7);
        float line = smoothstep(.86, .97, w) * smoothstep(6.5, 1.0, s);
        float edge = 1.0 - smoothstep(.25, .55, s + sin(time * .9) * .15);
        c = mix(c, foam, clamp(line * .8 + edge, 0., 1.));`,
    1: `float s = -d;
        vec3 c = mix(near, far, smoothstep(0.0, 14.0, s));
        float k = abs(fract(s * .55 - time * .07) - .5) * 2.;
        float line = smoothstep(1. - fwidth(s) * 1.6 - .03, 1., k) * smoothstep(9.0, 0.0, s);
        c += foam * line * .55;`,
    2: `float s = -d;
        vec3 c = mix(near, far, floor(clamp(s / 9., 0., 1.) * 4.) / 4.);
        float n = fract(sin(dot(floor(p), vec2(12.99, 78.2))) * 4375.5);
        float t = step(.93, fract(n + time * .05)) * step(1.5, s);
        c = mix(c, foam, max(step(s, 1.1) * .85, t * .16));`,
    3: `float s = -d;
        vec3 c = near;
        float gap = .55 + s * .13;
        float k = abs(fract(log(1. + s * .23) * 5.2) - .5) * 2.;
        float wide = fwidth(log(1. + s * .23) * 5.2) * 2.;
        float line = smoothstep(1. - wide * 1.3, 1. - wide * .3, k) * smoothstep(9.5, 2.0, s) ;
        c = mix(c, foam, line * .8);`,
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `varying vec2 p; void main(){ vec4 w = modelMatrix * vec4(position,1.); p = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform sampler2D field; uniform float time; uniform vec3 near; uniform vec3 far; uniform vec3 foam; varying vec2 p;
      void main(){
        ${style.mode === 2 ? "vec2 q = floor(p) + .5;" : "vec2 q = p;"}
        float d = texture2D(field, q / ${(EXTENT * 4).toFixed(1)} + .5).r;
        ${bodies[style.mode]}
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(style.radius ?? EXTENT * 2, 96), material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = style.y;
  return { mesh, uniforms };
}
