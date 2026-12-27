import * as THREE from "three";
import { Solids, TAG } from "../sydney/solids";
import { dye, moving } from "./paint";

const DOTS = 24;
const RING = 40;

/** Where someone is about to land: a dotted line through the air, a ring on the ground and an arrow over it. */
export class Aim {
  readonly group = new THREE.Group();
  private dots: THREE.Mesh[];
  private ring: THREE.Mesh;
  private arrow: THREE.Mesh;
  private size = 0;
  private colour = "";

  constructor() {
    const dot = new Solids();
    dot.dye("#16203a").ball(0.1, 0, 0, 0, 1, 10, 7);
    const shape = dot.geometry();
    this.dots = Array.from({ length: DOTS }, () => moving(new THREE.Mesh(shape)));
    const ring = new Solids();
    const round = (r0: number, r1: number, y: number) => ring.patch(RING, 1, (u, v) => {
      const [a, r] = [u * Math.PI * 2, r1 + (r0 - r1) * v];
      return [Math.sin(a) * r, y, Math.cos(a) * r];
    });
    ring.dye("#16203a", TAG.PAVE);
    round(0.76, 1.06, 0.02);
    ring.dye("#ffffff", TAG.PAVE);
    round(0.8, 1.02, 0.03);
    this.ring = moving(new THREE.Mesh(ring.geometry()));
    const arrow = new Solids();
    // Point down, with a square back: easy to see from any side.
    arrow.dye("#ffffff").at(0, 0, 0, Math.PI / 4, () => {
      const [r, y, t] = [0.44, 0.62, 1.15];
      const [a, b, c, d] = [[-r, y, r], [r, y, r], [r, y, -r], [-r, y, -r]] as const;
      for (const [p, q] of [[a, b], [b, c], [c, d], [d, a]]) arrow.tri([0, 0, 0], q, p);
      arrow.quad(a, b, c, d);
      arrow.box(0.42, t - y, 0.42, 0, y, 0);
    });
    this.arrow = moving(new THREE.Mesh(arrow.geometry()));
    this.group.add(...this.dots, this.ring, this.arrow);
    this.group.visible = false;
  }

  /** `size` is how big to draw it all, so that it reads from as far away as the camera is. A peak of null is someone hanging in the air right above it: the dots hang straight down, and there is no arrow. */
  show(from: THREE.Vector3, to: THREE.Vector3, peak: number | null, colour: string, size: number, top: number, now: number, dt: number) {
    if (!this.group.visible) this.size = 0;
    this.group.visible = true;
    this.size += (1 - this.size) * (1 - Math.exp(-dt * 14));
    const k = size * this.size;
    if (colour !== this.colour) {
      this.colour = colour;
      // The white parts take the colour of the place: the inner ring and the arrow.
      const inner = (this.ring.geometry.attributes.info as THREE.BufferAttribute).count / 2;
      dye(this.ring.geometry, colour, inner);
      dye(this.arrow.geometry, colour);
    }
    this.dots.forEach((dot, i) => {
      // The dots run along the line, the way they will fly.
      const t = (i + ((now * 2.2) % 1)) / DOTS;
      dot.visible = t > 0.03 && t < 0.97 && (peak !== null || i % 4 === 0);
      if (!dot.visible) return;
      dot.position.lerpVectors(from, to, t);
      dot.position.y += 4 * (peak ?? 0) * t * (1 - t);
      dot.scale.setScalar(k * (0.75 + 0.5 * t));
    });
    this.ring.position.copy(to);
    this.ring.scale.set(k * (1 + 0.07 * Math.sin(now * 7)), 1, k * (1 + 0.07 * Math.sin(now * 7)));
    this.arrow.visible = peak !== null;
    this.arrow.position.set(to.x, Math.max(to.y + 1.3 * k, top + 0.3 * k) + Math.abs(Math.sin(now * 4.4)) * 0.5 * k, to.z);
    this.arrow.scale.setScalar(k * 0.85);
  }

  /** Only the ring on the ground, round somewhere they are on their way to. */
  mark(to: THREE.Vector3, colour: string, size: number, now: number, dt: number) {
    this.show(to, to, null, colour, size, 0, now, dt);
    this.dots.forEach((dot) => { dot.visible = false; });
  }

  hide() {
    this.group.visible = false;
  }

  dispose() {
    this.dots[0].geometry.dispose();
    this.ring.geometry.dispose();
    this.arrow.geometry.dispose();
  }
}
