import * as THREE from "three";
import { Solids, TAG } from "../sydney/solids";
import { moving } from "./paint";

/** A kangaroo made of blocks, facing +z, about 0.7 high. */
export function roo(s: Solids, scarf: string) {
  const [fur, dark, cream] = ["#d08a4e", "#a9672f", "#fbe6c6"];
  for (const x of [-0.085, 0.085]) {
    s.dye(dark).box(0.075, 0.045, 0.24, x, 0, 0.05);
    s.dye(fur).box(0.085, 0.17, 0.16, x * 1.1, 0.045, -0.03);
    s.dye(fur).beam([x * 1.3, 0.35, 0.07], [x * 1.15, 0.23, 0.18], 0.045);
  }
  s.dye(fur).beam([0, 0.1, -0.06], [0, 0.43, 0.03], 0.21, 0.18);
  s.dye(cream).beam([0, 0.16, 0.04], [0, 0.35, 0.095], 0.14, 0.05);
  s.dye(dark).beam([0, 0.17, -0.1], [0, 0.045, -0.34], 0.085).beam([0, 0.045, -0.32], [0, 0.06, -0.5], 0.06);
  s.dye(scarf).box(0.2, 0.055, 0.18, 0, 0.385, 0.045);
  s.dye(fur).box(0.17, 0.15, 0.18, 0, 0.44, 0.07);
  s.dye(cream).box(0.1, 0.075, 0.09, 0, 0.45, 0.19);
  s.dye("#33241f").box(0.05, 0.035, 0.02, 0, 0.495, 0.235);
  for (const x of [-0.055, 0.055]) {
    s.dye("#33241f").box(0.028, 0.045, 0.012, x * 0.95, 0.525, 0.158);
    s.dye(fur).box(0.055, 0.17, 0.035, x, 0.58, 0.03);
    s.dye("#f7b7a3").box(0.028, 0.11, 0.012, x, 0.6, 0.05);
  }
}

type Hop = { from: THREE.Vector3; to: THREE.Vector3; t: number; time: number; h: number };

/** Hops along behind them, and rides in the front of the boat. */
export class Pet {
  readonly group = new THREE.Group();
  private body = new THREE.Group();
  private shade: THREE.Mesh;
  private hop: Hop | null = null;
  private yaw = 0;
  private goal = 0;
  private land = 0;
  private aboard = false;
  private rest = 0;
  /** 0 before they have met, 1 after. */
  size = 0;
  /** As many times its usual size as the person it follows. */
  scale = 1;
  /** Somewhere in particular to stand, and whether to jump for joy there. */
  mark: { x: number; z: number; joy: boolean } | null = null;

  constructor(scarf: string) {
    const s = new Solids();
    roo(s, scarf);
    const flat = new Solids();
    flat.dye("#c9c4bb", TAG.PAVE).lid(Array.from({ length: 14 }, (_, i) => [Math.cos(-i * 0.4488) * 0.2, Math.sin(-i * 0.4488) * 0.28] as const), 0);
    const mesh = new THREE.Mesh(s.geometry());
    this.shade = new THREE.Mesh(flat.geometry());
    for (const m of [mesh, this.shade]) moving(m);
    this.body.add(mesh);
    this.group.add(this.body, this.shade);
    this.group.visible = false;
  }

  /** Appear beside them. */
  meet(x: number, y: number, z: number) {
    this.group.position.set(x, y, z);
    this.hop = null;
    this.aboard = false;
  }

