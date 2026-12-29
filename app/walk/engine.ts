import * as THREE from "three";
import { buildCity, dip, sail, type City } from "../sydney/city";
import { Painter, type StyleDef } from "../sydney/painter";
import { pictureMaterial, pictureTexture } from "../sydney/picture";
import { Solids, TAG } from "../sydney/solids";
import { INK } from "../sydney/styles/ink";
import { UNDER } from "../sydney/styles/under";
import { Aim } from "./aim";
import { Fall, hanging, lights } from "./fall";
import { Fireworks } from "./fireworks";
import { AREA, buildGround, type Ground } from "./ground";
import { HOLE, inHole, rim, Vortex, wheel } from "./hole";
import { Mount } from "./mount";
import { drop, dye, moving } from "./paint";
import { PARTS, Person, TALL, WASH } from "./person";
import { Pet } from "./pet";
import { beside, LOOKOUT, planFor, standing, YAW, type Place } from "./places";
import { WAYS, type Way, type WayId } from "./ways";

/** A finger or the mouse being dragged: where it began, where it is, and how hard it is pushing. */
export type Stick = { x0: number; y0: number; x: number; y: number; kind: "steer" | "dash" | "pull" };

/** What a visitor can do, in the order the first visit teaches it. */
export type Skill = "walk" | "run" | "look" | "go";

/** Sydney, and the void under it where the old projects are. */
export type WorldId = "top" | "under";

export type Hooks = {
  /** Whether they are in the city or under it now. */
  world: (id: WorldId) => void;
  /** Arrived at a place, or left it (-1). */
  near: (place: number) => void;
  /** Places visited so far, up here and down there. */
  seen: (ids: string[], below: string[]) => void;
  /** Called every frame with where they are, and which way the camera looks. */
  move: (x: number, z: number, yaw: number) => void;
  /** The same in the void: how far down they are, counted in islands. */
  deep: (depth: number, goal: number) => void;
  /** The visitor has just done one of the things there are to learn. */
  did: (what: Skill) => void;
  /** The visitor has worked out how to move. */
  moved: () => void;
  /** Going in through a place's screen, and out of it again. */
  dive: (place: number, stage: "going" | "in" | "out") => void;
  /** Where on the page the screen of the place they are at is, or null. */
  screen: (at: { x: number; y: number; w: number; h: number } | null) => void;
  /** Everything has been seen and the fireworks have begun. */
  party: () => void;
  /** Someone is dragging, or has let go. */
  stick: (stick: Stick | null) => void;
  /** Swiped to the next place, or back to the one before. */
  swipe: (by: 1 | -1) => void;
  /** Tapped a place, where the page decides how to get there. */
  go: (id: string) => void;
};

/** The mouse, or a finger: on a touch screen one of them walks and the other turns the camera. */
type Finger = { x: number; y: number; x0: number; y0: number; at: number; touch: boolean; moved: boolean; /** The left button, or a finger. */ main: boolean; steer: boolean };
export type Spot = { x: number; z: number };
type Wish = { x: number; z: number; far: number };
type Arc = { to: THREE.Vector3; peak: number; time: number };
/** On the way in through a screen, or back out of it, in seconds. */
type Dive = { place: number; t: number; out: boolean; /** The website has opened. */ on: boolean };
type Hop = { x0: number; y0: number; z0: number; x1: number; y1: number; z1: number; t: number; time: number; h: number; /** Part of a sprint. */ quick: boolean };
export type Saved = { seen: string[]; below: string[]; walked: number; at: [number, number]; /** Which island they were on, in the void. */ deep?: number; world: WorldId };
type Sheet = { place: number; mesh: THREE.Mesh; material: THREE.ShaderMaterial };
type World = {
  id: WorldId;
  places: Place[];
  /** Which of its places is the hole on the way to the other one, or -1. */
  hole: number;
  /** Where they stand at each place. */
  spots: Spot[];
  seen: Set<number>;
  ground: Ground;
  style: StyleDef;
  /** What stands at its places, and what floats there. */
  models: THREE.Group;
  drops: THREE.Mesh[];
  floats: { place: number; mesh: THREE.Mesh }[];
  /** The pictures on its boards. */
  boards: THREE.Group;
  sheets: Sheet[];
};
/** On the way through the hole. `t` is 1 when they are half way, and the picture has gone. */
type Trip = { to: WorldId; t: number; time: number; /** Where it began, seen from the middle. */ r: number; a: number; y: number; /** Out on the other side. */ through: boolean; /** Not down the hole at all, but straight to where it all began. */ home: boolean };

const rad = (d: number) => (d * Math.PI) / 180;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const ease = (t: number) => t * t * (3 - 2 * t);
const soft = (dt: number, rate: number) => 1 - Math.exp(-dt * rate);
/** The short way round from one heading to another. */
const swing = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

const UP = new THREE.Vector3(0, 1, 0);
/** What is left of the picture on the way down, and on the way up. */
const NIGHT = "#04060d";
const PAPER = "#f6f1e6";
/** Seconds to go down the hole, or up out of the void, and for the other side to open. */
const THROUGH = { down: 1.6, up: 1.15, home: 0.55, open: 0.85 };
/** Where they stand on an island, on foot and on the kangaroo: right of the middle, and towards us. */
const STANCE = { foot: [-1.9, 1.7], roo: [-2.35, 1.55] } as const;
/** The further they fly, the more help they get with landing on a place. */
const help = (far: number) => 3 + far * 0.1;
/** Try straight on first, then bear round whatever is in the way. */
const TURNS = [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05, 1.4, -1.4];
/** How far a finger can go before they sprint, and how far before the middle of the ring comes along, in points. */
const RUN = 64;
const LEASH = 92;
/** Water flung up by something heavy. */
const SPRAY = "#9fd0e0";
/** Sights that add a little colour of their own when you pass them. */
const SIGHTS: [number, number][] = [[4.6, 3.8], [-3.6, -6], [-5.4, 25.9], [-4.4, -15.3], [-17.6, 10.5], [57.8, 36.7], [66.3, -1.9], [35.5, -14.7], [19.5, -1.1], [14.1, 45.6], [54.5, 42.3], [62.3, -23.7]];
const PRINTS = 44;
/** How far a kangaroo turns when it stands, so that all of it shows and its head is clear of its rider. */
const SIDE_ON = 0.95;
/** Seconds from wherever the camera is into a screen, and back out. And how wide it sees right in front of one, to keep clear of whoever stands there. */
const GLIDE = { in: 1.2, out: 0.95, fov: 60 };
/** The camera for the last picture, on a wide screen and a tall one: how far to their right, how high, how far back, and how many degrees down. */
const POSTCARD = {
  foot: [[-3.4, 4.15, 12.4, 6], [-0.5, 4.8, 13.8, 5.5]],
  roo: [[-4.2, 4.6, 14.6, 5.5], [-0.6, 5.6, 17, 5]],
  giant: [[-8, 6.2, 25, 3], [-1.2, 8.6, 32, 3]],
};

/** A little person hopping round Sydney, drawn in ink. */
export class Walk {
  private painter: Painter;
  private city: City;
  /** The city on its own, before anything stands at the places. */
  private bare: Ground;
  private worlds: { top: World; under?: World };
  /** The one they are in. */
  private world: World;
  private trip: Trip | null = null;
  private vortex: Vortex;
  private wall: THREE.Texture;
  private hole = new THREE.Vector4(HOLE.x, HOLE.z, HOLE.r, 0.95);
  /** How they get about in the void. */
  private shaft: Fall;
  /** For drawing the void: the light at the bottom, how deep and how fast, and the colour of where they are. */
  private abyss = { light: new THREE.Vector4(0, 0, 0, 1), deep: new THREE.Vector4(1, 0, 0, 0), tint: new THREE.Color(0, 0, 0) };
  private person = new Person();
  private pet: Pet;
  private camera = new THREE.PerspectiveCamera(42, 1, 0.4, 600);
  private who = new THREE.Vector4();
  private bits: { mesh: THREE.Mesh; v: THREE.Vector3; life: number; size: number }[] = [];
  private prints: { mesh: THREE.Mesh; age: number[]; at: [x: number, y: number, z: number, r: number, yaw: number, long: number][]; next: number };

  private me = { x: 0, y: 0, z: 0, yaw: YAW, goal: YAW, lead: 1 as 1 | -1, land: 0, still: 0, run: 0, vx: 0, vz: 0, afloat: false, boat: 0, stuck: 0, dash: 0, ride: 0, held: 0, pull: 0, look: 0, bank: 0 };
  /** How they get about, how big that makes them, and where they stand at each place. */
  private id: WayId = "foot";
  private way: Way = WAYS.foot;
  private grow = { size: 1, v: 0 };
  private mount: Mount;
  private aim = new Aim();
  /** Pulled back in the slingshot: how hard, and where it would take them. */
  private sling: (Arc & { power: number; place: number }) | null = null;
  /** Picked up off the map, and where they are being carried to. */
  private held: Spot | null = null;
  private rings = [0, 1, 2, 3].map(() => new THREE.Vector4());
  /** Where the boat is, and how fast it goes which way. */
  private trailing = new THREE.Vector4();
  private ring = { next: 0, rest: 0 };
  /** The place they have just walked away from, so that it does not pull them back. */
  private left = -1;
  private shift = false;
  private jolt = 0;
  private hop: Hop | null = null;
  private leap: (Arc & { from: THREE.Vector3; t: number; /** Dropped, not jumped. */ fall?: boolean }) | null = null;
  private gift: { place: number; t: number } | null = null;
  private target: (Spot & { best: number; idle: number; rush: boolean; /** Tapped, so there is a ring round it. */ shown?: boolean }) | null = null;
  /** Where the mouse is pointing, and how they would fly there if it is too far to walk. */
  private hover: { to: THREE.Vector3; place: number; peak: number; at: number } | null = null;
  private dive: Dive | null = null;
  /** The place whose screen they are to go into as soon as they get there. */
  private wanted = -1;
  private near = -1;
  private sights = new Set<number>();
  private walked = 0;
  private colour = new Map(PARTS.map((p) => [p, 0]));

  private view = { x: 0, y: 0, z: 0, dist: 11, pitch: rad(24), turn: 0, tip: 0, zoom: 1, focus: 0, card: 0, right: 0, bottom: 0, intro: 1, rush: 0, lean: 0, leaning: 0, tower: 0 };
  private inset = { right: 0, bottom: 0 };
  private keys = new Set<string>();
  private pointers = new Map<number, Finger>();
  private pinch = 0;
  /** The camera is coming round to the front of the place they are at, until the visitor turns it themselves. */
  private square = false;
  /** Which way that is, for the place they are at or on their way to. */
  private front = 0;
  /** Turned by the visitor since the person last moved, who then stays as they are to be looked at from all sides. */
  private spun = false;
  /** Keys that turn the camera, and how fast it is turning. */
  private spin = { left: false, right: false, v: 0 };
  /** What the visitor has worked out so far, and how close they are to the rest. */
  private tried = { look: 0, walk: 0, run: 0, known: new Set<Skill>() };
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
  /** Still standing where the fireworks were, which is not a visit to the place next to it. */
  private posed = false;

  constructor(private host: HTMLElement, places: Place[], private below: Place[], wall: string[], private hooks: Hooks, saved: Saved | null, private beat = 17, way: WayId = "foot", start: WorldId = "top") {
    this.calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.city = buildCity(planFor(places));
    this.bare = buildGround(this.city.land.geometry);
    this.painter = new Painter({ city: this.city.group, field: this.city.field, zones: this.city.zones });
    this.painter.bearing = 75;
    host.appendChild(this.painter.renderer.domElement);
    this.camera.layers.enable(1);
    const scarf = places.find((p) => p.parts.includes("pet"))?.colour ?? "#12b5ab";
    this.pet = new Pet(scarf);
    this.shaft = new Fall(Math.max(0, below.length - 2));
    this.mount = new Mount(scarf);
    this.city.group.add(this.person.group, this.pet.group, this.mount.group, this.aim.group);

    this.wall = pictureTexture({ color: "#1b2440", district: "old", images: wall }, () => { this.wake = 2; }, [1200, 676], 12);
    if (!places.some((p) => p.hole)) this.hole.z = 0.001;
    this.world = this.build("top", places);
    this.worlds = { top: this.world };
    this.vortex = new Vortex(this.wall, wall.length, this.painter.uniforms.tD);
    this.vortex.group.visible = this.world.hole >= 0;
    this.fireworks = new Fireworks(places.map((p) => p.colour), this.painter.uniforms.tD, new THREE.Vector3(Math.cos(YAW), 0, -Math.sin(YAW)));
    this.painter.sheets.add(this.vortex.group, this.fireworks.group);

    const speck = new Solids();
    speck.dye("#ffffff").ball(0.09, 0, 0, 0, 1, 8, 6);
    const shape = speck.geometry();
    for (let i = 0; i < 16; i += 1) {
      const mesh = this.seenOnly(new THREE.Mesh(shape));
      mesh.visible = false;
      this.bits.push({ mesh, v: new THREE.Vector3(), life: 0, size: 1 });
    }
    const marks = new Solids();
    for (let i = 0; i < PRINTS; i += 1) marks.dye("#ffffff", TAG.PAVE).lid(Array.from({ length: 10 }, (_, k) => [Math.cos(-k * 0.628), Math.sin(-k * 0.628)] as const), -5);
    this.prints = { mesh: this.seenOnly(new THREE.Mesh(marks.geometry())), age: Array(PRINTS).fill(99), at: Array.from({ length: PRINTS }, () => [0, -5, 0, 0, 0, 1]), next: 0 };

    this.use(way);
    this.grow.size = this.way.size;
    if (way === "roo") Object.assign(this.me, { ride: 1, yaw: YAW + SIDE_ON, goal: YAW + SIDE_ON, look: -SIDE_ON });
    const { x, z } = this.outset;
    [this.me.x, this.me.z] = [x, z];
    if (saved) {
      this.remember(saved);
      this.walked = saved.walked;
    }
    if (start === "under") this.inhabit("under");
    if (this.void) {
      if (saved?.world === start) this.shaft.stand(saved.deep ?? 0);
      else if (!this.calm) this.shaft.enter();
      this.hang();
      this.me.yaw = this.me.goal;
    } else {
      if (saved?.world === start) [this.me.x, this.me.z] = saved.at;
      else this.view.intro = this.calm ? 1 : 0;
      this.me.y = this.floor(this.me.x, this.me.z);
      this.me.afloat = !this.huge && this.me.y < 0.02;
    }
    this.me.boat = this.me.afloat ? 1 : 0;
    this.colours(99);
    this.resize();
    this.settle();
    this.listen();
    if (process.env.NODE_ENV === "development") Object.assign(window, { walk: this });
    this.frame = requestAnimationFrame(this.tick);
  }

