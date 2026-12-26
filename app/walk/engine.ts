import * as THREE from "three";
import type { StopInfo } from "../explore/geography";
import { buildCity, sail, type City } from "../sydney/city";
import { Painter, type StyleDef } from "../sydney/painter";
import { pictureMaterial, pictureTexture } from "../sydney/picture";
import { Solids, TAG } from "../sydney/solids";
import { INK } from "../sydney/styles/ink";
import { Fireworks } from "./fireworks";
import { AREA, buildGround, type Ground } from "./ground";
import { PARTS, Person, TALL, WASH } from "./person";
import { Pet } from "./pet";
import { buildPlaces, LOOKOUT, YAW, type Place } from "./places";

export type Hooks = {
  /** Arrived at a place, or left it (-1). */
  near: (place: number) => void;
  /** Places visited so far. */
  seen: (ids: string[]) => void;
  /** Called every frame with where they are. */
  move: (x: number, z: number) => void;
  /** The visitor has worked out how to move. */
  moved: () => void;
  /** Tapped the place they are already standing at. */
  pick: (place: number) => void;
  /** Everything has been seen and the fireworks have begun. */
  party: () => void;
};

type Spot = { x: number; z: number };
type Wish = { x: number; z: number; far: number };
type Hop = { x0: number; y0: number; z0: number; x1: number; y1: number; z1: number; t: number; time: number; h: number };
export type Saved = { seen: string[]; walked: number; at: [number, number] };

const rad = (d: number) => (d * Math.PI) / 180;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const ease = (t: number) => t * t * (3 - 2 * t);
const soft = (dt: number, rate: number) => 1 - Math.exp(-dt * rate);
/** The short way round from one heading to another. */
const swing = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

const UP = new THREE.Vector3(0, 1, 0);
/** Try straight on first, then bear round whatever is in the way. */
const TURNS = [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05, 1.4, -1.4];
/** How high a step they manage in a normal hop, and in a big jump. */
const CLIMB = 1.25;
const JUMP = 2.7;
/** Sights that add a little colour of their own when you pass them. */
const SIGHTS: [number, number][] = [[4.6, 3.8], [-3.6, -6], [-5.4, 25.9], [-4.4, -15.3], [-17.6, 10.5], [57.8, 36.7], [66.3, -1.9], [35.5, -14.7], [19.5, -1.1], [14.1, 45.6], [54.5, 42.3], [62.3, -23.7]];
const PRINTS = 44;

/** A little person hopping round Sydney, drawn in ink. */
export class Walk {
  readonly places: Place[];
  private painter: Painter;
  private city: City;
  private ground: Ground;
  private person = new Person();
  private pet: Pet;
  private camera = new THREE.PerspectiveCamera(42, 1, 0.4, 600);
  private style: StyleDef;
  private who = new THREE.Vector4();
  private sheets: { mesh: THREE.Mesh; material: THREE.ShaderMaterial }[] = [];
  private drops: THREE.Mesh[] = [];
  private bits: { mesh: THREE.Mesh; v: THREE.Vector3; life: number }[] = [];
  private prints: { mesh: THREE.Mesh; age: number[]; at: [number, number, number, number][]; next: number };

  private me = { x: 0, y: 0, z: 0, yaw: YAW, goal: YAW, lead: 1 as 1 | -1, land: 0, still: 0, run: 0, vx: 0, vz: 0, afloat: false, boat: 0, stuck: 0 };
  private hop: Hop | null = null;
  private leap: { from: THREE.Vector3; to: THREE.Vector3; t: number; time: number; peak: number } | null = null;
  private gift: { place: number; t: number } | null = null;
  private target: (Spot & { best: number; idle: number }) | null = null;
  private near = -1;
  private seen = new Set<number>();
  private sights = new Set<number>();
  private walked = 0;
  private colour = new Map(PARTS.map((p) => [p, 0]));

  private view = { x: 0, y: 0, z: 0, dist: 11, pitch: rad(24), turn: 0, tip: 0, zoom: 1, focus: 0, card: 0, right: 0, bottom: 0, intro: 1 };
  private inset = { right: 0, bottom: 0 };
  private keys = new Set<string>();
  private pointers = new Map<number, { x: number; y: number; x0: number; y0: number; at: number; touch: boolean; moved: boolean }>();
  private pinch = 0;
  private clock = { last: 0, now: 0 };
  private ratio = 1;
  private gaps: number[] = [];
  private frame = 0;
  private wake = 0;
  private calm: boolean;
  private off = new AbortController();
  private moved = false;
  private resting = false;
  private fireworks: Fireworks;
  /** The send-off: waiting for them to finish at the last place, on the way to the lookout, or watching. */
  private show: { stage: "wait" | "fly" | "watch"; t: number } | null = null;

