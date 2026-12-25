import * as THREE from "three";
import type { Field } from "./land";
import type { Layout, MapDef, StopInfo } from "./geography";

export type ViewId = "fly" | "model" | "ride" | "lookout" | "ball";

/** What a viewing experience gets to work with. Nothing here is map-specific. */
export type Stage = {
  layout: Layout;
  map: MapDef;
  field: Field;
  stops: StopInfo[];
  camera: THREE.PerspectiveCamera;
  portrait: boolean;
  height: number;
  vehicle: THREE.Object3D;
  ball: THREE.Object3D;
  rings: THREE.Object3D[];
  path: THREE.Object3D;
  /** Move the camera towards a pose. Higher speed follows more tightly. */
  aim: (eye: THREE.Vector3, look: THREE.Vector3, speed: number, fov?: number) => void;
  keys: Set<string>;
  /** Tell the page which stop is open (-1 for none) and which district we are in. */
  report: (stop: number, district: string | null, found?: number[]) => void;
};

export interface View {
  /** Which way the pictures turn: outward from the landmark, or to the viewer. */
  pictures: "out" | "viewer";
  pictureScale?: number;
  /** The picture being looked at. Its neighbours shrink so they never cover it. */
  focus?: number;
  /** Snap rather than glide on the first frame. */
  update: (dt: number, time: number) => void;
  drag?: (dx: number, dy: number, fromStartX: number, fromStartY: number) => void;
  press?: () => void;
  release?: () => void;
  wheel?: (dy: number) => void;
  tap?: (stop: number | null, ground: THREE.Vector3 | null) => void;
  next: (direction: 1 | -1) => void;
  go: (stop: number) => void;
  goDistrict: (id: string) => void;
  home?: () => void;
  exit?: () => void;
}

const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = THREE.MathUtils.clamp;

export function baseFov(portrait: boolean) {
  return portrait ? 52 : 38;
}

export function overviewPose(stage: Stage, azimuth = 0.3) {
  const [r, y] = stage.portrait ? [58, 54] : [55, 45];
  return { eye: v3(Math.sin(azimuth) * r, y, Math.cos(azimuth) * r), look: v3(0, 0, 0) };
}

export function stopPose(stage: Stage, index: number) {
  const slot = stage.layout.slots[index];
  const back = stage.portrait ? 10.4 : 9.2;
  const eye = slot.pos.clone().addScaledVector(slot.out, back);
  eye.y = stage.portrait ? 4.4 : 3.9;
  const look = slot.pos.clone();
  look.y = stage.portrait ? 3.9 : 3.3;
  return { eye, look };
}

const districtOf = (stage: Stage, id: string) => stage.layout.districts.find((d) => d.id === id);

/** A: one continuous flight, driven by scrolling. */
export function flyView(stage: Stage): View {
  const last = stage.stops.length + 1;
  let p = 0;
  let target = 0;
  let dragging = false;
  const pose = (i: number) => (i <= 0 || i >= last ? overviewPose(stage, i <= 0 ? 0.3 : -0.4) : stopPose(stage, i - 1));
  return {
    pictures: "out",
    update(dt) {
      const step = (target - p) * (1 - Math.exp(-3 * dt));
      p += clamp(step, -1.1 * dt, 1.1 * dt);
      const i = clamp(Math.floor(p), 0, last - 1);
      const f = THREE.MathUtils.smootherstep(p - i, 0, 1);
      const a = pose(i);
      const b = pose(i + 1);
      const eye = a.eye.lerp(b.eye, f);
      const inside = i > 0 && i < last - 1;
      if (inside) {
        const far = stage.stops[i - 1].district !== stage.stops[i].district;
        eye.y += Math.sin(f * Math.PI) * (far ? 7 : 1.2);
      }
      stage.aim(eye, a.look.lerp(b.look, f), 14);
      const near = Math.round(p);
      const open = Math.abs(p - near) < 0.18 && near > 0 && near < last ? near - 1 : -1;
      stage.report(open, near > 0 && near < last ? stage.stops[near - 1].district : null);
    },
    press: () => { dragging = true; },
    drag(dx, dy) {
      if (dragging) target = clamp(target - (Math.abs(dy) >= Math.abs(dx) ? dy : dx) / (stage.height * 0.32), 0, last);
    },
    release() {
      dragging = false;
      const from = Math.round(p);
      const pull = target - from;
      target = clamp(Math.abs(pull) > 0.14 && Math.abs(pull) < 1 ? from + Math.sign(pull) : Math.round(target), 0, last);
    },
    wheel(dy) {
      target = clamp(target + clamp(dy, -60, 60) / 420, 0, last);
    },
    next(d) { target = clamp(Math.round(target) + d, 0, last); },
    go(i) { target = i + 1; if (Math.abs(target - p) > 2) p = target - Math.sign(target - p) * 1.4; },
    goDistrict(id) { this.go(districtOf(stage, id)?.stops[0] ?? 0); },
    home() { target = 0; p = Math.min(p, 1); },
  };
}

