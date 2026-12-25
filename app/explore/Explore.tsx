"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { ArrowLeft, ArrowRight, Binoculars, ChevronDown, CircleDot, Plane, Rotate3d, TramFront, X } from "lucide-react";
import { contactLinks, experiences } from "../cityModel";
import { projectImageSrc } from "../data/projects";
import siteData from "../data/site.json";
import { MAPS } from "./maps";
import type { Explorer, Report } from "./engine";
import { districtInfo, oldProjects, stopInfo } from "./stops";
import type { ViewId } from "./views";
import styles from "./explore.module.css";

const VIEWS: { id: ViewId; letter: string; name: string; about: string; hint: string; Icon: typeof Plane }[] = [
  { id: "fly", letter: "A", name: "Fly", about: "One long flight. Swipe or scroll to move it.", hint: "Swipe up to fly", Icon: Plane },
  { id: "model", letter: "B", name: "Spin", about: "The city on a turntable. Tap a district to go in.", hint: "Drag to spin, tap to go in", Icon: Rotate3d },
  { id: "ride", letter: "C", name: "Ride", about: "Ride along the ground. It stops at each place for you.", hint: "Press Go", Icon: TramFront },
  { id: "lookout", letter: "D", name: "Look", about: "Stand in the middle. Whatever you look at zooms in.", hint: "Drag to look around", Icon: Binoculars },
  { id: "ball", letter: "E", name: "Ball", about: "The soccer ball, one district at a time.", hint: "Drag to roll onto a ring", Icon: CircleDot },
];

const SHORT: Record<string, string> = { about: "About", flagship: "Projects", education: "Education", old: "Old" };