  constructor(private host: HTMLElement, stops: StopInfo[], stones: string[], wall: string[], private hooks: Hooks, saved: Saved | null, private beat = 17) {
    this.calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const { places, plan } = buildPlaces(stops, stones);
    this.places = places;
    this.city = buildCity(plan);
    this.ground = buildGround(this.city.land);
    this.painter = new Painter({ city: this.city.group, field: this.city.field, zones: this.city.zones });
    this.painter.bearing = 75;
    this.style = { ...INK, id: "walk", sun: { up: 42, bearing: 75 }, glsl: `#define WALKER\n${INK.glsl}`, uniforms: { uWho: { value: this.who } } };
    host.appendChild(this.painter.renderer.domElement);
    this.camera.layers.enable(1);
    this.pet = new Pet(places.find((p) => p.part === "pet")?.colour ?? "#12b5ab");
    this.city.group.add(this.person.group, this.pet.group);

    places.forEach((p) => {
      this.drops.push(this.seenOnly(drop(p.colour)));
      if (!p.board) return;
      const { w, h, up, turn } = p.board;
      const images = p.stop.id === "project-graveyard" ? wall : p.stop.images;
      const many = p.stop.id === "project-graveyard" ? 12 : 4;
      const material = pictureMaterial(pictureTexture({ ...p.stop, images }, () => { this.wake = 2; }, [1200, Math.round((1200 * h) / w)], many), this.painter.uniforms.tD);
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
      const [c, d] = [Math.cos(YAW), Math.sin(YAW)];
      mesh.position.set(p.x + p.board.x * c + p.board.z * d, this.city.height(p.x, p.z) + up + h / 2, p.z - p.board.x * d + p.board.z * c);
      mesh.rotation.y = YAW + turn;
      mesh.translateZ(0.012);
      this.painter.sheets.add(mesh);
      this.sheets.push({ mesh, material });
    });

    this.fireworks = new Fireworks(places.map((p) => p.colour), this.painter.uniforms.tD, new THREE.Vector3(Math.cos(YAW), 0, -Math.sin(YAW)));
    this.painter.sheets.add(this.fireworks.group);

    const speck = new Solids();
    speck.dye("#ffffff").ball(0.09, 0, 0, 0, 1, 8, 6);
    const shape = speck.geometry();
    for (let i = 0; i < 16; i += 1) {
      const mesh = this.seenOnly(new THREE.Mesh(shape));
      mesh.visible = false;
      this.bits.push({ mesh, v: new THREE.Vector3(), life: 0 });
    }
    const marks = new Solids();
    for (let i = 0; i < PRINTS; i += 1) marks.dye("#ffffff", TAG.PAVE).lid(Array.from({ length: 10 }, (_, k) => [Math.cos(-k * 0.628), Math.sin(-k * 0.628)] as const), -5);
    this.prints = { mesh: this.seenOnly(new THREE.Mesh(marks.geometry())), age: Array(PRINTS).fill(99), at: Array.from({ length: PRINTS }, () => [0, -5, 0, 0]), next: 0 };

    // A few hops from the first place.
    [this.me.x, this.me.z] = [LOOKOUT.x, LOOKOUT.z];
    if (saved) {
      saved.seen.forEach((id) => { const i = places.findIndex((p) => p.stop.id === id); if (i >= 0) this.seen.add(i); });
      this.walked = saved.walked;
      [this.me.x, this.me.z] = saved.at;
      this.view.intro = 1;
    } else this.view.intro = this.calm ? 1 : 0;
    this.me.y = this.ground.under(this.me.x, this.me.z, 9);
    this.me.afloat = this.me.y < 0.02;
    this.me.boat = this.me.afloat ? 1 : 0;
    this.seen.forEach((i) => { this.drops[i].visible = false; });
    this.colours(99);
    this.resize();
    this.settle();
    this.listen();
    if (process.env.NODE_ENV === "development") Object.assign(window, { walk: this });
    this.frame = requestAnimationFrame(this.tick);
  }

  /** Drawn in the city but left out of its shadows, because it moves. */
  private seenOnly<T extends THREE.Mesh>(mesh: T) {
    mesh.layers.set(1);
    mesh.frustumCulled = false;
    this.city.group.add(mesh);
    return mesh;
  }

  // ---- What the page can ask for ----

  /** Leap to a place. */
  go(id: string) {
    const i = this.places.findIndex((p) => p.stop.id === id);
    if (i >= 0) this.fly(this.places[i].spot);
  }

  /** Leap to any point on the map. */
  fly(to: Spot) {
    const m = this.me;
    if (this.view.intro < 1) this.view.intro = 1;
    const far = Math.hypot(to.x - m.x, to.z - m.z);
    this.target = null;
    this.hop = null;
    this.touched();
    if (far < 0.6) { this.near = -2; return; }
    const spot = this.clear(to);
    const y = this.ground.under(spot.x, spot.z, 9);
    // High enough to pass over every roof on the way.
    let peak = 2.6 + far * 0.2;
    for (let t = 0.06; t < 0.95; t += 0.02) {
      const over = this.ground.top(m.x + (spot.x - m.x) * t, m.z + (spot.z - m.z) * t) + 0.7 - (m.y + (y - m.y) * t);
      peak = Math.max(peak, Math.min(16, over / (4 * t * (1 - t))));
    }
    m.goal = Math.atan2(spot.x - m.x, spot.z - m.z);
    m.afloat = false;
    this.leap = { from: new THREE.Vector3(m.x, m.y, m.z), to: new THREE.Vector3(spot.x, y, spot.z), t: this.calm ? 0.999 : 0, time: 0.95 + Math.min(1.75, far * 0.024), peak };
  }

  /** Leap to the lookout and let off the fireworks. */
  celebrate() {
    this.show = { stage: "fly", t: 0 };
    this.fly(LOOKOUT);
    // Already there: straight to the show.
    if (!this.leap) this.watchShow();
  }

  private watchShow() {
    this.show = { stage: "watch", t: 0 };
    this.keys.clear();
    const { x, z } = this.me;
    // The kangaroo is in the photo too.
    this.pet.mark = { x: x - 0.95 * Math.cos(YAW), z: z + 0.95 * Math.sin(YAW) };
    if (!this.calm) this.fireworks.start(this.clock.now);
    this.hooks.party();
  }