/** B: the whole map as a model on a turntable. */
export function modelView(stage: Stage): View {
  let angle = 0.3;
  let speed = 0.1;
  let touched = false;
  let held = false;
  let zoom = 1;
  let stop = -1;
  let district: string | null = null;
  let swing = 0;
  const view: View = {
    pictures: "viewer",
    pictureScale: 1.45,
    update(dt) {
      if (stop >= 0 || district) {
        if (!held) swing *= Math.exp(-3 * dt);
        let eye: THREE.Vector3;
        let look: THREE.Vector3;
        if (stop >= 0) ({ eye, look } = stopPose(stage, stop));
        else {
          const d = districtOf(stage, district!)!;
          eye = d.center.clone().addScaledVector(d.face, stage.portrait ? 24 : 19);
          eye.y = stage.portrait ? 11 : 9;
          look = d.center.clone().addScaledVector(d.face, 3);
          look.y = stage.portrait ? 3 : 2;
        }
        eye.sub(look).applyAxisAngle(v3(0, 1, 0), swing).add(look);
        stage.aim(eye, look, 3.2);
        view.pictureScale = 1;
      } else {
        if (!held) {
          angle += speed * dt;
          speed += ((touched ? 0 : 0.1) - speed) * (1 - Math.exp(-2.2 * dt));
        }
        const pose = overviewPose(stage, angle);
        stage.aim(pose.eye.multiplyScalar(zoom), pose.look, held ? 18 : 5);
        view.pictureScale = 1.45;
      }
      stage.report(stop, stop >= 0 ? stage.stops[stop].district : district);
    },
    press: () => { held = true; },
    release: () => { held = false; },
    drag(dx) {
      if (stop >= 0 || district) swing = clamp(swing - dx * 0.006, -0.9, 0.9);
      else {
        touched = true;
        angle -= dx * 0.007;
        speed = clamp(-dx * 0.007 * 40, -3, 3);
      }
    },
    wheel(dy) { zoom = clamp(zoom * (1 + dy * 0.0012), 0.55, 1.25); },
    tap(hit, ground) {
      if (hit !== null) { district = null; stop = hit; return; }
      if (stop >= 0) { district = stage.stops[stop].district; stop = -1; return; }
      if (!ground) { district = null; return; }
      const near = [...stage.layout.districts].sort((a, b) => a.center.distanceTo(ground) - b.center.distanceTo(ground))[0];
      district = near && Math.hypot(ground.x, ground.z) < 32 && near.id !== district ? near.id : null;
    },
    next(d) {
      const n = stage.stops.length;
      stop = stop < 0 ? (district ? districtOf(stage, district)!.stops[0] : d > 0 ? 0 : n - 1) : (stop + d + n) % n;
      district = null;
    },
    go(i) { stop = i; district = null; },
    goDistrict(id) { stop = -1; district = id; },
    home() { stop = -1; district = null; },
  };
  return view;
}

