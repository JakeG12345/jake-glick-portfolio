import * as THREE from "three";
import type { DistrictInfo, StopInfo } from "../explore/geography";
import { buildCity, sail, type City } from "./city";
import { Painter, type StyleDef } from "./painter";
import { Solids } from "./solids";
import { OVERVIEW_SUN, PICTURE, SITES, stand, type Site } from "./stands";

export type Report = { stop: number; moving: boolean };
type Pose = { eye: THREE.Vector3; turn: THREE.Quaternion; fov: number; sun: number };
type Stand = { mesh: THREE.Mesh; sheet: THREE.Mesh; hang: THREE.Vector3; yaw: number; down: number; site: Site };

const FOV = 44;
const UP = new THREE.Vector3(0, 1, 0);
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const imageUrl = (src: string) => `/_next/image?url=${encodeURIComponent(src)}&w=1080&q=75`;

function pictureTexture(stop: StopInfo, changed: () => void) {
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 750;
  const c = canvas.getContext("2d")!;
  c.fillStyle = stop.color;
  c.fillRect(0, 0, 1200, 750);
  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = 4;
  const count = Math.min(6, stop.images.length);
  const many = count > 1;
  const across = count > 4 ? 3 : many ? 2 : 1;
  const [w, h] = [1200 / across, 750 / Math.max(1, Math.ceil(count / across))];
  if (!stop.images.length) {
    // No screenshot exists for this one, so a plain sign instead of a made-up one.
    c.fillStyle = "rgba(255,255,255,.92)";
    if (stop.district === "education") {
      c.beginPath();
      c.moveTo(600, 190); c.lineTo(925, 334); c.lineTo(600, 478); c.lineTo(275, 334);
      c.fill();
      c.fillRect(438, 434, 324, 112);
      c.fillRect(875, 338, 20, 188);
    } else [160, 262, 212, 362, 438].forEach((h, i) => c.fillRect(288 + i * 131, 588 - h, 92, h));
  }
  stop.images.slice(0, count).forEach((src, i) => {
    const image = new Image();
    image.onload = () => {
      const [x, y] = [(i % across) * w, Math.floor(i / across) * h];
      const shape = image.width / image.height;
      const whole = !many && shape > 1.25 && shape < 2.4;
      const scale = (whole ? Math.min : Math.max)(w / image.width, h / image.height);
      if (whole) {
        // Show the full screenshot and carry its own background into the gap.
        c.drawImage(image, 0, 0, 2, 2, 0, 0, w, h);
        c.drawImage(image, (w - image.width * scale) / 2, (h - image.height * scale) / 2, image.width * scale, image.height * scale);
      } else {
        const [sw, sh] = [w / scale, h / scale];
        c.drawImage(image, (image.width - sw) / 2, (image.height - sh) * 0.18, sw, sh, x, y, w, h);
      }
      texture.needsUpdate = true;
      changed();
    };
    image.src = imageUrl(src);
  });
  return texture;
}

/** One flight around the city. Every stop is a real lookout with a picture in front of it. */
export class Tour {
  private painter: Painter;
  private city: City;
  private camera = new THREE.PerspectiveCamera(FOV, 1, 0.4, 600);
  private stands: Stand[] = [];
  private style: StyleDef;
  private from: Pose;
  private to: Pose;
  private flight = { t: 1, time: 1, far: 0 };
  private stop = -1;
  private drag = { on: false, x: 0, y: 0, dx: 0, dy: 0, at: 0, lean: 0, id: -1 };
  private wheel = { sum: 0, until: 0 };
  private clock = { last: 0, now: 0 };
  private gaps: number[] = [];
  private ratio = 1;
  private frame = 0;
  private wake = 0;
  private calm = false;
  private off = new AbortController();
  private sheetMaterials: THREE.ShaderMaterial[] = [];

