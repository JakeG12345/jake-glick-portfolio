"use client";

import Image from "next/image";
import { useMemo, useRef, useState, type MouseEvent, type PointerEvent, type RefObject } from "react";
import { LAND } from "../sydney/geo";
import styles from "./walk.module.css";

// The map at the side, drawn from the same coastline as the city itself.

const BOX = { x: -37, z: -37, size: 109 };
const at = (x: number, z: number) => ({ left: `${((x - BOX.x) / BOX.size) * 100}%`, top: `${((z - BOX.z) / BOX.size) * 100}%` });
/** The place in the city under a point on the map. */
const inCity = (e: { clientX: number; clientY: number }, box: DOMRect) => [BOX.x + ((e.clientX - box.left) / box.width) * BOX.size, BOX.z + ((e.clientY - box.top) / box.height) * BOX.size] as const;
/** A point in the city as a share of the map. */
const onChart = (x: number, z: number) => [(x - BOX.x) / BOX.size, (z - BOX.z) / BOX.size] as const;
/** Where the marker goes. They can hop a little further than the map shows, and then it waits at the edge. */
export const markerAt = (x: number, z: number) => {
  const [u, v] = onChart(x, z);
  return [Math.max(0.04, Math.min(0.96, u)), Math.max(0.1, Math.min(0.97, v))] as const;
};

const inBox = (v: number, from: number) => Math.max(from - 14, Math.min(from + BOX.size + 14, v));
const LANDS = LAND.map((ring) => {
  let last = "";
  let path = "";
  for (const p of ring) {
    const point = `${inBox(p.x, BOX.x).toFixed(1)} ${inBox(p.z, BOX.z).toFixed(1)}`;
    if (point !== last) path += `${path ? "L" : "M"}${point}`;
    last = point;
  }
  return `${path}Z`;
}).join("");

export type Pin = { id: string; title: string; /** The name on the map. */ short: string; colour: string; /** A cut-out picture of the place, or else a round photo. */ cutout?: string; /** Taller than anything else, on the map too. */ tall?: boolean; image?: string; /** Not a place, but the way through to the other city. */ way?: "down" | "up"; x: number; z: number };

/** The ground that is closer to one pin than to any other, with a hand-painted edge. */
function patch(pins: Pin[], i: number) {
  const [x0, z0, x1, z1] = [BOX.x - 9, BOX.z - 9, BOX.x + BOX.size + 9, BOX.z + BOX.size + 9];
  let ring: [number, number][] = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  const p = pins[i];
  for (const q of pins) {
    if (q === p) continue;
    const [nx, nz] = [q.x - p.x, q.z - p.z];
    const inside = ([x, z]: [number, number]) => (nx * (q.x + p.x) + nz * (q.z + p.z)) / 2 - x * nx - z * nz;
    ring = ring.flatMap((a, k): [number, number][] => {
      const b = ring[(k + 1) % ring.length];
      const [u, v] = [inside(a), inside(b)];
      const cut: [number, number] = [a[0] + ((b[0] - a[0]) * u) / (u - v || 1), a[1] + ((b[1] - a[1]) * u) / (u - v || 1)];
      return u >= 0 ? (v >= 0 ? [a] : [a, cut]) : v >= 0 ? [cut] : [];
    });
  }
  // The wobble depends only on where it is, so neighbours always meet.
  return ring.flatMap((a, k) => {
    const b = ring[(k + 1) % ring.length];
    const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.4) || 1;
    return Array.from({ length: n }, (_, j) => {
      const [x, z] = [a[0] + ((b[0] - a[0]) * j) / n, a[1] + ((b[1] - a[1]) * j) / n];
      return `${(x + 1.3 * Math.sin(z * 0.61 + 1) + 0.6 * Math.sin(z * 1.7 + x)).toFixed(1)},${(z + 1.3 * Math.sin(x * 0.57 + 4) + 0.6 * Math.sin(x * 1.9 - z)).toFixed(1)}`;
    });
  }).join(" ");
}

