import * as THREE from "three";
import type { V3 } from "../sydney/solids";
import { blob, piece, tinted } from "./person";
import { moving } from "./paint";

// A kangaroo big enough to ride, made of the same blocks as the small one.
// Like the person on its back, it starts as plain paper and takes its colour
// from what they have seen.

const FUR = "#d08a4e";
const DARK = "#a9672f";
const CREAM = "#fbe6c6";
const NIGHT = "#33241f";
/** Where the back legs and the tail join on. */
const HIP: V3 = [0, 0.84, -0.18];
/** Where the rider's feet would be if they stood up in the saddle. */
const SEAT: V3 = [0, 0.94, -0.1];
/** Standing still, a kangaroo leans back on its tail. */
const LEAN = -0.26;

export type Ride = {
  /** 0 to 1 through a bound, or null when standing. */
  hop: number | null;
  land: number;
  /** How fast, 0 to 1, and above that when sprinting. */
  speed: number;
  /** Standing in the boat, 0 to 1. */
  afloat: number;
  still: number;
  time: number;
};

export class Mount {
  /** Stands at the feet, faces +z. */
  readonly group = new THREE.Group();
  /** How far the whole body tips forward. The rider tips with it. */
  tip = 0;
  private body = new THREE.Group();
  private neck = new THREE.Group();
  private tail = new THREE.Group();
  private legs: THREE.Group[] = [];
  private joey: THREE.Mesh;
  private pieces: ReturnType<typeof piece>[] = [];
  private amount = -1;

  constructor(scarf: string) {
    const add = (parent: THREE.Object3D, draw: Parameters<typeof piece>[0]) => {
      const p = piece(draw);
      this.pieces.push(p);
      parent.add(p.mesh);
      return p.mesh;
    };
    this.body.position.set(...HIP);
    this.group.add(this.body);
    // Everything below is measured from the hips.
    add(this.body, (paint) => {
      const fur = paint("pet", FUR);
      fur.beam([0, -0.08, -0.1], [0, 0.24, 0.58], 0.46, 0.42);
      blob(fur, 0, -0.06, -0.18, 0.31, 0.31, 0.36, 16, 10);
      paint("pet", CREAM).beam([0, -0.15, 0.14], [0, 0.08, 0.63], 0.32, 0.28);
      // The pouch
      paint("pet", CREAM).box(0.38, 0.2, 0.16, 0, -0.26, 0.2);
      paint("pet", DARK).box(0.34, 0.03, 0.12, 0, -0.06, 0.22);
      // Small front paws, held up in front.
      for (const x of [-0.22, 0.22]) paint("pet", FUR).beam([x, 0.16, 0.56], [x * 0.95, -0.06, 0.72], 0.095).beam([x * 0.95, -0.05, 0.7], [x * 0.7, -0.02, 0.9], 0.075);
      // A folded blanket for a saddle
      paint("pet", scarf).box(0.56, 0.05, 0.36, 0, 0.215, 0.02).box(0.56, 0.24, 0.3, 0, 0, 0.02);
      paint("pet", "#ffd34d").box(0.575, 0.045, 0.31, 0, 0.03, 0.02);
    });
    this.joey = add(this.body, (paint) => {
      const fur = paint(null, FUR);
      fur.box(0.2, 0.17, 0.17, 0, -0.02, 0.3);
      for (const x of [-0.062, 0.062]) fur.box(0.05, 0.17, 0.035, x, 0.13, 0.28);
      paint(null, CREAM).box(0.11, 0.08, 0.08, 0, -0.005, 0.41);
      const dark = paint(null, NIGHT);
      dark.box(0.05, 0.03, 0.02, 0, 0.04, 0.452);
      for (const x of [-0.055, 0.055]) dark.box(0.026, 0.04, 0.012, x, 0.085, 0.386);
    });
    this.joey.visible = false;

    this.neck.position.set(0, 0.28, 0.52);
    this.body.add(this.neck);
    add(this.neck, (paint) => {
      const fur = paint("pet", FUR);
      fur.beam([0, -0.12, -0.04], [0, 0.42, 0.12], 0.25, 0.24).box(0.31, 0.27, 0.34, 0, 0.36, 0.17);
      // A long muzzle, narrower than the head.
      fur.beam([0, 0.47, 0.3], [0, 0.42, 0.56], 0.21, 0.17);
      paint("pet", CREAM).beam([0, 0.4, 0.32], [0, 0.37, 0.57], 0.19, 0.09);
      paint(null, NIGHT).box(0.12, 0.075, 0.05, 0, 0.42, 0.56);
      paint("pet", scarf).beam([0, 0.08, 0.015], [0, 0.21, 0.063], 0.34, 0.33);
      for (const x of [-0.115, 0.115]) {
        // Eyes on both corners of the head, so that they show from the side as well.
        paint(null, NIGHT).box(0.06, 0.09, 0.075, x * 1.17, 0.5, 0.29);
        paint(null, "#ffffff").box(0.024, 0.028, 0.08, x * 1.22, 0.55, 0.295);
        paint("pet", FUR).beam([x * 0.8, 0.6, 0.08], [x * 1.55, 0.93, 0.0], 0.14, 0.06);
        paint("pet", "#f7b7a3").beam([x * 0.86, 0.655, 0.108], [x * 1.48, 0.89, 0.045], 0.075, 0.02);
      }
    });

    this.tail.position.set(0, 0.02, -0.4);
    this.body.add(this.tail);
    add(this.tail, (paint) => {
      paint("pet", FUR).beam([0, 0, 0.12], [0, -0.22, -0.42], 0.27, 0.25).beam([0, -0.2, -0.38], [0, -0.34, -0.82], 0.2, 0.19);
      paint("pet", DARK).beam([0, -0.33, -0.78], [0, -0.36, -1.2], 0.14, 0.13);
    });

    for (const side of [-1, 1]) {
      const leg = new THREE.Group();
      leg.position.set(side * 0.31, HIP[1], HIP[2]);
      add(leg, (paint) => {
        const fur = paint("pet", FUR);
        blob(fur, 0, -0.14, 0.05, 0.14, 0.35, 0.31, 14, 9);
        fur.beam([0, -0.3, 0.16], [0, -0.62, -0.12], 0.13);
        const foot = paint("pet", DARK);
        foot.beam([0, -0.58, -0.1], [0, -0.77, -0.06], 0.12).box(0.17, 0.09, 0.68, 0, -0.84, 0.16);
      });
      this.legs.push(leg);
      this.group.add(leg);
    }
    this.group.traverse((o) => { if (o instanceof THREE.Mesh) moving(o); });
    this.group.visible = false;
  }