  private finale(dt: number) {
    const s = this.show;
    if (!s) return;
    s.t += dt;
    const m = this.me;
    if (s.stage === "wait") {
      // As soon as they set off from the last place, or once they have had a good look at it.
      if (!this.gift && !this.hop && !this.leap && !this.steering && !this.target && ((s.t > 1.5 && this.near === -1) || s.t > 9)) this.celebrate();
    } else if (s.stage === "fly") {
      if (!this.leap) this.watchShow();
    } else if (s.t > 44 || (s.t > 3 && Math.hypot(m.x - LOOKOUT.x, m.z - LOOKOUT.z) > 30)) {
      this.fireworks.stop(this.clock.now);
      this.pet.mark = null;
      this.show = null;
    } else if (this.view.card === 0 && s.t > 2) this.pet.mark = null;
    else if (!this.calm && !this.hop && !this.leap && !m.afloat && m.still > 0.35 && s.t < 30 && this.view.card > 0.4) {
      // Jumping for joy.
      m.goal = YAW + 0.1;
      this.hop = { x0: m.x, y0: m.y, z0: m.z, x1: m.x, y1: m.y, z1: m.z, t: 0, time: 0.46, h: 0.62 };
    }
  }

  /** Keep the middle of the picture clear of the panel at the side and the card at the bottom. */
  setInset(right: number, bottom: number) {
    this.inset = { right, bottom };
    this.wake = 2;
  }

  /** Stand still while something covers the city. */
  rest(on: boolean) {
    this.resting = on;
    this.keys.clear();
    this.pointers.clear();
    this.clock.last = performance.now();
  }

  get saved(): Saved {
    return { seen: [...this.seen].map((i) => this.places[i].stop.id), walked: Math.round(this.walked), at: [this.me.x, this.me.z] };
  }

  /** Move time on without drawing. Only the tests use this. */
  skip(seconds: number) {
    for (let t = 0; t < seconds; t += 1 / 60) { this.step(1 / 60); this.look(1 / 60); }
    this.draw(0);
  }

  // ---- Moving about ----

  /** The nearest free ground to a point, so nobody lands inside a building. */
  private clear(to: Spot): Spot {
    const x = clamp(to.x, AREA.x + 5, AREA.x + AREA.size - 7);
    const z = clamp(to.z, AREA.z + 5, AREA.z + AREA.size - 7);
    for (let r = 0; r < 6; r += 0.3) {
      for (let a = 0; a < 6.28; a += r ? 0.5 / r : 7) {
        const p = { x: x + Math.cos(a) * r, z: z + Math.sin(a) * r };
        const y = this.foot(p.x, p.z, 0.4);
        if (y !== null && y < 1.5) return p;
      }
    }
    return { x, z };
  }

  /** Height to stand at, or null if a wall is in the way. */
  private foot(x: number, z: number, from: number) {
    let y = this.ground.under(x, z, from);
    for (const [a, b] of [[0.17, 0], [-0.17, 0], [0, 0.17], [0, -0.17]]) {
      const side = this.ground.under(x + a, z + b, from);
      if (side > y + 0.55) return null;
      if (side > y && y > 0.02) y = side;
    }
    return y;
  }

  private floor = (x: number, z: number) => this.ground.under(x, z, 99);

  /** Is someone holding a key, or dragging a finger? */
  private get steering() {
    return this.keys.size > 0 || [...this.pointers.values()].some((p) => p.touch && p.moved);
  }

  private wish(): Wish | null {
    const m = this.me;
    const yaw = YAW + this.view.turn;
    let [right, on] = [0, 0];
    const held = (...k: string[]) => k.some((key) => this.keys.has(key));
    if (held("arrowright", "d")) right += 1;
    if (held("arrowleft", "a")) right -= 1;
    if (held("arrowup", "w")) on += 1;
    if (held("arrowdown", "s")) on -= 1;
    if (!right && !on && this.pointers.size === 1) {
      const [p] = this.pointers.values();
      if (p.touch && p.moved) {
        const [dx, dy] = [p.x - p.x0, p.y - p.y0];
        if (Math.hypot(dx, dy) > 14) [right, on] = [dx, -dy];
      }
    }
    if (right || on) {
      this.target = null;
      const l = Math.hypot(right, on);
      const [r, f] = [right / l, on / l];
      return { x: r * Math.cos(yaw) - f * Math.sin(yaw), z: -r * Math.sin(yaw) - f * Math.cos(yaw), far: Infinity };
    }
    if (!this.target) return null;
    const [dx, dz] = [this.target.x - m.x, this.target.z - m.z];
    const far = Math.hypot(dx, dz);
    if (far < 0.35) { this.target = null; return null; }
    return { x: dx / far, z: dz / far, far };
  }

  /** On the Bridge, keep to the road unless they jump off. */
  private lane(w: Wish): Wish {
    const m = this.me;
    if (m.y < 1.1 || !this.ground.deck(m.x, m.z)) return w;
    const [ax, az, px, pz] = [0.4514, -0.8923, -3.647, -5.96];
    const [dx, dz] = [m.x - px, m.z - pz];
    const across = dx * -az + dz * ax;
    if (Math.abs(across) > 1 || Math.abs(dx * ax + dz * az) > 17) return w;
    const along = w.x * ax + w.z * az;
    if (Math.abs(along) < 0.3) return w;
    const s = Math.sign(along);
    const [x, z] = [ax * s - -az * across * 0.45, az * s - ax * across * 0.45];
    const l = Math.hypot(x, z);
    return { x: x / l, z: z / l, far: w.far };
  }

