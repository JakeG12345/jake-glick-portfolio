import * as THREE from "three";
import { cross, len, Solids, sub, TAG, type V3 } from "../sydney/solids";
import { moving } from "./paint";

// The little person: a paper cut-out version of Jake. To put someone else in,
// change LOOK, or redraw a piece below. Everything else only asks for a pose
// and for how much colour each part has.

/** What each place on the map gives them. They begin as a blank figure: four of these are coloured in, and the rest are put on. The pet walks by itself. */
export const PARTS = ["head", "tie", "phones", "trousers", "shoes", "belt", "jacket", "pack", "stripes", "book", "hat", "pet"] as const;
export type Part = (typeof PARTS)[number];
/** The most colour a part has before it is earned. */
export const WASH = 0.34;

const LOOK = {
  skin: "#f3c4a0", cheek: "#ee9a84", hair: "#33241f",
  jacket: "#27407f", tie: "#5fb2ea", trousers: "#1fa565", shoes: "#e5383b",
  belt: "#ff6a33", pack: "#a06bf2", phones: "#25d366", book: "#4a5cff", hat: "#ffd21a",
  stripes: ["#ff5b8a", "#ffc933", "#2fb7c4"],
};
const LINE = "#16203a";
const PAPER = "#ffffff";

/** How tall they stand, hair included. */
export const TALL = 1.28;
const HIP = 0.3;
const SHOULDER = 0.6;
const NECK = 0.68;
const HEAD = 0.27;

type Run = { part: Part | null; from: number; to: number; rgb: THREE.Vector3 };
const rgb = (hex: string) => { const n = parseInt(hex.slice(1), 16); return new THREE.Vector3(n >> 16, (n >> 8) & 255, n & 255); };

/**
 * One moving piece, remembering which corners belong to which part so they can
 * be coloured in later. Its tag tells the ink to shade it with straight strokes
 * that go along with the body.
 */
export function piece(draw: (paint: (part: Part | null, hex: string) => Solids) => void) {
  const s = new Solids();
  const runs: Run[] = [];
  const close = () => { if (runs.length) runs[runs.length - 1].to = s.corners; };
  draw((part, hex) => {
    close();
    runs.push({ part, from: s.corners, to: s.corners, rgb: rgb(hex) });
    return s.dye(part ? PAPER : hex, TAG.ACCENT);
  });
  close();
  return { mesh: moving(new THREE.Mesh(s.geometry())), runs };
}

/** Give one part of a piece some of its colour, from 0 (blank paper) to 1. */
export function tinted({ mesh, runs }: ReturnType<typeof piece>, part: Part, k: number) {
  const info = mesh.geometry.attributes.info as THREE.BufferAttribute;
  for (const run of runs) {
    if (run.part !== part) continue;
    const [r, g, b] = [run.rgb.x, run.rgb.y, run.rgb.z].map((c) => Math.round(255 + (c - 255) * k));
    for (let i = run.from; i < run.to; i += 1) {
      info.array[i * 4 + 1] = r;
      info.array[i * 4 + 2] = g;
      info.array[i * 4 + 3] = b;
    }
    info.needsUpdate = true;
  }
}

export const blob = (s: Solids, x: number, y: number, z: number, rx: number, ry: number, rz: number, seg = 14, rows = 9) =>
  s.patch(seg, rows, (u, v) => {
    const [a, b] = [u * Math.PI * 2, (v - 0.5) * Math.PI];
    return [x + Math.sin(a) * Math.cos(b) * rx, y + Math.sin(b) * ry, z + Math.cos(a) * Math.cos(b) * rz];
  });

