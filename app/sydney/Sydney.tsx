"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { CSSProperties, MouseEvent } from "react";
import { ArrowLeft, ArrowRight, X } from "lucide-react";
import { contactLinks, experiences } from "../cityModel";
import { projectImageSrc } from "../data/projects";
import siteData from "../data/site.json";
import { districtInfo, oldProjects } from "../explore/stops";
import { schoolProjects, stopInfo } from "./stops";
import { CHOSEN, STYLES } from "./styles";
import type { Report, Tour } from "./tour";
import styles from "./sydney.module.css";

const SHORT: Record<string, string> = { about: "About", flagship: "Projects", education: "Education", old: "Old" };
const pinImage = (id: string) => stopInfo.find((s) => s.district === id && s.images.length)?.images[0];

/** Milliseconds between screen refreshes while nothing is drawn. Low Power Mode halves the rate, which is not slowness. */
const refreshGap = () => new Promise<number>((done) => {
  const times: number[] = [];
  const count = (now: number) => {
    if (times.push(now) < 9) requestAnimationFrame(count);
    else done(times.slice(1).map((t, i) => t - times[i]).sort((a, b) => a - b)[2]);
  };
  requestAnimationFrame(count);
});

export default function Sydney() {
  const host = useRef<HTMLDivElement>(null);
  const tour = useRef<Tour | null>(null);
  const pins = useRef<(HTMLButtonElement | null)[]>([]);
  const [style, setStyle] = useState(CHOSEN);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [report, setReport] = useState<Report>({ stop: -1, moving: true });
  const [more, setMore] = useState(false);
  const [name, setName] = useState(true);

  useEffect(() => {
    let live = true;
    const query = new URLSearchParams(window.location.search);
    const wanted = query.get("style")?.toLowerCase() ?? "";
    const found = STYLES.findIndex((s, i) => s.id === wanted || String(i + 1) === wanted);
    const first = found < 0 ? CHOSEN : found;
    const stop = Number(query.get("stop") ?? 0);
    Promise.all([import("./tour"), refreshGap()]).then(([{ Tour: Engine }, beat]) => {
      if (!live || !host.current) return;
      const next = new Engine(host.current, stopInfo, districtInfo, STYLES[first], (r) => {
        setReport(r);
        if (r.moving) setMore(false);
      }, () => setMore(true), pins.current, beat);
      tour.current = next;
      setStyle(first);
      setReady(true);
      if (stop > 0) next.jump(stop - 1);
      void next.warm(STYLES.filter((_, i) => i !== first));
    }).catch(() => {
      // No 3D on this device, or the connection dropped while loading.
      if (live) setFailed(true);
    });
    return () => {
      live = false;
      tour.current?.dispose();
      tour.current = null;
    };
  }, []);

  useEffect(() => {
    if (!name || !ready) return;
    const timer = setTimeout(() => setName(false), 2600);
    return () => clearTimeout(timer);
  }, [name, ready, style]);

  const choose = useCallback((i: number, e: MouseEvent<HTMLButtonElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    tour.current?.setStyle(STYLES[i], (box.left + box.width / 2) / window.innerWidth, (box.top + box.height / 2) / window.innerHeight);
    setStyle(i);
    setName(true);
    window.history.replaceState(null, "", `?style=${STYLES[i].id}`);
  }, []);

  const { ui } = STYLES[style];
  const vars = {
    "--sky": ui.sky, "--bg": ui.bg, "--fg": ui.fg, "--accent": ui.accent, "--accent-ink": ui.accentInk,
    "--radius": ui.radius, "--border": ui.border, "--font": ui.font,
  } as CSSProperties;
  const stop = report.stop >= 0 ? stopInfo[report.stop] : null;
  const isOld = stop?.id === "project-graveyard";
  const isMe = stop?.id === "portfolio";
  const made = isOld ? oldProjects : stop?.id === "moriah-college" ? schoolProjects : [];

  return (
    <main className={styles.page} style={vars} data-stop={report.stop} data-moving={report.moving} data-ready={ready}>
      <div ref={host} className={styles.stage} aria-label={`Sydney Harbour, drawn as: ${STYLES[style].name}`} role="img" />
      <div className={`${styles.veil} ${ready ? "" : styles.veilOn}`} aria-hidden />
      {failed && <p className={styles.failed}>The map could not start here. <Link href="/">See the projects instead</Link></p>}

      {districtInfo.map((d, i) => {
        const src = pinImage(d.id);
        return (
          <button
            key={d.id}
            ref={(el) => { pins.current[i] = el; }}
            className={styles.pin}
            style={{ "--ring": d.color } as CSSProperties}
            aria-label={d.label}
            onClick={() => tour.current?.goDistrict(d.id)}
          >
            <span>{src && <Image src={src} alt="" width={128} height={128} />}</span>
          </button>
        );
      })}

      <header className={styles.top}>
        <div className={styles.strip} role="group" aria-label="Drawing style">
          {STYLES.map((s, i) => (
            <button key={s.id} aria-pressed={i === style} aria-label={`${i + 1}. ${s.name}`} onClick={(e) => choose(i, e)}>
              <Image src={`/sydney/${s.id}.jpg`} alt="" width={160} height={160} unoptimized />
              <b>{i + 1}</b>
            </button>
          ))}
        </div>
      </header>

      <div className={styles.bottom}>
        <p className={`${styles.name} ${name && ready ? styles.nameOn : ""}`} aria-live="polite">{STYLES[style].name}</p>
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
                {!made.length && !isMe && stop.images[0] && <Image src={stop.images[0]} alt="" width={828} height={520} />}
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
        <nav className={styles.nav} aria-label="Districts">
          <button className={styles.arrow} onClick={() => tour.current?.next(-1)} aria-label="Back"><ArrowLeft size={20} aria-hidden /></button>
          <div>
            {districtInfo.map((d) => (
              <button key={d.id} aria-current={stop?.district === d.id} onClick={() => tour.current?.goDistrict(d.id)}>
                {SHORT[d.id] ?? d.label}
              </button>
            ))}
          </div>
          <button className={styles.arrow} onClick={() => tour.current?.next(1)} aria-label="Next"><ArrowRight size={20} aria-hidden /></button>
        </nav>
      </div>
    </main>
  );
}