  /** Plan one hop: where it lands, and how high it must go to clear what is on the way. */
  private spring(wish: Wish | null, high: boolean): boolean {
    const m = this.me;
    const w = wish && this.lane(wish);
    const time = high ? 0.72 : 0.33;
    const speed = 4.8 + 3.9 * Math.min(1, m.run / 1.5);
    const full = w ? Math.min(speed * time * (high ? 0.9 : 1), Math.max(0.3, w.far)) : 0;
    for (const turn of w ? TURNS : [0]) {
      for (const k of full > 1.1 ? [1, 0.6] : [1]) {
        const [c, s] = [Math.cos(turn), Math.sin(turn)];
        const [dx, dz] = w ? [(w.x * c - w.z * s) * full * k, (w.x * s + w.z * c) * full * k] : [0, 0];
        const [x, z] = [m.x + dx, m.z + dz];
        if (x < AREA.x + 5 || z < AREA.z + 5 || x > AREA.x + AREA.size - 7 || z > AREA.z + AREA.size - 7) continue;
        const y = this.foot(x, z, m.y);
        if (y === null || y - m.y > (high ? JUMP : CLIMB)) continue;
        let top = Math.max(y, m.y);
        for (let t = 0.2; t < 0.9; t += 0.15) top = Math.max(top, this.ground.under(m.x + dx * t, m.z + dz * t, m.y));
        if (top - m.y > (high ? JUMP : CLIMB) + 0.15) continue;
        const rise = Math.max(high ? 1.9 : w ? 0.5 : 0.3, top - Math.min(m.y, y) + 0.22 - Math.abs(y - m.y) / 2);
        this.hop = { x0: m.x, y0: m.y, z0: m.z, x1: x, y1: y, z1: z, t: 0, time: time * clamp(Math.sqrt(rise / (high ? 1.9 : 0.5)), 1, 1.7), h: rise };
        if (w) m.goal = Math.atan2(dx, dz);
        m.lead = m.lead === 1 ? -1 : 1;
        m.afloat = false;
        return true;
      }
    }
    return false;
  }

  private step(dt: number) {
    const m = this.me;
    this.clock.now += dt;
    m.land = Math.max(0, m.land - dt * 5.5);
    m.yaw += swing(m.yaw, m.goal) * soft(dt, 13);
    const [x0, z0] = [m.x, m.z];

    if (this.view.intro < 1) {
      // Anyone already pressing something would rather get going.
      this.view.intro = Math.min(1, this.view.intro + dt / (this.keys.size || this.pointers.size ? 0.9 : 3.1));
    } else if (this.leap) {
      const l = this.leap;
      l.t = Math.min(1, l.t + dt / l.time);
      // A crouch first, then away.
      const t = clamp((l.t - 0.07) / 0.93, 0, 1);
      m.x = l.from.x + (l.to.x - l.from.x) * t;
      m.z = l.from.z + (l.to.z - l.from.z) * t;
      m.y = l.from.y + (l.to.y - l.from.y) * t + 4 * l.peak * t * (1 - t);
      if (l.t < 0.07) m.land = l.t / 0.07;
      if (l.t === 1) { this.leap = null; m.run = 0; this.touchdown(1); }
    } else if (this.hop) {
      const h = this.hop;
      h.t += dt / h.time;
      const t = Math.min(1, h.t);
      m.x = h.x0 + (h.x1 - h.x0) * t;
      m.z = h.z0 + (h.z1 - h.z0) * t;
      m.y = h.y0 + (h.y1 - h.y0) * t + 4 * h.h * t * (1 - t);
      if (h.t >= 1) {
        const long = h.time;
        this.hop = null;
        m.run += long;
        this.touchdown(h.h > 1.2 ? 0.8 : 0.45);
        const wish = this.wish();
        if (!m.afloat && (wish || this.keys.has(" "))) this.start(wish);
        else if (!wish) m.run = 0;
        if (this.hop) (this.hop as Hop).t = Math.min(0.5, ((h.t - 1) * long) / (this.hop as Hop).time);
      }
    } else if (m.afloat) this.paddle(dt);
    else {
      const wish = this.wish();
      if (wish || this.keys.has(" ")) this.start(wish);
      else {
        m.run = 0;
        m.still += dt;
        // Turn round to face whoever is watching.
        if (m.still > 0.5) m.goal = YAW + this.view.turn + (this.near >= 0 ? -0.1 : 0.25);
      }
    }
    const far = Math.hypot(m.x - x0, m.z - z0);
    if (far > 0) m.still = 0;
    if (!this.leap) this.walked += far;
    m.vx += (((m.x - x0) / dt) - m.vx) * soft(dt, 4);
    m.vz += (((m.z - z0) / dt) - m.vz) * soft(dt, 4);
    m.boat += ((m.afloat ? 1 : 0) - m.boat) * soft(dt, m.afloat ? 12 : 9);
    this.watch(dt);
    this.arrive(dt);
    this.colours(dt);
    this.finale(dt);
    this.pet.follow(dt, this.clock.now, m, this.floor);
    for (const b of this.bits) {
      if (b.life <= 0) continue;
      b.life -= dt * 1.3;
      b.v.y -= dt * 7;
      b.mesh.position.addScaledVector(b.v, dt);
      b.mesh.scale.setScalar(Math.max(0.01, Math.min(1, b.life * 1.6)));
      b.mesh.visible = b.life > 0;
    }
  }

  private start(wish: Wish | null) {
    const m = this.me;
    this.touched();
    if (this.spring(wish, this.keys.has(" "))) { m.stuck = 0; return; }
    // Boxed in: a little hop on the spot, and after a few of those a leap over it all.
    m.run = 0;
    m.stuck += 1;
    if (m.stuck > 2 && this.target) { const to = this.target; m.stuck = 0; this.fly(to); return; }
    if (wish) m.goal = Math.atan2(wish.x, wish.z);
    this.hop = { x0: m.x, y0: m.y, z0: m.z, x1: m.x, y1: m.y, z1: m.z, t: 0, time: 0.3, h: 0.28 };
  }

  /** Walking to a point: if they are getting nowhere, leap. */
  private watch(dt: number) {
    const to = this.target;
    if (!to) return;
    const far = Math.hypot(to.x - this.me.x, to.z - this.me.z);
    if (far < to.best - 0.2) { to.best = far; to.idle = 0; } else to.idle += dt;
    if (to.idle > 1.6 && !this.leap) this.fly(to);
  }