  /** From blank paper, 0, to all its colours, 1. */
  tint(amount: number) {
    if (Math.abs(this.amount - amount) < 0.004) return;
    this.amount = amount;
    this.pieces.forEach((p) => tinted(p, "pet", amount));
  }

  pose(p: Ride, size: number, young: number) {
    this.group.visible = size > 0.02;
    if (!this.group.visible) return;
    const { hop, time } = p;
    const breath = Math.sin(time * 2.1);
    const press = Math.max(p.land * 0.2, hop === null ? 0 : 0.14 * Math.max(0, 1 - hop * 8));
    const tall = 1 - press + (hop === null ? 0.008 * breath : 0.05 * Math.sin(Math.PI * hop));
    this.group.scale.set(size * (1 + (1 - tall) * 0.4), size * tall, size * (1 + (1 - tall) * 0.4));
    // Nose up as they take off, and down again to land.
    const reach = hop === null ? 0 : Math.cos(Math.PI * hop);
    const calm = (1 - p.afloat) * Math.min(1, 0.4 + p.still * 2);
    this.tip = hop === null ? LEAN * calm : -0.3 * reach * (0.7 + 0.3 * p.speed) + 0.06;
    this.body.rotation.x = this.tip;
    this.neck.rotation.x = hop === null ? -LEAN * calm + 0.03 * breath + 0.05 * Math.sin(time * 0.9) : 0.22 * reach + 0.12 * p.speed;
    this.neck.rotation.y = hop === null ? 0.34 * Math.sin(time * 0.43) * Math.min(1, p.still * 0.5) : 0;
    // Down to the ground when they stand, and swinging against the legs when they go.
    this.tail.rotation.x = hop === null ? 0.18 * calm + 0.04 * Math.sin(time * 1.3) : 0.45 * reach + 0.1;
    this.legs.forEach((leg, i) => {
      // Kicked out behind, tucked up, then stretched forward for the landing.
      const lag = hop === null ? 0 : Math.min(1, Math.max(0, hop + (i ? 0.02 : -0.02)));
      const kick = hop === null ? 0 : lag < 0.12 ? lag / 0.12 : 1 - (lag - 0.12) / 0.88;
      leg.rotation.x = hop === null ? 0 : 1.15 * kick * Math.min(1, lag * 10) - 0.55 * Math.sin(Math.PI * Math.max(0, (lag - 0.35) / 0.65));
      leg.position.y = HIP[1] + (hop === null ? 0 : 0.12 * Math.sin(Math.PI * lag));
    });
    this.joey.visible = young > 0.02;
    this.joey.scale.setScalar(Math.max(0.01, young));
    this.joey.position.y = 0.025 * Math.sin(time * 3.1) - (1 - young) * 0.1;
  }

  /** Where to put the rider, from the kangaroo's feet: up, and forward. */
  seat() {
    const [y, z] = [SEAT[1] - HIP[1], SEAT[2] - HIP[2]];
    const [c, s] = [Math.cos(this.tip), Math.sin(this.tip)];
    return { up: (HIP[1] + y * c - z * s) * this.group.scale.y, on: (HIP[2] + y * s + z * c) * this.group.scale.z };
  }

  dispose() {
    this.pieces.forEach((p) => p.mesh.geometry.dispose());
  }
}