  constructor(
    private host: HTMLElement,
    private stops: StopInfo[],
    private districts: DistrictInfo[],
    first: StyleDef,
    private onReport: (r: Report) => void,
    private onPicture: () => void,
    private pins: (HTMLElement | null)[],
    /** Milliseconds between screen refreshes when nothing is drawn. */
    private beat = 17,
  ) {
    this.calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.city = buildCity();
    this.painter = new Painter({ city: this.city.group, field: this.city.field, zones: this.city.zones });
    this.host.appendChild(this.painter.renderer.domElement);
    this.style = first;
    this.camera.layers.enable(1);
    const used: Record<string, number> = {};
    const frame = new Solids();
    stand(frame);
    const shared = frame.geometry();
    stops.forEach((stop) => {
      const list = SITES[stop.district] ?? SITES.flagship;
      const n = (used[stop.district] = (used[stop.district] ?? -1) + 1);
      const mesh = new THREE.Mesh(shared);
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.layers.set(1); // Seen, but casts no shadow.
      this.city.group.add(mesh);
      const sheet = new THREE.Mesh(new THREE.PlaneGeometry(PICTURE.w, PICTURE.h), this.sheetMaterial(pictureTexture(stop, () => { this.wake = 2; })));
      sheet.visible = false;
      sheet.frustumCulled = false;
      this.painter.sheets.add(sheet);
      this.stands.push({ mesh, sheet, hang: new THREE.Vector3(), yaw: 0, down: 0, site: list[n % list.length] });
    });
    this.resize();
    this.from = this.pose(-1);
    this.to = this.from;
    // Drop in from high above the harbour.
    if (!this.calm) {
      this.from = { ...this.to, eye: this.to.eye.clone().add(new THREE.Vector3(-10, 34, -30)), turn: this.aim(new THREE.Vector3(-27, 59, -71), new THREE.Vector3(4, 0, 14)) };
      this.flight = { t: 0, time: 2.6, far: 0 };
    } else this.flight.t = 0.999;
    this.listen();
    this.frame = requestAnimationFrame(this.tick);
  }