  /** Crossing water in the paper boat. */
  private paddle(dt: number) {
    const m = this.me;
    const wish = this.wish();
    m.y = 0;
    const speed = wish ? Math.min(7.4, wish.far * 3 + 0.4) : 0;
    const k = soft(dt, wish ? 3.4 : 1.6);
    // Their own velocity on the water. vx and vz are only for the camera.
    this.float.x += ((wish ? wish.x * speed : 0) - this.float.x) * k;
    this.float.z += ((wish ? wish.z * speed : 0) - this.float.z) * k;
    const { x: vx, z: vz } = this.float;
    const v = Math.hypot(vx, vz);
    if (wish) { this.touched(); m.goal = Math.atan2(wish.x, wish.z); }
    if (v < 0.05) { m.still += dt; return; }
    const [nx, nz] = [m.x + vx * dt, m.z + vz * dt];
    const ahead = [m.x + (vx / v) * 0.55, m.z + (vz / v) * 0.55] as const;
    if (nx < AREA.x + 5 || nz < AREA.z + 5 || nx > AREA.x + AREA.size - 7 || nz > AREA.z + AREA.size - 7) { this.float = { x: 0, z: 0 }; return; }
    if (this.ground.under(...ahead, 0) > 0.03) {
      // Land ahead: hop ashore.
      m.run = 0.5;
      if (this.spring({ x: vx / v, z: vz / v, far: 9 }, false)) return;
      this.float = { x: -vx * 0.3, z: -vz * 0.3 };
      return;
    }
    m.x = nx;
    m.z = nz;
    if (this.keys.has(" ") && this.spring(wish, true)) return;
  }
  private float = { x: 0, z: 0 };

  private touchdown(force: number) {
    const m = this.me;
    m.land = force;
    const wet = this.ground.under(m.x, m.z, m.y) < 0.02;
    if (wet) {
      m.afloat = true;
      m.y = 0;
      this.float = { x: m.vx * 0.8, z: m.vz * 0.8 };
      return;
    }
    // Once they have some paint on them, their feet leave a trail of it.
    const paints = [...this.seen];
    if (!paints.length) return;
    const colour = this.places[paints[this.prints.next % paints.length]].colour;
    this.print(m.x, m.y + 0.016, m.z, 0.13 + 0.07 * force + 0.03 * Math.sin(this.prints.next * 2.1), colour);
  }

  private print(x: number, y: number, z: number, r: number, colour: string) {
    const p = this.prints;
    const i = p.next % PRINTS;
    p.next += 1;
    p.at[i] = [x, y, z, r];
    p.age[i] = 0;
    dye(p.mesh.geometry, colour, i * 10, i * 10 + 10);
  }

  private touched() {
    if (this.moved) return;
    this.moved = true;
    this.hooks.moved();
  }

  /** Is someone standing at a place? The first time, its paint drop falls on them. */
  private arrive(dt: number) {
    const m = this.me;
    if (!this.leap && this.view.intro >= 1) {
      let best = -1;
      let far = 2.3;
      this.places.forEach((p, i) => {
        const d = Math.hypot(m.x - p.spot.x, m.z - p.spot.z) - (i === this.near ? 1.6 : 0);
        if (d < far) { far = d; best = i; }
      });
      if (best !== this.near) {
        this.near = best;
        this.hooks.near(best);
      }
      if (best >= 0 && !this.seen.has(best) && !this.gift) this.gift = { place: best, t: 0 };
      SIGHTS.forEach(([x, z], i) => { if (Math.hypot(m.x - x, m.z - z) < 5) this.sights.add(i); });
    } else if (this.leap && this.near !== -1) {
      this.near = -1;
      this.hooks.near(-1);
    }
    if (this.gift) {
      this.gift.t += dt / 0.95;
      if (this.gift.t >= 1) {
        const { place } = this.gift;
        this.gift = null;
        this.drops[place].visible = false;
        this.seen.add(place);
        this.hooks.seen([...this.seen].map((i) => this.places[i].stop.id));
        this.burst(this.places[place].colour);
        if (this.seen.size === this.places.length) this.show = { stage: "wait", t: 0 };
      }
    }
  }

  private burst(colour: string) {
    const m = this.me;
    dye(this.bits[0].mesh.geometry, colour);
    this.bits.forEach((b, i) => {
      const a = (i / this.bits.length) * Math.PI * 2 + 0.3;
      const out = 1.3 + ((i * 7) % 5) * 0.35;
      b.life = 1;
      b.mesh.position.set(m.x, m.y + TALL, m.z);
      b.v.set(Math.cos(a) * out, 1.6 + ((i * 3) % 4) * 0.55, Math.sin(a) * out);
    });
    m.land = 0.7;
    if (m.afloat) return;
    for (let i = 0; i < 7; i += 1) {
      const [a, r] = [i * 2.4 + 0.5, 0.34 + (i % 3) * 0.22];
      const [x, z] = [m.x + Math.cos(a) * r, m.z + Math.sin(a) * r];
      this.print(x, this.ground.under(x, z, m.y + 0.5) + 0.016, z, 0.07 + (i % 4) * 0.05, colour);
    }
  }