export default function Chart({ pins, seen, share, near, marker, onPin, onSpot, onCarry, onDrop }: {
  pins: Pin[];
  seen: string[];
  /** How much of their colour the visitor has, 0 to 1. */
  share: number;
  near: string | null;
  marker: RefObject<HTMLSpanElement | null>;
  onPin: (id: string) => void;
  onSpot: (x: number, z: number) => void;
  /** Pick the little person up off the map, and put them down again. */
  onCarry?: (x: number, z: number) => void;
  onDrop?: () => void;
}) {
  const click = (e: MouseEvent<SVGSVGElement>) => onSpot(...inCity(e, e.currentTarget.getBoundingClientRect()));
  /** The drag going on: where it began, how far the marker is from the finger, and whether it has them yet. */
  const grab = useRef<{ x: number; y: number; dx: number; dy: number; on: boolean } | null>(null);
  const dropped = useRef(false);
  /** The place whose picture they are being held over. */
  const [over, setOver] = useState<string | null>(null);
  const down = (e: PointerEvent<HTMLDivElement>) => {
    dropped.current = false;
    if (!onCarry || !e.isPrimary || e.button) return;
    const you = marker.current?.getBoundingClientRect();
    const [dx, dy] = you ? [you.left - e.clientX, you.top - e.clientY] : [0, 0];
    // Taken by the head, they stay where they are under the finger. From anywhere else they come to it, just above so that they can be seen.
    const held = Math.abs(dx) < 40 && dy > -26 && dy < 66;
    grab.current = { x: e.clientX, y: e.clientY, dx: held ? dx : 0, dy: held ? dy : e.pointerType === "mouse" ? 0 : -22, on: false };
  };
  const drag = (e: PointerEvent<HTMLDivElement>) => {
    const g = grab.current;
    if (!g || !e.isPrimary) return;
    if (!g.on && Math.hypot(e.clientX - g.x, e.clientY - g.y) < 7) return;
    if (!g.on) { g.on = true; e.currentTarget.setPointerCapture(e.pointerId); e.currentTarget.dataset.held = "true"; }
    const box = e.currentTarget.getBoundingClientRect();
    // Held over the picture of a place, they snap to it.
    let to: Pin | null = null;
    let reach = (e.currentTarget.querySelector("button")?.offsetWidth ?? 0) / 2;
    for (const p of pins) {
      const [u, v] = onChart(p.x, p.z);
      const far = Math.hypot(box.left + u * box.width - e.clientX, box.top + v * box.height - e.clientY);
      if (far < reach) { reach = far; to = p; }
    }
    setOver(to?.id ?? null);
    onCarry?.(...(to ? [to.x, to.z] as const : inCity({ clientX: e.clientX + g.dx, clientY: e.clientY + g.dy }, box)));
  };
  const up = (e: PointerEvent<HTMLDivElement>) => {
    if (grab.current?.on) { dropped.current = true; onDrop?.(); }
    grab.current = null;
    setOver(null);
    delete e.currentTarget.dataset.held;
  };
  const patches = useMemo(() => pins.map((_, i) => patch(pins, i)), [pins]);
  return (
    <div
      className={styles.chart}
      onPointerDown={down}
      onPointerMove={drag}
      onPointerUp={up}
      onPointerCancel={up}
      // The end of a drag is not a click on whatever is under it.
      onClickCapture={(e) => { if (dropped.current) { dropped.current = false; e.stopPropagation(); } }}
    >
      <svg viewBox={`${BOX.x} ${BOX.z} ${BOX.size} ${BOX.size}`} onClick={click} aria-hidden>
        <defs>
          <path id="walk-coast" d={LANDS} />
          <clipPath id="walk-land"><path d={LANDS} /></clipPath>
          {patches.map((points, i) => <clipPath key={i} id={`walk-patch-${i}`}><polygon points={points} /></clipPath>)}
        </defs>
        <g fill="none" strokeLinejoin="round">
          <use href="#walk-coast" stroke="#16203a" strokeOpacity="0.2" strokeWidth="7" />
          <use href="#walk-coast" stroke="#cde4ea" strokeWidth="6.3" />
          <use href="#walk-coast" stroke="#16203a" strokeOpacity="0.3" strokeWidth="3.7" />
          <use href="#walk-coast" stroke="#cde4ea" strokeWidth="3" />
        </g>
        <use href="#walk-coast" fill="#fbf7ee" />
        {/* Every place you visit soaks into the ground around it, until the whole map is painted. */}
        <g clipPath="url(#walk-land)">
          {pins.map((p, i) => (
            <g key={p.id} clipPath={`url(#walk-patch-${i})`}>
              <circle className={styles.soak} cx={p.x} cy={p.z} r="62" fill={p.colour} data-on={seen.includes(p.id)} />
            </g>
          ))}
        </g>
        <use href="#walk-coast" fill="none" stroke="#16203a" strokeWidth="0.62" strokeLinejoin="round" />
      </svg>
      {/* The three things that say Sydney, in ink like the rest of the city. */}
      <Image className={styles.mark} style={{ ...at(-3.4, -6.2), width: "17%", rotate: "-56deg" }} src="/walk/bridge.webp" alt="" width={260} height={91} unoptimized draggable={false} />
      <Image className={styles.mark} style={{ ...at(4.6, 3.2), width: "14.5%" }} src="/walk/opera.webp" alt="" width={260} height={151} unoptimized draggable={false} />
      <Image className={styles.mark} style={{ ...at(-14.2, 23.4), width: "11.5%" }} src="/walk/tower.webp" alt="" width={198} height={260} unoptimized draggable={false} />
      {pins.map((p) => (
        <button
          key={p.id}
          className={styles.pin}
          style={{ ...at(p.x, p.z), "--c": p.colour } as React.CSSProperties}
          data-seen={seen.includes(p.id)}
          data-near={near === p.id}
          data-over={over === p.id}
          aria-label={seen.includes(p.id) ? `Go to ${p.title}` : `Go and find out what this is: ${p.title}`}
          onClick={() => onPin(p.id)}
        >
          {/* A question until they have been there. Then what it was, and its name. */}
          {!seen.includes(p.id) ? <b className={styles.what}>?</b> : p.cutout
            ? <Image className={styles.cutout} data-tall={p.tall} src={p.cutout} alt="" width={100} height={100} unoptimized draggable={false} />
            : <span className={styles.round}>{p.image && <Image src={p.image} alt="" width={96} height={96} draggable={false} />}</span>}
          {seen.includes(p.id) && <small className={styles.short}><span>{p.short}</span></small>}
        </button>
      ))}
      {/* You, with as much colour as you have picked up, and which way you are looking. */}
      <span ref={marker} className={styles.you} aria-hidden>
        <svg viewBox="-20 -40 40 40" className={styles.sight}><path d="M0 0-15-34Q0-42 15-34Z" /></svg>
        <Image src="/walk/head-blank.webp" alt="" width={100} height={97} unoptimized />
        <Image src="/walk/head-full.webp" alt="" width={100} height={97} unoptimized style={{ opacity: share }} />
      </span>
    </div>
  );
}
