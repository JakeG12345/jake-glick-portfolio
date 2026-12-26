import * as THREE from "three";

// Paint fireworks over the Harbour Bridge, one burst in the colour of every
// place, then all of them at once. They are brush strokes and wet blots on the
// paper, drawn over the finished picture but behind anything that stands in front.

/** Just this side of the middle of the Bridge, as seen from the lookout. */
const OVER = new THREE.Vector3(-4.6, 0, -5.2);
/** Seconds until it all starts again. */
const ROUND = 15;
const RISE = 0.75;
const LIFE = 2.9;
const STROKES = 44;

const shared = `
  uniform float uTime, uPower, uWide; uniform vec2 uCanvas;
  in vec4 aAt; in vec4 aBurst; in vec3 aColour;
  out vec3 vC; out vec2 vP; out vec3 vL; out float vT;
  uniform vec3 uRight;
  const float RISE = ${RISE.toFixed(2)}, LIFE = ${LIFE.toFixed(2)};
  /** Seconds since this one went off. Negative while it is still climbing. */
  float age() { return mod(uTime - aBurst.x, ${ROUND.toFixed(1)}) - RISE; }
  vec3 centre() { return vec3(${OVER.x}, aAt.y, ${OVER.z}) + uRight * aAt.x * uWide; }
`;
const behind = `
  uniform sampler2D tD; uniform vec2 uCanvas;
  void hide() { if (gl_FragCoord.z > texture(tD, gl_FragCoord.xy / uCanvas).r + 0.00002) discard; }
`;

export class Fireworks {
  readonly group = new THREE.Group();
  private uniforms: Record<string, THREE.IUniform>;
  private started = -1;
  private stopped = -1;