  /** Each place fills in one part of them. Walking about and seeing the sights warms up the rest. */
  private colours(dt: number) {
    const all = this.seen.size === this.places.length;
    const wash = clamp(this.walked / 260 + this.sights.size * 0.1, 0, 1) * WASH;
    const done = new Set([...this.seen].map((i) => this.places[i].part));
    for (const part of PARTS) {
      const goal = all || done.has(part) ? 1 : wash;
      const now = this.colour.get(part)!;
      const next = dt > 5 ? goal : now + clamp(goal - now, -dt * 1.4, dt * 1.4);
      this.colour.set(part, next);
      this.person.tint(part, next);
      if (part !== "pet") continue;
      const size = Math.max(0, (next - WASH) / (1 - WASH));
      if (size && !this.pet.size) {
        const [x, z] = [this.me.x + Math.sin(this.me.yaw + 1.4) * 0.9, this.me.z + Math.cos(this.me.yaw + 1.4) * 0.9];
        this.pet.meet(x, this.ground.under(x, z, this.me.y + 0.4), z);
      }
      this.pet.size = size;
    }
  }

  // ---- Looking ----

  private settle() {
    const v = this.view;
    [v.x, v.y, v.z] = [this.me.x, this.me.y, this.me.z];
    this.look(9);
  }

  private look(dt: number) {
    const [v, m, c] = [this.view, this.me, this.camera];
    const [w, h] = [this.host.clientWidth || 1, this.host.clientHeight || 1];
    const tall = w / h < 0.9;
    const fov = tall ? 52 : 40;
    const place = this.near >= 0 ? this.places[this.near] : null;
    const paused = place && !this.steering ? 1 : 0;
    v.focus += (paused - v.focus) * soft(dt, paused ? 2.6 : 3.5);
    const busy = Math.hypot(m.vx, m.vz) > 1.5;
    if (busy && !this.pointers.size) { v.turn *= 1 - soft(dt, 1.1); v.tip *= 1 - soft(dt, 1.1); }
    v.right += (this.inset.right - v.right) * soft(dt, 6);
    v.bottom += (this.inset.bottom - v.bottom) * soft(dt, 6);

    // Ahead of them while they move, and across to the place when they stop at one.
    const air = this.leap ? m.y - Math.min(this.leap.from.y, this.leap.to.y) : 0;
    const low = this.hop ? this.hop.y0 + (this.hop.y1 - this.hop.y0) * Math.min(1, this.hop.t) : m.y;
    let [tx, ty, tz] = [m.x + m.vx * 0.22, (this.leap ? m.y * 0.8 : low) + 1.15, m.z + m.vz * 0.22];
    const wideness = Math.tan(rad(fov / 2)) * Math.max(0.3, (w - v.right) / h);
    let dist = (tall ? 12.4 : 11) * v.zoom + air * 0.95;
    let pitch = rad(tall ? 29 : 24) + v.tip + clamp(air * 0.035, 0, 0.32);
    if (place) {
      const f = ease(clamp(v.focus, 0, 1));
      const y = this.city.height(place.x, place.z) + (tall ? 1.9 : 1.55);
      const reach = Math.max(tall ? 0 : 8.4, 6.3 / (2 * wideness)) * v.zoom;
      [tx, ty, tz] = [tx + (place.x * 0.72 + place.spot.x * 0.28 - tx) * f, ty + (y - ty) * f, tz + (place.z * 0.72 + place.spot.z * 0.28 - tz) * f];
      dist += (reach - dist) * f;
      pitch += (rad(tall ? 24 : 19) + v.tip - pitch) * f;
    }
    if (!this.moved && !this.seen.size && this.places.length) {
      // Until the first step, show where to go: them on one side and the first place on the other.
      const [first] = this.places;
      const lean = clamp(1 - (wideness * dist) / 7.5, 0, 0.46);
      [tx, tz] = [tx + (first.x - tx) * lean, tz + (first.z - tz) * lean];
      dist *= 1 + lean * 0.3;
    }
    // Rise above any building that would hide them.
    const yaw = YAW + v.turn;
    const eye = m.y + TALL * 0.6;
    // Looked at from here and from where they are about to be, so the view is already clear when they get there.
    for (const soon of [0, 0.4]) for (let d = 0.7; d < dist; d += 0.35) for (const side of [-0.3, 0.3]) {
      const top = this.ground.top(m.x + m.vx * soon + Math.sin(yaw) * d + Math.cos(yaw) * side, m.z + m.vz * soon + Math.cos(yaw) * d - Math.sin(yaw) * side);
      if (top > eye) pitch = Math.max(pitch, Math.atan2(top + 0.2 - eye, d) + 0.05);
    }
    pitch = clamp(pitch, rad(8), rad(74));
    // The postcard: them in front, and the whole sky over the Bridge.
    const posing = this.show?.stage === "watch" && !this.steering && !this.target && Math.hypot(m.x - LOOKOUT.x, m.z - LOOKOUT.z) < 4;
    v.card += clamp((posing ? 1 : 0) - v.card, -dt * 1.1, dt * 0.55);
    const k = soft(dt, this.leap ? 7 : 5);
    v.x += (tx - v.x) * k;
    v.y += (ty - v.y) * soft(dt, this.leap ? 7 : 3.4);
    v.z += (tz - v.z) * k;
    v.dist += (dist - v.dist) * soft(dt, 3);
    v.pitch += (pitch - v.pitch) * soft(dt, pitch > v.pitch ? 7 : 1.6);

    let [ex, ey, ez] = [v.x, v.y, v.z];
    let [far, tilt, side] = [v.dist, v.pitch, yaw];
    if (v.intro < 1) {
      // The whole harbour first, then down to one small person.
      const e = 1 - ease(ease(clamp(v.intro * 1.22, 0, 1)));
      [ex, ey, ez] = [ex + (6 - ex) * e, ey, ez + (10 - ez) * e];
      far += (tall ? 92 : 64) * e;
      tilt += (rad(50) - tilt) * e;
      side -= 0.55 * e;
    }
    if (v.card > 0) {
      const e = ease(v.card);
      const [right, up, back, low] = tall ? [-0.5, 4.8, 13.8, 5.5] : [-3.4, 4.15, 12.4, 6];
      [ex, ez] = [ex + right * Math.cos(yaw) * e, ez - right * Math.sin(yaw) * e];
      ey += (up - ey) * e;
      far += (back - far) * e;
      tilt += (rad(low) - tilt) * e;
    }
    c.position.set(ex + Math.sin(side) * Math.cos(tilt) * far, ey + Math.sin(tilt) * far, ez + Math.cos(side) * Math.cos(tilt) * far);
    c.up.copy(UP);
    c.lookAt(ex, ey, ez);
    c.fov = fov;
    c.aspect = w / h;
    c.setViewOffset(w, h, v.right / 2, v.bottom / 2, w, h);
  }

