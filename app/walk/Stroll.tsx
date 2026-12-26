"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Images, LayoutGrid, MapIcon, Pointer, X } from "lucide-react";
import { contactLinks } from "../cityModel";
import siteData from "../data/site.json";
import { LIST } from "../home";
import Chart, { onChart, type Pin } from "./Chart";
import type { Saved, Walk } from "./engine";
import Mark from "./Mark";
import Pictures, { Look, MANY } from "./Pictures";
import { buildPlaces } from "./places";
import { shotsOf, type Shot } from "./shots";
import { linksOf, oldProjects, stopInfo } from "./stops";
import styles from "./walk.module.css";

const KEEP = "walk";
const stones = oldProjects.map((p) => p.color);
const wall = shotsOf("project-graveyard").map((shot) => shot.src).filter((src) => !src.endsWith(".svg")).slice(0, 12);
const { places } = buildPlaces(stopInfo, stones);
const pictures = new Map<string, Shot[]>(places.map((p) => [p.stop.id, shotsOf(p.stop.id)]));
const NONE: Shot[] = [];
/** Round the colour wheel from red, for a paint box in rainbow order. */
const hue = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return (Math.atan2(Math.sqrt(3) * (g - b), 2 * r - g - b) + Math.PI * 2) % (Math.PI * 2);
};
const wells = [...places].sort((a, b) => hue(a.colour) - hue(b.colour));
/** What to open for a place: the wall if it has a lot of pictures, or else the first one. */
const opening = (id = "") => { const n = pictures.get(id)?.length ?? 0; return n > MANY ? "wall" : n ? 0 : null; };
const pins: Pin[] = places.map((p) => ({
  id: p.stop.id, title: p.stop.title, colour: p.colour, x: p.x, z: p.z, image: p.stop.images[0],
  cutout: p.pictured && p.stop.id !== "portfolio" ? `/walk/${p.stop.id}.webp` : undefined,
}));

function saved(): Saved | null {
  try {
    const old = JSON.parse(sessionStorage.getItem(KEEP) ?? "null");
    // Only places that are still on the map.
    return old && Array.isArray(old.seen) && Array.isArray(old.at) ? { ...old, seen: places.map((p) => p.stop.id).filter((id) => old.seen.includes(id)) } : null;
  } catch { return null; }
}

/** Milliseconds between screen refreshes while nothing is drawn. Low Power Mode halves the rate, which is not slowness. */
const refreshGap = () => new Promise<number>((done) => {
  const times: number[] = [];
  const count = (now: number) => {
    if (times.push(now) < 9) requestAnimationFrame(count);
    else done(times.slice(1).map((t, i) => t - times[i]).sort((a, b) => a - b)[2]);
  };
  requestAnimationFrame(count);
});

const Links = ({ links, always }: { links: { label: string; href: string }[]; always: boolean }) => (
  <p className={styles.links} data-always={always}>{links.map((link) => <Mark key={link.href} href={link.href} label={link.label} />)}</p>
);