/** A pointed tuft from a round base to a tip. */
function tuft(s: Solids, base: V3, tip: V3, r: number) {
  const axis = sub(tip, base);
  let side = cross(axis, [0, 1, 0]);
  if (len(side) < 1e-4) side = [1, 0, 0];
  const l = len(side);
  side = [side[0] / l, side[1] / l, side[2] / l];
  const up = cross(side, axis);
  const k = len(up);
  const ring = Array.from({ length: 6 }, (_, i): V3 => {
    const [c, d] = [Math.cos((i / 6) * Math.PI * 2) * r, (Math.sin((i / 6) * Math.PI * 2) * r) / k];
    return [base[0] + side[0] * c + up[0] * d, base[1] + side[1] * c + up[1] * d, base[2] + side[2] * c + up[2] * d];
  });
  ring.forEach((p, i) => s.tri(p, ring[(i + 1) % 6], tip));
}

/** Width and depth of the body at each height. */
const BODY: [y: number, rx: number, rz: number][] = [[0.25, 0.185, 0.145], [0.36, 0.165, 0.13], [0.5, 0.172, 0.13], [0.6, 0.165, 0.118], [0.66, 0.11, 0.092], [0.7, 0.07, 0.07]];
function girth(y: number) {
  const i = Math.max(1, BODY.findIndex((b) => b[0] >= y));
  const [a, b] = [BODY[i - 1], BODY[i]];
  const t = Math.max(0, Math.min(1, (y - a[0]) / (b[0] - a[0])));
  return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}
/** A strip wrapped round the front of the body. Half-widths are angles. */
const front = (s: Solids, y0: number, y1: number, half0: number, half1: number, out: number, turn = 0) =>
  s.patch(8, 6, (u, v) => {
    const y = y0 + (y1 - y0) * v;
    const a = turn + (u - 0.5) * 2 * (half0 + (half1 - half0) * v);
    const [rx, rz] = girth(y);
    return [Math.sin(a) * (rx + out), y, Math.cos(a) * (rz + out)];
  });

/** A point on the head: round from the nose, and up from the ears. */
const onHead = (a: number, b: number, r = HEAD): V3 => [Math.sin(a) * Math.cos(b) * r, Math.sin(b) * r * 0.96, Math.cos(a) * Math.cos(b) * r];

/** Where the hair stops, going round from the middle of the fringe to the nape. */
const HAIRLINE = [[0, 0.3], [0.62, 0.24], [0.86, 0.02], [1.45, 0.0], [1.75, -0.36], [3.15, -0.62]];
function hairline(a: number) {
  const w = Math.abs(a);
  const i = Math.max(1, HAIRLINE.findIndex((h) => h[0] >= w));
  const [p, q] = [HAIRLINE[i - 1], HAIRLINE[i]];
  const jag = w < 0.8 ? 0.1 * Math.abs((((a * 2.3 + 10.35) % 1) + 1) % 1 - 0.5) * 2 - 0.05 : 0;
  return p[1] + ((q[1] - p[1]) * (w - p[0])) / (q[0] - p[0]) + jag;
}

export type Pose = {
  /** 0 to 1 through a hop, or null when standing. */
  hop: number | null;
  /** Which leg leads. */
  lead: 1 | -1;
  /** Flying from one place to another: 0 to 1. */
  leap: number | null;
  /** Extra squash from landing, 1 at the moment of landing. */
  land: number;
  /** How fast, 0 to 1. */
  speed: number;
  /** Standing in the paper boat, 0 to 1. */
  afloat: number;
  /** Seconds since they last moved. */
  still: number;
  /** Arms in the air, 0 to 1. */
  joy: number;
  /** Sprinting, 0 to 1. */
  dash: number;
  /** Sitting on the kangaroo, 0 to 1. */
  ride: number;
  /** Picked up by the scruff of the neck, 0 to 1. */
  held: number;
  /** Pulled back in the slingshot, 0 to 1. */
  pull: number;
  /** How far their head is turned, to look at whoever is watching. */
  look: number;
  time: number;
};

export class Person {
  /** Stands at the feet, faces +z. */
  readonly group = new THREE.Group();
  readonly boat: THREE.Mesh;
  /** Strokes of the pen behind someone going very fast. */
  private streaks: THREE.Mesh;
  private lift = new THREE.Group();
  private head = new THREE.Group();
  private eyes: THREE.Mesh;
  private arms: THREE.Group[] = [];
  private legs: THREE.Group[] = [];
  private pieces: ReturnType<typeof piece>[] = [];
  private worn = new Map<Part, THREE.Mesh[]>();
  private colour = new Map<Part, number>(PARTS.map((p) => [p, 0]));