  private draw(dt: number) {
    const [m, v] = [this.me, this.view];
    const g = this.person.group;
    const now = this.clock.now;
    // Dropped in like a piece onto a board.
    const fall = v.intro < 1 ? clamp((v.intro - 0.8) / 0.2, 0, 1) : 1;
    g.visible = fall > 0;
    const bob = m.boat * Math.sin(now * 1.9) * 0.03;
    g.position.set(m.x, m.y + bob + (1 - fall * fall) * 9, m.z);
    g.rotation.set(m.boat * 0.03 * Math.sin(now * 1.4), m.yaw, 0, "YXZ");
    if (fall === 1 && v.intro > 0.985 && v.intro < 1) m.land = 1;
    this.who.set(m.x, m.y, m.z, fall < 1 ? 0 : TALL);
    this.person.pose({
      hop: this.hop ? Math.min(1, this.hop.t) : null, lead: m.lead, leap: this.leap ? this.leap.t : fall < 1 ? 0.5 : null,
      land: m.land, speed: Math.min(1, m.run / 1.5), afloat: m.boat, still: m.still, joy: ease(clamp(v.card * 1.6 - 0.4, 0, 1)), time: now,
    });

    this.drops.forEach((mesh, i) => {
      if (!mesh.visible) return;
      const [x, y, z] = this.places[i].drop;
      const base = this.city.height(this.places[i].x, this.places[i].z);
      mesh.position.set(x, base + y + Math.sin(now * 1.7 + i * 1.3) * 0.12, z);
      mesh.rotation.y = YAW + v.turn;
      // Always big enough to spot from across the harbour.
      let size = clamp(this.camera.position.distanceTo(mesh.position) / 19, 1, 4.2);
      if (this.gift?.place === i) {
        const t = clamp((this.gift.t - 0.12) / 0.88, 0, 1);
        const e = t * t;
        mesh.position.x += (m.x - x) * ease(t);
        mesh.position.z += (m.z - z) * ease(t);
        mesh.position.y += (m.y + TALL + 0.1 - mesh.position.y) * e + Math.sin(t * Math.PI) * 0.5;
        size *= 1 - 0.35 * t;
      }
      mesh.scale.setScalar(size);
    });
    this.trail(dt);
    if (!this.calm) sail(this.city.boats, now);
    this.fireworks.draw(now, this.painter.renderer.domElement, this.ratio, this.camera.aspect * (1 - v.right / (this.host.clientWidth || 1)));
    this.painter.render(this.style, this.camera, now, dt);
    this.hooks.move(m.x, m.z);
  }

  /** Footprints open quickly, then slowly dry up. */
  private trail(dt: number) {
    const { mesh, age, at } = this.prints;
    const pos = mesh.geometry.attributes.position as THREE.BufferAttribute;
    let any = false;
    for (let i = 0; i < PRINTS; i += 1) {
      if (age[i] > 30) continue;
      any = true;
      age[i] += dt;
      const [x, y, z, r] = at[i];
      const k = r * Math.min(1, age[i] * 9 + 0.2) * clamp((30 - age[i]) / 8, 0, 1);
      for (let j = 0; j < 10; j += 1) {
        const a = j * 0.628;
        const rough = k * (0.84 + 0.3 * Math.abs(Math.sin(j * 2.3 + i * 1.7)));
        pos.setXYZ(i * 10 + j, x + Math.cos(a) * rough, k > 0 ? y : -5, z + Math.sin(a) * rough);
      }
    }
    if (any) pos.needsUpdate = true;
  }

  private tick = (now: number) => {
    this.frame = requestAnimationFrame(this.tick);
    if (this.resting) return;
    const gap = now - this.clock.last;
    const m = this.me;
    const busy = this.view.intro < 1 || !!this.hop || !!this.leap || !!this.gift || this.pointers.size > 0 || this.keys.size > 0 || this.wake > 0 || m.still < 1.6 || this.bits[0].life > 0 || this.fireworks.on;
    // Boats, water and breathing only need half the frames.
    if (gap < (busy ? 7 : 31)) return;
    this.clock.last = now;
    if (this.wake > 0) this.wake -= 1;
    this.pace(gap, busy);
    const dt = Math.min(0.1, gap / 1000);
    for (let left = dt; left > 1e-5; left -= 1 / 40) this.step(Math.min(left, 1 / 40));
    this.look(dt);
    this.draw(dt);
  };

  /** Drop the resolution a little if this device cannot keep up with its own screen. */
  private pace(gap: number, busy: boolean) {
    if (!busy || gap > 500) return;
    if (this.gaps.push(gap) < 24) return;
    // The middle one, so a hiccup while something loads does not count.
    const usual = this.gaps.sort((a, b) => a - b)[12];
    this.gaps = [];
    if (usual > Math.max(27, this.beat * 1.6) && this.ratio > 1) {
      this.ratio = Math.max(1, this.ratio * 0.84);
      this.apply();
    }
  }

