import * as THREE from "three";
import { Builder } from "./kit";
import { computeLayout, PICTURE, type BuiltMap, type DistrictInfo, type Layout, type MapDef, type StopInfo } from "./geography";
import { baseFov, overviewPose, VIEW_FACTORIES, type Stage, type View, type ViewId } from "./views";

export type Report = { stop: number; district: string | null; found: number[] };

const imageUrl = (src: string) => (src.endsWith(".svg") ? src : `/_next/image?url=${encodeURIComponent(src)}&w=828&q=75`);

/** Project pictures are painted once and shared by every map. */
function pictureTexture(stop: StopInfo) {
  const canvas = document.createElement("canvas");
  canvas.width = 960;
  canvas.height = 600;
  const c = canvas.getContext("2d")!;
  c.fillStyle = stop.color;
  c.fillRect(0, 0, 960, 600);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const many = stop.images.length > 1;
  if (!stop.images.length) {
    // No screenshot exists for this one, so a plain sign instead of a fake one.
    c.fillStyle = "rgba(255,255,255,.92)";
    if (stop.district === "education") {
      c.beginPath();
      c.moveTo(480, 150); c.lineTo(740, 265); c.lineTo(480, 380); c.lineTo(220, 265);
      c.fill();
      c.fillRect(350, 345, 260, 90);
      c.fillRect(700, 270, 16, 150);
    } else [130, 210, 170, 290, 350].forEach((h, i) => c.fillRect(230 + i * 105, 470 - h, 74, h));
    texture.needsUpdate = true;
  }
  stop.images.slice(0, many ? 6 : 1).forEach((src, i) => {
    const image = new Image();
    image.onload = () => {
      const [w, h] = many ? [320, 300] : [960, 600];
      const [x, y] = many ? [(i % 3) * 320, Math.floor(i / 3) * 300] : [0, 0];
      const shape = image.width / image.height;
      const whole = !many && shape > 1.25 && shape < 2.4;
      const scale = (whole ? Math.min : Math.max)(w / image.width, h / image.height);
      if (whole) {
        // Show the full screenshot and carry its own background into the gap.
        c.drawImage(image, 0, 0, 2, 2, 0, 0, 960, 600);
        c.drawImage(image, (w - image.width * scale) / 2, (h - image.height * scale) / 2, image.width * scale, image.height * scale);
        texture.needsUpdate = true;
        return;
      }
      const [sw, sh] = [w / scale, h / scale];
      c.drawImage(image, (image.width - sw) / 2, (image.height - sh) * 0.18, sw, sh, x, y, w, h);
      texture.needsUpdate = true;
    };
    image.src = imageUrl(src);
  });
  return texture;
}

function soccerBall() {
  const group = new THREE.Group();
  group.add(new THREE.Mesh(new THREE.SphereGeometry(0.55, 28, 20), new THREE.MeshLambertMaterial({ color: "#ffffff", emissive: "#777777" })));
  const spots = new THREE.IcosahedronGeometry(0.552, 0).attributes.position;
  const seen = new Set<string>();
  const dark = new THREE.MeshBasicMaterial({ color: "#17171c" });
  for (let i = 0; i < spots.count; i += 1) {
    const v = new THREE.Vector3().fromBufferAttribute(spots, i);
    const key = v.toArray().map((n) => n.toFixed(2)).join();
    if (seen.has(key)) continue;
    seen.add(key);
    // A cap of the sphere itself, so the patch hugs the surface.
    const patch = new THREE.Mesh(new THREE.SphereGeometry(0.557, 5, 2, 0, Math.PI * 2, 0, 0.36), dark);
    patch.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize());
    group.add(patch);
  }
  return group;
}

function dispose(root: THREE.Object3D) {
  root.traverse((node) => {
    const mesh = node as THREE.Mesh;
    mesh.geometry?.dispose();
    if (mesh.material) for (const m of [mesh.material].flat()) m.dispose();
    if (node instanceof THREE.InstancedMesh) node.dispose();
  });
}