export default function Stroll() {
  const host = useRef<HTMLDivElement>(null);
  const side = useRef<HTMLElement>(null);
  const card = useRef<HTMLElement>(null);
  const marker = useRef<HTMLSpanElement>(null);
  const walk = useRef<Walk | null>(null);
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [moved, setMoved] = useState(false);
  const [near, setNear] = useState(-1);
  const [seen, setSeen] = useState<string[]>([]);
  const [map, setMap] = useState(false);
  /** The full-screen pictures: which one, or the whole wall. */
  const [look, setLook] = useState<number | "wall" | null>(null);
  /** Everything has been seen: the last card is on its way, or has been closed. */
  const [party, setParty] = useState(false);

  useEffect(() => {
    let live = true;
    const keep = () => { if (walk.current) sessionStorage.setItem(KEEP, JSON.stringify(walk.current.saved)); };
    Promise.all([import("./engine"), refreshGap()]).then(([{ Walk: Engine }, beat]) => {
      if (!live || !host.current) return;
      const old = saved();
      const next = new Engine(host.current, stopInfo, stones, wall, {
        near: (i) => { setNear(i); if (i >= 0) setMap(false); },
        seen: (ids) => { setSeen(ids); keep(); },
        moved: () => setMoved(true),
        pick: (i) => setLook(opening(places[i]?.stop.id)),
        party: () => setParty(true),
        move: (x, z) => {
          if (!marker.current) return;
          const [u, v] = onChart(x, z);
          marker.current.style.left = `${(u * 100).toFixed(2)}%`;
          marker.current.style.top = `${(v * 100).toFixed(2)}%`;
        },
      }, old, beat);
      walk.current = next;
      if (old) { setSeen(old.seen); setMoved(true); setParty(old.seen.length === places.length); }
      setReady(true);
      const wanted = new URLSearchParams(window.location.search).get("at");
      if (wanted) next.go(wanted);
    }).catch(() => {
      if (!live) return;
      setFailed(true);
      // No 3D on this device at all: the list shows the same things.
      if (!document.createElement("canvas").getContext("webgl2")) router.replace(LIST);
    });
    window.addEventListener("pagehide", keep);
    return () => {
      live = false;
      keep();
      window.removeEventListener("pagehide", keep);
      walk.current?.dispose();
      walk.current = null;
    };
  }, [router]);

  // Tell the camera which part of the screen is covered.
  useEffect(() => {
    const measure = () => {
      const wide = window.matchMedia("(min-width: 900px)").matches;
      const [w, h] = [window.innerWidth, window.innerHeight];
      const right = wide && side.current ? w - side.current.getBoundingClientRect().left : 0;
      const bottom = !wide && card.current ? Math.min(h * 0.5, h - card.current.getBoundingClientRect().top) : 0;
      walk.current?.setInset(right, bottom);
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [near, ready, party]);

  useEffect(() => { walk.current?.rest(look !== null); }, [look]);

  const go = useCallback((id: string) => { setMap(false); walk.current?.go(id); }, []);
  const fly = useCallback((x: number, z: number) => { setMap(false); walk.current?.fly({ x, z }); }, []);

  const stop = near >= 0 ? places[near]?.stop : null;
  const last = party && !stop;
  const shots = (stop && pictures.get(stop.id)) || NONE;
  const links = !stop ? [] : stop.id === "portfolio" ? contactLinks : linksOf(stop.id);

  return (
    <main className={styles.page} data-ready={ready} data-near={stop?.id ?? ""} data-seen={seen.length}>
      <div ref={host} className={styles.stage} role="img" aria-label="Sydney drawn in ink, with a small person hopping through it" />
      <div className={`${styles.veil} ${ready ? "" : styles.veilOn}`} aria-hidden>
        {!failed && <Image className={styles.hopper} src="/walk/head-blank.webp" alt="" width={100} height={97} unoptimized priority />}
      </div>
      {failed && <p className={styles.failed}>The map could not start here. <Link href={LIST}>See the projects instead</Link></p>}

      <header className={styles.top}>
        <h1 className={styles.name}>{siteData.hero.name}</h1>
        <ul className={styles.wells} style={{ "--across": wells.length > 9 ? Math.ceil(wells.length / 2) : wells.length } as React.CSSProperties} aria-label={`${seen.length} of ${places.length} places visited`}>
          {wells.map((p) => <li key={p.stop.id} data-on={seen.includes(p.stop.id)} style={{ "--c": p.colour } as React.CSSProperties} />)}
        </ul>
        {/* For anyone in a hurry. Fetched ahead only once the city has loaded. */}
        <Link href={LIST} className={styles.all} prefetch={ready ? null : false} aria-label="All projects" title="All projects"><LayoutGrid size={22} aria-hidden /></Link>
      </header>

      {ready && !moved && (
        <p className={styles.hint} role="img" aria-label="Hop with the arrow keys, or drag with a finger">
          <span className={styles.keys}><kbd>↑</kbd><kbd>←</kbd><kbd>↓</kbd><kbd>→</kbd></span>
          <span className={styles.finger}><Pointer size={38} strokeWidth={1.6} /></span>
        </p>
      )}

      <aside ref={side} className={styles.side} data-map={map}>
        <div className={styles.fold}>
          <Chart pins={pins} seen={seen} near={stop?.id ?? null} marker={marker} onPin={go} onSpot={fly} />
          <button className={styles.unfold} onClick={() => setMap(!map)} aria-expanded={map} aria-label={map ? "Close the map" : "Open the map"}>
            {map ? <X size={18} aria-hidden /> : <MapIcon size={16} aria-hidden />}
          </button>
        </div>
        {(stop || last) && (
          <article ref={card} key={stop?.id ?? "end"} className={styles.card} data-end={!stop} style={{ "--c": stop ? places[near].colour : "#f3b53a" } as React.CSSProperties} aria-live="polite">
            {shots.length > 0 && <Pictures shots={shots} onPick={setLook} />}
            {stop ? (
              <div className={styles.head}>
                {shots.length > 0 && <Image className={styles.thumb} data-cutout={shots[0].cutout} src={shots[0].src} alt="" width={160} height={120} />}
                <div className={styles.title}>
                  <h2>{stop.title}</h2>
                  <p>{stop.year.replace(/\s*-\s*/, "–")}</p>
                </div>
                {links.length > 0 && <Links links={links} always={!shots.length} />}
                {shots.length > 0 && <button className={styles.open} onClick={() => setLook(opening(stop.id))} aria-label={`Pictures of ${stop.title}`}><Images size={24} aria-hidden /></button>}
              </div>
            ) : (
              <div className={styles.end}>
                <button onClick={() => walk.current?.celebrate()} aria-label="Fireworks again"><Image src="/walk/figure.webp" alt="" width={263} height={460} unoptimized /></button>
                <div>
                  <h2>Say hi</h2>
                  <Links links={contactLinks} always />
                </div>
                <button className={styles.close} onClick={() => setParty(false)} aria-label="Close"><X size={18} aria-hidden /></button>
              </div>
            )}
            {stop?.id === "portfolio" && <p className={styles.line}>{stop.line}</p>}
          </article>
        )}
      </aside>
      {look !== null && <Look shots={shots} from={look === "wall" ? null : look} onClose={() => setLook(null)} />}
    </main>
  );
}