  private get places() { return this.world.places; }
  private get spots() { return this.world.spots; }
  private get seen() { return this.world.seen; }
  private get ground() { return this.world.ground; }
  /** Under the city there is no ground, and they fall from one place to the next. */
  private get void() { return this.world.id === "under"; }
  /** How high the ground is where a place stands. */
  private base(p: Place) { return p.y ?? this.city.height(p.x, p.z); }

  /** Everything of theirs that stands in the city, or hangs in the void under it. */
  private build(id: WorldId, places: Place[]): World {
    const [models, boards] = [new THREE.Group(), new THREE.Group()];
    const shape = standing(places, this.city.height);
    models.add(new THREE.Mesh(shape));
    if (id === "under") models.add(new THREE.Mesh(lights(places, ...STANCE.foot)));
    const sheets: Sheet[] = [];
    const floats: World["floats"] = [];
    const drops = places.map((p, place) => {
      const paint = moving(drop(p.colour));
      models.add(paint);
      if (p.float) {
        const s = new Solids();
        p.float.draw(s);
        const mesh = moving(new THREE.Mesh(s.geometry()));
        models.add(mesh);
        floats.push({ place, mesh });
      }
      if (p.board) {
        const { x, z, w, h, up, turn } = p.board;
        const map = p.whole ? this.wall : pictureTexture(p.stop, () => { this.wake = 2; }, [1200, Math.round((1200 * h) / w)], 4);
        const material = pictureMaterial(map, this.painter.uniforms.tD);
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
        const at = beside(p, x, z);
        mesh.position.set(at.x, this.base(p) + up + h / 2, at.z);
        mesh.rotation.y = p.yaw + turn;
        mesh.translateZ(0.012);
        boards.add(mesh);
        sheets.push({ place, mesh, material });
      }
      return paint;
    });
    this.city.group.add(models);
    this.painter.sheets.add(boards);
    const uWho = { value: this.who };
    const hole = places.findIndex((p) => p.hole);
    let style: StyleDef;
    if (id === "top") style = { ...INK, id: "walk-top", sun: { up: 42, bearing: 75 }, glsl: `#define WALKER\n${INK.glsl}`, uniforms: { uWho, uRings: { value: this.rings }, uBoat: { value: this.trailing }, uHole: { value: this.hole }, uArms: { value: wheel(this.below.map((p) => p.colour)) } } };
    else {
      const { light, deep, tint } = this.abyss;
      const out = places[hole];
      if (out) light.set(out.x, this.base(out), out.z, out.room);
      deep.x = Math.max(1, -light.y);
      style = { ...UNDER, id: "walk-under", uniforms: { uWho, uLight: { value: light }, uDeep: { value: deep }, uTint: { value: tint } } };
      // Down there nothing gives them paint, and it would only hang in front of the signs.
      drops.forEach((d) => { d.visible = false; });
    }
    return { id, places, hole, spots: this.standAt(places), seen: new Set(), ground: id === "top" ? this.bare.with(shape) : this.bare, style, models, drops, floats, boards, sheets };
  }

  /** The void is only built for those who go there, or come close. */
  private prepare(): World {
    if (!this.worlds.under) {
      const w = this.build("under", this.below);
      w.models.visible = w.boards.visible = false;
      this.worlds.under = w;
      this.fit(w);
      if (this.kept) this.remember(this.kept);
      this.painter.warm(w.style);
    }
    return this.worlds.under;
  }

  /** What they had seen before, for a world that is not built yet. */
  private kept: Saved | null = null;
  private remember(old: Saved) {
    this.kept = old;
    for (const [world, ids] of [[this.worlds.top, old.seen], [this.worlds.under, old.below]] as const) ids.forEach((id) => {
      const i = world?.places.findIndex((p) => p.stop.id === id) ?? -1;
      if (!world || i < 0) return;
      world.seen.add(i);
      world.drops[i].visible = false;
    });
  }

  /** From now on, they are in this one. */
  private inhabit(id: WorldId) {
    const to = id === "under" ? this.prepare() : this.worlds.top;
    if (to === this.world) return;
    const from = this.world;
    from.models.visible = from.boards.visible = false;
    to.models.visible = to.boards.visible = true;
    this.city.land.visible = id === "top";
    this.city.boats.forEach((b) => { b.mesh.visible = id === "top"; });
    this.vortex.group.visible = id === "top" && to.hole >= 0;
    this.world = to;
    if (id === "top") this.shaft.stand(0);
    this.painter.relight();
    this.prints.age = this.prints.age.map((age) => Math.max(age, 30));
    this.bits.forEach((b) => { b.life = 0; b.mesh.visible = false; });
    this.rings.forEach((r) => { r.w = 0; });
    this.target = this.hop = this.leap = this.gift = this.hover = null;
    this.wanted = this.left = this.near = -1;
    this.pet.mark = null;
    this.posed = false;
    if (id === "under") this.fireworks.stop(this.clock.now);
    if (this.show?.stage !== "wait") this.show = null;
    this.hooks.near(-1);
    this.hooks.world(id);
    this.wake = 4;
  }

  /** Where they begin: a few hops from the first place, or right there if they go from one to the next. */
  private get outset(): Spot {
    if (this.id === "swipe") return this.spots[0];
    // A kangaroo needs more of a run-up.
    return this.id === "roo" ? { x: LOOKOUT.x - 3.6 * Math.cos(YAW), z: LOOKOUT.z + 3.6 * Math.sin(YAW) } : LOOKOUT;
  }

  /** Drawn in the city but left out of its shadows, because it moves. */
  private seenOnly<T extends THREE.Mesh>(mesh: T) {
    this.city.group.add(moving(mesh));
    return mesh;
  }

  // ---- What the page can ask for ----

  /** Leap to a place, or fall to it. */
  go(id: string) {
    const i = this.places.findIndex((p) => p.stop.id === id);
    if (i >= 0) this.head(i);
  }
  private head(i: number) {
    if (this.void) this.plunge(i);
    else this.fly(this.spots[i], i !== this.world.hole);
  }

  /** In the void: one further down, or back up again. */
  deeper(by: 1 | -1) {
    if (!this.void) return;
    const { goal, last } = this.shaft;
    if (goal + by > last) this.away(-1);
    else this.plunge(goal + by);
  }

  /** Off the island they are on and down to another one, or thrown up to it. */
  private plunge(i: number) {
    if (this.trip || this.dive || i < 0) return;
    if (i === this.world.hole) { this.away(1); return; }
    this.wanted = -1;
    this.gift = null;
    this.touched();
    this.glance = { turn: 0, tip: 0 };
    if (this.calm) {
      // Straight there, for anyone who would rather not have the whole page move.
      this.shaft.stand(i);
      this.hang();
      this.settle();
    } else this.shaft.to(i);
    this.wake = 4;
  }

  /** Out of the void again: up through the hole, or down through the light at the bottom. They come out in the same place. */
  private away(way: 1 | -1) {
    if (this.trip || this.dive) return;
    this.wanted = -1;
    this.gift = null;
    this.keys.clear();
    this.shaft.leave(way);
    this.trip = { to: "top", t: 0, time: this.calm ? 0.4 : THROUGH.up, r: 0, a: 0, y: 0, through: false, home: false };
  }

  /** Leap to any point on the map. */
  fly(to: Spot, known = false) {
    const m = this.me;
    if (this.trip || this.void) return;
    if (this.over(to)) {
      // Down at the edge of it, and round from there.
      this.prepare();
      [to, known] = [rim(m), false];
    }
    if (this.view.intro < 1) this.view.intro = 1;
    const far = Math.hypot(to.x - m.x, to.z - m.z);
    this.target = null;
    this.hop = null;
    this.wanted = -1;
    this.drop();
    this.touched();
    if (far < 0.6) { this.near = -2; return; }
    // On the way to a place the camera comes round to the front of it.
    this.square = known;
    if (known) this.front = this.places[this.spots.findIndex((p) => p.x === to.x && p.z === to.z)]?.face ?? 0;
    this.launch(this.arc(known ? to : this.clear(to)));
  }

  /** Go in through a place's screen, after a leap if it is not the place they are at. */
  open(i: number) {
    if (this.dive || this.trip || !this.places[i]) return;
    if (this.near !== i) this.head(i);
    if (i !== this.world.hole) this.wanted = i;
  }

  /** Already inside, for someone who came straight to a place's website, or turned from one to the next. Outside, they are standing there. */
  within(i: number, world: WorldId = "top") {
    if (this.dive) this.know(this.dive.place);
    this.trip = this.gift = null;
    this.wanted = -1;
    this.painter.drain.set(0.5, 0.5, 0, 0);
    this.inhabit(world);
    const [m, spot] = [this.me, this.spots[i]];
    if (!spot || !this.screen(i)) return;
    this.view.intro = 1;
    this.moved = true;
    this.target = this.hop = this.leap = null;
    if (this.void) {
      this.shaft.stand(i);
      this.glance = { turn: 0, tip: 0 };
      this.hang();
    } else {
      [m.x, m.z] = [spot.x, spot.z];
      m.y = this.floor(m.x, m.z);
    }
    m.afloat = false;
    this.arrive(0);
    this.view.turn = this.front;
    this.settle();
    this.dive = { place: i, t: 99, out: false, on: true };
    this.look(0);
    this.draw(0);
    this.rest(true);
  }

  /** Come back out of the screen, and maybe go straight on to another place, or to anywhere on the map. */
  leave(next?: string | Spot) {
    const d = this.dive;
    if (!d) return;
    this.rest(false);
    this.dive = { ...d, t: this.calm ? 99 : 0, out: true };
    this.after = next ?? null;
  }
  private after: string | Spot | null = null;

  /** Turn the camera. From then on it looks that way, and forward is that way too. */
  turn(by: number, tip = 0) {
    const v = this.view;
    if (this.void) {
      // Only so far round, where there is something to see.
      const g = this.glance;
      this.glance = { turn: clamp(g.turn + by, -1.25, 1.25), tip: clamp(g.tip + tip, -0.45, 0.6) };
    } else {
      v.turn += by;
      v.tip = clamp(v.tip + tip, -0.3, 0.8);
    }
    this.square = false;
    this.spun = true;
    this.wake = Math.max(this.wake, 20);
    this.tried.look += Math.abs(by);
    if (this.tried.look > 0.6) this.learnt("look");
  }

  /** How far the visitor has turned the camera in the void, until they fall on. */
  private glance = { turn: 0, tip: 0 };

  private learnt(what: Skill) {
    if (this.tried.known.has(what)) return;
    this.tried.known.add(what);
    this.hooks.did(what);
  }

  /** Begin the lesson again. */
  lesson() {
    this.tried = { look: 0, walk: 0, run: 0, known: new Set() };
  }

  private launch(arc: Arc) {
    const m = this.me;
    m.goal = Math.atan2(arc.to.x - m.x, arc.to.z - m.z);
    m.afloat = false;
    this.leap = { from: new THREE.Vector3(m.x, m.y, m.z), t: this.calm ? 0.999 : 0, ...arc };
  }

  /** The way through the air to a point, high enough to pass over every roof between. */
  private arc(to: Spot): Arc {
    const m = this.me;
    const far = Math.hypot(to.x - m.x, to.z - m.z);
    const y = this.huge ? this.bed(to.x, to.z) : this.ground.under(to.x, to.z, 9);
    let peak = (this.huge ? 5 : 2.6) + far * 0.2;
    // A giant only has to step over them.
    if (!this.huge) for (let t = 0.06; t < 0.95; t += 0.02) {
      const over = this.ground.top(m.x + (to.x - m.x) * t, m.z + (to.z - m.z) * t) + 0.7 - (m.y + (y - m.y) * t);
      peak = Math.max(peak, Math.min(16, over / (4 * t * (1 - t))));
    }
    return { to: new THREE.Vector3(to.x, y, to.z), peak, time: (this.id === "swipe" ? 0.85 : 0.95) + Math.min(1.75, far * (this.id === "swipe" ? 0.014 : 0.024)) };
  }

  private use(id: WayId) {
    this.id = id;
    this.way = WAYS[id];
    for (const w of Object.values(this.worlds)) w.spots = this.standAt(w.places);
  }