export class Explorer {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(45, 1, 0.3, 400);
  private textures: THREE.CanvasTexture[];
  private world = new THREE.Group();
  private stands: THREE.Group[] = [];
  private pictures: THREE.Mesh[] = [];
  private built: BuiltMap | null = null;
  private layout: Layout | null = null;
  private map: MapDef | null = null;
  private stage: Stage | null = null;
  private view: View | null = null;
  private viewId: ViewId = "fly";
  private eye = new THREE.Vector3(0, 80, 90);
  private look = new THREE.Vector3();
  private sun = new THREE.DirectionalLight("#fff4e0", 2.5);
  private fill = new THREE.HemisphereLight("#ffffff", "#e6e1da", 1.75);
  private keys = new Set<string>();
  private pointers = new Map<number, { x: number; y: number }>();
  private start = { x: 0, y: 0, t: 0, moved: false };
  private pinch = 0;
  private frame = 0;
  private last = 0;
  private time = 0;
  private slow = 0;
  private ratio = 1;
  private snap = true;
  private report: Report = { stop: -2, district: null, found: [] };
  private cleanup: (() => void)[] = [];

  constructor(private host: HTMLElement, private stops: StopInfo[], private districts: DistrictInfo[], private onReport: (r: Report) => void) {
    this.ratio = Math.min(2, window.devicePixelRatio || 1);
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    host.appendChild(this.renderer.domElement);
    this.textures = stops.map((stop) => pictureTexture(stop));
    this.sun.position.set(-26, 44, 30);
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.05;
    Object.assign(this.sun.shadow.camera, { left: -42, right: 42, top: 42, bottom: -42, near: 1, far: 130 });
    this.scene.add(this.sun, this.fill, this.world);
    this.listen();
    this.resize();
    this.frame = requestAnimationFrame(this.tick);
  }

