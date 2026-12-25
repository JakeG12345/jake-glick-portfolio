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
  sun: [number, number, number];
  /** Draw the city a second time from below for the water to reflect. */
  mirror?: boolean;
  /** Fraction of full resolution, for styles that want big pixels. */
  scale?: number;
  /** GLSL: vec3 paint(Surf s, vec2 uv, vec3 ray) */
  glsl: string;
  uniforms?: Record<string, THREE.IUniform>;
  /** Finishing pass on the finished picture. */
  soft?: number;
  ui: { bg: string; fg: string; accent: string; ink: string; sky: string; radius: string; border: string; font: string; shadow?: string };
};

const triangle = new THREE.BufferGeometry();
triangle.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));

const facts = (clip: boolean) =>
  new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    side: THREE.DoubleSide,
    vertexShader: `
      in vec4 info;
      out vec3 vN; out vec3 vW; out vec2 vUv; flat out vec2 vId;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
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
      in vec3 vN; in vec3 vW; in vec2 vUv; flat in vec2 vId;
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
  private facts = facts(false);
  private below = facts(true);
  private quad = new THREE.Mesh(triangle);
  private flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private stage = new THREE.Scene();
  private front = target(2, 2);
  private back = target(2, 2);
  private picture = new THREE.WebGLRenderTarget(2, 2, { depthBuffer: false });
  private sunCam = new THREE.OrthographicCamera(-64, 64, 64, -64, 1, 260);
  private shade: THREE.WebGLRenderTarget;
  private caster = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });
  private mirrorCam = new THREE.PerspectiveCamera();
  private looks = new Map<string, THREE.ShaderMaterial>();
  private finish: THREE.ShaderMaterial;
  private size = { w: 2, h: 2, ratio: 1 };
  private shadowFor = "";
  readonly uniforms: Record<string, THREE.IUniform>;

  constructor(private world: World) {
    this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance", alpha: false, stencil: false });
    this.renderer.autoClear = false;
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.renderer.setClearColor(0x000000, 0);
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
      uSunVP: { value: new THREE.Matrix4() }, uEye: { value: new THREE.Vector3() }, uSun: { value: new THREE.Vector3() },
      uRes: { value: new THREE.Vector2() }, uPx: { value: 1 }, uTime: { value: 0 }, uFar: { value: 600 }, uNear: { value: 0.4 },
      uGrid: { value: new THREE.Vector4(GRID.x, GRID.z, GRID.size, GRID.n) }, uGlow: { value: 0 },
      uZoneAt: { value: Array.from({ length: 4 }, () => new THREE.Vector4()) },
      uZoneCol: { value: Array.from({ length: 4 }, () => new THREE.Color()) },
    };
    this.finish = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      depthTest: false,
      depthWrite: false,
      uniforms: { tP: { value: this.picture.texture }, uTexel: { value: new THREE.Vector2() }, uSoft: { value: 1 }, uSplit: { value: 0 } },
      vertexShader: "out vec2 uv0; void main(){ uv0 = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }",
      // A small edge smoother, after Timothy Lottes' FXAA.
      fragmentShader: `
        precision highp float; in vec2 uv0; out vec4 o; uniform sampler2D tP; uniform vec2 uTexel; uniform float uSoft;
        float l(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
        void main() {
          vec3 m = texture(tP, uv0).rgb;
          if (uSoft < 0.5) { o = vec4(m, 1.0); return; }
          float a = l(texture(tP, uv0 + vec2(-1.0, -1.0) * uTexel).rgb), b = l(texture(tP, uv0 + vec2(1.0, -1.0) * uTexel).rgb);
          float c = l(texture(tP, uv0 + vec2(-1.0, 1.0) * uTexel).rgb), d = l(texture(tP, uv0 + vec2(1.0, 1.0) * uTexel).rgb);
          float k = l(m), lo = min(k, min(min(a, b), min(c, d))), hi = max(k, max(max(a, b), max(c, d)));
          vec2 dir = vec2(-((a + b) - (c + d)), (a + c) - (b + d));
          float cut = max((a + b + c + d) * 0.25 * 0.125, 1.0 / 128.0);
          dir = clamp(dir / (min(abs(dir.x), abs(dir.y)) + cut), -8.0, 8.0) * uTexel;
          vec3 p = 0.5 * (texture(tP, uv0 - dir / 6.0).rgb + texture(tP, uv0 + dir / 6.0).rgb);
          vec3 q = p * 0.5 + 0.25 * (texture(tP, uv0 - dir * 0.5).rgb + texture(tP, uv0 + dir * 0.5).rgb);
          float t = l(q);
          o = vec4(t < lo || t > hi ? p : q, 1.0);
        }`,
    });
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
    const k = this.size.ratio * (style.scale ?? 1);
    const [w, h] = [Math.max(2, Math.round(this.size.w * k)), Math.max(2, Math.round(this.size.h * k))];
    if (this.front.width !== w || this.front.height !== h) {
      this.front.setSize(w, h);
      this.picture.setSize(w, h);
    }
    const filter = style.scale && style.scale < 0.6 ? THREE.NearestFilter : THREE.LinearFilter;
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
  }

  /** Shadows only change with the sun, so they are drawn once per style. */
  private shadows(style: StyleDef) {
    if (this.shadowFor === style.id) return;
    this.shadowFor = style.id;
    const dir = new THREE.Vector3(...style.sun).normalize();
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

  redrawShadows() {
    this.shadowFor = "";
  }

  render(style: StyleDef, camera: THREE.PerspectiveCamera, time: number) {
    const { renderer: r, uniforms: u } = this;
    this.fit(style);
    this.shadows(style);
    camera.updateMatrixWorld();
    u.uTime.value = time;
    u.uEye.value.copy(camera.position);
    u.uNear.value = camera.near;
    u.uFar.value = camera.far;
    u.uVP.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    u.uInv.value.copy(u.uVP.value).invert();
    this.scene.overrideMaterial = this.facts;
    r.setRenderTarget(this.front);
    r.clear(true, true, false);
    r.render(this.scene, camera);
    if (style.mirror) {
      const m = this.mirrorCam;
      m.copy(camera, false);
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
    this.quad.material = this.finish;
    r.setRenderTarget(null);
    r.render(this.stage, this.flat);
    r.render(this.sheets, camera);
  }

  dispose() {
    for (const t of [this.front, this.back, this.picture, this.shade]) t.dispose();
    this.looks.forEach((m) => m.dispose());
    this.facts.dispose();
    this.below.dispose();
    this.finish.dispose();
    this.world.field.dispose();
    this.world.zones.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