export default function Explore() {
  const host = useRef<HTMLDivElement>(null);
  const engine = useRef<Explorer | null>(null);
  const [map, setMap] = useState(0);
  const [view, setView] = useState(0);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [veil, setVeil] = useState(true);
  const [picker, setPicker] = useState<"map" | "view" | null>(null);
  const [report, setReport] = useState<Report>({ stop: -1, district: null, found: [] });
  const [more, setMore] = useState(false);
  const [hint, setHint] = useState(true);

  useEffect(() => {
    let live = true;
    const query = new URLSearchParams(window.location.search);
    const m = Math.min(4, Math.max(0, Number(query.get("map") ?? 1) - 1 || 0));
    const v = Math.max(0, VIEWS.findIndex((x) => x.letter === query.get("view")?.toUpperCase()));
    import("./engine").then(({ Explorer: Engine }) => {
      if (!live || !host.current) return;
      try {
        const next = new Engine(host.current, stopInfo, districtInfo, (r) => {
          setReport(r);
          setMore(false);
        });
        next.setView(VIEWS[v].id);
        next.setMap(MAPS[m]);
        engine.current = next;
        setMap(m);
        setView(v);
        setReady(true);
        setTimeout(() => live && setVeil(false), 120);
      } catch {
        setFailed(true);
      }
    });
    return () => {
      live = false;
      engine.current?.dispose();
      engine.current = null;
    };
  }, []);

  useEffect(() => {
    if (!hint || veil) return;
    const timer = setTimeout(() => setHint(false), 4500);
    return () => clearTimeout(timer);
  }, [hint, veil, view, map]);

  const remember = (m: number, v: number) => window.history.replaceState(null, "", `?map=${m + 1}&view=${VIEWS[v].letter}`);

  const chooseMap = useCallback((m: number) => {
    setPicker(null);
    if (m === map) return;
    setVeil(true);
    setMap(m);
    remember(m, view);
    // Let the veil paint before the new city is built.
    setTimeout(() => {
      engine.current?.setMap(MAPS[m]);
      setHint(true);
      setTimeout(() => setVeil(false), 90);
    }, 180);
  }, [map, view]);

  const chooseView = (v: number) => {
    setPicker(null);
    if (v === view) return;
    setView(v);
    setHint(true);
    remember(map, v);
    engine.current?.setView(VIEWS[v].id);
  };

  const theme = MAPS[map].theme;
  const vars = {
    "--sky": theme.sky, "--bg": theme.bg, "--fg": theme.fg, "--accent": theme.accent, "--accent-ink": theme.accentInk,
    "--radius": theme.radius, "--border": theme.border, "--font": theme.font,
  } as CSSProperties;
  const current = VIEWS[view];
  const stop = report.stop >= 0 ? stopInfo[report.stop] : null;
  const isOld = stop?.id === "project-graveyard";
  const isMe = stop?.id === "portfolio";

  return (
    <main className={styles.page} style={vars} data-stop={report.stop} data-ready={ready && !veil}>
      <div ref={host} className={styles.stage} aria-label={`${MAPS[map].name}: a 3D map of Sydney`} role="img" />
      {current.id === "lookout" && <div className={styles.scope} aria-hidden />}
      <div className={`${styles.veil} ${veil ? styles.veilOn : ""}`} aria-hidden />
      {failed && <p className={styles.failed}>This browser could not start 3D. <Link href="/">See the projects instead</Link></p>}

      <header className={styles.top}>
        <button className={styles.pick} onClick={() => setPicker(picker === "map" ? null : "map")} aria-expanded={picker === "map"}>
          <b>{map + 1}</b>
          <span><small>Map</small>{MAPS[map].name}</span>
          <ChevronDown size={16} aria-hidden />
        </button>
        <button className={styles.pick} onClick={() => setPicker(picker === "view" ? null : "view")} aria-expanded={picker === "view"}>
          <b>{current.letter}</b>
          <span><small>Experience</small>{current.name}</span>
          <ChevronDown size={16} aria-hidden />
        </button>
      </header>

      {picker && <button className={styles.shade} onClick={() => setPicker(null)} aria-label="Close" />}
      {picker === "map" && (
        <div className={styles.sheet} role="dialog" aria-label="Choose a map">
          {MAPS.map((m, i) => (
            <button key={m.id} onClick={() => chooseMap(i)} aria-pressed={i === map}>
              <Image src={`/explore/${m.id}.jpg`} alt="" width={240} height={150} />
              <span><strong>{i + 1}. {m.name}</strong>{m.about}</span>
            </button>
          ))}
        </div>
      )}
      {picker === "view" && (
        <div className={`${styles.sheet} ${styles.right}`} role="dialog" aria-label="Choose an experience">
          {VIEWS.map((v, i) => (
            <button key={v.id} onClick={() => chooseView(i)} aria-pressed={i === view}>
              <i><v.Icon size={26} aria-hidden /></i>
              <span><strong>{v.letter}. {v.name}</strong>{v.about}</span>
            </button>
          ))}
        </div>
      )}

      <div className={styles.bottom}>
        {hint && !stop && !veil && <p className={styles.hint}>{current.hint}</p>}
        {stop && (
          <article className={`${styles.card} ${more ? styles.open : ""}`} aria-live="polite">
            <div className={styles.head}>
              <div>
                <h1>{stop.title}</h1>
                <p>{stop.year}</p>
              </div>
              {more
                ? <button onClick={() => setMore(false)} aria-label="Close"><X size={18} aria-hidden /></button>
                : <button className={styles.cta} onClick={() => setMore(true)}>More</button>}
            </div>
            {more && (
              <div className={styles.body}>
                {!isOld && !isMe && stop.images[0] && <Image src={stop.images[0]} alt="" width={828} height={520} />}
                <p>{stop.line}</p>
                {isMe && (
                  <>
                    <ul className={styles.jobs}>
                      {experiences.map((job) => <li key={job.company}><b>{job.company}</b><span>{job.date}</span></li>)}
                    </ul>
                    <p className={styles.links}>{contactLinks.map((link) => <a key={link.label} href={link.href}>{link.label}</a>)}</p>
                  </>
                )}
                {stop.district === "education" && (
                  <div className={styles.grid}>
                    {siteData.courses.map((course) => (
                      <a key={course.name} href={course.href}><Image src={course.image} alt={course.name} width={320} height={240} /></a>
                    ))}
                  </div>
                )}
                {isOld && (
                  <div className={styles.grid}>
                    {oldProjects.map((p) => (
                      <a key={p.id} href={`/projects/${p.id}`}><Image src={projectImageSrc(p)} alt="" width={320} height={200} /><span>{p.title}</span></a>
                    ))}
                  </div>
                )}
                {stop.page && <p className={styles.links}><a href={stop.page}>Open project</a></p>}
              </div>
            )}
          </article>
        )}
        <nav className={styles.nav} aria-label="Districts">
          <button className={styles.arrow} onClick={() => engine.current?.next(-1)} aria-label="Back"><ArrowLeft size={20} aria-hidden /></button>
          <div>
            {districtInfo.map((d) => (
              <button key={d.id} aria-current={report.district === d.id} onClick={() => engine.current?.goDistrict(d.id)}>
                {SHORT[d.id] ?? d.label}
              </button>
            ))}
          </div>
          {current.id === "ride" ? (
            <button
              className={`${styles.arrow} ${styles.go}`}
              onPointerDown={() => { setHint(false); engine.current?.hold(true); }}
              onPointerUp={() => engine.current?.hold(false)}
              onPointerLeave={() => engine.current?.hold(false)}
              onPointerCancel={() => engine.current?.hold(false)}
              onKeyDown={(e) => { if (!e.repeat && (e.key === "Enter" || e.key === " ")) engine.current?.hold(true); }}
              onKeyUp={() => engine.current?.hold(false)}
              onContextMenu={(e) => e.preventDefault()}
            >
              Go
            </button>
          ) : (
            <button className={styles.arrow} onClick={() => { setHint(false); engine.current?.next(1); }} aria-label="Next"><ArrowRight size={20} aria-hidden /></button>
          )}
        </nav>
      </div>
    </main>
  );
}
