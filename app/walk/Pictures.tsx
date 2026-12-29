"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Info, X } from "lucide-react";
import Mark from "./Mark";
import type { Shot } from "./shots";
import styles from "./walk.module.css";

/** More pictures than this are hung on a wall instead of shown one by one. */
export const MANY = 10;

function Wall({ shots, onPick }: { shots: Shot[]; onPick: (i: number) => void }) {
  return (
    <div className={styles.wall}>
      {shots.map((shot, i) => (
        <button key={shot.src + i} onClick={() => onPick(i)} aria-label={shot.title} title={shot.title}>
          <Image src={shot.src} alt="" width={240} height={180} sizes="(min-width: 900px) 120px, 34vw" draggable={false} />
        </button>
      ))}
    </div>
  );
}

/** The pictures on the card at the side. They turn by themselves until someone takes over. */
export default function Pictures({ shots, onPick }: { shots: Shot[]; onPick: (i: number) => void }) {
  const strip = useRef<HTMLDivElement>(null);
  const [now, setNow] = useState(0);
  const few = shots.length <= MANY;

  useEffect(() => {
    const el = strip.current;
    if (!el || shots.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const turn = setInterval(() => {
      if (document.hidden || document.querySelector("dialog[open]") || !el.clientWidth) return;
      const next = (Math.round(el.scrollLeft / el.clientWidth) + 1) % shots.length;
      el.scrollTo({ left: next * el.clientWidth, behavior: "smooth" });
    }, 2600);
    const stop = () => clearInterval(turn);
    el.addEventListener("pointerdown", stop, { once: true });
    el.addEventListener("wheel", stop, { once: true, passive: true });
    return () => { stop(); el.removeEventListener("pointerdown", stop); el.removeEventListener("wheel", stop); };
  }, [shots]);

  if (!few) return <Wall shots={shots} onPick={onPick} />;
  return (
    <div className={styles.pictures}>
      <div ref={strip} className={styles.strip} onScroll={(e) => setNow(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}>
        {shots.map((shot, i) => (
          <button key={shot.src} onClick={() => onPick(i)} aria-label={`${shot.title}, larger`} data-cutout={shot.cutout}>
            <Image src={shot.src} alt="" width={680} height={425} sizes="340px" draggable={false} />
          </button>
        ))}
      </div>
      {shots.length > 1 && <p className={styles.dots} aria-hidden>{shots.map((shot, i) => <i key={shot.src} data-on={i === now} />)}</p>}
    </div>
  );
}

/** The same pictures, as large as the screen allows. Swipe, use the arrows, or press the arrow keys. */
export function Look({ shots, from, onClose }: { shots: Shot[]; /** The picture to open at, or null for the whole wall. */ from: number | null; onClose: () => void }) {
  const box = useRef<HTMLDialogElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const [first, setFirst] = useState(from);
  const [now, setNow] = useState(from ?? 0);

  useEffect(() => { const el = box.current; if (el && !el.open) el.showModal(); }, []);
  const start = useCallback((el: HTMLDivElement | null) => {
    strip.current = el;
    if (el && first) el.scrollTo({ left: first * el.clientWidth, behavior: "instant" });
  }, [first]);
  const step = useCallback((by: number) => {
    const el = strip.current;
    if (!el) return;
    const at = Math.round(el.scrollLeft / el.clientWidth) + by;
    el.scrollTo({ left: Math.max(0, Math.min(shots.length - 1, at)) * el.clientWidth, behavior: "smooth" });
  }, [shots.length]);
  useEffect(() => {
    const keys = (e: KeyboardEvent) => {
      const by = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
      if (by) { e.preventDefault(); step(by); }
    };
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  }, [step]);

  return (
    <dialog ref={box} className={styles.look} onClose={onClose} aria-label="Pictures">
      <button className={styles.shut} onClick={() => box.current?.close()} aria-label="Close"><X size={24} aria-hidden /></button>
      {first === null ? (
        <Wall shots={shots} onPick={(i) => { setNow(i); setFirst(i); }} />
      ) : (
        <>
          <div ref={start} className={styles.strip} onScroll={(e) => setNow(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}>
            {shots.map((shot, i) => (
              <figure key={shot.src + i} data-cutout={shot.cutout} onClick={(e) => { if (e.target === e.currentTarget) box.current?.close(); }}>
                <Image src={shot.src} alt={shot.title} width={1600} height={900} sizes="(min-width: 900px) 1180px, 100vw" loading={Math.abs(i - now) < 2 ? "eager" : "lazy"} draggable={false} />
                <figcaption>
                  <b>{shot.title}</b>
                  <span>{shot.year.replace(/(\d)\s*-\s*(?=\w)/, "$1–")}</span>
                  {shot.links.map((link) => <Mark key={link.href} href={link.href} label={link.label} />)}
                  {shot.page && <Link className={styles.logo} href={shot.page} aria-label={`Read about ${shot.title}`} title="Read more"><Info size={22} aria-hidden /></Link>}
                </figcaption>
              </figure>
            ))}
          </div>
          {now > 0 && <button className={styles.back} onClick={() => step(-1)} aria-label="Previous picture"><ChevronLeft size={28} aria-hidden /></button>}
          {now < shots.length - 1 && <button className={styles.next} onClick={() => step(1)} aria-label="Next picture"><ChevronRight size={28} aria-hidden /></button>}
        </>
      )}
    </dialog>
  );
}