/** C: ride along the ground. Every stop brakes for you. */
export function rideView(stage: Stage): View {
  const n = stage.stops.length;
  const { path } = stage.layout;
  const length = path.getLength();
  // Pull up just short of each picture so the vehicle never covers it.
  const stopU = stage.layout.stopU.map((at) => (at - 2.5 / length + 1) % 1);
  const back = stage.portrait ? 9.5 : 7.5;
  let u = (stopU[0] - 0.05 + 1) % 1;
  let goal = 0;
  let speed = 0;
  let moving = true;
  let boost = false;
  stage.vehicle.visible = true;
  stage.path.visible = true;
  const gap = () => (stopU[goal] - u + 1) % 1;
  return {
    pictures: "out",
    update(dt, time) {
      if (stage.keys.has("arrowup") || stage.keys.has("w")) { if (!moving) this.press?.(); boost = true; }
      if (moving) {
        const left = gap() * length;
        const top = boost ? 17 : 9;
        speed = Math.min(speed + 9 * dt, top, Math.sqrt(2 * 9 * Math.max(0.02, left)));
        const step = speed * dt;
        if (step >= left - 0.02 || left > length - 0.5) {
          u = stopU[goal];
          speed = 0;
          moving = false;
          boost = false;
        } else u = (u + step / length) % 1;
      }
      const at = path.getPointAt(u);
      const ahead = path.getTangentAt(u);
      stage.vehicle.position.set(at.x, (stage.map.vehicleHeight ?? 0.06) + (stage.map.vehicleHeight ? Math.sin(time * 2) * 0.1 : 0), at.z);
      const turn = Math.atan2(ahead.x, ahead.z);
      const lean = wrap(turn - stage.vehicle.rotation.y);
      stage.vehicle.rotation.y += lean * (1 - Math.exp(-9 * dt));
      stage.vehicle.rotation.z = stage.map.vehicleHeight ? -lean * 1.6 : 0;
      if (moving) {
        const eye = at.clone().addScaledVector(ahead, -back);
        eye.y = stage.portrait ? 4.8 : 3.6;
        const look = at.clone().addScaledVector(ahead, 5);
        look.y = 1.6;
        stage.aim(eye, look, 3.4);
        stage.report(-1, stage.stops[goal].district);
      } else {
        const pose = stopPose(stage, goal);
        stage.aim(pose.eye, pose.look, 2.6);
        stage.report(goal, stage.stops[goal].district);
      }
    },
    press() {
      boost = true;
      if (!moving) { goal = (goal + 1) % n; moving = true; }
    },
    release() { boost = false; },
    wheel(dy) { if (dy > 8 && !moving) this.next(1); },
    next(d) {
      if (d > 0) { if (!moving) { goal = (goal + 1) % n; moving = true; } }
      else this.go((goal - 1 + n) % n);
    },
    go(i) {
      goal = i;
      moving = true;
      // Join the line shortly before the stop instead of riding a full lap.
      if (gap() > 0.16) u = (stopU[i] - 0.09 + 1) % 1;
    },
    goDistrict(id) { this.go(districtOf(stage, id)?.stops[0] ?? 0); },
    exit() { stage.vehicle.visible = false; stage.path.visible = false; },
  };
}

