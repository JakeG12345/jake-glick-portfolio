import * as THREE from "three";
import { Solids, TAG } from "../sydney/solids";

/** Repaint all or part of a shape. */
export function dye(g: THREE.BufferGeometry, hex: string, from = 0, to = Infinity) {
  const info = g.attributes.info as THREE.BufferAttribute;
  const n = parseInt(hex.slice(1), 16);
  for (let i = from; i < Math.min(to, info.count); i += 1) {
    info.array[i * 4 + 1] = n >> 16;
    info.array[i * 4 + 2] = (n >> 8) & 255;
    info.array[i * 4 + 3] = n & 255;
  }
  info.needsUpdate = true;
}

/** A drop of paint, with the light catching one side. */
export function drop(colour: string) {
  const s = new Solids();
  s.dye(colour, TAG.GOLD).patch(22, 14, (u, v) => {
    const a = u * Math.PI * 2;
    const b = v * Math.PI;
    const r = 0.36 * Math.sin(b) * (v < 0.5 ? 1 : Math.sin(b) ** 0.55 * (1 - (v - 0.5) * 0.5));
    return [Math.sin(a) * r, -0.36 * Math.cos(b) + (v > 0.5 ? 0.42 * ((v - 0.5) * 2) ** 1.7 : 0), Math.cos(a) * r];
  });
  s.dye("#ffffff").patch(8, 5, (u, v) => {
    const [a, b] = [u * Math.PI * 2, (v - 0.5) * Math.PI];
    return [-0.17 + Math.sin(a) * Math.cos(b) * 0.05, 0.06 + Math.sin(b) * 0.09, 0.3 + Math.cos(a) * Math.cos(b) * 0.03];
  });
  return new THREE.Mesh(s.geometry());
}

/** Seen, but left out of the city's shadows, which are drawn only once. */
export function moving<T extends THREE.Mesh>(mesh: T) {
  mesh.layers.set(1);
  mesh.frustumCulled = false;
  return mesh;
}