  /** Where they stand at each place. */
  private standAt(places: Place[]): Spot[] {
    return places.map((p) => {
      if (p.hole) return p;
      if (p.y !== undefined) return beside(p, ...this.stance);
      if (this.big) return beside(p, 0.2, -p.room - 0.1);
      if (this.id !== "roo") return p.spot;
      // A kangaroo takes up more room: in front of everything, or further round if that would be in the water.
      const r = p.room + 0.3;
      return (p.aside ? [-0.85, -1.1, -0.6] : [0, -0.4, 0.4, -0.8, 0.8, -1.2, 1.2]).map((a) => beside(p, Math.sin(a) * r - 0.5 * Math.cos(a), Math.cos(a) * r)).find((s) => this.city.shore(s.x, s.z) > 0.7) ?? p.spot;
    });
  }

  /** Get about in another way, from where they are now. */
  setWay(id: WayId) {
    if (id === this.id || this.trip) return;
    const m = this.me;
    const at = this.near;
    const big = Math.max(this.way.size, WAYS[id].size);
    this.use(id);
    this.keys.clear();
    this.pointers.clear();
    this.hooks.stick(null);
    this.drop();
    this.hop = this.target = this.gift = null;
    this.moved = false;
    this.left = this.wanted = -1;
    Object.assign(this.view, { intro: 1, zoom: 1 });
    this.square = true;
    this.front = this.places[at]?.face ?? 0;
    if (this.void) return;
    // One jump, growing or shrinking on the way, to somewhere that suits them now.
    const to = at >= 0 ? this.spots[at] : id === "swipe" ? this.closest() : this.huge ? m : this.clear(m);
    this.launch({ ...this.arc(to), peak: 1.7 * big + 0.8, time: 0.72 });
  }

  private closest() {
    const m = this.me;
    return this.spots.filter((_, i) => i !== this.world.hole).reduce((a, b) => Math.hypot(b.x - m.x, b.z - m.z) < Math.hypot(a.x - m.x, a.z - m.z) ? b : a);
  }

  /** Blank paper again, back where it all began. */
  restart() {
    for (const w of Object.values(this.worlds)) {
      w.seen.clear();
      if (w.id === "top") w.drops.forEach((d) => { d.visible = true; });
    }
    this.kept = null;
    this.sights.clear();
    this.walked = 0;
    this.show = null;
    this.posed = false;
    this.gift = null;
    this.fireworks.stop(this.clock.now);
    this.pet.mark = null;
    // As old as a footprint gets, so they all dry up at the next step.
    this.prints.age = this.prints.age.map((age) => Math.max(age, 30));
    this.wipe = true;
    this.hooks.seen([], []);
    if (this.void) this.trip = { to: "top", t: 0, time: THROUGH.home, r: 0, a: 0, y: this.me.y, through: false, home: true };
    else this.fly(this.outset, true);
    this.moved = false;
  }

  /** Everything they had before they started again. */
  restore(old: Saved) {
    this.walked = old.walked;
    this.remember(old);
    this.gift = null;
    this.wipe = true;
    this.touched();
    this.tell();
  }

  private tell() {
    const { seen, below } = this.saved;
    this.hooks.seen(seen, below);
  }

  // ---- Picked up off the map ----

  /** Hold them in the air over a point. */
  carry(to: Spot) {
    if (this.trip || this.void) return;
    if (!this.held) {
      this.view.intro = 1;
      this.hop = this.leap = this.target = null;
      this.me.afloat = false;
      this.touched();
    }
    this.held = { x: clamp(to.x, AREA.x + 5, AREA.x + AREA.size - 7), z: clamp(to.z, AREA.z + 5, AREA.z + AREA.size - 7) };
  }

  /** Let go: they fall, onto a place if there is one close by. */
  release() {
    if (!this.held) return;
    const m = this.me;
    const { to } = this.under(this.held);
    this.held = null;
    this.aim.hide();
    const high = Math.max(0.2, m.y - to.y);
    this.leap = { from: new THREE.Vector3(m.x, m.y, m.z), to, t: 0.07, time: clamp(Math.sqrt(high / 13), 0.24, 0.8), peak: high / 4, fall: true };
  }

  /** Where they would come down from a point: at a place, if one is close enough. */
  private under(at: Spot, reach = 4.6) {
    let place = -1;
    this.places.forEach((p, i) => {
      const far = Math.min(Math.hypot(at.x - p.x, at.z - p.z), Math.hypot(at.x - this.spots[i].x, at.z - this.spots[i].z));
      if (far < reach) { reach = far; place = i; }
    });
    if (this.over(at)) place = this.world.hole;
    const { x, z } = place >= 0 && place !== this.world.hole ? this.spots[place] : this.clear(at);
    return { place, to: new THREE.Vector3(x, this.huge ? this.bed(x, z) : this.ground.under(x, z, 9), z) };
  }

  /** Put down whatever they were in the middle of. */
  private drop() {
    this.sling = null;
    this.held = null;
    this.aim.hide();
  }

  /** Leap to the lookout and let off the fireworks. */
  celebrate() {
    this.show = { stage: "fly", t: 0 };
    this.fly(LOOKOUT);
    // The fireworks are over the Bridge, so that is the way to look.
    this.square = true;
    this.front = 0;
    // Already there: straight to the show.
    if (!this.leap) this.watchShow();
  }

  private watchShow() {
    this.show = { stage: "watch", t: 0 };
    this.posed = true;
    this.keys.clear();
    const { x, z } = this.me;
    // The kangaroo is in the photo too.
    const by = 0.95 * this.way.size;
    this.pet.mark = { x: x - by * Math.cos(YAW), z: z + by * Math.sin(YAW), joy: true };
    if (!this.calm) this.fireworks.start(this.clock.now);
    this.hooks.party();
  }