  setMap(map: MapDef) {
    this.view?.exit?.();
    this.view = null;
    dispose(this.world);
    this.world.clear();
    this.map = map;
    this.scene.background = new THREE.Color(map.theme.sky);
    this.renderer.shadowMap.enabled = map.shadows;
    this.sun.castShadow = map.shadows;
    this.sun.intensity = map.light?.[0] ?? 2.5;
    this.fill.intensity = map.light?.[1] ?? 1.75;
    const layout = computeLayout(map, this.stops, this.districts);
    this.layout = layout;
    this.built = map.build(layout);
    this.world.add(this.built.group);
    this.stands = [];
    this.pictures = [];
    this.stops.forEach((stop, i) => {
      const b = map.builder();
      map.stand(b, stop.color);
      const stand = b.finish(false);
      const material = new THREE.MeshBasicMaterial({ map: this.textures[i] });
      const front = new THREE.Mesh(new THREE.PlaneGeometry(PICTURE.w, PICTURE.h), material);
      front.position.set(0, PICTURE.y, 0.05);
      const rear = new THREE.Mesh(front.geometry, material);
      rear.position.set(0, PICTURE.y, -0.45);
      rear.rotation.y = Math.PI;
      front.userData.stop = i;
      rear.userData.stop = i;
      stand.add(front, rear);
      stand.position.copy(layout.slots[i].pos);
      stand.rotation.y = layout.slots[i].angle;
      this.world.add(stand);
      this.stands.push(stand);
      this.pictures.push(front, rear);
    });

    const vb: Builder = map.builder();
    map.vehicle(vb);
    const vehicle = vb.finish(false);
    vehicle.scale.setScalar(0.85);
    if (map.shadows) {
      const shade = new THREE.Mesh(new THREE.CircleGeometry(1, 24), new THREE.MeshBasicMaterial({ color: "#000000", transparent: true, opacity: 0.18, depthWrite: false }));
      shade.rotation.x = -Math.PI / 2;
      shade.scale.set(0.95, 1.7, 1);
      shade.position.y = map.vehicleHeight ? 0.12 - map.vehicleHeight : 0.05;
      vehicle.add(shade);
    }
    const path = this.ribbon(layout, map);
    const ball = soccerBall();
    const rings = this.stops.map((stop) => {
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.82, 1.02, 40), new THREE.MeshBasicMaterial({ color: map.id === "ink" ? "#e0301e" : stop.color }));
      ring.rotation.x = -Math.PI / 2;
      return ring;
    });
    for (const o of [vehicle, path, ball, ...rings]) {
      o.visible = false;
      this.world.add(o);
    }
    this.stage = {
      layout, map, field: this.built.field, stops: this.stops, camera: this.camera, portrait: this.camera.aspect < 0.9,
      height: this.host.clientHeight, vehicle, ball, rings, path, keys: this.keys,
      aim: (eye, look, speed, fov) => {
        const k = this.snap ? 1 : 1 - Math.exp(-speed * this.dt);
        this.eye.lerp(eye, k);
        this.look.lerp(look, k);
        const goal = fov ?? baseFov(this.stage!.portrait);
        const next = this.snap ? goal : this.camera.fov + (goal - this.camera.fov) * (1 - Math.exp(-5 * this.dt));
        if (Math.abs(next - this.camera.fov) > 0.001) {
          this.camera.fov = next;
          this.camera.updateProjectionMatrix();
        }
        this.snap = false;
      },
      report: (stop, district, found = []) => {
        const r = this.report;
        if (r.stop === stop && r.district === district && r.found.length === found.length) return;
        this.report = { stop, district, found };
        this.onReport(this.report);
      },
    };
    this.renderer.shadowMap.needsUpdate = true;
    this.setView(this.viewId);
    this.snap = true;
  }

  setView(id: ViewId) {
    this.view?.exit?.();
    this.viewId = id;
    if (!this.stage) return;
    const pose = overviewPose(this.stage);
    // Always arrive from above, except the lookout, which starts at eye level.
    if (id !== "lookout") { this.eye.copy(pose.eye); this.look.copy(pose.look); }
    else this.snap = true;
    this.view = VIEW_FACTORIES[id](this.stage);
  }

  next(d: 1 | -1) { this.view?.next(d); }
  go(i: number) { this.view?.go(i); }
  goDistrict(id: string) { this.view?.goDistrict(id); }
  home() { this.view?.home?.(); }
  hold(on: boolean) { if (on) this.view?.press?.(); else this.view?.release?.(); }

  dispose() {
    cancelAnimationFrame(this.frame);
    this.cleanup.forEach((fn) => fn());
    dispose(this.world);
    this.textures.forEach((t) => t.dispose());
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  private dt = 0.016;

  private ribbon(layout: Layout, map: MapDef) {
    const count = 460;
    const pts = layout.path.getSpacedPoints(count);
    const pos: number[] = [];
    const half = map.path.width / 2;
    for (let i = 0; i < count; i += 1) {
      if (map.path.dash && i % 4 > 1) continue;
      const [a, b] = [pts[i], pts[i + 1]];
      const n = new THREE.Vector3(b.z - a.z, 0, a.x - b.x).normalize().multiplyScalar(half);
      const y = 0.09;
      pos.push(a.x - n.x, y, a.z - n.z, a.x + n.x, y, a.z + n.z, b.x + n.x, y, b.z + n.z, a.x - n.x, y, a.z - n.z, b.x + n.x, y, b.z + n.z, b.x - n.x, y, b.z - n.z);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: map.path.color, side: THREE.DoubleSide }));
  }

  private resize = () => {
    const { clientWidth: w, clientHeight: h } = this.host;
    if (!w || !h) return;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    // Lift the subject clear of the card along the bottom.
    this.camera.setViewOffset(w, h, 0, h * (w / h < 0.9 ? 0.07 : 0.09), w, h);
    if (this.stage) {
      this.stage.portrait = this.camera.aspect < 0.9;
      this.stage.height = h;
    }
  };

  private listen() {
    const el = this.renderer.domElement;
    el.style.touchAction = "none";
    const on = <T extends Event>(target: EventTarget, name: string, fn: (e: T) => void, opts?: AddEventListenerOptions) => {
      target.addEventListener(name, fn as EventListener, opts);
      this.cleanup.push(() => target.removeEventListener(name, fn as EventListener, opts));
    };
    const observer = new ResizeObserver(this.resize);
    observer.observe(this.host);
    this.cleanup.push(() => observer.disconnect());
    on<PointerEvent>(el, "pointerdown", (e) => {
      el.setPointerCapture(e.pointerId);
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.pointers.size === 1) this.start = { x: e.clientX, y: e.clientY, t: performance.now(), moved: false };
      else this.pinch = this.spread();
      if (this.viewId !== "ride") this.view?.press?.();
    });
    on<PointerEvent>(el, "pointermove", (e) => {
      const p = this.pointers.get(e.pointerId);
      if (!p) return;
      const [dx, dy] = [e.clientX - p.x, e.clientY - p.y];
      p.x = e.clientX;
      p.y = e.clientY;
      if (this.pointers.size > 1) {
        const now = this.spread();
        if (this.viewId === "model") this.view?.wheel?.((this.pinch - now) * 4);
        this.pinch = now;
        this.start.moved = true;
        return;
      }
      if (Math.hypot(e.clientX - this.start.x, e.clientY - this.start.y) > 8) this.start.moved = true;
      if (this.start.moved) this.view?.drag?.(dx, dy, e.clientX - this.start.x, e.clientY - this.start.y);
    });
    const up = (e: PointerEvent) => {
      if (!this.pointers.delete(e.pointerId) || this.pointers.size) return;
      this.view?.release?.();
      if (e.type === "pointerup" && !this.start.moved && performance.now() - this.start.t < 500) this.tap(e);
    };
    on<PointerEvent>(el, "pointerup", up);
    on<PointerEvent>(el, "pointercancel", up);
    on<WheelEvent>(el, "wheel", (e) => {
      e.preventDefault();
      this.view?.wheel?.(e.deltaY);
      clearTimeout(this.settle);
      if (this.viewId === "fly") this.settle = window.setTimeout(() => this.view?.release?.(), 220);
    }, { passive: false });
    on<KeyboardEvent>(window, "keydown", (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key.toLowerCase();
      this.keys.add(k);
      if (this.viewId === "ball" || this.viewId === "lookout") { if (k.startsWith("arrow")) e.preventDefault(); return; }
      if (k === "arrowright" || (k === "arrowdown" && this.viewId === "fly")) this.view?.next(1);
      if (k === "arrowleft" || (k === "arrowup" && this.viewId === "fly")) this.view?.next(-1);
    });
    on<KeyboardEvent>(window, "keyup", (e) => {
      this.keys.delete(e.key.toLowerCase());
      if (this.viewId === "ride") this.view?.release?.();
    });
    on(window, "blur", () => this.keys.clear());
  }
  private settle = 0;

  private spread() {
    const [a, b] = [...this.pointers.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  }

  private tap(e: PointerEvent) {
    const box = this.host.getBoundingClientRect();
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - box.left) / box.width) * 2 - 1, 1 - ((e.clientY - box.top) / box.height) * 2), this.camera);
    const hit = ray.intersectObjects(this.pictures, false)[0];
    const ground = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3());
    if (hit && (this.viewId === "fly" || this.viewId === "ride")) return;
    this.view?.tap?.(hit ? (hit.object.userData.stop as number) : null, ground);
  }

  private tick = (now: number) => {
    this.frame = requestAnimationFrame(this.tick);
    const raw = (now - this.last) / 1000;
    this.last = now;
    if (document.hidden || !this.stage || !this.view) return;
    this.dt = Math.min(0.05, Math.max(0.001, raw));
    this.time += this.dt;
    // Drop resolution once or twice on slower phones rather than stutter.
    this.slow = raw > 0.03 && raw < 0.4 ? this.slow + 1 : Math.max(0, this.slow - 1);
    if (this.slow > 45 && this.ratio > 1) {
      this.ratio = Math.max(1, this.ratio - 0.5);
      this.renderer.setPixelRatio(this.ratio);
      this.slow = 0;
    }
    this.view.update(this.dt, this.time);
    this.built?.update?.(this.time, this.dt);
    this.camera.position.copy(this.eye);
    this.camera.lookAt(this.look);
    const ease = 1 - Math.exp(-7 * this.dt);
    const size = this.view.pictureScale ?? 1;
    const focus = this.view.focus ?? -1;
    this.stands.forEach((stand, i) => {
      const slot = this.layout!.slots[i];
      const goal = this.view!.pictures === "out" ? slot.angle : Math.atan2(this.eye.x - slot.pos.x, this.eye.z - slot.pos.z);
      const delta = goal - stand.rotation.y;
      stand.rotation.y += Math.atan2(Math.sin(delta), Math.cos(delta)) * ease;
      const beside = focus >= 0 && i !== focus && this.stops[i].district === this.stops[focus].district;
      stand.scale.setScalar(stand.scale.x + ((beside ? 0.45 : size) - stand.scale.x) * ease);
    });
    this.renderer.render(this.scene, this.camera);
  };
}
