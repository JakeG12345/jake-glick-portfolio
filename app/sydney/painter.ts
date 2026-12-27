import * as THREE from "three";
import { GRID } from "./terrain";
import { TAGS } from "./solids";
import { COMMON } from "./shaders";

// The city is drawn once per frame as plain facts (which way a surface faces,
// what it is made of, how far away it is). A drawing style then turns those
// facts into a picture, so every style shows exactly the same Sydney.

export type StyleDef = {
  id: string;
  name: string;
  /** One colour per material, in TAG order. */
  palette: string[];
  /** Height of the sun in degrees, and its compass bearing if it must stay put. */
  sun: { up: number; bearing?: number };
  /** Draw the city a second time from below for the water to reflect. */
  mirror?: boolean;
  /** GLSL: vec3 paint(Surf s, vec2 uv, vec3 ray) */
  glsl: string;
  uniforms?: Record<string, THREE.IUniform>;
  /** 0 leaves pixels hard, 1 smooths edges. */
  soft?: number;
  /** How much bright light spills over its edges, and how bright it must be (0 to 1). */
  glow?: number;
  glowFrom?: number;
  /** Blur the top and bottom of the picture, as a close-up lens does with a model. */
  tilt?: number;
  /** Size of one drawn pixel in screen points, for the game look. */
  cell?: number;
  /** Most pixels per screen point worth drawing. Loose brushwork looks the same with fewer. */
  sharp?: number;
  ui: { bg: string; fg: string; accent: string; accentInk: string; sky: string; radius: string; border: string; font: string };
};

const triangle = new THREE.BufferGeometry();
triangle.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));