  constructor(colours: string[], depth: THREE.IUniform, right: THREE.Vector3) {
    this.uniforms = { uTime: { value: 0 }, uPower: { value: 0 }, uWide: { value: 1 }, uCanvas: { value: new THREE.Vector2(1, 1) }, uPx: { value: 1 }, uRight: { value: right }, tD: depth };
    const rand = (() => { let s = 77; return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646; })();
    // [across, height, radius, moment, colour]
    const bursts = colours.map((hex, i) => {
      const side = i % 2 ? 1 : -1;
      return [side * (2 + ((i * 5) % 7) * 1.55), 6.9 + ((i * 3) % 5) * 1.05, 2.8 + ((i * 7) % 4) * 0.5, i * 0.62, hex] as const;
    });
    const all = colours.map((hex, i) => [-13 + (26 * (i + 0.5)) / colours.length, 6.3 + ((i * 5) % 6) * 1.05, 3.2 + ((i * 3) % 4) * 0.55, colours.length * 0.62 + 0.9 + ((i * 7) % 5) * 0.13, colours[(i * 5) % colours.length] ?? hex] as const);
    const shots = [...bursts, ...all];

    const at: number[] = [], burst: number[] = [], ink: number[] = [], way: number[] = [];
    const blotAt: number[] = [], blotBurst: number[] = [], blotInk: number[] = [];
    shots.forEach(([x, y, r, t, hex], k) => {
      const c = new THREE.Color().setStyle(hex, THREE.LinearSRGBColorSpace);
      for (let i = 0; i < STROKES + 1; i += 1) {
        // Evenly round a ball, with a little wobble. The last stroke is the way up.
        const up = 1 - (2 * (i + 0.5)) / STROKES;
        const turn = i * 2.39996 + rand() * 0.4;
        const flat = Math.sqrt(Math.max(0, 1 - up * up));
        const long = r * (0.82 + 0.26 * rand());
        at.push(x, y, r, rand());
        burst.push(t, k, i === STROKES ? 1 : 0, rand());
        ink.push(c.r, c.g, c.b);
        way.push(Math.cos(turn) * flat * long, up * long, Math.sin(turn) * flat * long);
      }
      blotAt.push(x, y, r, rand());
      blotBurst.push(t, k, 0, rand());
      blotInk.push(c.r, c.g, c.b);
    });

    const plane = (n: number, a: number[], b: number[], c: number[]) => {
      const g = new THREE.InstancedBufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3));
      g.setIndex([0, 1, 2, 0, 2, 3]);
      g.setAttribute("aAt", new THREE.InstancedBufferAttribute(new Float32Array(a), 4));
      g.setAttribute("aBurst", new THREE.InstancedBufferAttribute(new Float32Array(b), 4));
      g.setAttribute("aColour", new THREE.InstancedBufferAttribute(new Float32Array(c), 3));
      g.instanceCount = n;
      return g;
    };
    const strokes = plane(shots.length * (STROKES + 1), at, burst, ink);
    strokes.setAttribute("aWay", new THREE.InstancedBufferAttribute(new Float32Array(way), 3));

    const material = (vertexShader: string, fragmentShader: string) => new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, uniforms: this.uniforms, vertexShader, fragmentShader,
    });

    const blots = new THREE.Mesh(plane(shots.length, blotAt, blotBurst, blotInk), material(`${shared}
      void main() {
        float t = age();
        float open = 1.0 - exp(-2.6 * max(t, 0.0));
        float size = aAt.z * (0.35 + 0.95 * open);
        vec4 c = viewMatrix * vec4(centre(), 1.0);
        vec2 q = vec2(position.x * 2.0 - 1.0, position.y);
        c.xy += q * size * step(0.0, t);
        vC = aColour; vP = q; vT = t; vL = vec3(aAt.w * 40.0, uPower, 0.0);
        gl_Position = projectionMatrix * c;
      }`, `${behind}
      in vec3 vC; in vec2 vP; in vec3 vL; in float vT; out vec4 o;
      float h(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
      float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        hide();
        float r = length(vP) + 0.34 * (n(vP * 3.1 + vL.x) - 0.5) + 0.12 * (n(vP * 9.0 - vL.x) - 0.5);
        float edge = smoothstep(0.86, 0.78, r);
        // Paint gathers at the rim as it dries.
        float rim = smoothstep(0.52, 0.8, r) * edge;
        float a = (0.2 + 0.2 * rim + 0.1 * (n(vP * 5.0 + vL.x * 2.0) - 0.5)) * edge;
        o = vec4(vC, a * vL.y * smoothstep(2.9, 1.1, vT) * smoothstep(0.0, 0.12, vT));
        if (o.a < 0.004) discard;
      }`));

    const lines = new THREE.Mesh(strokes, material(`${shared}
      uniform float uPx;
      in vec3 aWay;
      void main() {
        float t = age(), s = t / LIFE;
        vec3 c = centre(), head, tail;
        float wide;
        if (aBurst.z > 0.5) {
          // Climbing, with a short tail.
          float k = clamp(1.0 + t / RISE, 0.0, 1.0), e = 1.0 - (1.0 - k) * (1.0 - k);
          vec3 from = vec3(${OVER.x}, 0.6, ${OVER.z}) + uRight * aAt.x * uWide * 0.7;
          head = mix(from, c, e);
          tail = mix(from, c, max(0.0, e - 0.16));
          wide = 2.6 * step(t, 0.0) * step(-RISE + 0.01, t);
        } else {
          float a = max(t, 0.0), b = max(t - 0.16 - 0.22 * t, 0.0);
          vec3 drop = vec3(0.0, -0.42, 0.0);
          head = c + aWay * (1.0 - exp(-2.9 * a)) + drop * a * a;
          tail = c + aWay * (1.0 - exp(-2.9 * b)) + drop * b * b;
          wide = mix(4.6, 2.4, aBurst.w) * step(0.0, t) * (1.0 - smoothstep(0.45, 1.0, s));
        }
        vec4 p = projectionMatrix * viewMatrix * vec4(head, 1.0), q = projectionMatrix * viewMatrix * vec4(tail, 1.0);
        vec2 A = p.xy / p.w * uCanvas * 0.5, B = q.xy / q.w * uCanvas * 0.5;
        vec2 d = A - B; float l = length(d); d = l > 0.01 ? d / l : vec2(0.0, 1.0);
        float r = wide * uPx * uPower;
        vec2 at = mix(B - d * r, A + d * r, position.x) + vec2(-d.y, d.x) * r * position.y;
        vec4 z = mix(q, p, position.x);
        gl_Position = vec4(at / (uCanvas * 0.5) * z.w, z.z, z.w);
        if (r < 0.2) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        vC = aColour; vP = vec2(mix(-r, l + r, position.x), position.y * r); vL = vec3(l, r, aBurst.w); vT = s;
      }`, `${behind}
      in vec3 vC; in vec2 vP; in vec3 vL; in float vT; out vec4 o;
      void main() {
        hide();
        // A stroke that starts thin and ends in a drop.
        float k = clamp(vP.x / max(vL.x, 0.001), 0.0, 1.0);
        float d = length(vec2(vP.x - k * vL.x, vP.y)) - vL.y * mix(0.18, 0.96, k * k);
        float a = clamp(0.5 - d, 0.0, 1.0);
        if (a < 0.01) discard;
        o = vec4(mix(vC, vC * 0.72, smoothstep(-1.6, 0.0, d) * 0.7), a);
      }`));
    for (const m of [blots, lines]) { m.frustumCulled = false; this.group.add(m); }
    this.group.visible = false;
  }

  get on() { return this.group.visible; }

  start(now: number) {
    this.started = now;
    this.stopped = -1;
    this.group.visible = true;
  }

  stop(now: number) {
    if (this.stopped < 0) this.stopped = now;
  }

  draw(now: number, canvas: HTMLCanvasElement, ratio: number, aspect: number) {
    if (!this.group.visible) return;
    const u = this.uniforms;
    const left = this.stopped < 0 ? 1 : 1 - (now - this.stopped) / 1.6;
    if (left <= 0) { this.group.visible = false; return; }
    u.uTime.value = now - this.started;
    u.uPower.value = left;
    u.uCanvas.value.set(canvas.width, canvas.height);
    u.uPx.value = ratio;
    // Closer together on a tall, narrow screen.
    u.uWide.value = Math.min(1, Math.max(0.42, aspect * 0.8));
  }

  dispose() {
    this.group.children.forEach((m) => { if (m instanceof THREE.Mesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } });
  }
}