  private resize() {
    const { clientWidth: w, clientHeight: h } = this.host;
    if (!w || !h) return;
    this.ratio = Math.min(window.devicePixelRatio, 2, Math.sqrt(2.3e6 / (w * h)));
    this.apply();
  }

  private apply() {
    this.painter.resize(this.host.clientWidth, this.host.clientHeight, this.ratio);
    const { width, height } = this.painter.renderer.domElement;
    this.sheets.forEach(({ material }) => material.uniforms.uCanvas.value.set(width, height));
    this.wake = 2;
  }

  // ---- Keys, mouse and touch ----

  private listen() {
    const el = this.painter.renderer.domElement;
    const signal = this.off.signal;
    el.style.touchAction = "none";
    window.addEventListener("resize", () => this.resize(), { signal });
    const typing = (e: KeyboardEvent) => e.target instanceof HTMLElement && e.target.closest("input, textarea, select");
    window.addEventListener("keydown", (e) => {
      const key = e.key.toLowerCase();
      if (this.resting || typing(e) || e.metaKey || e.ctrlKey || e.altKey) return;
      const move = ["arrowup", "arrowdown", "arrowleft", "arrowright", "w", "a", "s", "d"].includes(key);
      // Space still presses a button that has the keyboard's attention.
      const jump = key === " " && !(e.target instanceof HTMLElement && e.target.closest("button, a"));
      if (!move && !jump) return;
      e.preventDefault();
      this.keys.add(key);
    }, { signal });
    window.addEventListener("keyup", (e) => this.keys.delete(e.key.toLowerCase()), { signal });
    window.addEventListener("blur", () => { this.keys.clear(); this.pointers.clear(); }, { signal });

    el.addEventListener("pointerdown", (e) => {
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, at: e.timeStamp, touch: e.pointerType !== "mouse", moved: false });
      el.setPointerCapture(e.pointerId);
      this.pinch = 0;
    }, { signal });
    el.addEventListener("pointermove", (e) => {
      const p = this.pointers.get(e.pointerId);
      if (!p) {
        if (e.pointerType === "mouse") el.style.cursor = this.over(e) ? "pointer" : "grab";
        return;
      }
      const [dx, dy] = [e.clientX - p.x, e.clientY - p.y];
      [p.x, p.y] = [e.clientX, e.clientY];
      if (Math.hypot(p.x - p.x0, p.y - p.y0) > 9) p.moved = true;
      if (this.pointers.size === 2) {
        // Two fingers: closer or further.
        const [a, b] = [...this.pointers.values()];
        const span = Math.hypot(a.x - b.x, a.y - b.y);
        if (this.pinch) this.view.zoom = clamp((this.view.zoom * this.pinch) / span, 0.62, 2.4);
        this.pinch = span;
      } else if (!p.touch && p.moved) {
        this.view.turn = clamp(this.view.turn - dx * 0.006, -2.6, 2.6);
        this.view.tip = clamp(this.view.tip + dy * 0.004, -0.25, 0.7);
      }
    }, { signal });
    const end = (e: PointerEvent) => {
      const p = this.pointers.get(e.pointerId);
      this.pointers.delete(e.pointerId);
      if (p && !p.moved && e.type === "pointerup" && e.timeStamp - p.at < 600) this.tap(e);
    };
    el.addEventListener("pointerup", end, { signal });
    el.addEventListener("pointercancel", end, { signal });
    el.addEventListener("wheel", (e) => {
      e.preventDefault();
      this.view.zoom = clamp(this.view.zoom * Math.exp(e.deltaY * 0.0012), 0.62, 2.4);
      this.wake = 20;
    }, { signal, passive: false });
  }

  /** The point in the city under the pointer. */
  private pick(e: PointerEvent): Spot | null {
    const box = this.painter.renderer.domElement.getBoundingClientRect();
    const ray = new THREE.Raycaster();
    this.camera.updateMatrixWorld();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - box.left) / box.width) * 2 - 1, 1 - ((e.clientY - box.top) / box.height) * 2), this.camera);
    const p = ray.ray.origin.clone();
    const d = ray.ray.direction;
    if (d.y > -0.01) return null;
    for (let i = 0; i < 1600 && p.y > 0; i += 1) {
      p.addScaledVector(d, 0.12);
      if (p.y <= Math.max(0, this.ground.top(p.x, p.z))) return { x: p.x, z: p.z };
    }
    return null;
  }

  private over(e: PointerEvent) {
    const at = this.pick(e);
    if (!at) return null;
    return this.places.find((p) => Math.hypot(at.x - p.x, at.z - p.z) < p.room * 0.95) ?? null;
  }

  private tap(e: PointerEvent) {
    if (this.view.intro < 1 || this.leap) return;
    const at = this.pick(e);
    if (!at) return;
    const place = this.over(e);
    if (place && this.places[this.near] === place && this.ground.top(at.x, at.z) > this.city.height(at.x, at.z) + 0.12) {
      this.hooks.pick(this.near);
      return;
    }
    const to = place && this.places[this.near] !== place ? place.spot : at;
    const far = Math.hypot(to.x - this.me.x, to.z - this.me.z);
    if (far > 34) this.fly(to);
    else this.target = { ...to, best: Infinity, idle: 0 };
  }

  dispose() {
    cancelAnimationFrame(this.frame);
    this.off.abort();
    this.sheets.forEach(({ mesh, material }) => { mesh.geometry.dispose(); material.uniforms.map.value.dispose(); material.dispose(); });
    this.person.dispose();
    this.pet.dispose();
    this.fireworks.dispose();
    this.city.group.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
    this.painter.dispose();
  }
}

/** Repaint all or part of a shape. */
function dye(g: THREE.BufferGeometry, hex: string, from = 0, to = Infinity) {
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
function drop(colour: string) {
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