// The three corners of a triangle always carry the same tag, so it needs no `flat`,
// which iPhones can only draw by rewriting every triangle first.
const facts = (clip: boolean, press: THREE.IUniform<THREE.Vector4[]>) =>
  new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    side: THREE.DoubleSide,
    uniforms: { uPress: press },
    vertexShader: `
      in vec4 info;
      uniform vec4 uPress[2];
      out vec3 vN; out vec3 vW; out vec2 vUv; out vec2 vId;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        // Whatever stands still is pushed down by a heavy foot, and springs back after.
        if (modelMatrix[3].x == 0.0 && modelMatrix[3].z == 0.0) for (int i = 0; i < 2; i++) {
          vec4 p = uPress[i];
          float d = p.w > 0.0 ? max(0.0, length(w.xz - p.xz) / p.w - 1.0) : 9.0;
          w.y = min(w.y, max(p.y, 0.0) + 0.05 + d * d * 7.0);
        }
        vW = w.xyz;
        vN = mat3(modelMatrix) * normal;
        vUv = info.zw / 255.0;
        vId = info.xy;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: `
      precision highp float;
      layout(location = 0) out vec4 g0;
      layout(location = 1) out vec4 g1;
      in vec3 vN; in vec3 vW; in vec2 vUv; in vec2 vId;
      vec2 split(float v) { float s = clamp(v, 0.0, 1.0) * 65535.0; float hi = floor(s / 256.0); return vec2(hi, s - hi * 256.0) / 255.0; }
      void main() {
        ${clip ? "if (vW.y < 0.01) discard;" : ""}
        vec3 n = normalize(vN);
        if (dot(n, cameraPosition - vW) < 0.0) n = -n;
        n /= abs(n.x) + abs(n.y) + abs(n.z);
        vec2 e = n.y >= 0.0 ? n.xz : (1.0 - abs(n.zx)) * vec2(n.x >= 0.0 ? 1.0 : -1.0, n.z >= 0.0 ? 1.0 : -1.0);
        g0 = vec4(split(e.x * 0.5 + 0.5), split(e.y * 0.5 + 0.5));
        g1 = vec4(vId / 255.0, vUv);
      }`,
  });

function target(w: number, h: number) {
  const depth = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
  return new THREE.WebGLRenderTarget(w, h, {
    count: 2,
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
    depthTexture: depth,
    generateMipmaps: false,
  });
}

export type World = {
  city: THREE.Object3D;
  field: THREE.Texture;
  zones: THREE.Texture;
};

export class Painter {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  /** Drawn on top of the finished picture at full sharpness: project screenshots. */
  readonly sheets = new THREE.Scene();
  /** The page going round and down a drain: where on it (0 to 1), how far round the middle has turned, and how much of it is gone. Without a turn it only fades. */
  readonly drain = new THREE.Vector4(0.5, 0.5, 0, 0);
  /** What is left when all of it has gone. */
  readonly beyond = new THREE.Color(0, 0, 0);
  /** Feet heavy enough to flatten what they land on: where, how high, and how wide. A width of 0 is no foot. */
  readonly press = [0, 1].map(() => new THREE.Vector4(0, 0, 0, 0));
  private facts = facts(false, { value: this.press });
  private below = facts(true, { value: this.press });
  private quad = new THREE.Mesh(triangle);
  private flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private stage = new THREE.Scene();
  private front = target(2, 2);
  private back = target(2, 2);
  private picture = new THREE.WebGLRenderTarget(2, 2, { depthBuffer: false });
  private glow = [0, 1].map(() => new THREE.WebGLRenderTarget(2, 2, { depthBuffer: false }));
  private blur: THREE.ShaderMaterial;
  private sunCam = new THREE.OrthographicCamera(-64, 64, 64, -64, 1, 260);
  private shade: THREE.WebGLRenderTarget;
  private caster = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });
  private mirrorCam = new THREE.PerspectiveCamera();
  private looks = new Map<string, THREE.ShaderMaterial>();
  private finish: THREE.ShaderMaterial;
  private size = { w: 2, h: 2, ratio: 1 };
  private still = new THREE.WebGLRenderTarget(2, 2, { depthBuffer: false });
  private reveal = 1;
  private shadowFor = NaN;
  /** Compass bearing of the light. The flight turns it so every landmark is well lit. */
  bearing = 305;
  readonly uniforms: Record<string, THREE.IUniform>;

  constructor(private world: World) {
    this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance", alpha: false, stencil: false });
    this.renderer.autoClear = false;
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.renderer.setClearColor(0x000000, 0);
    // A phone can take the graphics away from a page left in the background.
    this.renderer.domElement.addEventListener("webglcontextrestored", () => { this.shadowFor = NaN; });
    this.scene.matrixAutoUpdate = false;
    this.scene.add(world.city);
    this.quad.frustumCulled = false;
    this.stage.add(this.quad);
    const depth = new THREE.DepthTexture(2048, 2048, THREE.UnsignedIntType);
    depth.compareFunction = THREE.LessEqualCompare;
    depth.minFilter = depth.magFilter = THREE.LinearFilter;
    this.shade = new THREE.WebGLRenderTarget(2048, 2048, { depthTexture: depth, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.uniforms = {
      tN: { value: this.front.textures[0] }, tI: { value: this.front.textures[1] }, tD: { value: this.front.depthTexture },
      mN: { value: this.back.textures[0] }, mI: { value: this.back.textures[1] }, mD: { value: this.back.depthTexture },
      tShade: { value: depth }, tField: { value: world.field }, tZone: { value: world.zones },
      uInv: { value: new THREE.Matrix4() }, uVP: { value: new THREE.Matrix4() }, uInvM: { value: new THREE.Matrix4() }, uMVP: { value: new THREE.Matrix4() },
      uSunVP: { value: new THREE.Matrix4() }, uEye: { value: new THREE.Vector3() }, uLook: { value: new THREE.Vector3(0, 0, 1) }, uSun: { value: new THREE.Vector3() },
      uRes: { value: new THREE.Vector2() }, uPx: { value: 1 }, uTime: { value: 0 }, uFar: { value: 600 }, uNear: { value: 0.4 },
      uGrid: { value: new THREE.Vector4(GRID.x, GRID.z, GRID.size, GRID.n) },
      uUnit: { value: 0.001 },
    };
    this.blur = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      depthTest: false,
      depthWrite: false,
      uniforms: { tP: { value: null }, uStep: { value: new THREE.Vector2() }, uCut: { value: 0 } },
      vertexShader: "out vec2 uv0; void main(){ uv0 = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }",
      fragmentShader: `
        precision highp float; in vec2 uv0; out vec4 o; uniform sampler2D tP; uniform vec2 uStep; uniform float uCut;
        vec3 pick(vec2 uv) { vec3 c = texture(tP, uv).rgb; if (uCut <= 0.0) return c; float m = max(c.r, max(c.g, c.b)); return c * smoothstep(uCut, 1.0, m); }
        void main() {
          vec3 c = pick(uv0) * 0.227;
          c += (pick(uv0 + uStep * 1.385) + pick(uv0 - uStep * 1.385)) * 0.316;
          c += (pick(uv0 + uStep * 3.231) + pick(uv0 - uStep * 3.231)) * 0.0703;
          o = vec4(c, 1.0);
        }`,
    });
    this.finish = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      depthTest: false,
      depthWrite: false,
      uniforms: { tP: { value: this.picture.texture }, tGlow: { value: this.glow[1].texture }, uTexel: { value: new THREE.Vector2() }, uSoft: { value: 1 }, uGlow: { value: 0 }, uTilt: { value: new THREE.Vector2() }, tStill: { value: this.still.texture }, uReveal: { value: 1 }, uFrom: { value: new THREE.Vector2() }, uShape: { value: 1 }, uDrain: { value: this.drain }, uBeyond: { value: this.beyond } },
      vertexShader: "out vec2 uv0; void main(){ uv0 = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }",
      // A small edge smoother, after Timothy Lottes' FXAA.
      fragmentShader: `
        precision highp float; in vec2 uv0; out vec4 o; uniform sampler2D tP, tGlow; uniform vec2 uTexel; uniform float uSoft, uGlow, uReveal, uShape; uniform vec2 uTilt; uniform sampler2D tStill; uniform vec2 uFrom; uniform vec4 uDrain; uniform vec3 uBeyond;
        vec2 at;
        /** What goes down the drain turns further the closer it is, and leaves black behind it from the outside in. */
        float drain() {
          at = uv0;
          if (uDrain.z == 0.0) return uDrain.w;
          vec2 d = (uv0 - uDrain.xy) * vec2(uShape, 1.0);
          float r = length(d) + 1e-4, a = uDrain.z * exp(-r * 1.5), wide = length(vec2(uShape, 1.0));
          float arms = 0.5 + 0.5 * sin(atan(d.y, d.x) * 3.0 + a * 3.0 + log(r) * 4.0 - uDrain.w * 5.0);
          d = mat2(cos(a), sin(a), -sin(a), cos(a)) * d * (1.0 + 1.6 * uDrain.w * uDrain.w);
          // Past its edges the picture carries on as in a mirror.
          at = 1.0 - abs(1.0 - mod(uDrain.xy + d / vec2(uShape, 1.0), 2.0));
          float open = (1.0 - uDrain.w) * wide * 1.35;
          return smoothstep(open - 0.02 - 0.1 * uDrain.w, open + 0.004, r * (1.0 + 0.85 * arms * smoothstep(0.0, 0.25, uDrain.w)));
        }
        float l(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
        vec3 lift(vec3 c) { if (uGlow <= 0.0) return c; vec3 g = texture(tGlow, at).rgb * uGlow; return 1.0 - (1.0 - c) * (1.0 - min(g, 0.95)); }
        /** A new style opens in a circle over the old one. */
        vec4 show(vec3 c) {
          if (uReveal >= 1.0) return vec4(c, 1.0);
          vec2 d = (uv0 - uFrom) * vec2(uShape, 1.0);
          float r = uReveal * uReveal * (3.0 - 2.0 * uReveal) * (length(vec2(uShape, 1.0)) + 0.1);
          float e = length(d) - r;
          vec3 old = texture(tStill, uv0).rgb;
          return vec4(mix(mix(c, vec3(1.0), 0.85 * smoothstep(0.012, 0.0, abs(e))), old, smoothstep(-0.002, 0.002, e)), 1.0);
        }
        vec4 seen() {
          vec3 m = texture(tP, at).rgb;
          if (uSoft < 0.5) return show(lift(m));
          float blur = uTilt.x * smoothstep(0.6, 1.0, uv0.y) + uTilt.y * smoothstep(0.34, 0.0, uv0.y) * 0.8;
          if (blur > 0.02) {
            vec3 sum = m; float n = 1.0;
            for (int i = 0; i < 18; i++) {
              float r = sqrt((float(i) + 0.5) / 18.0), t = float(i) * 2.39996;
              sum += texture(tP, at + vec2(cos(t), sin(t)) * r * blur * 0.0075 * vec2(uTexel.x / uTexel.y, 1.0)).rgb; n += 1.0;
            }
            return show(lift(sum / n));
          }
          float a = l(texture(tP, at + vec2(-1.0, -1.0) * uTexel).rgb), b = l(texture(tP, at + vec2(1.0, -1.0) * uTexel).rgb);
          float c = l(texture(tP, at + vec2(-1.0, 1.0) * uTexel).rgb), d = l(texture(tP, at + vec2(1.0, 1.0) * uTexel).rgb);
          float k = l(m), lo = min(k, min(min(a, b), min(c, d))), hi = max(k, max(max(a, b), max(c, d)));
          vec2 dir = vec2(-((a + b) - (c + d)), (a + c) - (b + d));
          float cut = max((a + b + c + d) * 0.25 * 0.125, 1.0 / 128.0);
          dir = clamp(dir / (min(abs(dir.x), abs(dir.y)) + cut), -8.0, 8.0) * uTexel;
          vec3 p = 0.5 * (texture(tP, at - dir / 6.0).rgb + texture(tP, at + dir / 6.0).rgb);
          vec3 q = p * 0.5 + 0.25 * (texture(tP, at - dir * 0.5).rgb + texture(tP, at + dir * 0.5).rgb);
          float t = l(q);
          return show(lift(t < lo || t > hi ? p : q));
        }
        void main() {
          float gone = drain();
          o = seen();
          if (gone > 0.0) o.rgb = mix(o.rgb, uBeyond, gone);
        }`,
    });
  }

  /** Pick out what is bright, then spread it: across, down, and once more wider. */
  private bloom(cut: number) {
    const [w, h] = [Math.max(2, this.front.width >> 2), Math.max(2, this.front.height >> 2)];
    if (this.glow[0].width !== w || this.glow[0].height !== h) this.glow.forEach((g) => g.setSize(w, h));
    const u = this.blur.uniforms;
    this.quad.material = this.blur;
    const pass = (from: THREE.Texture, to: THREE.WebGLRenderTarget, x: number, y: number, cut: number) => {
      u.tP.value = from;
      u.uStep.value.set(x / w, y / h);
      u.uCut.value = cut;
      this.renderer.setRenderTarget(to);
      this.renderer.render(this.stage, this.flat);
    };
    pass(this.picture.texture, this.glow[0], 1, 0, cut);
    pass(this.glow[0].texture, this.glow[1], 0, 1, 0);
    pass(this.glow[1].texture, this.glow[0], 2.6, 0, 0);
    pass(this.glow[0].texture, this.glow[1], 0, 2.6, 0);
  }

  private look(style: StyleDef) {
    const known = this.looks.get(style.id);
    if (known) return known;
    const material = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        ...this.uniforms,
        ...style.uniforms,
        uPal: { value: Array.from({ length: TAGS }, (_, i) => new THREE.Color().setStyle(style.palette[i] ?? "#ff00ff", THREE.LinearSRGBColorSpace)) },
      },
      vertexShader: "out vec2 uv0; void main(){ uv0 = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }",
      fragmentShader: `${COMMON}\n${style.glsl}\n
        void main() {
          Surf s = surface(ivec2(gl_FragCoord.xy));
          o = vec4(paint(s, uv0, s.ray), 1.0);
        }`,
    });
    this.looks.set(style.id, material);
    return material;
  }

  /** Build a style's shader ahead of time so switching to it does not stutter. */
  warm(style: StyleDef) {
    this.quad.material = this.look(style);
    return this.renderer.compileAsync(this.stage, this.flat);
  }

  resize(w: number, h: number, ratio: number) {
    this.size = { w, h, ratio };
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(w, h);
  }

  private fit(style: StyleDef) {
    const k = style.cell ? 1 / style.cell : Math.min(this.size.ratio, style.sharp ?? 2);
    const [w, h] = [Math.max(2, Math.round(this.size.w * k)), Math.max(2, Math.round(this.size.h * k))];
    if (this.front.width !== w || this.front.height !== h) {
      this.front.setSize(w, h);
      this.picture.setSize(w, h);
    }
    const filter = style.cell ? THREE.NearestFilter : THREE.LinearFilter;
    if (this.picture.texture.magFilter !== filter) {
      this.picture.texture.magFilter = this.picture.texture.minFilter = filter;
      this.picture.dispose();
    }
    if (style.mirror) {
      const [mw, mh] = [Math.round(w * 0.5), Math.round(h * 0.5)];
      if (this.back.width !== mw || this.back.height !== mh) this.back.setSize(mw, mh);
    }
    this.uniforms.uRes.value.set(w, h);
    this.uniforms.uPx.value = k;
    this.finish.uniforms.uTexel.value.set(1 / w, 1 / h);
    this.finish.uniforms.uSoft.value = style.soft ?? 1;
    this.finish.uniforms.uGlow.value = style.glow ?? 0;
  }

  /** Shadows are only drawn again when the light or the city has moved. */
  private shadows(style: StyleDef) {
    const [a, e] = [((style.sun.bearing ?? this.bearing) * Math.PI) / 180, (style.sun.up * Math.PI) / 180];
    if (this.shadowFor === a * 100 + e) return;
    this.shadowFor = a * 100 + e;
    const dir = new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e));
    this.uniforms.uSun.value.copy(dir);
    this.sunCam.position.copy(dir).multiplyScalar(130).add(new THREE.Vector3(4, 0, 10));
    this.sunCam.lookAt(4, 0, 10);
    this.sunCam.updateMatrixWorld();
    this.uniforms.uSunVP.value.multiplyMatrices(this.sunCam.projectionMatrix, this.sunCam.matrixWorldInverse);
    this.scene.overrideMaterial = this.caster;
    this.renderer.setRenderTarget(this.shade);
    this.renderer.clear(true, true, false);
    this.renderer.render(this.scene, this.sunCam);
    this.scene.overrideMaterial = null;
  }

  /** Something that stands still has changed, so its shadow has too. */
  relight() {
    this.shadowFor = NaN;
  }

  /** True while one style is opening over another. */
  get turning() {
    return this.reveal < 1;
  }

  /** Hold the current picture so the next style can open over it from this point. */
  keep(style: StyleDef, camera: THREE.PerspectiveCamera, time: number, from: [number, number]) {
    const { width, height } = this.renderer.domElement;
    this.still.setSize(width, height);
    this.reveal = 1;
    this.render(style, camera, time, 0, this.still);
    this.reveal = 0;
    this.finish.uniforms.uFrom.value.set(...from);
  }

  render(style: StyleDef, camera: THREE.PerspectiveCamera, time: number, dt = 0, onto: THREE.WebGLRenderTarget | null = null) {
    const { renderer: r, uniforms: u } = this;
    if (dt) this.reveal = Math.min(1, this.reveal + dt / 0.85);
    this.finish.uniforms.uReveal.value = this.reveal;
    this.fit(style);
    this.shadows(style);
    camera.updateMatrixWorld();
    // The far edge only blurs from high up; lower down that is where the picture hangs.
    const high = THREE.MathUtils.smoothstep(camera.position.y, 7, 20);
    this.finish.uniforms.uTilt.value.set(high, 0.35 + 0.65 * high).multiplyScalar(style.tilt ?? 0);
    u.uTime.value = time;
    u.uEye.value.copy(camera.position);
    camera.getWorldDirection(u.uLook.value);
    u.uNear.value = camera.near;
    u.uFar.value = camera.far;
    u.uUnit.value = (2 * Math.tan((camera.fov * Math.PI) / 360)) / this.front.height;
    u.uVP.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    u.uInv.value.copy(u.uVP.value).invert();
    this.scene.overrideMaterial = this.facts;
    r.setRenderTarget(this.front);
    r.clear(true, true, false);
    r.render(this.scene, camera);
    if (style.mirror) {
      const m = this.mirrorCam;
      m.copy(camera, false);
      m.layers.mask = camera.layers.mask;
      m.position.y = -camera.position.y;
      const flip = new THREE.Matrix4().makeScale(1, -1, 1);
      // Reflect the whole view through the water, then flip sideways to keep triangles the right way round.
      m.matrixWorld.multiplyMatrices(flip, camera.matrixWorld);
      m.matrixWorldInverse.copy(m.matrixWorld).invert();
      m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false;
      this.scene.overrideMaterial = this.below;
      r.setRenderTarget(this.back);
      r.clear(true, true, false);
      r.render(this.scene, m);
      u.uMVP.value.multiplyMatrices(m.projectionMatrix, m.matrixWorldInverse);
      u.uInvM.value.copy(u.uMVP.value).invert();
    }
    this.scene.overrideMaterial = null;
    this.quad.material = this.look(style);
    r.setRenderTarget(this.picture);
    r.render(this.stage, this.flat);
    if (style.glow) this.bloom(style.glowFrom ?? 0.62);
    // The pictures go down the drain with everything else.
    const draining = !onto && (this.drain.z !== 0 || this.drain.w > 0);
    if (draining) { r.setRenderTarget(this.picture); r.render(this.sheets, camera); }
    this.finish.uniforms.uShape.value = this.front.width / this.front.height;
    this.quad.material = this.finish;
    r.setRenderTarget(onto);
    r.render(this.stage, this.flat);
    if (!onto && !draining) r.render(this.sheets, camera);
  }

  dispose() {
    for (const t of [this.front, this.back, this.picture, this.shade, this.still, ...this.glow]) t.dispose();
    this.looks.forEach((m) => m.dispose());
    this.facts.dispose();
    this.below.dispose();
    this.finish.dispose();
    this.blur.dispose();
    this.world.field.dispose();
    this.world.zones.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