  /**
   * One step of keeping up. `me` is who to follow; `floor` gives the height of
   * the ground, or null where there is something in the way.
   */
  follow(dt: number, now: number, me: { x: number; y: number; z: number; yaw: number; afloat: boolean; still: number }, floor: (x: number, z: number) => number) {
    this.group.visible = this.size > 0.02;
    if (!this.group.visible) return;
    const at = this.group.position;
    const [dx, dz] = [at.x - me.x, at.z - me.z];
    const far = Math.hypot(dx, dz) / this.scale;
    this.land = Math.max(0, this.land - dt * 6);
    this.rest += dt;
    const bow = () => new THREE.Vector3(me.x + Math.sin(me.yaw) * 0.5, me.y + 0.1, me.z + Math.cos(me.yaw) * 0.5);
    if (this.hop) {
      const h = this.hop;
      // The boat may have moved on while they were in the air.
      if (this.aboard) h.to.copy(bow());
      h.t = Math.min(1, h.t + dt / h.time);
      at.lerpVectors(h.from, h.to, h.t);
      at.y += 4 * h.h * h.t * (1 - h.t);
      if (h.t === 1) { this.hop = null; this.land = 1; this.rest = 0; }
    } else if (me.afloat) {
      if (this.aboard) { at.copy(bow()); at.y += 0.03 * Math.sin(now * 1.9); this.goal = me.yaw; } else if (far < 3.4) { this.aboard = true; this.leap(bow(), 0.42, 0.6); } else this.chase(me, dx, dz, far, floor);
    } else {
      this.aboard = false;
      if (this.mark) {
        const { x, z, joy } = this.mark;
        if (Math.hypot(x - at.x, z - at.z) > 0.15) this.leap(new THREE.Vector3(x, floor(x, z), z), 0.45, 0.7);
        else {
          if (joy && this.rest > 0.4) this.leap(at.clone(), 0.36, 0.42);
          this.goal = me.yaw - (joy ? 0.15 : -0.2);
        }
      } else if (far > 1.35 && this.rest > 0.03) this.chase(me, dx, dz, far, floor);
      else if (far < 0.42 && this.rest > 0.1) this.leap(this.beside(me, dx || 0.1, dz || 0.1, 0.85, floor), 0.3, 0.3);
      // Looks where they look once everyone has stopped.
      else if (me.still > 0.7) this.goal = me.yaw + 0.2;
    }
    this.yaw += Math.atan2(Math.sin(this.goal - this.yaw), Math.cos(this.goal - this.yaw)) * (1 - Math.exp(-dt * 12));
    this.pose(now, floor(at.x, at.z));
  }

  private beside(me: { x: number; z: number }, dx: number, dz: number, r: number, floor: (x: number, z: number) => number) {
    // Straight towards them, or round to one side if there is a wall there.
    const a = Math.atan2(dx, dz);
    const mine = floor(this.group.position.x, this.group.position.z);
    for (const turn of [0, 0.7, -0.7, 1.4, -1.4, 2.2, -2.2]) {
      const [x, z] = [me.x + Math.sin(a + turn) * r * this.scale, me.z + Math.cos(a + turn) * r * this.scale];
      const y = floor(x, z);
      if (y < mine + 1.2 * this.scale) return new THREE.Vector3(x, y, z);
    }
    return new THREE.Vector3(me.x, floor(me.x, me.z), me.z);
  }

  private chase(me: { x: number; z: number }, dx: number, dz: number, far: number, floor: (x: number, z: number) => number) {
    const end = this.beside(me, dx, dz, 0.85, floor);
    const at = this.group.position;
    // In its own size: the bigger it is, the further it gets in the same time.
    const gap = Math.hypot(end.x - at.x, end.z - at.z) / this.scale;
    const reach = far < 6 ? Math.min(gap, 2.3) : gap * 0.72;
    const k = reach / (gap || 1);
    const [x, z] = [at.x + (end.x - at.x) * k, at.z + (end.z - at.z) * k];
    this.leap(k > 0.99 ? end : new THREE.Vector3(x, floor(x, z), z), far < 6 ? 0.2 + reach * 0.045 : 0.4 + Math.min(0.5, reach * 0.02), far < 6 ? 0.3 + reach * 0.1 : 2 + reach * 0.16);
  }

  private leap(to: THREE.Vector3, time: number, high: number) {
    const from = this.group.position.clone();
    this.goal = Math.atan2(to.x - from.x, to.z - from.z);
    const up = Math.max(high * this.scale, Math.abs(to.y - from.y) * 0.6 + 0.2);
    this.hop = { from, to, t: 0, time, h: up };
  }

  private pose(now: number, ground: number) {
    const t = this.hop?.t ?? null;
    const press = this.land * 0.28 + (t === null ? 0.02 * Math.sin(now * 2.6) : 0);
    const tall = 1 - press + (t === null ? 0 : 0.12 * Math.sin(Math.PI * t));
    const k = this.scale * this.size * (1 + 0.4 * Math.sin(Math.PI * this.size));
    this.body.scale.set((1 + (1 - tall) * 0.5) * k, tall * k, (1 + (1 - tall) * 0.5) * k);
    this.body.rotation.set(t === null ? 0 : 0.5 * Math.cos(Math.PI * t) * -0.6, this.yaw, 0, "YXZ");
    const above = Math.max(0, this.group.position.y - ground);
    this.shade.visible = !this.aboard && ground > 0.02 && above < 3 * this.scale;
    this.shade.position.y = ground - this.group.position.y + 0.014 * this.scale;
    this.shade.rotation.y = this.yaw;
    this.shade.scale.setScalar(k * (1 - Math.min(0.75, (above * 0.4) / this.scale)));
  }

  dispose() {
    this.group.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
  }
}