/** D: stand still in the middle and look around. Resting on something zooms in. */
export function lookoutView(stage: Stage): View {
  const eye = v3(0, 5.4, 0);
  const bearings = stage.layout.slots.map((s) => Math.atan2(s.pos.x, s.pos.z));
  let yaw = bearings[0] - 0.5;
  let pitch = -0.12;
  let lock = -1;
  let held = false;
  let rest = 0;
  let free = false;
  const wide = stage.portrait ? 78 : 58;
  return {
    pictures: "viewer",
    focus: -1,
    update(dt) {
      this.focus = lock;
      if (stage.keys.has("a") || stage.keys.has("arrowleft")) { yaw += dt * 1.1; free = true; lock = -1; }
      if (stage.keys.has("d") || stage.keys.has("arrowright")) { yaw -= dt * 1.1; free = true; lock = -1; }
      let fov = wide;
      if (lock < 0 && !held) {
        rest += dt;
        if (free && rest > 0.12) {
          const best = bearings.map((b, i) => [Math.abs(wrap(b - yaw)), i]).sort((a, b) => a[0] - b[0])[0];
          if (best[0] < 0.42 || rest > 1.1) lock = best[1];
        }
      }
      if (lock >= 0) {
        const pos = stage.layout.slots[lock].pos;
        const dist = Math.hypot(pos.x, pos.z);
        yaw += wrap(bearings[lock] - yaw) * (1 - Math.exp(-5 * dt));
        const tilt = Math.atan2(2.9 - eye.y, dist);
        pitch += (tilt - pitch) * (1 - Math.exp(-5 * dt));
        const half = stage.portrait ? 2.1 / stage.camera.aspect : 2.75;
        fov = Math.min(wide, THREE.MathUtils.radToDeg(2 * Math.atan(half / dist)));
      }
      const look = eye.clone().add(v3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(10));
      stage.aim(eye, look, held ? 26 : 9, fov);
      const facing = [...stage.layout.districts].sort((a, b) => Math.abs(wrap(Math.atan2(a.center.x, a.center.z) - yaw)) - Math.abs(wrap(Math.atan2(b.center.x, b.center.z) - yaw)))[0];
      stage.report(lock, lock >= 0 ? stage.stops[lock].district : facing.id);
    },
    press() { held = true; },
    drag(dx, dy, sx) {
      if (lock >= 0 && Math.abs(sx) < 14) return;
      lock = -1;
      free = true;
      rest = 0;
      yaw += dx * (stage.portrait ? 0.0044 : 0.0026);
      pitch = clamp(pitch + dy * 0.0022, -0.5, 0.45);
    },
    release() { held = false; rest = 0; },
    wheel(dy) { lock = -1; free = true; rest = 0; yaw -= dy * 0.0012; },
    tap(hit) { if (hit !== null) lock = hit; else if (lock >= 0) { lock = -1; free = false; } },
    next(d) {
      const n = bearings.length;
      const from = lock >= 0 ? lock : bearings.map((b, i) => [Math.abs(wrap(b - yaw)), i]).sort((a, b) => a[0] - b[0])[0][1];
      lock = lock < 0 ? from : (from + d + n) % n;
    },
    go(i) { lock = i; },
    goDistrict(id) { lock = districtOf(stage, id)?.stops[0] ?? 0; },
    home() { lock = -1; free = false; },
  };
}