  constructor() {
    const add = (parent: THREE.Object3D, draw: Parameters<typeof piece>[0]) => {
      const p = piece(draw);
      this.pieces.push(p);
      parent.add(p.mesh);
      return p.mesh;
    };
    /** Something they only have once they have earned it. It grows from the point given. */
    const wear = (part: Part, parent: THREE.Object3D, from: V3, draw: (paint: (hex: string) => Solids) => void) => {
      const mesh = add(parent, (paint) => draw((hex) => paint(null, hex)));
      mesh.geometry.translate(-from[0], -from[1], -from[2]);
      mesh.position.set(...from);
      mesh.visible = false;
      this.worn.set(part, [...(this.worn.get(part) ?? []), mesh]);
    };
    this.group.add(this.lift);

    add(this.lift, (paint) => {
      paint("jacket", LOOK.jacket).patch(22, 14, (u, v) => {
        const y = BODY[0][0] + (NECK - BODY[0][0]) * v;
        const [rx, rz] = girth(y);
        return [Math.sin(u * Math.PI * 2) * rx, y, Math.cos(u * Math.PI * 2) * rz];
      });
      front(paint(null, PAPER), 0.38, 0.665, 0.05, 0.62, 0.006);
    });
    wear("tie", this.lift, [0, 0.62, 0.12], (paint) => {
      front(paint(LOOK.tie), 0.375, 0.62, 0.19, 0.1, 0.02);
      front(paint(LOOK.tie), 0.62, 0.66, 0.2, 0.26, 0.026);
    });
    // A jiu-jitsu belt, tied over the jacket.
    wear("belt", this.lift, [0, 0.35, 0], (paint) => {
      const belt = paint(LOOK.belt);
      belt.patch(24, 2, (u, v) => {
        const [rx, rz] = girth(0.36);
        const puff = 0.022 + 0.012 * Math.sin(v * Math.PI);
        return [Math.sin(u * Math.PI * 2) * (rx + puff), 0.325 + v * 0.062, Math.cos(u * Math.PI * 2) * (rz + puff)];
      });
      blob(belt, 0, 0.356, 0.168, 0.04, 0.034, 0.026, 8, 6);
      belt.beam([-0.01, 0.35, 0.17], [-0.075, 0.21, 0.185], 0.04, 0.014).beam([0.01, 0.35, 0.17], [0.07, 0.2, 0.185], 0.04, 0.014);
    });
    wear("pack", this.lift, [0, 0.5, -0.1], (paint) => {
      const pack = paint(LOOK.pack);
      pack.box(0.27, 0.27, 0.1, 0, 0.36, -0.185).box(0.29, 0.07, 0.125, 0, 0.6, -0.182);
      for (const x of [-0.1, 0.1]) pack.beam([x, 0.645, -0.1], [x * 1.08, 0.625, 0.1], 0.036, 0.016).beam([x * 1.08, 0.625, 0.1], [x * 1.22, 0.42, 0.128], 0.034, 0.016);
      paint("#ffd34d").box(0.17, 0.11, 0.03, 0, 0.39, -0.245);
    });

    for (const side of [-1, 1]) {
      const leg = new THREE.Group();
      leg.position.set(side * 0.082, HIP, 0);
      add(leg, (paint) => {
        paint("trousers", LOOK.trousers).cyl(0.078, 0.07, 0.24, 0, -0.23, 0, 12);
        const shoe = paint("shoes", LOOK.shoes);
        blob(shoe, 0, -0.232, 0.028, 0.076, 0.062, 0.115, 12, 7);
        paint(null, PAPER).prism(Array.from({ length: 14 }, (_, i) => { const a = -(i / 14) * Math.PI * 2; return [Math.cos(a) * 0.08, 0.028 + Math.sin(a) * 0.12] as const; }), -0.3, -0.262);
      });
      this.legs.push(leg);
      this.lift.add(leg);

      const arm = new THREE.Group();
      arm.position.set(side * 0.158, SHOULDER, 0);
      add(arm, (paint) => {
        const sleeve = paint("jacket", LOOK.jacket);
        blob(sleeve, 0, 0, 0, 0.062, 0.062, 0.062, 10, 6);
        sleeve.cyl(0.056, 0.05, 0.2, 0, -0.2, 0, 10);
        blob(paint("head", LOOK.skin), 0, -0.235, 0.004, 0.047, 0.05, 0.047, 10, 7);
      });
      // Bands on the sleeves, in the colours of the old projects.
      wear("stripes", arm, [0, -0.1, 0], (paint) => LOOK.stripes.forEach((hex, i) => paint(hex).cyl(0.0615, 0.063, 0.043, 0, -0.082 - i * 0.043, 0, 12)));
      // One hand is for waving, the other for a book.
      if (side < 0) wear("book", arm, [0.01, -0.24, 0.05], (paint) => {
        paint(LOOK.book).box(0.2, 0.25, 0.018, 0.02, -0.36, 0.082).box(0.2, 0.25, 0.018, 0.02, -0.36, 0.036).box(0.016, 0.25, 0.064, -0.072, -0.36, 0.059);
        paint(PAPER).box(0.18, 0.234, 0.03, 0.024, -0.352, 0.059);
        for (let i = 0; i < 4; i += 1) paint("#ffd34d").box(0.024, 0.035 + i * 0.027, 0.008, -0.03 + i * 0.036, -0.295, 0.092);
      });
      this.arms.push(arm);
      this.lift.add(arm);
    }

    this.head.position.y = NECK;
    this.lift.add(this.head);
    const skull = new THREE.Group();
    skull.position.y = HEAD * 0.92;
    this.head.add(skull);
    add(skull, (paint) => {
      const skin = paint("head", LOOK.skin);
      blob(skin, 0, 0, 0, HEAD, HEAD * 0.96, HEAD, 22, 13);
      for (const x of [-1, 1]) blob(skin, x * HEAD * 0.98, -0.03, 0, 0.034, 0.055, 0.045, 8, 6);
      blob(skin, ...onHead(0, -0.13, HEAD * 0.99), 0.024, 0.02, 0.022, 8, 5);
      // Painted flat on the face, so that they do not show at all until there is some colour in them.
      for (const x of [-1, 1]) paint("head", LOOK.cheek).patch(12, 2, (u, v) => onHead(x * 0.6 - Math.sin(u * Math.PI * 2) * 0.15 * (1 - v), -0.29 + Math.cos(u * Math.PI * 2) * 0.1 * (1 - v), HEAD * 1.006));
      const line = paint(null, LINE);
      // Lower on the outside, which reads as friendly. The other way round looks cross.
      for (const x of [-1, 1]) line.beam(onHead(x * 0.2, 0.255, HEAD * 1.005), onHead(x * 0.37, 0.25, HEAD * 1.005), 0.015, 0.022).beam(onHead(x * 0.37, 0.25, HEAD * 1.005), onHead(x * 0.53, 0.18, HEAD * 1.005), 0.015, 0.02);
      for (let i = 0; i < 6; i += 1) {
        const at = (t: number) => onHead((t - 0.5) * 0.62, -0.37 - 0.13 * Math.sin(t * Math.PI), HEAD * 1.004);
        line.beam(at(i / 6), at((i + 1) / 6), 0.013);
      }
      // Dark hair with a heavy, choppy fringe.
      const hair = paint("head", LOOK.hair);
      hair.patch(44, 9, (u, v) => {
        const a = (u - 0.5) * Math.PI * 2;
        const low = hairline(a);
        const b = low + (Math.PI / 2 - low) * v;
        const thick = 1.035 + 0.085 * Math.min(1, v * 5) + 0.03 * Math.sin(a * 5 + b * 3) * v * (1 - v) * 4;
        return onHead(a, b, HEAD * thick);
      });
      const tufts: [number, number, number, number, number][] = [
        [-0.42, 0.74, -0.62, 0.19, 0.1], [0, 0.76, -0.14, 0.15, 0.105], [0.44, 0.74, 0.34, 0.18, 0.1], [0.84, 0.6, 0.86, 0.12, 0.08], [-0.86, 0.6, -0.98, 0.13, 0.08],
        // One that never lies flat.
        [0.6, 1.3, 1.2, 1.06, 0.08],
      ];
      for (const [a, b, a2, b2, r] of tufts) tuft(hair, onHead(a, b, HEAD * 1.05), onHead(a2, b2, HEAD * 1.27), r);
    });
    wear("phones", skull, [0, HEAD * 0.4, 0], (paint) => {
      const phones = paint(LOOK.phones);
      // The band leans back, clear of the tuft.
      for (let i = 0; i < 16; i += 1) {
        const at = (t: number): V3 => { const a = Math.PI * (0.02 + 0.96 * t); return [Math.cos(a) * HEAD * 1.17, Math.sin(a) * HEAD * 1.2, -0.02 - 0.05 * Math.sin(a)]; };
        phones.beam(at(i / 16), at((i + 1) / 16), 0.05, 0.026);
      }
      for (const x of [-1, 1]) blob(phones, x * HEAD * 1.14, -0.015, -0.01, 0.048, 0.088, 0.082, 12, 8);
      for (const x of [-1, 1]) blob(paint(LINE), x * HEAD * 1.03, -0.015, -0.01, 0.035, 0.094, 0.088, 12, 8);
    });
    // A hard hat, pushed back far enough to keep the fringe.
    wear("hat", skull, [0, HEAD * 0.75, 0], (paint) => {
      const low = (a: number) => 0.42 + 0.2 * Math.cos(a);
      const on = (a: number, b: number, r: number): V3 => [Math.sin(a) * Math.cos(b) * HEAD * r, Math.sin(b) * HEAD * r * 0.97, Math.cos(a) * Math.cos(b) * HEAD * r];
      paint(LOOK.hat).patch(30, 8, (u, v) => { const a = (u - 0.5) * Math.PI * 2; return on(a, low(a) + (Math.PI / 2 - low(a)) * v, 1.3 + 0.14 * (1 - v) ** 3); });
      // The brim, wider over the eyes.
      const brim = paint("#f2b90c");
      for (const y of [0, 0.022]) brim.patch(30, 1, (u, v) => { const a = (u - 0.5) * Math.PI * 2; const p = on(a, low(a) + 0.02, 1.42 + v * (0.09 + 0.15 * Math.max(0, Math.cos(a)) ** 2)); return [p[0], p[1] + y - v * 0.02, p[2]]; });
      brim.patch(30, 1, (u, v) => { const a = (u - 0.5) * Math.PI * 2; const p = on(a, low(a) + 0.02, 1.51 + 0.15 * Math.max(0, Math.cos(a)) ** 2); return [p[0], p[1] - 0.02 + v * 0.022, p[2]]; });
      // Three ridges from front to back.
      const ridge = paint("#ffe268");
      for (const x of [-0.3, 0, 0.3]) ridge.patch(6, 18, (u, v) => {
        const [side, c] = [x - (u - 0.5) * (x ? 0.11 : 0.17), 0.86 + v * 1.8];
        const r = HEAD * (1.31 + 0.05 * Math.sqrt(Math.max(0, 1 - (u * 2 - 1) ** 2)));
        return [Math.sin(side) * r, Math.cos(side) * Math.sin(c) * r * 0.97, Math.cos(side) * Math.cos(c) * r];
      });
    });
    this.eyes = add(skull, (paint) => {
      const line = paint(null, LINE);
      for (const x of [-1, 1]) blob(line, ...onHead(x * 0.34, 0, HEAD * 0.985), 0.031, 0.046, 0.022, 10, 7);
      for (const x of [-1, 1]) blob(paint(null, PAPER), ...onHead(x * 0.34 + 0.035, 0.07, HEAD * 1.055), 0.01, 0.012, 0.008, 6, 4);
    });

    // A folded paper boat for crossing the harbour.
    const hull = piece((paint) => {
      const s = paint(null, PAPER);
      const [bow, stern]: V3[] = [[0, 0.3, 0.92], [0, 0.3, -0.92]];
      const [keelF, keelB]: V3[] = [[0, -0.12, 0.5], [0, -0.12, -0.5]];
      for (const m of [1, -1]) {
        const rim: V3 = [0.36 * m, 0.16, 0];
        const inner: V3 = [0.2 * m, 0.02, 0];
        const faces: [V3, V3, V3][] = [[keelF, bow, rim], [keelB, keelF, rim], [stern, keelB, rim], [bow, inner, rim], [stern, rim, inner]];
        for (const [a, b, c] of faces) { if (m > 0) s.tri(a, c, b); else s.tri(a, b, c); }
      }
      s.quad([0, 0.3, 0.92], [0.2, 0.02, 0], [0, 0.3, -0.92], [-0.2, 0.02, 0]);
    });
    const dashes = piece((paint) => {
      const pen = paint(null, LINE);
      const rows = [[-0.36, 0.3, 1.5], [0.4, 0.44, 1.15], [-0.3, 0.72, 0.95], [0.34, 0.86, 1.6], [-0.38, 1.08, 1.3], [0.26, 1.24, 0.85], [0.04, 0.12, 0.9]];
      // Pointed at the far end, like a flick of the wrist.
      for (const [x, y, l] of rows) for (const [w, h] of [[0.017, 0], [0, 0.017]]) pen.tri([x - w, y - h, -0.34], [x + w, y + h, -0.34], [x, y, -0.34 - l]);
    });
    this.streaks = dashes.mesh;
    this.streaks.visible = false;
    this.group.add(this.streaks);

    this.boat = hull.mesh;
    this.boat.visible = false;
    this.group.add(this.boat);
  }

