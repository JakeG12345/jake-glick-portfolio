"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MapIcon, X } from "lucide-react";
import { contactLinks, experiences } from "../cityModel";
import { projectImageSrc } from "../data/projects";
import siteData from "../data/site.json";
import { oldProjects } from "../explore/stops";
import { schoolProjects, stopInfo } from "../sydney/stops";
import Chart, { onChart, type Pin } from "./Chart";
import type { Saved, Walk } from "./engine";
import { buildPlaces } from "./places";
import styles from "./walk.module.css";

const KEEP = "walk";
const stones = oldProjects.map((p) => p.color);
const wall = [...new Set([...(stopInfo.find((s) => s.id === "project-graveyard")?.images ?? []), ...oldProjects.map(projectImageSrc)])].filter((src) => !src.endsWith(".svg")).slice(0, 12);
const { places } = buildPlaces(stopInfo, stones);
const pins: Pin[] = places.map((p) => ({
  id: p.stop.id, title: p.stop.title, colour: p.colour, x: p.x, z: p.z, image: p.stop.images[0],
  cutout: p.pictured && p.stop.id !== "portfolio" ? `/walk/${p.stop.id}.webp` : undefined,
}));

function saved(): Saved | null {
  try {
    const old = JSON.parse(sessionStorage.getItem(KEEP) ?? "null");
    return old && Array.isArray(old.seen) && Array.isArray(old.at) ? old : null;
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

export default function Stroll() {
  const host = useRef<HTMLDivElement>(null);
  const side = useRef<HTMLElement>(null);
  const card = useRef<HTMLElement>(null);
  const marker = useRef<HTMLSpanElement>(null);
  const walk = useRef<Walk | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [moved, setMoved] = useState(false);
  const [near, setNear] = useState(-1);
  const [seen, setSeen] = useState<string[]>([]);
  const [map, setMap] = useState(false);
  const [more, setMore] = useState(false);
  const [bye, setBye] = useState(false);

  useEffect(() => {
    let live = true;
    const keep = () => { if (walk.current) sessionStorage.setItem(KEEP, JSON.stringify(walk.current.saved)); };
    Promise.all([import("./engine"), refreshGap()]).then(([{ Walk: Engine }, beat]) => {
      if (!live || !host.current) return;
      const old = saved();
      const next = new Engine(host.current, stopInfo, stones, wall, {
        near: (i) => { setNear(i); setMore(false); if (i >= 0) setMap(false); },
        seen: (ids) => { setSeen(ids); keep(); },
        moved: () => setMoved(true),
        pick: () => setMore(true),
        move: (x, z) => {
          if (!marker.current) return;
          const [u, v] = onChart(x, z);
          marker.current.style.left = `${(u * 100).toFixed(2)}%`;
          marker.current.style.top = `${(v * 100).toFixed(2)}%`;
        },
      }, old, beat);
      walk.current = next;
      if (old) { setSeen(old.seen); setMoved(true); }
      setReady(true);
      const wanted = new URLSearchParams(window.location.search).get("at");
      if (wanted) next.go(wanted);
    }).catch(() => {
      // No 3D on this device, or the connection dropped while loading.
      if (live) setFailed(true);
    });
    window.addEventListener("pagehide", keep);
    return () => {
      live = false;
      keep();
      window.removeEventListener("pagehide", keep);
      walk.current?.dispose();
      walk.current = null;
    };
  }, []);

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
  }, [near, more, ready, bye]);

  const go = useCallback((id: string) => { setMap(false); walk.current?.go(id); }, []);
  const fly = useCallback((x: number, z: number) => { setMap(false); walk.current?.fly({ x, z }); }, []);

  const stop = near >= 0 ? places[near]?.stop : null;
  const all = seen.length === places.length;
  const last = useMemo(() => all && !stop && !bye, [all, stop, bye]);
  const isMe = stop?.id === "portfolio";
  const isOld = stop?.id === "project-graveyard";
  const made = isOld ? oldProjects : stop?.id === "moriah-college" ? schoolProjects : [];

  const contacts = <p className={styles.links}>{contactLinks.map((link) => <a key={link.label} href={link.href}>{link.label}</a>)}</p>;

  return (
    <main className={styles.page} data-ready={ready} data-near={stop?.id ?? ""} data-seen={seen.length}>
      <div ref={host} className={styles.stage} role="img" aria-label="Sydney drawn in ink, with a small person hopping through it" />
      <div className={`${styles.veil} ${ready ? "" : styles.veilOn}`} aria-hidden />
      {failed && <p className={styles.failed}>The map could not start here. <Link href="/">See the projects instead</Link></p>}

      <header className={styles.top}>
        <Link href="/" className={styles.name}>{siteData.hero.name}</Link>
        <ul className={styles.wells} aria-label={`${seen.length} of ${places.length} places visited`}>
          {places.map((p) => <li key={p.stop.id} data-on={seen.includes(p.stop.id)} style={{ "--c": p.colour } as React.CSSProperties} />)}
        </ul>
      </header>

      {ready && !moved && (
        <p className={styles.hint}>
          <span className={styles.keys} aria-hidden><kbd>↑</kbd><kbd>←</kbd><kbd>↓</kbd><kbd>→</kbd></span>
          <span className={styles.forKeys}>Arrow keys to hop</span>
          <span className={styles.forTouch}>Drag to hop</span>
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
          <article ref={card} key={stop?.id ?? "end"} className={styles.card} data-more={more} style={{ "--c": stop ? places[near].colour : "#f3b53a" } as React.CSSProperties} aria-live="polite">
            <div className={styles.head}>
              <div>
                <h1>{stop ? stop.title : "That's all of it"}</h1>
                <p>{stop ? stop.year : siteData.hero.line}</p>
              </div>
              {stop
                ? <button className={styles.cta} onClick={() => setMore(!more)}>{more ? "Less" : "More"}</button>
                : <button className={styles.close} onClick={() => setBye(true)} aria-label="Close"><X size={18} aria-hidden /></button>}
            </div>
            {!stop && contacts}
            {stop && (
              <div className={styles.body}>
                {!made.length && !isMe && stop.images[0] && <Image src={stop.images[0]} alt="" width={828} height={520} />}
                {/* Nothing to show from a week at someone else's office, so the model stands in. */}
                {stop.id === "quantium-work-experience" && !stop.images.length && <Image className={styles.model} src="/walk/quantium-work-experience-large.webp" alt="" width={680} height={671} unoptimized />}
                <p>{stop.line}</p>
                {isMe && (
                  <>
                    <ul className={styles.jobs}>
                      {experiences.map((job) => <li key={job.company}><b>{job.company}</b><span>{job.date}</span></li>)}
                    </ul>
                    {contacts}
                  </>
                )}
                {stop.id === "idea-aid" && (
                  <div className={styles.grid}>
                    {siteData.courses.map((course) => (
                      <a key={course.name} href={course.href}><Image src={course.image} alt={course.name} width={320} height={240} /></a>
                    ))}
                  </div>
                )}
                {made.length > 0 && (
                  <div className={styles.grid}>
                    {made.map((p) => (
                      <a key={p.id} href={`/projects/${p.id}`}><Image src={projectImageSrc(p)} alt="" width={320} height={200} /><span>{p.title}</span></a>
                    ))}
                  </div>
                )}
                {stop.page && <p className={styles.links}><a href={stop.page}>Open project</a></p>}
              </div>
            )}
          </article>
        )}
      </aside>
    </main>
  );
}
