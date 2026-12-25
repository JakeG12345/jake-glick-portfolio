"use client";
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { Painter } from "../painter";
import { buildCity, sail } from "../city";
import { CLAY, STYLES } from "../styles";

export default function Lab() {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const t0 = performance.now();
    const city = buildCity();
    const t1 = performance.now();
    let tris = 0;
    city.group.traverse((o) => { if (o instanceof THREE.Mesh) tris += o.geometry.index!.count / 3; });
    const painter = new Painter({ city: city.group, field: city.field, zones: city.zones });
    host.current!.appendChild(painter.renderer.domElement);
    const camera = new THREE.PerspectiveCamera(45, 1, 0.4, 600);
    const all = [CLAY, ...STYLES];
    const draw = (eye: number[], look: number[], fov = 45, id = "clay", time = 0, sun = 305) => {
      painter.bearing = sun;
      const { innerWidth: w, innerHeight: h } = window;
      painter.resize(w, h, window.devicePixelRatio);
      camera.aspect = w / h; camera.fov = fov; camera.updateProjectionMatrix();
      camera.position.set(eye[0], eye[1], eye[2]); camera.lookAt(look[0], look[1], look[2]);
      sail(city.boats, time);
      painter.render(all.find((s) => s.id === id) ?? CLAY, camera, time);
    };
    console.log("lab", `city ${(t1 - t0).toFixed(0)}ms, triangles ${tris}`);
    Object.assign(window, { draw });
  }, []);
  return <div ref={host} style={{ position: "fixed", inset: 0, background: "#222" }} />;
}
