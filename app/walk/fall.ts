import { Solids, TAG } from "../sydney/solids";
import { YAW, type Place } from "./places";
import { ball, mix } from "./shapes";

// The way down through the void under Sydney. The old projects hang in it one
// below the other, newest at the top, each a little further round than the one
// before. Nobody walks here: they fall from one to the next, or are thrown up
// again. This file knows where that takes them, and nothing about how it looks.

/** From one island to the one below, and from the middle of the void to each of them. */
export const DOWN = 8.8;
const ROUND = 7;
/** How far round the next one is. */
const TURN = 0.87;
const G = 30;
/** How far out they go to get past an island, and how far above one they come down on it. */
const PAST = 3.9;
const OVER = 1.5;

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const smooth = (t: number) => t * t * (3 - 2 * t);
const CIRCLE = Math.PI * 2;

/** Which way they face the void from, at a depth counted in islands. */
export function bearing(depth: number) {
  const i = Math.floor(depth);
  const f = depth - i;
  return YAW + TURN * (i + 0.4 * f + 0.6 * smooth(f));
}
/** A point at that depth: to the right of the middle of an island, and towards us. */
export function hanging(depth: number, right = 0, on = 0) {
  const a = bearing(depth);
  const [c, s] = [Math.cos(a), Math.sin(a)];
  return { x: s * (ROUND + on) + c * right, y: -depth * DOWN, z: c * (ROUND + on) - s * right, yaw: a };
}

export class Fall {
  /** How high their feet are, and how fast that changes. */
  y = 0;
  v = 0;
  /** The island they are on, or on their way to. */
  goal = 0;
  air = false;
  /** How far out from the islands they are, and how far over they have tumbled. */
  out = 0;
  flip = 0;
  /** On the way out of the void altogether: 1 up, -1 down into the light. */
  gone: 0 | 1 | -1 = 0;
  private up = false;
  private from = { y: 0, flip: 0, to: 0 };

  /** `last` is the lowest island there is to stand on. */
  constructor(readonly last: number) {}

  get depth() { return -this.y / DOWN; }
  /** How fast, from 0 to 1. */
  get rush() { return this.air ? clamp(Math.abs(this.v) / 34, 0, 1) : 0; }
  /** How far through a jump they look: crouched, stretched out, or feet first. */
  get pose() {
    if (!this.air) return null;
    if (this.v > 0) return 0.3;
    return this.gone ? 0.6 : 0.9 - 0.34 * clamp((this.y - this.end) / 4, 0, 1);
  }
  private get end() { return -this.goal * DOWN; }

  stand(i: number) {
    this.goal = clamp(Math.round(i) || 0, 0, this.last);
    this.y = this.end;
    this.v = this.out = this.flip = this.gone = 0;
    this.air = this.up = false;
  }

  /** In through the hole in the sea, a long way above the first one. */
  enter() {
    this.stand(0);
    this.y = 27;
    this.v = -20;
    this.air = true;
    this.from = { y: this.y, flip: 0, to: 2 * CIRCLE };
  }

  to(i: number) {
    const goal = clamp(i, 0, this.last);
    if (this.gone || (goal === this.goal && !this.air)) return;
    this.goal = goal;
    this.set();
  }

  /** Out of here: up through the hole, or down into the light under the last of them. */
  leave(way: 1 | -1) {
    this.gone = way;
    this.goal = way > 0 ? 0 : this.last + 1;
    this.set();
  }

  private set() {
    this.up = this.gone > 0 || this.end > this.y;
    // One tumble for every island or so, and always the right way up at the end.
    const turns = this.up ? 0 : Math.max(1, Math.round(((this.y - this.end) / DOWN) * 0.7));
    this.from = { y: this.y, flip: this.flip, to: CIRCLE * Math.max(Math.ceil(this.flip / CIRCLE - 0.05), Math.round(this.flip / CIRCLE + turns)) };
    if (!this.air && !this.up) this.v = 5.4;
    this.air = true;
  }

  /** `hold` keeps them going the way they are going. True when they land. */
  step(dt: number, hold: number) {
    if (!this.air) {
      this.out *= Math.exp(-dt * 9);
      return false;
    }
    if (!this.gone) {
      if (hold > 0 && !this.up && this.goal < this.last && this.y - this.end < 5.5) this.to(this.goal + 1);
      if (hold < 0 && this.up && this.goal > 0 && this.end - this.y < 3) this.to(this.goal - 1);
    }
    const { end } = this;
    if (this.gone > 0) this.v = Math.min(62, Math.max(this.v, 9) + 60 * dt);
    else if (this.up) {
      // Just hard enough to come down on it.
      const more = end + OVER - this.y;
      this.v = more > 0.02 ? Math.min(46, Math.sqrt(2 * G * more)) : 0;
      if (more <= 0.02) this.up = false;
    } else this.v = Math.max(this.v - G * dt, -clamp(17 + (3 * (this.y - end)) / DOWN, 19, 44));
    this.y += this.v * dt;
    const clear = this.up ? this.y < end + 0.2 : this.y - end > 3.4;
    this.out += ((this.gone || clear ? PAST : 0) - this.out) * (1 - Math.exp(-dt * 8));
    const whole = this.from.y - end;
    // A fall covers more ground the longer it lasts, so this turns them evenly.
    const t = whole ? Math.sqrt(clamp((this.from.y - this.y) / whole, 0, 1)) : 1;
    this.flip = this.from.flip + (this.from.to - this.from.flip) * smooth(t);
    if (this.gone || this.v >= 0 || this.y > end) return false;
    this.y = end;
    this.v = this.flip = 0;
    this.air = false;
    return true;
  }
}

/** The way they fall, marked with a string of lights from each island to the next. */
export function lights(places: Place[], right: number, on: number) {
  const s = new Solids();
  for (let i = 0; i < places.length - 1; i += 1) {
    const n = 22;
    for (let k = 1; k < n; k += 1) {
      const f = k / n;
      const { x, y, z } = hanging(i + f, right, on + PAST * Math.min(1, 1.9 * Math.sin(Math.PI * f)));
      ball(s.dye(mix(places[i].colour, places[i + 1].colour, f), TAG.FRAME), x, y + 1.1 * (1 - f) * Math.min(1, f * 8), z, 0.055 + 0.03 * (k % 2), undefined, undefined, 6, 4);
    }
  }
  return s.geometry();
}
