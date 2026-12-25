import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js";
import { LineSegments2 } from "three/examples/jsm/lines/LineSegments2.js";
import { LineSegmentsGeometry } from "three/examples/jsm/lines/LineSegmentsGeometry.js";

export type V3 = [number, number, number];

export function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export type BuilderStyle = {
  /** Outline every hard edge, in this colour, or in the part's own colour ("self"). */
  edge?: string | "self";
  edgeWidth?: number;
  /** Fill used for every part when the outline carries the colour. */
  fill?: string;
  glow?: boolean;
  flat?: boolean;
  material: () => THREE.Material;
};

/**
 * Collects simple solids, then merges them into one mesh with vertex colours so
 * a whole city costs a couple of draw calls on a phone.
 */
export class Builder {
  private solids: THREE.BufferGeometry[] = [];
  private glows: THREE.BufferGeometry[] = [];
  private linePos: number[] = [];
  private lineCol: number[] = [];
  private matrix = new THREE.Matrix4();

  constructor(public style: BuilderStyle) {}

  at(x: number, y: number, z: number, ry: number, fn: () => void, scale = 1) {
    const saved = this.matrix.clone();
    this.matrix.multiply(
      new THREE.Matrix4().compose(
        new THREE.Vector3(x, y, z),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)),
        new THREE.Vector3(scale, scale, scale),
      ),
    );
    fn();
    this.matrix = saved;
  }

  add(geometry: THREE.BufferGeometry, color: string, opts: { glow?: boolean; edges?: boolean; fill?: string } = {}) {
    let g = geometry.index ? geometry.toNonIndexed() : geometry;
    for (const name of Object.keys(g.attributes)) if (name !== "position" && name !== "normal") g.deleteAttribute(name);
    if (!g.attributes.normal || this.style.flat) g.computeVertexNormals();
    g = g.applyMatrix4(this.matrix);
    const c = new THREE.Color(opts.glow ? color : (opts.fill ?? this.style.fill ?? color));
    const colors = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) colors.set([c.r, c.g, c.b], i);
    g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    (opts.glow ? this.glows : this.solids).push(g);
    if (this.style.edge && !opts.glow && opts.edges !== false) {
      const edges = new THREE.EdgesGeometry(g, 28);
      const line = new THREE.Color(this.style.edge === "self" ? color : this.style.edge);
      const pos = edges.attributes.position.array;
      for (let i = 0; i < pos.length; i += 3) {
        this.linePos.push(pos[i], pos[i + 1], pos[i + 2]);
        this.lineCol.push(line.r, line.g, line.b);
      }
    }
    return this;
  }

  line(a: V3, b: V3, color: string) {
    const c = new THREE.Color(color);
    for (const p of [a, b]) {
      const v = new THREE.Vector3(...p).applyMatrix4(this.matrix);
      this.linePos.push(v.x, v.y, v.z);
      this.lineCol.push(c.r, c.g, c.b);
    }
  }

  /** Box standing on y. */
  box(w: number, h: number, d: number, color: string, x = 0, y = 0, z = 0, ry = 0, opts = {}) {
    return this.add(new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0).rotateY(ry).translate(x, y, z), color, opts);
  }

  cyl(rt: number, rb: number, h: number, color: string, x = 0, y = 0, z = 0, seg = 18, opts = {}) {
    return this.add(new THREE.CylinderGeometry(rt, rb, h, seg).translate(x, y + h / 2, z), color, opts);
  }

  ball(r: number, color: string, x = 0, y = 0, z = 0, sy = 1, opts = {}) {
    return this.add(new THREE.SphereGeometry(r, 14, 10).scale(1, sy, 1).translate(x, y, z), color, opts);
  }

  dome(r: number, color: string, x = 0, y = 0, z = 0, sy = 1, seg = 18) {
    return this.add(
      new THREE.SphereGeometry(r, seg, 7, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, sy, 1).translate(x, y, z),
      color,
    );
  }

  /** Gable roof with the ridge along x. */
  gable(w: number, h: number, d: number, color: string, x = 0, y = 0, z = 0, ry = 0) {
    const shape = new THREE.Shape([new THREE.Vector2(-d / 2, 0), new THREE.Vector2(d / 2, 0), new THREE.Vector2(0, h)]);
    const g = new THREE.ExtrudeGeometry(shape, { depth: w, bevelEnabled: false });
    return this.add(g.translate(0, 0, -w / 2).rotateY(Math.PI / 2 + ry).translate(x, y, z), color);
  }

  pyramid(w: number, h: number, color: string, x = 0, y = 0, z = 0) {
    return this.add(new THREE.ConeGeometry(w / Math.SQRT2, h, 4).rotateY(Math.PI / 4).translate(x, y + h / 2, z), color);
  }

  /** Extruded outline facing +z. */
  plate(points: [number, number][], depth: number, color: string, x = 0, y = 0, z = 0, opts = {}) {
    const g = new THREE.ExtrudeGeometry(new THREE.Shape(points.map(([a, b]) => new THREE.Vector2(a, b))), {
      depth,
      bevelEnabled: false,
    });
    return this.add(g.translate(x, y, z), color, opts);
  }

  /** Round-headed opening, drawn as a thin plate. */
  arch(w: number, h: number, color: string, x: number, y: number, z: number, ry = 0, opts = {}) {
    const shape = new THREE.Shape();
    const r = w / 2;
    shape.moveTo(-r, 0).lineTo(-r, h - r).absarc(0, h - r, r, Math.PI, 0, true).lineTo(r, 0);
    const g = new THREE.ExtrudeGeometry(shape, { depth: 0.06, bevelEnabled: false, curveSegments: 6 });
    return this.add(g.rotateY(ry).translate(x, y, z), color, { edges: false, ...opts });
  }

  beam(a: V3, b: V3, thick: number, color: string, opts = {}) {
    const from = new THREE.Vector3(...a);
    const dir = new THREE.Vector3(...b).sub(from);
    const g = new THREE.BoxGeometry(thick, dir.length(), thick).translate(0, dir.length() / 2, 0);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()));
    return this.add(g.translate(from.x, from.y, from.z), color, opts);
  }

  finish(shadows = true) {
    const group = new THREE.Group();
    if (this.solids.length) {
      const mesh = new THREE.Mesh(mergeGeometries(this.solids), this.style.material());
      mesh.castShadow = shadows;
      mesh.receiveShadow = shadows;
      group.add(mesh);
    }
    if (this.glows.length) {
      group.add(
        new THREE.Mesh(
          mergeGeometries(this.glows),
          new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }),
        ),
      );
    }
    if (this.linePos.length) {
      const geometry = new LineSegmentsGeometry();
      geometry.setPositions(this.linePos);
      geometry.setColors(this.lineCol);
      const width = this.style.edgeWidth ?? 1.5;
      group.add(new LineSegments2(geometry, new LineMaterial({ vertexColors: true, linewidth: width })));
      if (this.style.glow) {
        const halo = new LineMaterial({ vertexColors: true, linewidth: width * 5, transparent: true, opacity: 0.13, depthWrite: false });
        halo.blending = THREE.AdditiveBlending;
        group.add(new LineSegments2(geometry, halo));
      }
    }
    return group;
  }
}