  /** Give a part some of its colour, from 0 (blank paper) to 1. */
  tint(part: Part, amount: number) {
    if (Math.abs((this.colour.get(part) ?? 0) - amount) < 0.004) return;
    this.colour.set(part, amount);
    const k = Math.max(0, Math.min(1, amount));
    const worn = this.worn.get(part);
    if (worn) {
      // Pops on, a little too big at first.
      const t = Math.max(0, (k - WASH) / (1 - WASH));
      for (const mesh of worn) {
        mesh.visible = t > 0.02;
        mesh.scale.setScalar(Math.max(0.01, (1 - (1 - t) ** 3) * (1 + 0.45 * Math.sin(Math.PI * t))));
      }
      return;
    }
    this.pieces.forEach((p) => tinted(p, part, k));
  }

  pose(p: Pose) {
    const { hop, leap, time, afloat, dash, ride, held, pull } = p;
    const air = hop === null ? 0 : Math.sin(Math.PI * hop);
    const breath = Math.sin(time * 2.3);
    const idle = hop === null && leap === null && !held && !pull;
    // Squash on the ground, stretch on the way up.
    const press = Math.max(p.land * 0.34, pull * 0.3, hop === null ? 0 : 0.2 * Math.max(0, 1 - hop * 7) + 0.14 * Math.max(0, (hop - 0.9) * 10));
    const tall = 1 - press + (hop === null ? 0 : 0.07 * Math.max(0, Math.sin(Math.PI * 2 * hop))) + (leap === null ? 0 : 0.1 * Math.sin(Math.PI * leap)) + (idle ? 0.012 * breath : 0) + 0.06 * held;
    this.lift.scale.set(1 + (1 - tall) * 0.55, tall, 1 + (1 - tall) * 0.55);
    this.lift.rotation.x = (leap === null ? (hop === null ? 0 : 0.12 + 0.12 * p.speed + 0.24 * dash) : 0.35 * Math.sin(Math.PI * leap)) - 0.42 * pull;
    this.lift.rotation.z = (idle && afloat && !ride ? Math.sin(time * 1.3) * 0.05 : 0) + held * 0.12 * Math.sin(time * 5.2);
    this.lift.position.y = afloat * 0.02;

    // A wave now and then for anyone who is just looking.
    const turn = (time * 0.13) % 1;
    const wave = idle && p.still > 1.2 && turn < 0.26 ? Math.sin((turn / 0.26) * Math.PI) ** 0.5 : 0;
    this.arms.forEach((arm, i) => {
      const side = i ? 1 : -1;
      const out = leap === null ? 0.16 + air * (1.15 - 0.75 * dash) + 0.03 * breath + afloat * 0.5 * (1 - ride) : 0.3 + 2.45 * Math.sin(Math.PI * Math.min(1, leap * 1.3 + 0.08)) ** 0.7;
      const swing = (hop === null ? 0 : -side * p.lead * (0.5 + 0.8 * dash) * Math.cos(Math.PI * hop)) + pull * 1.25;
      const w = Math.max(p.joy, i ? wave : 0, held);
      arm.rotation.set(swing * (1 - w), 0, side * (out * (1 - w) + w * (2.55 - 0.45 * p.joy + 0.32 * Math.sin(time * 11 + 2 * i * p.joy))));
      if (!ride) return;
      // One hand always holds on to the scarf. The far one, clear of their face, goes up in the air to wave, to cheer and at full speed.
      const up = i ? Math.max(w, p.speed * dash) : 0;
      const x = (-1.05 + 0.1 * breath) * (1 - up) + (-2.3 + 0.3 * Math.sin(time * 12)) * up;
      arm.rotation.x += (x - arm.rotation.x) * ride;
      arm.rotation.z += (side * (0.12 + 0.3 * up) - arm.rotation.z) * ride;
    });
    this.legs.forEach((leg, i) => {
      const side = i ? 1 : -1;
      const split = hop === null ? 0 : side * p.lead * (0.75 + 0.4 * dash) * air;
      leg.rotation.set((leap === null ? -split + air * 0.12 : 0.5 * Math.sin(Math.PI * leap) + side * 0.16) * (1 - ride) - 0.5 * ride + held * 0.5 * Math.sin(time * 9 + i * Math.PI) - 0.3 * pull, 0, side * (0.03 + 0.82 * ride));
      leg.position.y = HIP + (hop === null ? 0 : air * 0.03);
    });
    // Standing still, they look up at whoever is watching.
    this.head.rotation.set((leap === null ? 0 : -0.3 * Math.sin(Math.PI * leap)) + (hop === null ? 0.02 * breath - 0.17 * Math.min(1, p.still * 3) : -0.08 * p.speed - 0.1 * air - 0.22 * dash) + 0.3 * pull, p.look + (idle && !wave ? 0.24 * Math.sin(time * 0.5) * Math.min(1, p.still * 0.4) * (1 - 0.6 * ride) : 0), wave * -0.12);
    const blink = (time * 0.31) % 1;
    this.eyes.scale.y = blink < 0.035 ? 0.12 : 1;
    // They come and go with every stride.
    const rush = dash * (0.55 + 0.45 * Math.abs(Math.sin(time * 9.5)));
    this.streaks.visible = rush > 0.05;
    this.streaks.scale.set(1 + 0.5 * ride, 1 - 0.3 * ride, rush * (1 + 0.9 * ride));
    this.streaks.position.z = -0.5 * ride;
    this.boat.visible = afloat > 0.01;
    this.boat.scale.setScalar(Math.max(0.01, afloat));
  }

  dispose() {
    this.pieces.forEach((p) => p.mesh.geometry.dispose());
    this.boat.geometry.dispose();
    this.streaks.geometry.dispose();
  }
}