/** E: the soccer ball, kept inside one district at a time. */
export function ballView(stage: Stage): View {
  const { districts, slots } = stage.layout;
  const R = 0.55;
  let index = 0;
  const pos = v3();
  const vel = v3();
  let push = { x: 0, y: 0 };
  let kick: { from: THREE.Vector3; to: THREE.Vector3; t: number } | null = null;
  let open = -1;
  const found = new Set<number>();
  const ringAt = (i: number) => slots[i].pos.clone().addScaledVector(slots[i].out, 1.9);
  const startOf = (k: number) => districts[k].center.clone().addScaledVector(districts[k].face, 9.6);
  pos.copy(startOf(0));
  stage.ball.visible = true;
  const showRings = () => stage.rings.forEach((ring, i) => { ring.visible = districts[index].stops.includes(i); });
  showRings();
  const travel = (k: number, to = startOf(k)) => {
    if (kick) return;
    kick = { from: pos.clone(), to, t: 0 };
    index = k;
    open = -1;
    vel.set(0, 0, 0);
    showRings();
  };
  return {
    pictures: "viewer",
    update(dt, time) {
      const d = districts[index];
      const right = v3(-d.face.z, 0, d.face.x).multiplyScalar(-1);
      const ahead = d.face.clone().multiplyScalar(-1);
      let lift = 0;
      if (kick) {
        kick.t = Math.min(1, kick.t + dt / 1.5);
        pos.lerpVectors(kick.from, kick.to, kick.t);
        lift = Math.sin(kick.t * Math.PI) * 9;
        stage.ball.rotateX(dt * 9);
        if (kick.t >= 1) kick = null;
      } else {
        const k = stage.keys;
        const x = clamp(push.x + (k.has("d") || k.has("arrowright") ? 1 : 0) - (k.has("a") || k.has("arrowleft") ? 1 : 0), -1, 1);
        const y = clamp(push.y + (k.has("w") || k.has("arrowup") ? 1 : 0) - (k.has("s") || k.has("arrowdown") ? 1 : 0), -1, 1);
        vel.addScaledVector(right, x * 17 * dt).addScaledVector(ahead, y * 17 * dt);
        vel.multiplyScalar(Math.exp(-2.1 * dt));
        // Rings pull gently, so a near miss still lands.
        for (const i of d.stops) {
          const pull = ringAt(i).sub(pos);
          const dist = pull.length();
          if (i !== open && dist > 0.2 && dist < 2.4) vel.addScaledVector(pull.normalize(), 9 * dt);
        }
        const before = pos.clone();
        pos.addScaledVector(vel, dt);
        // Stay in this district: inside its circle, in front of its landmark, on land.
        const rel = pos.clone().sub(d.center);
        const depth = rel.dot(d.face);
        const least = d.front + R;
        if (depth < least) bounce(d.face, least - depth);
        const reach = rel.length();
        const wide = rel.dot(right);
        if (Math.abs(wide) > 7.6) bounce(right.clone().multiplyScalar(-Math.sign(wide)), Math.abs(wide) - 7.6);
        if (reach > 10.4) bounce(rel.normalize().multiplyScalar(-1), reach - 10.4);
        for (const i of d.stops) {
          // Pictures are solid
          const s = slots[i];
          const local = pos.clone().sub(s.pos);
          const across = v3(s.out.z, 0, -s.out.x);
          const side = clamp(local.dot(across), -1.6, 1.6);
          const away = local.addScaledVector(across, -side);
          const dist = away.length();
          if (dist < R + 0.15 && dist > 0.001) bounce(away.normalize(), R + 0.15 - dist);
        }
        if (stage.field(pos.x, pos.z) < 0.7) {
          pos.copy(before);
          vel.multiplyScalar(-0.35);
        }
        const move = pos.clone().sub(before);
        const len = move.length();
        if (len > 0.0001) stage.ball.applyQuaternion(new THREE.Quaternion().setFromAxisAngle(v3(move.z, 0, -move.x).normalize(), len / R));
        const hit = d.stops.find((i) => ringAt(i).distanceTo(pos) < (i === open ? 1.9 : 1.05));
        if (hit !== undefined && hit !== open) vel.multiplyScalar(0.25);
        open = hit ?? -1;
        if (open >= 0) found.add(open);
      }
      function bounce(normal: THREE.Vector3, depth: number) {
        pos.addScaledVector(normal, depth);
        const into = vel.dot(normal);
        if (into < 0) vel.addScaledVector(normal, -into * 1.45);
      }
      stage.ball.position.set(pos.x, R + 0.06 + lift, pos.z);
      stage.rings.forEach((ring, i) => {
        const at = ringAt(i);
        ring.position.set(at.x, 0.1, at.z);
        ring.scale.setScalar(i === open ? 1.25 : found.has(i) ? 0.8 : 1 + Math.sin(time * 3 + i) * 0.07);
      });
      const side = pos.clone().sub(d.center).dot(right);
      const eye = d.center.clone().addScaledVector(d.face, stage.portrait ? 20.5 : 18).addScaledVector(right, side * 0.75);
      eye.y = stage.portrait ? 10.5 : 7.5;
      const look = d.center.clone().addScaledVector(d.face, 5.2).addScaledVector(right, side * 0.85);
      look.y = 1.6;
      stage.aim(eye, look, kick ? 2.2 : 4.5);
      stage.report(open, d.id, [...found]);
    },
    drag(_dx, _dy, sx, sy) {
      const len = Math.max(46, Math.hypot(sx, sy));
      push = { x: sx / len, y: -sy / len };
    },
    release() { push = { x: 0, y: 0 }; },
    tap(hit) { if (hit !== null && districts[index].stops.includes(hit)) this.go(hit); },
    next(d) { travel((index + d + districts.length) % districts.length); },
    go(i) {
      const k = districts.findIndex((d) => d.stops.includes(i));
      if (k >= 0) travel(k, ringAt(i));
    },
    goDistrict(id) { const k = districts.findIndex((d) => d.id === id); if (k >= 0 && k !== index) travel(k); },
    exit() { stage.ball.visible = false; stage.rings.forEach((r) => { r.visible = false; }); },
  };
}

export const VIEW_FACTORIES: Record<ViewId, (stage: Stage) => View> = { fly: flyView, model: modelView, ride: rideView, lookout: lookoutView, ball: ballView };