  private sheetMaterial(map: THREE.Texture) {
    const material = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      uniforms: { map: { value: map }, tD: this.painter.uniforms.tD, uCanvas: { value: new THREE.Vector2() } },
      vertexShader: "out vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `
        in vec2 vUv; out vec4 o; uniform sampler2D map, tD; uniform vec2 uCanvas;
        void main() {
          float d = texture(tD, gl_FragCoord.xy / uCanvas).r;
          if (gl_FragCoord.z > d + 0.00003) discard;
          vec2 e = min(vUv, 1.0 - vUv) / max(fwidth(vUv), vec2(1e-5));
          o = vec4(texture(map, vUv).rgb, clamp(min(e.x, e.y) + 0.3, 0.0, 1.0));
        }`,
    });
    this.sheetMaterials.push(material);
    return material;
  }

  private aim(eye: THREE.Vector3, look: THREE.Vector3) {
    return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(eye, look, UP));
  }

  private pose(stop: number): Pose {
    const [w, h] = [this.host.clientWidth || 1, this.host.clientHeight || 1];
    const aspect = w / h;
    if (stop < 0) {
      const wide = Math.min(1, Math.max(0, (aspect - 0.62) / 0.9));
      const eye = new THREE.Vector3(-17 - 5 * wide, 25 - 3 * wide, -41 + 3 * wide);
      return { eye, turn: this.aim(eye, new THREE.Vector3(-0.6 + 2.6 * wide, 0, 4.5 + 4 * wide)), fov: 49 - 5 * wide, sun: OVERVIEW_SUN };
    }
    const s = this.stands[stop];
    const { site } = s;
    const wide = aspect > 1;
    const tan = Math.tan((FOV * Math.PI) / 360);
    const bearing = (site.look * Math.PI) / 180;
    const step = wide ? (site.step ?? 2) : 0;
    const [x, z] = [site.eye[0] + Math.sin(bearing) * step, site.eye[1] - Math.cos(bearing) * step];
    const eye = new THREE.Vector3(x, this.city.height(site.eye[0], site.eye[1]) + site.high, z);
    // The picture hangs in the sky; the landmark stands clear below it.
    const wideness = wide ? Math.min(0.36 * w, 0.46 * h * (PICTURE.w / PICTURE.h)) : Math.min(0.88 * w, 0.36 * h * (PICTURE.w / PICTURE.h));
    const tall = (wideness * PICTURE.h) / PICTURE.w;
    const side = site.left ? -1 : 1;
    const [fx, fy] = wide ? [0.5 + side * (0.47 - wideness / 2 / w), (92 + tall / 2) / h] : [0.5, (76 + tall / 2) / h];
    const free = wide ? [0.4, 0.86] : [(88 + tall) / h, 1 - 146 / h];
    const horizon = free[0] + (free[1] - free[0]) * site.sky;
    const yaw = bearing + (wide ? side * Math.atan(0.3 * tan * aspect) : 0);
    const turn = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.atan((1 - 2 * horizon) * tan), -yaw, 0, "YXZ"));
    const away = PICTURE.w / ((wideness / w) * 2 * tan * aspect);
    s.hang.set((2 * fx - 1) * tan * aspect * away, (1 - 2 * fy) * tan * away, -away).applyQuaternion(turn).add(eye);
    // Nearly square to the screen, so screenshots stay easy to read.
    s.yaw = -yaw + (wide ? -side * 0.06 : 0);
    return { eye, turn, fov: FOV, sun: site.sun };
  }

  go(stop: number) {
    const next = Math.max(-1, Math.min(this.stops.length - 1, stop));
    if (next === this.stop && this.flight.t >= 1) return;
    this.from = { eye: this.camera.position.clone(), turn: this.camera.quaternion.clone(), fov: this.camera.fov, sun: this.painter.bearing };
    this.stop = next;
    this.to = this.pose(next);
    const far = this.from.eye.distanceTo(this.to.eye);
    this.flight = { t: 0, time: this.calm ? 0.001 : 1.5 + Math.min(1.5, far * 0.024), far };
    this.onReport({ stop: next, moving: true });
  }

  /** Open straight at a stop, for shared links. */
  jump(stop: number) {
    if (!this.stops[stop]) return;
    this.stop = stop;
    this.from = this.to = this.pose(stop);
    this.flight = { t: 0.999, time: 1, far: 0 };
    this.stands[stop].down = 0.999;
    this.onReport({ stop, moving: true });
  }

  next(by: number) {
    this.go(this.stop + by < -1 ? this.stops.length - 1 : this.stop + by >= this.stops.length ? -1 : this.stop + by);
  }

  goDistrict(id: string) {
    const here = this.stop >= 0 && this.stops[this.stop].district === id;
    const first = this.stops.findIndex((s) => s.district === id);
    const size = this.stops.filter((s) => s.district === id).length;
    this.go(here && size > 1 ? first + ((this.stop - first + 1) % size) : first);
  }

  setStyle(style: StyleDef, x = 0.5, y = 0.5) {
    if (style === this.style) return;
    this.painter.keep(this.style, this.camera, this.clock.now, [x, 1 - y]);
    this.style = style;
    this.wake = 2;
  }

  /** Compile the other styles one at a time while nothing is happening. */
  async warm(styles: StyleDef[]) {
    for (const s of styles) {
      await new Promise((done) => { setTimeout(done, 1500); });
      if (this.off.signal.aborted) return;
      await this.painter.warm(s);
    }
  }

  private listen() {
    const el = this.painter.renderer.domElement;
    const signal = this.off.signal;
    el.style.touchAction = "none";
    window.addEventListener("resize", () => this.resize(), { signal });
    el.addEventListener("pointerdown", (e) => {
      if (this.drag.on) return;
      this.drag = { on: true, x: e.clientX, y: e.clientY, dx: 0, dy: 0, at: e.timeStamp, lean: this.drag.lean, id: e.pointerId };
      el.setPointerCapture(e.pointerId);
    }, { signal });
    el.addEventListener("pointermove", (e) => {
      if (!this.drag.on || e.pointerId !== this.drag.id) return;
      this.drag.dx = e.clientX - this.drag.x;
      this.drag.dy = e.clientY - this.drag.y;
    }, { signal });
    const end = (e: PointerEvent) => {
      if (!this.drag.on || e.pointerId !== this.drag.id) return;
      const { dx, dy } = this.drag;
      this.drag.on = false;
      const quick = e.timeStamp - this.drag.at < 350;
      const main = Math.abs(dx) > Math.abs(dy) ? dx : dy;
      if (e.type === "pointerup" && Math.abs(main) > (quick ? 28 : 90)) this.next(main < 0 ? 1 : -1);
      else if (e.type === "pointerup" && Math.hypot(dx, dy) < 8) this.tap(e);
    };
    el.addEventListener("pointerup", end, { signal });
    el.addEventListener("pointercancel", end, { signal });
    el.addEventListener("wheel", (e) => {
      e.preventDefault();
      if (e.timeStamp < this.wheel.until) return;
      this.wheel.sum += Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (Math.abs(this.wheel.sum) < 50) return;
      this.next(Math.sign(this.wheel.sum));
      this.wheel = { sum: 0, until: e.timeStamp + 1300 };
    }, { signal, passive: false });
    window.addEventListener("keydown", (e) => {
      if (e.target instanceof HTMLElement && e.target.closest("input, textarea")) return;
      if (e.key === "ArrowRight" || e.key === "ArrowDown") this.next(1);
      else if (e.key === "ArrowLeft" || e.key === "ArrowUp") this.next(-1);
    }, { signal });
  }

  private tap(e: PointerEvent) {
    if (this.stop < 0) return;
    const box = this.painter.renderer.domElement.getBoundingClientRect();
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - box.left) / box.width) * 2 - 1, 1 - ((e.clientY - box.top) / box.height) * 2), this.camera);
    if (ray.intersectObject(this.stands[this.stop].sheet).length) this.onPicture();
  }

  private resize() {
    const { clientWidth: w, clientHeight: h } = this.host;
    if (!w || !h) return;
    this.ratio = Math.min(window.devicePixelRatio, 2, Math.sqrt(2.3e6 / (w * h)));
    this.apply();
    if (this.to) {
      this.to = this.pose(this.stop);
      if (this.stop >= 0) this.hang(this.stands[this.stop]);
      this.wake = 2;
    }
  }

  private apply() {
    const { clientWidth: w, clientHeight: h } = this.host;
    this.painter.resize(w, h, this.ratio);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    const { width, height } = this.painter.renderer.domElement;
    this.sheetMaterials.forEach((m) => m.uniforms.uCanvas.value.set(width, height));
    this.wake = 2;
  }

  private place(time: number) {
    const { t, far } = this.flight;
    const e = ease(t);
    const arc = Math.sin(Math.PI * e);
    const c = this.camera;
    c.position.lerpVectors(this.from.eye, this.to.eye, e);
    c.position.y += arc * Math.min(15, far * 0.24);
    c.quaternion.slerpQuaternions(this.from.turn, this.to.turn, e);
    const fov = this.from.fov + (this.to.fov - this.from.fov) * e;
    if (fov !== c.fov) {
      c.fov = fov;
      c.updateProjectionMatrix();
    }
    // Look down a little at the top of the arc, over the city.
    c.rotateX(-arc * Math.min(0.3, far * 0.007));
    // Time passes as we fly: the light swings the short way round.
    this.painter.bearing = this.from.sun + (((this.to.sun - this.from.sun + 540) % 360) - 180) * e;
    if (this.calm) return;
    const lean = this.drag.lean + Math.sin(time * 0.22) * 0.006;
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(c.quaternion);
    const reach = this.stop < 0 ? 46 : 14;
    c.position.addScaledVector(right, -Math.sin(lean) * reach);
    c.rotateOnWorldAxis(UP, -lean);
    c.position.y += Math.sin(time * 0.31) * 0.03;
  }

  private tick = (now: number) => {
    this.frame = requestAnimationFrame(this.tick);
    const gap = now - this.clock.last;
    const busy = this.flight.t < 1 || this.drag.on || Math.abs(this.drag.lean) > 0.002 || this.wake > 0 || this.painter.turning;
    // Boats and water only need half the frames.
    if (gap < (busy ? 7 : 31)) return;
    const dt = Math.min(0.05, gap / 1000);
    this.clock.last = now;
    this.clock.now += dt;
    if (this.wake > 0) this.wake -= 1;
    this.pace(gap, busy);

    if (this.flight.t < 1) {
      this.flight.t = Math.min(1, this.flight.t + dt / this.flight.time);
      if (this.flight.t === 1) this.onReport({ stop: this.stop, moving: false });
    }
    const want = this.drag.on ? Math.max(-0.32, Math.min(0.32, (this.drag.dx / this.host.clientWidth) * 0.42)) : 0;
    this.drag.lean += (want - this.drag.lean) * Math.min(1, dt * (this.drag.on ? 14 : 5));
    this.place(this.clock.now);

    this.stands.forEach((s, i) => {
      const goal = i === this.stop && this.flight.t > 0.5 ? 1 : 0;
      if (s.down === goal && goal === (s.mesh.visible ? 1 : 0)) return;
      s.down = this.calm ? goal : goal > s.down ? Math.min(1, s.down + dt * 1.1) : Math.max(0, s.down - dt * 2.4);
      s.mesh.visible = s.sheet.visible = s.down > 0;
      this.hang(s);
    });
    if (!this.calm) sail(this.city.boats, this.clock.now);
    this.painter.render(this.style, this.camera, this.clock.now, dt);
    this.pin();
  };

  /** Let the picture down on its cables, with a small swing as it lands. */
  private hang(s: Stand) {
    const k = 1 - (1 - s.down) ** 3;
    const swing = Math.sin(s.down * 9) * (1 - s.down) * 0.12;
    for (const m of [s.mesh, s.sheet]) {
      m.position.copy(s.hang);
      m.position.y += (1 - k) * 8;
      m.rotation.set(swing, s.yaw, 0, "YXZ");
    }
    s.sheet.translateZ(0.012);
  }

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

  /** Keep the round district pictures over their places. */
  private pin() {
    const show = this.stop < 0 && this.flight.t > 0.8;
    const { clientWidth: w, clientHeight: h } = this.host;
    const spots = this.districts.map((d) => {
      const p = new THREE.Vector3(...(PINS[d.id] ?? PINS.flagship)).project(this.camera);
      return { x: Math.max(36, Math.min(w - 36, (p.x * 0.5 + 0.5) * w)), y: Math.max(134, (0.5 - p.y * 0.5) * h) };
    });
    // Two that would overlap stand one above the other.
    spots.forEach((a, i) => spots.slice(i + 1).forEach((b) => {
      if (Math.abs(a.x - b.x) < 58 && Math.abs(a.y - b.y) < 72) b.y = a.y + 72;
    }));
    spots.forEach(({ x, y }, i) => {
      const el = this.pins[i];
      if (!el) return;
      el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      el.dataset.on = show ? "true" : "false";
    });
  }

  dispose() {
    cancelAnimationFrame(this.frame);
    this.off.abort();
    this.stands.forEach((s) => s.sheet.geometry.dispose());
    this.sheetMaterials.forEach((m) => { m.uniforms.map.value.dispose(); m.dispose(); });
    this.city.group.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
    this.painter.dispose();
  }
}

/** Where each district's picture floats when we see the whole city. */
const PINS: Record<string, [number, number, number]> = {
  about: [4.5, 4.4, 3],
  flagship: [-5.4, 9.6, 25.9],
  education: [37, 3.4, 51.8],
  old: [48, 3.2, 53],
};