  private finale(dt: number) {
    const s = this.show;
    if (!s) return;
    // The fireworks are up here, so they wait for whoever is still down there.
    if (this.trip || this.void) { s.t = 0; return; }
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
    } else if (!this.calm && !this.hop && !this.leap && !m.afloat && m.still > 0.35 && s.t < 30 && this.view.card > 0.4) {
      // Jumping for joy.
      m.goal = YAW + (this.id === "roo" ? SIDE_ON : 0.1);
      this.hop = { x0: m.x, y0: m.y, z0: m.z, x1: m.x, y1: m.y, z1: m.z, t: 0, time: this.huge ? 0.7 : 0.46, h: 0.62 * this.grow.size, quick: false };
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
    const { top, under } = this.worlds;
    const ids = (w: World) => [...w.seen].map((i) => w.places[i].stop.id);
    const { x, z } = this.trip || this.void ? this.outset : this.me;
    return { seen: ids(top), below: under ? ids(under) : this.kept?.below ?? [], walked: Math.round(this.walked), at: [x, z], deep: this.shaft.goal, world: this.world.id };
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

  private floor = (x: number, z: number) => this.huge ? this.bed(x, z) : this.ground.under(x, z, 99);

  /** Too big to notice houses. */
  private get huge() {
    return this.big && !this.void;
  }
  private get big() {
    return this.way.size > 2;
  }

  /** The land under the houses, or the bed of the harbour. */
  private bed(x: number, z: number) {
    const d = this.city.shore(x, z);
    return d >= 0 ? this.city.height(x, z) : Math.max(-1.25, d * 0.5 - 0.1);
  }

  /** From the soles of their feet, or of the kangaroo's, to the top of their hair. */
  private get tall() {
    return TALL * this.grow.size + 0.9 * this.me.ride;
  }

  /** The finger that is steering. */
  private get thumb() {
    for (const p of this.pointers.values()) if (p.steer && p.moved) return p;
    return null;
  }

  /** Is someone holding a key, or dragging a finger? */
  private get steering() {
    return this.keys.size > 0 || !!this.thumb || !!this.held;
  }

  /** Flat out: shift, a finger pulled well away from where it began, or a long way to go. */
  private get hurry() {
    if (this.shift) return true;
    const p = this.thumb;
    if (p) return Math.hypot(p.x - p.x0, p.y - p.y0) > RUN;
    const to = this.keys.size ? null : this.target;
    return !!to?.rush && Math.hypot(to.x - this.me.x, to.z - this.me.z) > 6 * this.way.size;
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
    const p = this.thumb;
    if (!right && !on && p) {
      const [dx, dy] = [p.x - p.x0, p.y - p.y0];
      if (Math.hypot(dx, dy) > 14) [right, on] = [dx, -dy];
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
  private lane(w: Wish, stride: number): Wish {
    const m = this.me;
    if (this.huge || m.y < 1.1 || !this.ground.deck(m.x, m.z)) return w;
    const [ax, az, px, pz] = [0.4514, -0.8923, -3.647, -5.96];
    const [dx, dz] = [m.x - px, m.z - pz];
    const across = dx * -az + dz * ax;
    if (Math.abs(across) > 1 || Math.abs(dx * ax + dz * az) > 17) return w;
    const along = w.x * ax + w.z * az;
    if (Math.abs(along) < 0.3) return w;
    const s = Math.sign(along);
    // Back to the middle, but never so hard that a long stride crosses to the other side.
    const pull = Math.min(0.45, 0.8 / stride) * across;
    const [x, z] = [ax * s - -az * pull, az * s - ax * pull];
    const l = Math.hypot(x, z);
    return { x: x / l, z: z / l, far: w.far };
  }

  /** Plan one hop: where it lands, and how high it must go to clear what is on the way. Out of the boat it is only ever `ashore`. */
  private spring(wish: Wish | null, high: boolean, ashore = false): boolean {
    const { me: m, way } = this;
    const quick = this.hurry;
    const gait = quick ? way.dash : way.hop;
    const { time, rise: least } = high ? way.big : gait;
    const speed = gait.slow + (gait.fast - gait.slow) * Math.min(1, m.run / 1.5);
    const full = wish ? Math.min(speed * time * (high ? 0.9 : 1), Math.max(0.3, wish.far)) : 0;
    const w = wish && this.lane(wish, full);
    const most = high ? way.jump : way.climb;
    for (const turn of w && !this.huge ? TURNS : [0]) {
      for (const k of full > 3.4 ? [1, 0.6, 0.34] : full > 1.1 ? [1, 0.6] : [1]) {
        const [c, s] = [Math.cos(turn), Math.sin(turn)];
        const [dx, dz] = w ? [(w.x * c - w.z * s) * full * k, (w.x * s + w.z * c) * full * k] : [0, 0];
        const [x, z] = [m.x + dx, m.z + dz];
        if (x < AREA.x + 5 || z < AREA.z + 5 || x > AREA.x + AREA.size - 7 || z > AREA.z + AREA.size - 7) continue;
        const y = this.huge ? this.bed(x, z) : this.foot(x, z, m.y);
        if (y === null || y - m.y > most || (ashore && y < 0.03)) continue;
        let rise = w ? least : least * 0.6;
        if (!this.huge && full * k > 3.4) {
          // A long stride has to clear each roof where it passes over it.
          const n = Math.ceil((full * k) / 0.45);
          for (let i = 1; i < n; i += 1) {
            const t = i / n;
            const over = this.ground.under(m.x + dx * t, m.z + dz * t, m.y) + 0.18 - (m.y + (y - m.y) * t);
            rise = Math.max(rise, over / (4 * t * (1 - t)));
          }
          if (rise > Math.max(least, most * 1.15)) continue;
        } else if (!this.huge) {
          let top = Math.max(y, m.y);
          for (let t = 0.2; t < 0.9; t += 0.15) top = Math.max(top, this.ground.under(m.x + dx * t, m.z + dz * t, m.y));
          if (top - m.y > most + 0.15) continue;
          rise = Math.max(rise, top - Math.min(m.y, y) + 0.22 - Math.abs(y - m.y) / 2);
        }
        this.hop = { x0: m.x, y0: m.y, z0: m.z, x1: x, y1: y, z1: z, t: 0, time: time * clamp(Math.sqrt(rise / least), 1, 1.7), h: rise, quick };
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
    m.land = Math.max(0, m.land - dt * (this.huge ? 4 : 5.5));
    // A boat takes longer to come round than feet do.
    const round = swing(m.yaw, m.goal) * soft(dt, m.afloat ? 3.6 : this.id === "roo" ? 9 : 13);
    m.yaw += round;
    m.bank += ((m.afloat ? clamp((round / dt) * 0.09, -0.2, 0.2) : 0) - m.bank) * soft(dt, 5);
    const [x0, z0] = [m.x, m.z];
    const g = this.grow;
    // Everyone is their usual size in the void.
    g.v += (((this.void ? 1 : this.way.size) - g.size) * 110 - g.v * 13) * dt;
    g.size = Math.max(0.3, g.size + g.v * dt);
    const to = (now: number, goal: number, rate: number) => now + clamp(goal - now, -dt * rate, dt * rate);
    m.ride = to(m.ride, this.id === "roo" ? 1 : 0, 2.6);
    m.held = to(m.held, this.held || (this.trip && !this.trip.through && !this.void) ? 1 : 0, 6);
    m.pull += ((this.sling?.power ?? 0) - m.pull) * soft(dt, 16);
    m.dash = to(m.dash, this.hop?.quick || (m.afloat && Math.hypot(this.float.x, this.float.z) > this.way.boat[0] * 1.25) ? 1 : 0, 5);
    // A kangaroo stands side-on, so its rider turns to look at whoever is watching.
    const facing = this.id === "roo" && (m.still > 0.3 || this.view.card > 0.3 || !this.moved);
    m.look += ((facing ? clamp(swing(m.yaw, YAW + this.view.turn), -0.9, 0.9) : 0) - m.look) * soft(dt, 6);
    this.jolt *= 1 - soft(dt, 7);
    this.ripple(dt);
    const s = this.spin;
    s.v += ((+s.left - +s.right) * 2 - s.v) * soft(dt, 9);
    if (Math.abs(s.v) > 0.02) this.turn(s.v * dt);

    if (this.view.intro < 1) {
      // Anyone already pressing something would rather get going.
      this.view.intro = Math.min(1, this.view.intro + dt / (this.keys.size || this.pointers.size ? 0.9 : 3.1));
    } else if (this.held) {
      this.dangle(dt, this.held);
    } else if (this.dive) {
      this.pass(dt, this.dive);
    } else if (this.void) {
      this.tumble(dt);
    } else if (this.trip && !this.trip.through) {
      this.sink(dt, this.trip);
    } else if (this.leap) {
      const l = this.leap;
      l.t = Math.min(1, l.t + dt / l.time);
      // A crouch first, then away.
      const t = clamp((l.t - 0.07) / 0.93, 0, 1);
      m.x = l.from.x + (l.to.x - l.from.x) * t;
      m.z = l.from.z + (l.to.z - l.from.z) * t;
      m.y = l.from.y + (l.to.y - l.from.y) * t + 4 * l.peak * t * (1 - t);
      if (l.t < 0.07) m.land = l.t / 0.07;
      if (l.t === 1) { this.leap = null; m.run = 0; this.touchdown(1, false, 0.12); }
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
        this.touchdown(h.h > this.way.hop.rise * 2.4 ? 0.8 : 0.45, h.quick);
        const wish = this.wish() ?? this.nudge();
        if (!m.afloat && (wish || this.keys.has(" "))) this.start(wish);
        else if (!wish) m.run = 0;
        if (this.hop) (this.hop as Hop).t = Math.min(0.5, ((h.t - 1) * long) / (this.hop as Hop).time);
      }
    } else if (m.afloat) this.paddle(dt);
    else if (this.sling) {
      m.still = 0;
      m.goal = Math.atan2(this.sling.to.x - m.x, this.sling.to.z - m.z);
    } else {
      const wish = this.wish();
      if (wish || this.keys.has(" ")) this.start(wish);
      else {
        m.run = 0;
        m.still += dt;
        // Turn round to face whoever is watching, but not after them as they look round.
        if (m.still > 0.5 && !this.spun) m.goal = YAW + this.view.turn + (this.id === "roo" ? SIDE_ON : this.near >= 0 ? -0.1 : 0.25);
      }
    }
    const far = Math.hypot(m.x - x0, m.z - z0);
    if (far > 0) m.still = 0;
    if (!this.leap && !this.void) this.walked += far;
    if (far > 0) this.spun = false;
    if (far > 0 && !this.leap && (this.keys.size || this.thumb)) {
      this.tried.walk += far;
      if (this.tried.walk > 5 * this.way.size) this.learnt("walk");
      if (this.hurry) this.tried.run += far;
      if (this.tried.run > 9 * this.way.size) this.learnt("run");
    }
    m.vx += (((m.x - x0) / dt) - m.vx) * soft(dt, 4);
    m.vz += (((m.z - z0) / dt) - m.vz) * soft(dt, 4);
    m.boat += ((m.afloat ? 1 : 0) - m.boat) * soft(dt, m.afloat ? 12 : 9);
    this.watch(dt);
    if (!this.trip && !this.held && !this.dive && !this.leap && this.view.intro >= 1 && m.y < 0.35 && this.over(m, -0.35)) this.fall();
    if (this.trip) this.drain(dt, this.trip);
    this.arrive(dt);
    this.enter();
    this.colours(dt);
    if (!this.dive) this.finale(dt);
    // One this big would stand in front of the place, so it waits behind, next to them.
    const at = this.leap ? null : this.places[this.near];
    if (!this.posed) this.pet.mark = this.huge && at ? { ...beside(at, -3.4, -at.room - 0.5), joy: false } : null;
    this.pet.follow(dt, this.clock.now, m, this.floor);
    for (const b of this.bits) {
      if (b.life <= 0) continue;
      b.life -= dt * 1.3;
      b.v.y -= dt * 7;
      b.mesh.position.addScaledVector(b.v, dt);
      b.mesh.scale.setScalar(Math.max(0.01, Math.min(1, b.life * 1.6)) * b.size);
      b.mesh.visible = b.life > 0;
    }
  }

  // ---- In the void ----

  /** Down through the void, or up it, until they land on an island. */
  private tumble(dt: number) {
    const { me: m, shaft: f } = this;
    m.run = 0;
    if (f.air) m.still = 0;
    else m.still += dt;
    const held = (...k: string[]) => k.some((key) => this.keys.has(key));
    const landed = f.step(dt, +held("arrowdown", "s", " ") - +held("arrowup", "w"));
    this.hang();
    if (landed) {
      const { x, y, z } = m;
      const { colour } = this.places[f.goal];
      m.land = 1;
      this.jolt = this.calm ? 0 : 0.2;
      this.spray(colour, x, y + 0.1, z, 0.8, 0.7);
    }
    const { trip } = this;
    if (!trip || trip.through) return;
    trip.t = Math.min(1, trip.t + dt / trip.time);
    if (trip.t === 1) this.cross(trip);
  }

  private get stance(): readonly [right: number, on: number] { return STANCE[this.id === "roo" ? "roo" : "foot"]; }

  /** Put them where the fall has them, side-on so that the tumbling shows. */
  private hang() {
    const { me: m, shaft: f } = this;
    const [right, on] = this.stance;
    const { x, z, yaw } = hanging(f.depth, right, on + f.out);
    [m.x, m.y, m.z] = [x, f.y, z];
    this.view.turn = yaw - YAW + this.glance.turn;
    m.goal = yaw + (this.id === "roo" ? SIDE_ON + 0.35 * f.rush : f.air ? 0.9 : 0.3);
  }

  // ---- Through the hole ----

  /** Over the hole, if there is one. `more` counts some of the sea round it too. */
  private over(at: Spot, more = 0) {
    return this.world.hole >= 0 && inHole(at.x, at.z, more);
  }

  /** Too close to the edge: from here there is only one way to go. */
  private fall() {
    const m = this.me;
    const [dx, dz] = [m.x - HOLE.x, m.z - HOLE.z];
    const { world } = this;
    this.touched();
    this.hop = this.target = this.hover = null;
    this.keys.clear();
    this.pointers.clear();
    this.hooks.stick(null);
    this.drop();
    this.aim.hide();
    if (!this.seen.has(world.hole)) this.gift = { place: world.hole, t: 0 };
    this.trip = { to: "under", t: 0, time: this.calm ? 0.4 : THROUGH.down, r: Math.hypot(dx, dz), a: Math.atan2(dz, dx), y: m.y, through: false, home: false };
  }

  /** Round with the water, closer and closer to the middle, and then down it. */
  private sink(dt: number, trip: Trip) {
    const m = this.me;
    trip.t = Math.min(1, trip.t + dt / trip.time);
    const e = trip.t;
    m.still = m.run = 0;
    if (!trip.home && !this.calm) {
      const r = trip.r * (1 - e) ** 0.8;
      const a = trip.a - Math.PI * 4.4 * e * e;
      [m.x, m.z] = [HOLE.x + Math.cos(a) * r, HOLE.z + Math.sin(a) * r];
      const along = dip(HOLE, r / HOLE.r) - 60 * Math.max(0, e - 0.72) ** 2;
      m.y = trip.y + (along - trip.y) * ease(Math.min(1, e * 2.6));
      m.goal = Math.atan2(Math.sin(a), -Math.cos(a));
      m.yaw += dt * -14 * e;
      m.afloat = e < 0.4;
    }
    if (e === 1) this.cross(trip);
  }

  /** On the other side, before anything of it can be seen. */
  private cross(trip: Trip) {
    const { me: m, grow: g, view: v } = this;
    trip.through = true;
    this.inhabit(trip.to);
    m.afloat = false;
    m.boat = m.run = m.held = 0;
    m.vx = m.vz = 0;
    Object.assign(v, { turn: 0, tip: 0, zoom: 1, focus: 0, intro: 1 });
    this.glance = { turn: 0, tip: 0 };
    if (this.void) {
      // Still falling, with everything there is below them.
      if (this.calm) this.shaft.stand(0);
      else this.shaft.enter();
      this.hang();
      m.yaw = m.goal;
      this.settle();
      return;
    }
    const start = trip.home ? this.outset : HOLE;
    [m.x, m.z] = [start.x, start.z];
    m.y = this.floor(m.x, m.z);
    this.square = true;
    this.front = 0;
    this.spun = false;
    if (!trip.home) {
      // Whoever began down there has now been through it as well.
      const { hole, seen, drops } = this.world;
      if (hole >= 0 && !seen.has(hole)) { seen.add(hole); drops[hole].visible = false; this.tell(); }
      // Thrown out of the sea, and down on the beach.
      m.y = -3;
      if (!this.calm) { g.size = 0.3 * this.way.size; g.v = 0; m.ride *= 0.3; }
      this.launch({ ...this.arc(this.clear({ x: 49.2, z: 49.1 })), peak: 13, time: 1.7 });
      if (this.leap && !this.calm) (this.leap as Arc & { t: number }).t = 0.07;
    } else m.yaw = m.goal = YAW + (this.id === "roo" ? SIDE_ON : 0);
    if (this.pet.size) this.pet.meet(m.x + 0.9 * this.way.size, this.floor(m.x + 0.9 * this.way.size, m.z), m.z);
    this.settle();
  }

  /** The picture goes round and down with them, and the other side opens where it went. */
  private drain(dt: number, trip: Trip) {
    const { drain: d, beyond } = this.painter;
    beyond.setStyle(trip.to === "under" ? NIGHT : PAPER, THREE.LinearSRGBColorSpace);
    if (!trip.through) {
      const lead = this.calm || trip.home ? 0 : 0.42;
      const k = clamp((trip.t - lead) / (1 - lead), 0, 1);
      const { me: m } = this;
      const at = trip.home || this.calm ? null : (this.void ? new THREE.Vector3(m.x, m.y, m.z) : new THREE.Vector3(HOLE.x, Math.max(-2, Math.min(m.y, 9)), HOLE.z)).project(this.camera);
      d.set(at ? clamp((at.x + 1) / 2, 0.1, 0.9) : 0.5, at ? clamp((at.y + 1) / 2, 0.1, 0.9) : 0.5, this.calm ? 0 : -4.2 * k * k - 0.0001, ease(k));
      return;
    }
    trip.t += dt / THROUGH.open;
    const k = clamp(trip.t - 1, 0, 1);
    d.set(0.5, 0.5, this.calm ? 0 : 2.6 * (1 - k) ** 2 + 0.0001, 1 - ease(k));
    if (k < 1) return;
    this.trip = null;
    d.set(0.5, 0.5, 0, 0);
  }

  /** On the way through a screen: they turn to look at it, and the camera does the rest. */
  private pass(dt: number, d: Dive) {
    const m = this.me;
    d.t += dt;
    m.still += dt;
    m.run = 0;
    if (!d.out) {
      const { b } = this.screen(d.place)!;
      m.goal = Math.atan2(b.x - m.x, b.z - m.z);
      if (!d.on && d.t >= GLIDE.in) { d.on = true; this.hooks.dive(d.place, "in"); }
      return;
    }
    if (d.t < GLIDE.out) return;
    this.dive = null;
    this.square = true;
    this.hooks.dive(d.place, "out");
    if (typeof this.after === "string") this.go(this.after);
    else if (this.after) this.fly(this.after);
    this.after = null;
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
    this.hop = { x0: m.x, y0: m.y, z0: m.z, x1: m.x, y1: m.y, z1: m.z, t: 0, time: 0.3, h: 0.28 * this.grow.size, quick: false };
  }

  /** Fast ways of moving overshoot, so whoever stops close to a place goes the rest of the way. */
  private nudge(): Wish | null {
    const m = this.me;
    let reach = m.dash > 0.5 ? Math.max(5, this.way.pull) : this.way.pull;
    if (this.left >= 0 && Math.hypot(m.x - this.spots[this.left].x, m.z - this.spots[this.left].z) > reach * 1.4) this.left = -1;
    if (!reach || this.target || this.show || m.run < 0.3) return null;
    let to: Spot | null = null;
    this.spots.forEach((spot, i) => {
      const far = Math.hypot(m.x - spot.x, m.z - spot.z);
      if (i !== this.left && i !== this.world.hole && far < reach) { reach = far; to = spot; }
    });
    if (!to || reach < 0.5) return null;
    this.target = { ...(to as Spot), best: Infinity, idle: 0, rush: false };
    return this.wish();
  }

  /** Carried through the air, over the roofs. */
  private dangle(dt: number, to: Spot) {
    const m = this.me;
    const [dx, dz] = [to.x - m.x, to.z - m.z];
    const k = soft(dt, 14);
    let high = Math.max(1.2, this.ground.top(to.x, to.z));
    for (let t = 0; t < 1; t += 0.1) high = Math.max(high, this.ground.top(m.x + dx * t, m.z + dz * t));
    m.x += dx * k;
    m.z += dz * k;
    m.y += (high + 1.7 - m.y) * soft(dt, high + 1.7 > m.y ? 16 : 5);
    if (Math.hypot(dx, dz) > 0.6) m.goal = Math.atan2(dx, dz);
    m.still = 0;
    m.run = 0;
  }

  /** Rings on the water open up and fade. */
  private ripple(dt: number) {
    const m = this.me;
    this.rings.forEach((r) => {
      if (r.w <= 0) return;
      r.z += dt * (1.3 + r.z * 0.5);
      r.w = Math.max(0, r.w - dt * 0.62);
    });
    // Someone standing in the harbour is never quite still.
    this.ring.rest += dt;
    if (this.huge && m.y < -0.2 && !this.hop && !this.leap && this.ring.rest > 1.5) this.splash(0.4);
  }

  private splash(dark: number) {
    this.rings[this.ring.next % 4].set(this.me.x, this.me.z, 0.3 * this.grow.size, dark);
    this.ring.next += 1;
    this.ring.rest = 0;
  }

  /** Walking to a point: if they are getting nowhere, leap. */
  private watch(dt: number) {
    const to = this.target;
    if (!to) return;
    const far = Math.hypot(to.x - this.me.x, to.z - this.me.z);
    if (far < to.best - 0.2) { to.best = far; to.idle = 0; } else to.idle += dt;
    if (to.idle > 1.6 && !this.leap) this.fly(to, this.spots.some((p) => p.x === to.x && p.z === to.z));
  }

  /** On the water there is only the paper boat. It goes where its bow points, faster in a hurry, and glides on when they let go. Reaching land, they hop ashore. */
  private paddle(dt: number) {
    const m = this.me;
    const wish = this.wish();
    m.y = m.run = 0;
    const [slow, fast] = this.way.boat;
    const quick = this.hurry;
    let push = 0;
    if (wish) {
      this.touched();
      m.goal = Math.atan2(wish.x, wish.z);
      // Turning round, it first has to come about.
      push = Math.min(quick ? fast : slow, wish.far * 1.5 + 0.4) * clamp(0.3 + 0.7 * Math.cos(swing(m.yaw, m.goal)), 0.12, 1);
      if (wish.far < 1) this.target = null;
    }
    const k = soft(dt, wish ? (quick ? 3 : 2.6) : 1.1);
    // Their own velocity on the water. vx and vz are only for the camera.
    const [on, over] = [Math.sin(m.yaw), Math.cos(m.yaw)];
    // The keel lets it go forward more easily than sideways.
    const along = this.float.x * on + this.float.z * over;
    const drift = (this.float.x * over - this.float.z * on) * (1 - soft(dt, 5.5));
    const pace = along + (push - along) * k;
    this.float = { x: on * pace + over * drift, z: over * pace - on * drift };
    const v = Math.hypot(this.float.x, this.float.z);
    if (v < 0.05) { m.still += dt; return; }
    const bow = 0.55 + 0.75 * m.ride;
    const edge = (x: number, z: number) => x < AREA.x + 5 || z < AREA.z + 5 || x > AREA.x + AREA.size - 7 || z > AREA.z + AREA.size - 7;
    const open = (x: number, z: number) => !edge(m.x + x * dt, m.z + z * dt) && this.ground.under(m.x + (x / v) * bow, m.z + (z / v) * bow, 0) < 0.03;
    const { x: vx, z: vz } = this.float;
    if (!open(vx, vz)) {
      // Hop ashore, or else slide along whatever is in the way.
      m.run = 0.5;
      if (wish && !edge(m.x + vx * dt, m.z + vz * dt) && this.spring({ ...wish, far: Math.max(4, wish.far) }, false, true)) return;
      m.run = 0;
      const way = [0.5, -0.5, 1, -1, 1.45, -1.45].map((a) => {
        const [c, n] = [Math.cos(a), Math.sin(a)];
        return { x: (vx * c + vz * n) * c, z: (vz * c - vx * n) * c };
      }).find((f) => open(f.x, f.z));
      this.float = way ?? { x: 0, z: 0 };
      if (!way) return;
    }
    m.x += this.float.x * dt;
    m.z += this.float.z * dt;
  }
  private float = { x: 0, z: 0 };
  /** Every part goes back to blank at the next step. */
  private wipe = false;

  /** `slide` is how much of their speed they keep if they land on water. */
  private touchdown(force: number, quick = false, slide = 0.8) {
    const m = this.me;
    const { size } = this.grow;
    m.land = force;
    if (this.huge) this.jolt = this.calm ? 0 : 0.16 + 0.2 * force;
    const wet = m.y < 0.02 && this.ground.under(m.x, m.z, m.y) < 0.02;
    if (wet) {
      if (this.huge || this.id === "roo" || force > 0.7) {
        this.splash(0.95);
        this.spray(SPRAY, m.x, 0.1, m.z, (this.huge ? 0.95 : 1.2) * (0.7 + force * 0.4), 0.62);
      }
      if (this.huge) return;
      m.afloat = true;
      m.y = 0;
      this.float = { x: m.vx * slide, z: m.vz * slide };
      return;
    }
    // Once they have some paint on them, their feet leave a trail of it.
    const { top } = this.worlds;
    const paints = [...top.seen];
    if (!paints.length) return;
    const colour = top.places[paints[this.prints.next % paints.length]].colour;
    const big = size * (this.id === "roo" ? 1.7 : 1);
    this.print(m.x, m.y + 0.016 * size, m.z, (0.13 + 0.07 * force + 0.03 * Math.sin(this.prints.next * 2.1)) * big, colour, quick ? 2.1 : 1);
  }

  /** `long` stretches the mark the way they are going, as a smear. */
  private print(x: number, y: number, z: number, r: number, colour: string, long = 1) {
    const p = this.prints;
    const i = p.next % PRINTS;
    p.next += 1;
    p.at[i] = [x, y, z, r, this.me.goal, long];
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
    const { world } = this;
    if (this.void) this.stopAt(this.shaft.air || this.trip ? -1 : this.shaft.goal);
    else if (!this.leap && !this.trip && this.view.intro >= 1) {
      let best = -1;
      let far = this.way.near;
      if (this.posed && Math.hypot(m.x - LOOKOUT.x, m.z - LOOKOUT.z) > 0.8) this.posed = false;
      if (!this.held && !this.posed) this.spots.forEach((p, i) => {
        const d = Math.hypot(m.x - p.x, m.z - p.z) - (i === this.near ? 0.7 * this.way.near : 0);
        if (d < far && i !== world.hole) { far = d; best = i; }
      });
      this.stopAt(best);
      SIGHTS.forEach(([x, z], i) => { if (Math.hypot(m.x - x, m.z - z) < 5 * Math.sqrt(this.way.size)) this.sights.add(i); });
      if (!this.worlds.under && this.over(m, 24)) this.prepare();
    } else if (this.leap || this.trip) this.stopAt(-1);
    if (this.gift) {
      this.gift.t += dt / (world.id === "top" ? 0.95 : 0.3);
      if (this.gift.t >= 1) {
        const { place } = this.gift;
        this.gift = null;
        this.know(place);
        this.burst(this.places[place].colour);
      }
    }
  }

  /** This is the place they are at now, or none (-1). The first time, it has something for them. */
  private stopAt(place: number) {
    if (place !== this.near) {
      if (this.near >= 0) this.left = this.near;
      this.near = place;
      if (place >= 0) { this.square = true; this.front = this.places[place].face; }
      this.hooks.near(place);
    }
    if (place >= 0 && !this.seen.has(place) && !this.gift) this.gift = { place, t: 0 };
  }

  /** They have been to a place, and its colour is theirs. */
  private know(place: number) {
    const { world } = this;
    if (world.seen.has(place)) return;
    world.drops[place].visible = false;
    world.seen.add(place);
    this.tell();
    if (world.id === "top" && world.seen.size === world.places.length) this.show = { stage: "wait", t: 0 };
  }

  /** On through the screen, once they are standing in front of it and any paint has landed. */
  private enter() {
    const i = this.wanted;
    if (i < 0) return;
    if (this.steering) { this.wanted = -1; return; }
    if (this.near !== i || this.dive || this.leap || this.hop || this.gift || this.view.intro < 1) return;
    if (this.bits[0].life > 0.25 || !this.screen(i)) return;
    this.wanted = -1;
    this.target = null;
    this.keys.clear();
    this.pointers.clear();
    this.hooks.stick(null);
    this.dive = { place: i, t: this.calm ? 99 : 0, out: false, on: false };
    this.hooks.dive(i, "going");
  }

  /** A place's screen: its middle, the way it faces, and how big it is. */
  private screen(place: number) {
    const mesh = this.world.sheets.find((s) => s.place === place)?.mesh;
    if (!mesh) return null;
    const { width: w, height: h } = (mesh.geometry as THREE.PlaneGeometry).parameters;
    return { b: mesh.position, n: new THREE.Vector3(Math.sin(mesh.rotation.y), 0, Math.cos(mesh.rotation.y)), w, h };
  }

  /** Drops of something flying up and out from a point. */
  private spray(colour: string, x: number, y: number, z: number, force: number, fine = 1) {
    const { size } = this.grow;
    const big = this.huge ? size * 0.75 : 1;
    dye(this.bits[0].mesh.geometry, colour);
    this.bits.forEach((b, i) => {
      const a = (i / this.bits.length) * Math.PI * 2 + 0.3;
      const out = (1.3 + ((i * 7) % 5) * 0.35) * force * big;
      b.life = 1;
      b.size = big * fine;
      b.mesh.position.set(x, y, z);
      b.v.set(Math.cos(a) * out, (1.6 + ((i * 3) % 4) * 0.55) * force * Math.sqrt(big), Math.sin(a) * out);
    });
  }

  private burst(colour: string) {
    const m = this.me;
    const { size } = this.grow;
    this.spray(colour, m.x, m.y + this.tall, m.z, 1);
    m.land = 0.7;
    if (this.void || m.afloat || m.y < 0) return;
    for (let i = 0; i < 7; i += 1) {
      const [a, r] = [i * 2.4 + 0.5, (0.34 + (i % 3) * 0.22) * size];
      const [x, z] = [m.x + Math.cos(a) * r, m.z + Math.sin(a) * r];
      const y = this.huge ? this.bed(x, z) : this.ground.under(x, z, m.y + 0.5);
      this.print(x, y + 0.016 * size, z, (0.07 + (i % 4) * 0.05) * size, colour);
    }
  }

  /** Each place fills in one part of them. Walking about and seeing the sights warms up the rest. */
  private colours(dt: number) {
    const { seen, places } = this.worlds.top;
    const all = seen.size === places.length;
    const wash = clamp(this.walked / 260 + this.sights.size * 0.1, 0, 1) * WASH;
    const done = new Set([...seen].flatMap((i) => places[i].parts));
    for (const part of PARTS) {
      const goal = all || done.has(part) ? 1 : wash;
      const now = this.colour.get(part)!;
      const next = dt > 5 || this.wipe ? goal : now + clamp(goal - now, -dt * 1.4, dt * 1.4);
      this.colour.set(part, next);
      this.person.tint(part, next);
      if (part !== "pet") continue;
      this.mount.tint(next);
      const size = Math.max(0, (next - WASH) / (1 - WASH));
      // On the big one's back, the small one travels in its pouch.
      const alone = this.void ? 0 : size * (1 - this.me.ride);
      if (alone && !this.pet.size) {
        const r = 0.9 * this.grow.size;
        const [x, z] = [this.me.x + Math.sin(this.me.yaw + 1.4) * r, this.me.z + Math.cos(this.me.yaw + 1.4) * r];
        this.pet.meet(x, this.huge ? this.bed(x, z) : this.ground.under(x, z, this.me.y + 0.4), z);
      }
      this.pet.size = alone;
      this.pet.scale = this.grow.size;
      this.young = size;
    }
    this.wipe = false;
  }
  /** How much of the small kangaroo there is to see. */
  private young = 0;

  // ---- Looking ----

  private settle() {
    const v = this.view;
    [v.x, v.y, v.z] = [this.me.x, this.me.y, this.me.z];
    this.look(9);
  }

  private look(dt: number) {
    const [v, m] = [this.view, this.me];
    const [w, h] = [this.host.clientWidth || 1, this.host.clientHeight || 1];
    const tall = w / h < 0.9;
    const { size } = this.grow;
    const big = this.huge;
    const place = this.near >= 0 ? this.places[this.near] : null;
    const paused = place && !this.steering ? 1 : 0;
    v.focus += (paused - v.focus) * soft(dt, paused ? 2.6 : 3.5);
    // A tower is looked up at, from close by.
    const tower = place ? clamp((place.high - 6) / 3.5, 0, 1) * ease(clamp(v.focus, 0, 1)) : 0;
    v.tower += (tower - v.tower) * soft(dt, 6);
    const fov = (tall ? 52 : 40) + 5 * v.rush + (tall ? 10 : 18) * v.tower;
    v.rush += ((this.void ? 1.6 * this.shaft.rush : m.dash) - v.rush) * soft(dt, 2.4);
    v.right += (this.inset.right - v.right) * soft(dt, 6);
    v.bottom += (this.inset.bottom - v.bottom) * soft(dt, 6);
    if (this.void) { this.gaze(dt, fov, tall); return; }
    // The camera stays where the visitor has turned it. Only a place turns it, to show its front to someone who has stopped there.
    if (this.square && (paused || this.leap || this.show)) {
      const k = soft(dt, this.leap ? 2 : 2.8);
      v.turn += swing(v.turn, this.front) * k;
      v.tip -= v.tip * k;
    }
    // Ahead of them while they move, and across to the place when they stop at one.
    const air = this.leap ? m.y - Math.min(this.leap.from.y, this.leap.to.y) : 0;
    const low = this.hop ? this.hop.y0 + (this.hop.y1 - this.hop.y0) * Math.min(1, this.hop.t) : m.y;
    let [tx, ty, tz] = [m.x + m.vx * 0.22, (this.leap || this.held ? m.y * 0.8 : low) + (big ? 0.55 : 0.9) * this.tall, m.z + m.vz * 0.22];
    const wideness = Math.tan(rad(fov / 2)) * Math.max(0.3, (w - v.right) / h);
    const tallness = Math.tan(rad(fov / 2)) * Math.max(0.2, (h - v.bottom) / h);
    const shape = tall ? 1 : 0;
    let dist = this.way.far[shape] * v.zoom * (1 + 0.14 * v.rush) + air * (big ? 0.5 : 0.95);
    let pitch = rad(this.way.down[shape]) + v.tip + clamp(air * 0.035, 0, 0.32);
    if (this.held) [dist, pitch] = [dist * 1.25 + m.y * 0.5, pitch + 0.16];
    if (this.sling) {
      // Up and back, until they can see where they are about to land.
      const { to, power, peak } = this.sling;
      const far = Math.hypot(to.x - m.x, to.z - m.z);
      const f = 0.42 * power;
      [tx, ty, tz] = [tx + (to.x - tx) * f, ty + peak * 0.12, tz + (to.z - tz) * f];
      dist += far * (tall ? 0.95 : 0.72);
      pitch += 0.3 * power;
    }
    if (place) {
      const f = ease(clamp(v.focus, 0, 1));
      const spot = this.spots[this.near];
      const y = this.city.height(place.x, place.z) + Math.max(big ? 2.7 : tall ? 1.9 : this.id === "roo" ? 1.3 : 1.55, place.high / 2 - 0.7);
      let [cx, cz, wide] = [place.x * 0.72 + spot.x * 0.28, place.z * 0.72 + spot.z * 0.28, big ? 8 : 6.3];
      if (this.id === "roo") {
        // From the tail on one side to the far end of the board on the other.
        const [dx, dz] = [spot.x - place.x, spot.z - place.z];
        const [side, on] = [dx * Math.cos(YAW) - dz * Math.sin(YAW), dx * Math.sin(YAW) + dz * Math.cos(YAW)];
        const [from, end] = [Math.min(-3.1, side - 2), Math.max(place.float ? 3.7 : 3.1, side + 1.5)];
        wide = end - from + 0.8;
        ({ x: cx, z: cz } = beside(place, (from + end) / 2, on * 0.28));
      }
      const reach = Math.max(tall ? 0 : big ? 14.5 : this.id === "roo" ? 10.4 : 8.4, wide / (2 * wideness), Math.max(big ? 9 : 6, place.high + 1) / (2 * tallness)) * v.zoom;
      [tx, ty, tz] = [tx + (cx - tx) * f, ty + (y - ty) * f, tz + (cz - tz) * f];
      dist += (reach - dist) * f;
      pitch += (rad((tall ? 24 : 19) - 9 * v.tower) + v.tip - pitch) * f;
    }
    if (!this.moved && !this.seen.size && this.places.length) {
      // Until the first step, show where to go: them on one side and the first place on the other.
      const [first] = this.places;
      const [span, most, back] = this.id === "roo" ? [9.5, 0.54, 0.66] : [7.5, 0.46, 0.6];
      const lean = clamp(1 - (wideness * dist) / span, 0, most);
      [tx, tz] = [tx + (first.x - tx) * lean, tz + (first.z - tz) * lean];
      dist *= 1 + lean * back;
    }
    const { trip } = this;
    if (trip && !trip.through && !trip.home && !this.calm) {
      // Over the hole, and down into it.
      const e = ease(clamp(trip.t * 2, 0, 1));
      [tx, ty, tz] = [tx + (HOLE.x - tx) * e, ty + (-1.2 - ty) * e, tz + (HOLE.z - tz) * e];
      dist += ((tall ? 19 : 15) - 8 * trip.t ** 2 - dist) * e;
      pitch += (rad(50 + 16 * trip.t) - pitch) * e;
    }
    // Rise above any building that would hide them.
    const yaw = YAW + v.turn;
    const eye = m.y + this.tall * 0.6;
    // Looked at from here and from where they are about to be, so the view is already clear when they get there.
    for (const soon of [0, 0.4]) for (let d = 0.7 * size; d < dist; d += 0.35 * Math.sqrt(size)) for (const side of [-0.3, 0.3]) {
      const top = this.ground.top(m.x + m.vx * soon + Math.sin(yaw) * d + Math.cos(yaw) * side, m.z + m.vz * soon + Math.cos(yaw) * d - Math.sin(yaw) * side);
      if (top > eye) pitch = Math.max(pitch, Math.atan2(top + 0.2 - eye, d) + 0.05);
    }
    pitch = clamp(pitch, rad(8), rad(74));
    // The postcard: them in front, and the whole sky over the Bridge.
    const posing = this.show?.stage === "watch" && !this.steering && !this.target && Math.hypot(m.x - LOOKOUT.x, m.z - LOOKOUT.z) < 4;
    v.card += clamp((posing ? 1 : 0) - v.card, -dt * 1.1, dt * 0.55);
    const k = soft(dt, this.leap || this.held || trip ? 7 : 5);
    v.x += (tx - v.x) * k;
    v.y += (ty - v.y) * soft(dt, this.leap || trip ? 7 : 3.4);
    v.z += (tz - v.z) * k;
    v.dist += (dist - v.dist) * soft(dt, trip ? 5 : 3);
    v.pitch += (pitch - v.pitch) * soft(dt, trip || (pitch > v.pitch && !this.sling) ? 7 : 1.6);

    let [ex, ey, ez] = [v.x, v.y, v.z];
    let [far, tilt, side] = [v.dist, v.pitch, yaw];
    // The picture gives a little under a swipe.
    v.leaning += (v.lean - v.leaning) * soft(dt, 13);
    [ex, ez] = [ex + Math.cos(yaw) * v.leaning * far * 0.5, ez - Math.sin(yaw) * v.leaning * far * 0.5];
    if (v.intro < 1) {
      // All of Sydney first, from over the hole in the sea, then down to one small person.
      const e = 1 - ease(ease(clamp(v.intro * 1.22, 0, 1)));
      const [x, z, off, down, round] = this.world.hole < 0 ? [6, 10, tall ? 92 : 64, 50, -0.55] : tall ? [41, 40, 97, 46, 0.02] : [42, 41, 82, 45, 0.02];
      [ex, ez] = [ex + (x - ex) * e, ez + (z - ez) * e];
      far += off * e;
      tilt += (rad(down) - tilt) * e;
      side += round * e;
    }
    if (v.card > 0) {
      const e = ease(v.card);
      const [right, up, back, low] = POSTCARD[big ? "giant" : this.id === "roo" ? "roo" : "foot"][shape];
      [ex, ez] = [ex + right * Math.cos(yaw) * e, ez - right * Math.sin(yaw) * e];
      ey += (up - ey) * e;
      far += (back - far) * e;
      tilt += (rad(low) - tilt) * e;
    }
    this.shoot([ex, ey, ez], side, tilt, far, fov);
  }

  /** The camera in the void: straight in front of the island they are on, with the next ones below it, and after them when they fall. */
  private gaze(dt: number, fov: number, tall: boolean) {
    const { view: v, me: m, shaft: f, glance } = this;
    const [w, h] = [this.host.clientWidth || 1, this.host.clientHeight || 1];
    const wideness = Math.tan(rad(fov / 2)) * Math.max(0.3, (w - v.right) / h);
    const tallness = Math.tan(rad(fov / 2)) * Math.max(0.2, (h - v.bottom) / h);
    const place = this.places[f.goal];
    const still = f.air ? 0 : 1;
    // Between them and the middle of the island, a little nearer to the island.
    const at = hanging(f.depth, 0.1 - 0.35 * (1 - still), 0.2 + 0.6 * f.out);
    const roomy = Math.max(tall ? 7.6 : 8.2, place.board ? place.board.w + 3 : 0);
    const reach = Math.max(roomy / (2 * wideness), (tall ? 6.4 : 6.8) / (2 * tallness)) * v.zoom;
    const rush = this.calm ? 0 : f.rush;
    const [tx, ty, tz] = [at.x, m.y + (still ? (tall ? 1.75 : 1.35) : 0.9 - 2.4 * rush * (f.v < 0 ? 1 : -0.7)), at.z];
    const dist = reach + (f.air ? 3.2 : 0) + 3 * rush;
    const pitch = (still ? rad(tall ? 21 : 17) : rad(f.v < 0 ? 31 : 20)) + glance.tip;
    // They run ahead of it when they fall, and it catches up as they land.
    const k = dt > 5 ? 1 : 1 - Math.exp(-dt * (f.air ? 9 : 6.5));
    v.x += (tx - v.x) * k;
    v.y += (ty - v.y) * k;
    v.z += (tz - v.z) * k;
    v.dist += (dist - v.dist) * soft(dt, 3.2);
    v.pitch += (clamp(pitch, rad(-14), rad(70)) - v.pitch) * soft(dt, 4);
    v.leaning += (v.lean - v.leaning) * soft(dt, 13);
    const { deep, tint } = this.abyss;
    deep.y += (rush - deep.y) * soft(dt, 5);
    deep.w = clamp(-v.y / deep.x, 0, 1);
    tint.lerp(new THREE.Color().setStyle(place.colour, THREE.LinearSRGBColorSpace), soft(dt, 2.2));
    this.shoot([v.x, v.y + v.leaning * v.dist * 0.4, v.z], YAW + v.turn, v.pitch, v.dist, fov);
  }

  /** Point the camera at something, from so far round and above it. */
  private shoot([ex, ey, ez]: [number, number, number], side: number, tilt: number, far: number, fov: number) {
    const [v, c] = [this.view, this.camera];
    const [w, h] = [this.host.clientWidth || 1, this.host.clientHeight || 1];
    if (this.jolt > 0.01) ey += this.jolt * Math.sin(this.clock.now * 55) * 0.5;
    c.position.set(ex + Math.sin(side) * Math.cos(tilt) * far, ey + Math.sin(tilt) * far, ez + Math.cos(side) * Math.cos(tilt) * far);
    c.up.copy(UP);
    c.near = this.dive ? 0.06 : 0.4;
    c.aspect = w / h;
    const aim = new THREE.Vector3(ex, ey, ez);
    const [wide, off] = this.dive ? this.through(this.dive, aim, fov, w / h) : [fov, 1];
    c.fov = wide;
    c.lookAt(aim);
    c.setViewOffset(w, h, (v.right / 2) * off, (v.bottom / 2) * off, w, h);
  }

  /** The camera's one smooth line from where it is into a screen, or back out: round to the front of it and over their heads, with the picture growing evenly all the way. Moves the camera and what it looks at, and gives how wide it sees and how much of the page is in its way. */
  private through(d: Dive, aim: THREE.Vector3, fov: number, aspect: number): [fov: number, off: number] {
    const c = this.camera;
    const m = this.me;
    const { b, n, w, h } = this.screen(d.place)!;
    const e = d.out ? 1 - ease(clamp(d.t / GLIDE.out, 0, 1)) : ease(clamp(d.t / GLIDE.in, 0, 1));
    // Close enough for the picture to fill the page, whatever shape that is.
    const [wide, full] = [Math.tan(rad(fov / 2)), Math.tan(rad(GLIDE.fov / 2))];
    const near = (Math.min(h, w / aspect) / 2 / full) * 0.96;
    const from = c.position.clone().sub(b);
    const far = from.length();
    const r = far * (near / far) ** e;
    const start = Math.atan2(from.x, from.z);
    const turn = start + swing(start, Math.atan2(n.x, n.z)) * e;
    const rise = Math.asin(clamp(from.y / far, -1, 1)) * (1 - ease(clamp((e - 0.3) / 0.7, 0, 1)));
    c.position.set(Math.sin(turn) * Math.cos(rise) * r, Math.sin(rise) * r, Math.cos(turn) * Math.cos(rise) * r).add(b);
    if ((m.x - b.x) * n.x + (m.z - b.z) * n.z > 0) {
      // Whoever stands in front of it is flown over, not through.
      const gap = Math.hypot(c.position.x - m.x, c.position.z - m.z) / this.grow.size;
      c.position.y += Math.max(0, m.y + this.tall + 0.5 - c.position.y) * ease(clamp((2.6 - gap) / 1.8, 0, 1)) * (1 - ease(clamp((e - 0.55) / 0.4, 0, 1)));
    }
    aim.sub(b).multiplyScalar((1 - e) * (r / far)).add(b);
    return [(Math.atan(wide * (full / wide) ** e) * 360) / Math.PI, 1 - e];
  }

  private draw(dt: number) {
    const [m, v] = [this.me, this.view];
    const g = this.person.group;
    const now = this.clock.now;
    // Dropped in like a piece onto a board.
    const fall = v.intro < 1 ? clamp((v.intro - 0.8) / 0.2, 0, 1) : 1;
    const { trip } = this;
    // Smaller and smaller on the way down.
    const small = trip && !trip.through && !trip.home && !this.calm && !this.void ? 1 - 0.72 * trip.t ** 2 : 1;
    const size = this.grow.size * small;
    g.visible = fall > 0;
    const bob = m.boat * Math.sin(now * 1.9) * 0.03;
    const y = m.y + bob + (1 - fall * fall) * 9 * Math.sqrt(size);
    // Bow up as it picks up speed, and over to one side in a turn.
    const sailing = m.boat * Math.min(1, Math.hypot(this.float.x, this.float.z) / this.way.boat[1]);
    const roll = m.boat * 0.03 * Math.sin(now * 1.4) - 0.13 * sailing;
    const bank = m.boat * m.bank;
    const hop = this.hop ? Math.min(1, this.hop.t) : null;
    const speed = Math.min(1, m.run / 1.5);
    const [cy, sy] = [Math.cos(m.yaw), Math.sin(m.yaw)];

    // The big kangaroo, with them on its back.
    const falling = this.void ? this.shaft.pose : null;
    const bound = falling ?? hop ?? (this.leap ? this.leap.t : fall < 1 ? 0.5 : null);
    this.mount.pose({ hop: bound, land: m.land, speed, afloat: m.boat, still: m.still, time: now }, g.visible ? ease(m.ride) * small : 0, this.young);
    this.mount.group.position.set(m.x, y, m.z);
    this.mount.group.rotation.set(roll, m.yaw, bank, "YXZ");
    const { up, on } = this.mount.seat();
    // In the air they come out of the saddle a little.
    const loose = bound === null ? 0 : 0.13 * Math.sin(Math.PI * bound);
    // Pulled back in the slingshot, away from where they will go.
    const back = 0.5 * m.pull;
    const seat = m.ride * small;
    const aside = -Math.sin(bank) * up * seat;
    const ahead = on * seat - back + Math.sin(roll) * up * seat;
    g.position.set(m.x + sy * ahead + cy * aside, y + (up + loose) * seat, m.z + cy * ahead - sy * aside);
    g.rotation.set(roll + this.mount.tip * m.ride, m.yaw, bank, "YXZ");
    g.scale.setScalar(size);
    if (this.void && this.shaft.flip) this.turnOver(this.shaft.flip);
    if (fall === 1 && v.intro > 0.985 && v.intro < 1) m.land = 1;
    this.who.set(m.x, m.y, m.z, fall < 1 ? 0 : this.tall);
    const wake = m.afloat ? m.boat / this.way.boat[1] : 0;
    this.trailing.set(m.x, m.z, this.float.x * wake, this.float.z * wake);
    const riding = m.ride > 0.5;
    this.person.pose({
      hop: riding ? null : hop, lead: m.lead, leap: riding || this.leap?.fall ? null : this.leap ? this.leap.t : fall < 1 || falling !== null ? 0.5 : null,
      land: m.land, speed, afloat: m.boat, still: m.still, joy: Math.max(ease(clamp(v.card * 1.6 - 0.4, 0, 1)), falling === null ? 0 : 0.8),
      dash: riding ? Math.max(m.dash, this.leap ? 1 : 0) : m.dash, ride: ease(m.ride), held: this.leap?.fall ? 1 : m.held, pull: m.pull, look: m.look, time: now,
    });
    // One paper boat, big enough for whoever is in it.
    this.person.boat.position.set(0, -(up + loose) * m.ride, -on * m.ride);
    this.person.boat.scale.multiplyScalar(1 + 1.1 * m.ride);
    // Feet this heavy flatten the houses.
    const flat = this.huge || size > 1.6 ? size * 0.26 : 0;
    this.painter.press[0].set(m.x, m.y, m.z, flat);
    const { x: px, y: py, z: pz } = this.pet.group.position;
    this.painter.press[1].set(px, py, pz, this.pet.size > 0.5 ? flat * 0.7 : 0);
    if (this.void) this.aim.hide();
    else this.point(dt);

    const { world } = this;
    world.drops.forEach((mesh, i) => {
      if (!mesh.visible) return;
      const place = world.places[i];
      const [x, y, z] = place.drop;
      const base = this.base(place);
      mesh.position.set(x, base + y + Math.sin(now * 1.7 + i * 1.3) * 0.12, z);
      mesh.rotation.y = YAW + v.turn;
      // Always big enough to spot from across the harbour.
      let size = clamp(this.camera.position.distanceTo(mesh.position) / 19, 1, 4.2);
      if (this.gift?.place === i) {
        const t = clamp((this.gift.t - 0.12) / 0.88, 0, 1);
        const e = t * t;
        mesh.position.x += (m.x - x) * ease(t);
        mesh.position.z += (m.z - z) * ease(t);
        mesh.position.y += (m.y + this.tall + 0.1 - mesh.position.y) * e + Math.sin(t * Math.PI) * 0.5;
        size *= 1 - 0.35 * t;
      }
      mesh.scale.setScalar(size);
    });
    for (const { place, mesh } of world.floats) {
      const p = world.places[place];
      const [x, y, z] = p.float!.at;
      // Larger from far away, so that it can be told from the others.
      const size = this.void ? 1 : clamp(Math.hypot(this.camera.position.x - x, this.camera.position.y, this.camera.position.z - z) / 20, 1, 2.6);
      mesh.position.set(x, this.base(p) + y + (size - 1) * 0.9 + Math.sin(now * 1.2 + place * 1.7) * 0.07, z);
      mesh.scale.setScalar(size);
      // Facing us from wherever we look, and swaying a little.
      mesh.rotation.y = Math.atan2(this.camera.position.x - x, this.camera.position.z - z) + 0.42 * Math.sin(now * 0.8 + place * 2.3);
    }
    if (this.void) {
      // The further away an island is, the less of its picture there is to see.
      for (const { place, mesh, material } of world.sheets) {
        const far = Math.abs(world.places[place].y! - this.camera.position.y);
        material.uniforms.uDim.value = clamp(1.25 - far / 17, 0.05, 1);
        mesh.visible = far < 34;
      }
    } else {
      this.vortex.draw(now, YAW + v.turn, this.camera.position);
      this.trail(dt);
      if (!this.calm) sail(this.city.boats, now);
    }
    this.fireworks.draw(now, this.painter.renderer.domElement, this.ratio, this.camera.aspect * (1 - v.right / (this.host.clientWidth || 1)));
    this.painter.render(world.style, this.camera, now, dt);
    if (this.void) this.hooks.deep(this.shaft.depth, this.shaft.goal);
    else this.hooks.move(m.x, m.z, YAW + v.turn);
    this.hooks.screen(this.framed());
  }

  /** Head over heels, round the middle of them. */
  private turnOver(angle: number) {
    const m = this.me;
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    const middle = 0.62 + 0.55 * m.ride;
    const [cy, sy] = [Math.cos(m.yaw), Math.sin(m.yaw)];
    for (const o of [this.mount.group, this.person.group]) {
      const [x, y, z] = [o.position.x - m.x, o.position.y - m.y - middle, o.position.z - m.z];
      const [on, side] = [x * sy + z * cy, x * cy - z * sy];
      const [up, ahead] = [y * c - on * s, y * s + on * c];
      o.position.set(m.x + ahead * sy + side * cy, m.y + middle + up, m.z + ahead * cy - side * sy);
      o.rotation.x += angle;
    }
  }

  /** Where the screen of the place they are at is on the page, once the camera has settled on it. */
  private framed() {
    const s = this.near >= 0 && !this.dive && !this.trip && !this.leap && !this.shaft.air && !this.gift && !this.held && this.view.focus > 0.55 && !this.show ? this.screen(this.near) : null;
    if (!s) return null;
    const c = this.camera;
    const facing = c.position.clone().sub(s.b).dot(s.n);
    if (facing < 0.6) return null;
    const { clientWidth: w, clientHeight: h } = this.host;
    c.updateMatrixWorld();
    const [side, up] = [new THREE.Vector3(s.n.z, 0, -s.n.x), UP];
    const [x0, y0, x1, y1] = [-1, 1].flatMap((k) => {
      const p = s.b.clone().addScaledVector(side, (k * s.w) / 2).addScaledVector(up, (-k * s.h) / 2).project(c);
      return [((p.x + 1) / 2) * w, ((1 - p.y) / 2) * h];
    });
    return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: Math.abs(x1 - x0), h: Math.abs(y1 - y0) };
  }

  /** Show where the slingshot, or whoever is holding them, would put them down. */
  private point(dt: number) {
    const m = this.me;
    const size = clamp(this.view.dist / 13, 1, 5);
    const show = (to: THREE.Vector3, place: number, peak: number | null) =>
      this.aim.show(new THREE.Vector3(m.x, m.y + this.tall * 0.5, m.z), to, peak, place >= 0 ? this.places[place].colour : "#ffc62e", size, this.ground.top(to.x, to.z), this.clock.now, dt || 1 / 60);
    if (this.sling && this.sling.power > 0) show(this.sling.to, this.sling.place, this.sling.peak);
    else if (this.held) {
      const { to, place } = this.under(this.held);
      show(to, place, null);
    } else {
      // A ring where they are about to come down, or have been asked to walk to.
      const ring = (to: THREE.Vector3, place: number) =>
        this.aim.mark(new THREE.Vector3(to.x, Math.max(0, to.y), to.z), place >= 0 ? this.places[place].colour : "#ffc62e", size * 0.8, this.clock.now, dt || 1 / 60);
      const { leap, target, hover } = this;
      if (leap && !leap.fall && leap.t > 0.04) ring(leap.to, this.spots.findIndex((s) => Math.hypot(s.x - leap.to.x, s.z - leap.to.z) < 0.1));
      else if (target?.shown) ring(new THREE.Vector3(target.x, this.huge ? this.bed(target.x, target.z) : this.ground.under(target.x, target.z, 9), target.z), -1);
      else if (hover && this.clock.now - hover.at < 1.3 && !this.hop && !this.steering && !this.dive && !this.trip) {
        if (hover.peak > 0) show(hover.to, hover.place, hover.peak);
        else ring(hover.to, hover.place);
      } else this.aim.hide();
    }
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
      const [x, y, z, r, yaw, long] = at[i];
      const k = r * Math.min(1, age[i] * 9 + 0.2) * clamp((30 - age[i]) / 8, 0, 1);
      const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
      for (let j = 0; j < 10; j += 1) {
        const a = j * 0.628;
        const rough = k * (0.84 + 0.3 * Math.abs(Math.sin(j * 2.3 + i * 1.7)));
        const [u, v] = [Math.cos(a) * rough, Math.sin(a) * rough * long];
        pos.setXYZ(i * 10 + j, x + u * c + v * s, k > 0 ? y : -5, z - u * s + v * c);
      }
    }
    if (any) pos.needsUpdate = true;
  }

  private tick = (now: number) => {
    this.frame = requestAnimationFrame(this.tick);
    if (this.resting) return;
    const gap = now - this.clock.last;
    const m = this.me;
    const busy = this.view.intro < 1 || !!this.hop || !!this.leap || !!this.gift || !!this.held || !!this.dive || !!this.trip || this.shaft.air || (!!this.hover && this.clock.now - this.hover.at < 1.5) || Math.abs(this.spin.v) > 0.02 || this.pointers.size > 0 || this.keys.size > 0 || this.wake > 0 || m.still < 1.6 || this.bits[0].life > 0 || this.fireworks.on;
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
    this.vortex.fit(width, height);
    Object.values(this.worlds).forEach((w) => this.fit(w));
    this.wake = 2;
  }

  private fit(w: World) {
    const { width, height } = this.painter.renderer.domElement;
    w.sheets.forEach(({ material }) => material.uniforms.uCanvas.value.set(width, height));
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
      this.shift = e.shiftKey;
      if (this.resting || this.dive || (this.trip && !this.trip.through) || typing(e) || e.metaKey || e.ctrlKey || e.altKey) return;
      // Straight in through the screen in front of them.
      if (key === "enter" && this.near >= 0 && !(e.target instanceof HTMLElement && e.target.closest("button, a"))) this.open(this.near);
      if (key === "q") this.spin.left = true;
      if (key === "e") this.spin.right = true;
      const move = ["arrowup", "arrowdown", "arrowleft", "arrowright", "w", "a", "s", "d"].includes(key);
      // Space still presses a button that has the keyboard's attention.
      const jump = key === " " && !(e.target instanceof HTMLElement && e.target.closest("button, a"));
      if (!move && !jump) return;
      e.preventDefault();
      if (this.void) {
        // Down and up go through the void, and the other two look round in it. Held down, they go on and on.
        if (key === "arrowleft" || key === "a") this.spin.left = true;
        else if (key === "arrowright" || key === "d") this.spin.right = true;
        else {
          this.keys.add(key);
          if (!e.repeat) this.deeper(key === "arrowup" || key === "w" ? -1 : 1);
        }
        return;
      }
      if (this.id === "swipe" && move) {
        if (!e.repeat) this.hooks.swipe(["arrowleft", "arrowup", "a", "w"].includes(key) ? -1 : 1);
        return;
      }
      this.keys.add(key);
    }, { signal });
    window.addEventListener("keyup", (e) => {
      const key = e.key.toLowerCase();
      this.shift = e.shiftKey;
      this.keys.delete(key);
      if (key === "q" || key === "arrowleft" || key === "a") this.spin.left = false;
      if (key === "e" || key === "arrowright" || key === "d") this.spin.right = false;
    }, { signal });
    const drop = () => { this.keys.clear(); this.pointers.clear(); this.shift = this.spin.left = this.spin.right = false; this.sling = null; this.hooks.stick(null); };
    window.addEventListener("blur", drop, { signal });

    el.addEventListener("pointerdown", (e) => {
      const touch = e.pointerType !== "mouse";
      const box = el.getBoundingClientRect();
      const others = [...this.pointers.values()];
      // On a touch screen the thumb on the left walks, and any other finger turns the camera.
      const steer = touch && !this.void && this.id !== "sling" && this.id !== "swipe" && !others.some((p) => p.steer)
        && e.clientX - box.left < box.width * 0.5 && e.clientY - box.top > box.height * 0.36;
      // Two fingers put down together are for zooming, wherever they are.
      const first = others[0];
      const both = !!first && others.length === 1 && !first.moved && e.timeStamp - first.at < 220;
      if (both) first.steer = false;
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, at: e.timeStamp, touch, moved: false, main: e.button === 0, steer: steer && !both });
      el.setPointerCapture(e.pointerId);
      this.pinch = 0;
      this.hover = null;
    }, { signal });
    el.addEventListener("pointermove", (e) => {
      const p = this.pointers.get(e.pointerId);
      if (!p) {
        if (e.pointerType === "mouse") this.pointAt(e);
        return;
      }
      const [dx, dy] = [e.clientX - p.x, e.clientY - p.y];
      [p.x, p.y] = [e.clientX, e.clientY];
      if (Math.hypot(p.x - p.x0, p.y - p.y0) > 9) p.moved = true;
      const eyes = [...this.pointers.values()].filter((q) => !q.steer);
      if (!p.steer && eyes.length === 2) {
        // Two fingers: closer or further.
        const [a, b] = eyes;
        const span = Math.hypot(a.x - b.x, a.y - b.y);
        if (this.pinch) this.view.zoom = clamp((this.view.zoom * this.pinch) / span, 0.62, 2.4);
        this.pinch = span;
        this.sling = null;
        this.hooks.stick(null);
        return;
      }
      if (!p.moved) return;
      const [x, y] = [p.x - p.x0, p.y - p.y0];
      const far = Math.hypot(x, y);
      if (this.void) {
        // A finger pulls the picture up or down with it, and sideways looks round. With the mouse both of them look.
        const pulls = p.touch && Math.abs(y) > Math.abs(x);
        this.view.lean = pulls ? clamp(y / el.clientHeight, -0.5, 0.5) : 0;
        if (!pulls) this.turn(-dx * (p.touch ? 0.0065 : 0.005), p.touch ? 0 : dy * 0.004);
      } else if (this.id === "sling" && p.main) this.pull(p, x, y, far);
      else if (this.id === "swipe" && p.main) this.view.lean = clamp(-x / el.clientWidth, -0.5, 0.5);
      else if (!p.steer) this.turn(-dx * (p.touch ? 0.0078 : 0.006), dy * (p.touch ? 0.0052 : 0.004));
      else {
        // The middle of the ring comes along, so turning round never takes a long way back.
        if (far > LEASH) { p.x0 += x * (1 - LEASH / far); p.y0 += y * (1 - LEASH / far); }
        this.hooks.stick({ x0: p.x0, y0: p.y0, x: p.x, y: p.y, kind: far > RUN ? "dash" : "steer" });
      }
    }, { signal });
    el.addEventListener("pointerleave", () => { this.hover = null; }, { signal });
    const end = (e: PointerEvent) => {
      const p = this.pointers.get(e.pointerId);
      this.pointers.delete(e.pointerId);
      this.pinch = 0;
      if (!this.thumb) this.hooks.stick(null);
      this.view.lean = 0;
      const { sling } = this;
      this.sling = null;
      if (!p || e.type !== "pointerup") return;
      if (sling && sling.power > 0) { this.touched(); this.target = this.hop = null; this.launch(sling); return; }
      const [x, y, time] = [e.clientX - p.x0, e.clientY - p.y0, e.timeStamp - p.at];
      // A long swipe, or a quick flick.
      const far = Math.abs(y);
      if (this.void && p.touch && p.moved && far > Math.abs(x) && (far > 64 || (far > 22 && far / time > 0.3))) this.deeper(y < 0 ? 1 : -1);
      else if (this.void && p.moved) return;
      else if (this.id === "swipe" && p.main && p.moved && (Math.abs(x) > 70 || (Math.abs(x) > 24 && Math.abs(x) / time > 0.3))) this.hooks.swipe(x < 0 ? 1 : -1);
      else if (!p.moved && time < 600) this.tap(e);
    };
    el.addEventListener("pointerup", end, { signal });
    el.addEventListener("pointercancel", end, { signal });
    el.addEventListener("contextmenu", (e) => e.preventDefault(), { signal });
    let spun = 0;
    /** In the void: when this push on the wheel began, when it was last felt and how hard, how far it has gone, and whether it has taken them anywhere. */
    let push = { from: 0, last: 0, hard: 0, sum: 0, used: false };
    el.addEventListener("wheel", (e) => {
      e.preventDefault();
      if (this.void && !e.ctrlKey) {
        const { deltaX: dx, deltaY: dy, timeStamp: t } = e;
        if (Math.abs(dx) > Math.abs(dy)) { this.turn(-dx * 0.0036); return; }
        const hard = Math.abs(dy) * (e.deltaMode ? 24 : 1);
        // A trackpad goes on by itself for a while after a push. Only a new push, or a long one, is another island.
        if (t - push.last > 170 || (push.used && (hard > push.hard * 1.5 + 12 || t - push.from > 1050))) push = { from: t, last: t, hard, sum: 0, used: false };
        push = { ...push, last: t, hard: Math.max(hard, push.hard * 0.92), sum: push.sum + Math.sign(dy) * hard };
        if (push.used || Math.abs(push.sum) < 30) return;
        push.used = true;
        push.from = t;
        // The way out is only for those who ask for it.
        const { goal, last } = this.shaft;
        if (push.sum < 0 || goal < last) this.deeper(push.sum > 0 ? 1 : -1);
        return;
      }
      if (this.id === "swipe" && !e.ctrlKey) {
        // One turn of the wheel, or one push on a trackpad, is one place.
        const by = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
        if (Math.abs(by) < 12 || e.timeStamp - spun < 700) return;
        spun = e.timeStamp;
        this.hooks.swipe(by > 0 ? 1 : -1);
        return;
      }
      // Sideways on a trackpad looks round, up and down goes closer or further.
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && !e.ctrlKey) this.turn(-e.deltaX * 0.0042);
      else this.view.zoom = clamp(this.view.zoom * Math.exp(e.deltaY * (e.ctrlKey ? 0.009 : 0.0012)), 0.62, 2.4);
      this.wake = 20;
    }, { signal, passive: false });
  }

  /** Pull back in the slingshot. They will go the other way, further the harder it is pulled. */
  private pull(p: { x: number; y: number; x0: number; y0: number }, x: number, y: number, far: number) {
    const m = this.me;
    if (this.view.intro < 1 || this.leap || this.trip || this.dive) return;
    const { clientWidth: w, clientHeight: h } = this.host;
    const power = clamp((far - 16) / Math.min(250, Math.min(w, h) * 0.46), 0, 1);
    this.hooks.stick({ x0: p.x0, y0: p.y0, x: p.x, y: p.y, kind: "pull" });
    if (power <= 0) { this.sling = null; return; }
    const yaw = YAW + this.view.turn;
    const [r, f] = [-x / far, y / far];
    const go = 2.5 + 62 * power ** 1.35;
    const at = { x: m.x + (r * Math.cos(yaw) - f * Math.sin(yaw)) * go, z: m.z + (-r * Math.sin(yaw) - f * Math.cos(yaw)) * go };
    const inside = { x: clamp(at.x, AREA.x + 5, AREA.x + AREA.size - 7), z: clamp(at.z, AREA.z + 5, AREA.z + AREA.size - 7) };
    const { place, to } = this.under(inside, help(go));
    this.target = null;
    this.sling = { ...this.arc(to), power, place: place === this.near ? -1 : place };
  }

  /** From the camera through the pointer. */
  private ray(e: PointerEvent) {
    const box = this.painter.renderer.domElement.getBoundingClientRect();
    const ray = new THREE.Raycaster();
    this.camera.updateMatrixWorld();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - box.left) / box.width) * 2 - 1, 1 - ((e.clientY - box.top) / box.height) * 2), this.camera);
    return ray;
  }

  /** What is under the pointer: a point on the ground or on a roof, the place it belongs to, and whether that is the place's screen. */
  private pick(e: PointerEvent): { at: Spot; place: number; screen: boolean } | null {
    const ray = this.ray(e);
    const p = ray.ray.origin.clone();
    const d = ray.ray.direction;
    let at: Spot | null = null;
    for (let i = 0; i < 1600 && p.y > 0; i += 1) {
      p.addScaledVector(d, 0.12);
      if (p.y <= Math.max(0, this.ground.top(p.x, p.z))) { at = { x: p.x, z: p.z }; break; }
    }
    const { world } = this;
    const [sheet] = ray.intersectObjects(world.sheets.map((s) => s.mesh), false);
    // Nothing stands in front of it, apart from its own frame.
    if (sheet && (!at || sheet.distance < p.distanceTo(ray.ray.origin) + 1)) {
      return { at: { x: sheet.point.x, z: sheet.point.z }, place: world.sheets.find((s) => s.mesh === sheet.object)!.place, screen: true };
    }
    // Whatever hangs in the air over a place is as good as the place itself.
    let [over, near] = [-1, at ? p.distanceTo(ray.ray.origin) : Infinity];
    const hit = new THREE.Vector3();
    for (const { place, mesh } of [...world.floats, ...world.drops.map((mesh, place) => ({ mesh, place }))]) {
      if (!mesh.visible || place === world.hole) continue;
      if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
      const far = ray.ray.intersectSphere(mesh.geometry.boundingSphere!.clone().applyMatrix4(mesh.matrixWorld), hit)?.distanceTo(ray.ray.origin) ?? Infinity;
      if (far < near) [over, near] = [place, far];
    }
    if (over >= 0) return { at: this.spots[over], place: over, screen: over === this.near };
    if (world.hole >= 0) {
      // The pictures blowing round over the hole, or the light that stands in it, are as good as the hole itself.
      const { x: ox, y: oy, z: oz } = ray.ray.origin;
      const t = ((HOLE.x - ox) * d.x + (HOLE.z - oz) * d.z) / (d.x * d.x + d.z * d.z || 1);
      const y = oy + d.y * t;
      if (t > 0 && Math.hypot(ox + d.x * t - HOLE.x, oz + d.z * t - HOLE.z) < 2.6 && y > 0 && y < 7 && (!at || t < p.distanceTo(ray.ray.origin))) return { at: HOLE, place: world.hole, screen: false };
    }
    if (!at) return null;
    const { x, z } = at;
    return { at, place: this.places.findIndex((q) => Math.hypot(x - q.x, z - q.z) < q.room * 0.95), screen: false };
  }

  /** The island under the pointer, or -1. */
  private island(e: PointerEvent) {
    const { ray } = this.ray(e);
    const hit = new THREE.Vector3();
    let [best, near] = [-1, 70];
    this.places.forEach((p, i) => {
      const middle = new THREE.Vector3(p.x, p.y! + (p.hole ? 0 : 1.1), p.z);
      const far = ray.intersectSphere(new THREE.Sphere(middle, p.room * 0.86), hit)?.distanceTo(ray.origin) ?? Infinity;
      if (far < near) [best, near] = [i, far];
    });
    return best;
  }

  /** With the mouse over the ground: show whether a click takes a step there or a leap. */
  private pointAt(e: PointerEvent) {
    const el = this.painter.renderer.domElement;
    if (this.void) {
      this.hover = null;
      if (e.timeStamp - this.pointed < 40) return;
      this.pointed = e.timeStamp;
      el.style.cursor = !this.trip && this.island(e) >= 0 ? "pointer" : "grab";
      return;
    }
    if (this.dive || this.trip || this.leap || this.view.intro < 1) { this.hover = null; return; }
    if (e.timeStamp - this.pointed < 24) return;
    this.pointed = e.timeStamp;
    const hit = this.pick(e);
    el.style.cursor = hit && hit.place >= 0 ? "pointer" : "grab";
    if (!hit || (hit.place >= 0 && hit.place === this.near) || this.id === "swipe") { this.hover = null; return; }
    const to = hit.place === this.world.hole && hit.place >= 0 ? rim(this.me) : hit.place >= 0 ? this.spots[hit.place] : hit.at;
    const far = Math.hypot(to.x - this.me.x, to.z - this.me.z);
    const leap = far > this.way.reach && (hit.place >= 0 || !this.me.afloat);
    const arc = this.arc(leap && hit.place < 0 ? this.clear(to) : to);
    this.hover = { to: arc.to, place: hit.place, peak: leap ? arc.peak : 0, at: this.clock.now };
  }
  private pointed = 0;

  /** Close by, they walk there. Any further and they leap. A screen lets them in. */
  private tap(e: PointerEvent) {
    if (this.view.intro < 1 || this.leap || this.dive || this.trip) return;
    if (this.void) {
      const i = this.island(e);
      // Into the dark is down.
      if (i < 0) this.deeper(1);
      else if (i === this.world.hole) this.away(-1);
      else if (i === this.near) this.open(i);
      else this.plunge(i);
      return;
    }
    const hit = this.pick(e);
    if (!hit) return;
    const { at, place, screen } = hit;
    const here = place >= 0 && place === this.near;
    // On the place they are at, the whole model counts as its screen.
    if ((screen && this.id !== "swipe") || (here && this.ground.top(at.x, at.z) > this.city.height(at.x, at.z) + 0.12)) { this.open(place); return; }
    const known = place >= 0 && !here;
    const to = known ? this.spots[place] : at;
    const far = Math.hypot(to.x - this.me.x, to.z - this.me.z);
    if (this.id === "swipe" && known) this.hooks.go(this.places[place].stop.id);
    // In the boat there is no leaping, except to a place they choose.
    else if (far > this.way.reach && (known || !this.me.afloat)) { this.fly(to, known); this.learnt("go"); }
    else this.target = { ...to, best: Infinity, idle: 0, rush: this.me.afloat, shown: true };
  }

  dispose() {
    cancelAnimationFrame(this.frame);
    this.off.abort();
    for (const w of Object.values(this.worlds)) w.sheets.forEach(({ mesh, material }) => { mesh.geometry.dispose(); material.uniforms.map.value.dispose(); material.dispose(); });
    this.vortex.dispose();
    this.wall.dispose();
    this.person.dispose();
    this.pet.dispose();
    this.mount.dispose();
    this.aim.dispose();
    this.fireworks.dispose();
    this.city.group.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
    this.painter.dispose();
  }
}
