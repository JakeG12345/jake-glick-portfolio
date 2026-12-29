import * as THREE from "three";
import type { StopInfo } from "../explore/geography";
import { imageUrl } from "./url";

// Real screenshots, drawn over the finished picture at full sharpness.

/** One screenshot, or several side by side, on a canvas of the right shape. */
export function pictureTexture(stop: Pick<StopInfo, "color" | "images" | "district">, changed: () => void, [W, H]: readonly [number, number] = [1200, 750], most = 6) {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext("2d")!;
  c.fillStyle = stop.color;
  c.fillRect(0, 0, W, H);
  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = 4;
  const count = Math.min(most, stop.images.length);
  const many = count > 1;
  const across = count > 6 ? 4 : count > 4 ? 3 : many ? 2 : 1;
  const [w, h] = [W / across, H / Math.max(1, Math.ceil(count / across))];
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
    // Lost on the way: ask again a few times, a little later each time.
    let tries = 0;
    image.onerror = () => { if (++tries < 4) setTimeout(() => { image.src = imageUrl(src, count); }, 700 * 3 ** tries); };
    image.src = imageUrl(src, count);
  });
  return texture;
}

/** Shows a picture wherever nothing in the city stands in front of it. `depth` is how far away the city is at each pixel. Down in the dark, `uDim` leaves less of it to see. */
export function pictureMaterial(map: THREE.Texture, depth: THREE.IUniform) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    uniforms: { map: { value: map }, tD: depth, uCanvas: { value: new THREE.Vector2() }, uDim: { value: 1 } },
    vertexShader: "out vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `
      in vec2 vUv; out vec4 o; uniform sampler2D map, tD; uniform vec2 uCanvas; uniform float uDim;
      void main() {
        float d = texture(tD, gl_FragCoord.xy / uCanvas).r;
        if (gl_FragCoord.z > d + 0.00003) discard;
        vec2 e = min(vUv, 1.0 - vUv) / max(fwidth(vUv), vec2(1e-5));
        o = vec4(texture(map, vUv).rgb * uDim, clamp(min(e.x, e.y) + 0.3, 0.0, 1.0));
      }`,
  });
}
