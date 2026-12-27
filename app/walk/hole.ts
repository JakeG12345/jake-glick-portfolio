import * as THREE from "three";
import type { Hole } from "../sydney/city";

// The hole in the sea off Bondi, between Sydney and the black one under it.
// Pictures of the old projects wind down into it, and that is where they went.

export const HOLE: Hole = { x: 60, z: 57, r: 7.2, deep: 6.5 };

/** Is this over the hole? `more` makes it wider or narrower. */
export const inHole = (x: number, z: number, more = 0) => Math.hypot(x - HOLE.x, z - HOLE.z) < HOLE.r + more;
/** The nearest part of the rim to a point, where a leap comes down before they are pulled in. */
export function rim(from: { x: number; z: number }) {
  const [dx, dz] = [from.x - HOLE.x, from.z - HOLE.z];
  const l = Math.hypot(dx, dz) || 1;
  return { x: HOLE.x + (dx / l) * HOLE.r * 0.74, z: HOLE.z + (dz / l) * HOLE.r * 0.74 };
}

const hue = (c: THREE.Color) => { const h = { h: 0, s: 0, l: 0 }; c.getHSL(h); return h; };
/** Eight of these colours that go well round a wheel. */
export function wheel(colours: string[]) {
  const all = colours.map((hex) => new THREE.Color().setStyle(hex, THREE.LinearSRGBColorSpace)).filter((c) => hue(c).s > 0.4).sort((a, b) => hue(a).h - hue(b).h);
  if (!all.length) all.push(new THREE.Color("#ff5b8a"));
  return Array.from({ length: 8 }, (_, i) => all[Math.floor((i * all.length) / 8)]);
}

const COUNT = 12;
const HIGH = 7.5;

/** Pictures blowing round and down into the hole. They all come out of one wall of pictures, four across and three down. */
export class Vortex {
  readonly group = new THREE.Group();
  private cards: { mesh: THREE.Mesh; at: number }[] = [];
  private material: THREE.ShaderMaterial;

  constructor(wall: THREE.Texture, count: number, depth: THREE.IUniform) {
    this.material = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: { map: { value: wall }, tD: depth, uCanvas: { value: new THREE.Vector2() } },
      vertexShader: "in vec2 cell; out vec2 vUv, vCell; void main(){ vUv = uv; vCell = cell; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `
        in vec2 vUv, vCell; out vec4 o; uniform sampler2D map, tD; uniform vec2 uCanvas;
        void main() {
          if (gl_FragCoord.z > texture(tD, gl_FragCoord.xy / uCanvas).r + 0.00003) discard;
          // A white border with a pen line round it, as on a print.
          vec2 p = min(vUv, 1.0 - vUv) * vec2(1.36, 1.0);
          float e = min(p.x, p.y), px = fwidth(e);
          vec2 in1 = clamp((vUv - vec2(0.055, 0.075)) / vec2(0.89, 0.85), 0.0, 1.0);
          vec3 c = mix(vec3(0.985, 0.97, 0.94), texture(map, vec2((vCell.x + in1.x) / 4.0, 1.0 - (vCell.y + 1.0 - in1.y) / ${Math.max(1, Math.ceil(count / 4)).toFixed(1)})).rgb, smoothstep(0.075 - px, 0.075 + px, e));
          o = vec4(mix(vec3(0.09, 0.12, 0.2), c, smoothstep(0.018 - px, 0.018 + px, e)), clamp(e / max(px, 1e-5) + 0.3, 0.0, 1.0));
        }`,
    });
    for (let i = 0; i < COUNT; i += 1) {
      const g = new THREE.PlaneGeometry(1.9, 1.4);
      const k = i % Math.max(1, Math.min(12, count));
      g.setAttribute("cell", new THREE.Float32BufferAttribute(Array.from({ length: 4 }, () => [k % 4, Math.floor(k / 4)]).flat(), 2));
      const mesh = new THREE.Mesh(g, this.material);
      this.cards.push({ mesh, at: i / COUNT });
      this.group.add(mesh);
    }
  }

  fit(width: number, height: number) {
    this.material.uniforms.uCanvas.value.set(width, height);
  }

  /** `yaw` is the way the camera looks round, so that every picture can be seen. None of them blows right into the camera. */
  draw(time: number, yaw: number, eye: THREE.Vector3) {
    this.cards.forEach(({ mesh, at }, i) => {
      // 1 at the top, and 0 as it goes in.
      const h = 1 - ((at + time * 0.021) % 1);
      const r = 0.6 + (HOLE.r * 0.62) * h ** 1.3;
      // Round once every few seconds, and quicker lower down. The same way as the water.
      const a = i * 2.39996 - time * 0.34 - 5.2 * (1 - h) ** 1.6;
      mesh.position.set(HOLE.x + Math.cos(a) * r, -1.2 + HIGH * h, HOLE.z + Math.sin(a) * r);
      mesh.rotation.set(-0.1, yaw + 0.5 * Math.sin(a * 1.0 + 1), 0.26 * Math.sin(time * 0.8 + i * 2.1), "YXZ");
      const size = Math.min(1, (1 - h) * 9) * (0.35 + 0.65 * Math.min(1, h * 2.2));
      mesh.scale.setScalar(Math.max(0.001, size * THREE.MathUtils.smoothstep(eye.distanceTo(mesh.position), 4, 10)));
    });
  }

  dispose() {
    this.cards.forEach(({ mesh }) => mesh.geometry.dispose());
    this.material.dispose();
  }
}
