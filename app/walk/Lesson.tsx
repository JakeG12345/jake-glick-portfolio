"use client";

import { useEffect, useState } from "react";
import { Pointer, X } from "lucide-react";
import type { Skill } from "./engine";
import styles from "./lesson.module.css";

// How to get about, one thing at a time, each as a small moving picture. Doing
// it is what moves the lesson on, and it doesn't matter which comes first.

const SKILLS: Skill[] = ["walk", "look", "leap", "open"];

const SAID: Record<Skill, { mouse: string; touch: string }> = {
  walk: { mouse: "Arrow keys to hop", touch: "Left thumb to hop" },
  look: { mouse: "Drag to look around", touch: "Right thumb to look around" },
  leap: { mouse: "Click far away to leap", touch: "Tap far away to leap" },
  open: { mouse: "Click a screen to go in", touch: "Tap a screen to go in" },
};

const INK = { fill: "none", stroke: "currentColor", strokeWidth: 3, strokeLinecap: "round", strokeLinejoin: "round" } as const;
/** The tip of its finger is at 0, 0. */
const Hand = ({ className }: { className: string }) => <g className={className}><Pointer x={-10} y={-3} width={31} height={31} strokeWidth={2} fill="#fff" /></g>;
/** Someone small, seen from the front. */
const Head = ({ className }: { className?: string }) => (
  <g className={className}>
    <circle r="10" fill="#fff" stroke="currentColor" strokeWidth="2.6" />
    <path d="M-10-1C-9-12 9-12 10-1 5-5-4-5-10-1Z" fill="currentColor" />
    <circle cx="-3.6" cy="2" r="1.4" fill="currentColor" /><circle cx="3.6" cy="2" r="1.4" fill="currentColor" />
  </g>
);

function Picture({ of }: { of: Skill }) {
  if (of === "walk") return (
    <svg viewBox="0 0 96 84" className={styles.walk} aria-hidden>
      <g className={styles.mouse}>
        {[[33, 6, "M48 27V15m-6 6 6-6 6 6"], [3, 42, "M24 57H12m6 6-6-6 6-6"], [33, 42, "M48 51v12m-6-6 6 6 6-6"], [63, 42, "M72 57h12m-6-6 6 6-6 6"]].map(([x, y, d], i) => (
          <g key={i} data-first={i === 0}>
            <rect x={x} y={y} width="30" height="30" rx="7" fill="#fff" stroke="currentColor" strokeWidth="2.6" />
            <path d={d as string} {...INK} />
          </g>
        ))}
      </g>
      <g className={styles.touch}>
        <rect x="6" y="6" width="84" height="72" rx="10" fill="#fff" stroke="currentColor" strokeWidth="2.6" />
        <path d="M48 8v68" stroke="currentColor" strokeWidth="2" strokeDasharray="4 6" />
        <circle cx="27" cy="50" r="14" fill="#ffd45e" stroke="currentColor" strokeWidth="2.2" />
        <circle className={styles.thumb} cx="27" cy="50" r="7" fill="currentColor" />
        <g transform="translate(69 46)"><Head className={styles.hopper} /></g>
      </g>
    </svg>
  );
  if (of === "look") return (
    <svg viewBox="0 0 96 84" className={styles.look} aria-hidden>
      <g transform="translate(48 34)">
        <path className={styles.cone} d="M0 0-20-30A36 36 0 0 1 20-30Z" fill="#ffd45e" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
        <Head />
      </g>
      <path d="M24 66h48M30 60l-6 6 6 6M66 60l6 6-6 6" {...INK} strokeWidth="2.6" />
      <Hand className={styles.drag} />
    </svg>
  );
  if (of === "leap") return (
    <svg viewBox="0 0 96 84" className={styles.leap} aria-hidden>
      <path d="M16 62C26 6 62 6 74 54" {...INK} strokeDasharray="1 8" />
      <ellipse className={styles.ring} cx="76" cy="62" rx="15" ry="7.5" fill="#ffd45e" stroke="currentColor" strokeWidth="2.6" />
      <Head className={styles.flyer} />
      <Hand className={styles.press} />
    </svg>
  );
  return (
    <svg viewBox="0 0 96 84" className={styles.open} aria-hidden>
      <path d="M26 56v20M70 56v20" {...INK} />
      <rect x="10" y="12" width="76" height="46" rx="5" fill="#ffd45e" stroke="currentColor" strokeWidth="2.6" />
      <g className={styles.grow}>
        <rect x="24" y="21" width="48" height="28" rx="3" fill="#fff" stroke="currentColor" strokeWidth="2.6" />
        <path d="M31 29h16M31 36h26M31 42h20" {...INK} strokeWidth="2.6" />
      </g>
      <Hand className={styles.poke} />
    </svg>
  );
}

export default function Lesson({ known, near, onDone }: { known: Skill[]; /** Someone is standing at a place, so its screen is right there. */ near: boolean; onDone: () => void }) {
  const left = SKILLS.filter((s) => !known.includes(s));
  const all = left.length === 0;
  const next = near && left.includes("open") && known.includes("walk") ? "open" : (left[0] ?? null);
  /** The step on show. A finished one stays for a moment, so that its tick can be seen. */
  const [now, setNow] = useState<Skill | null>(next);
  useEffect(() => {
    if (now === next && !all) return;
    const t = setTimeout(() => (all ? onDone() : setNow(next)), all ? 1900 : 750);
    return () => clearTimeout(t);
  }, [now, next, all, onDone]);
  const step = now ?? "walk";
  return (
    <section className={styles.lesson} data-all={all} data-near={near && !all} aria-label="How to get around">
      {!all && <Picture key={step} of={step} />}
      <div>
        <p aria-live="polite">
          {all ? "You've got it!" : <><span className={styles.mouse}>{SAID[step].mouse}</span><span className={styles.touch}>{SAID[step].touch}</span></>}
        </p>
        <ol aria-hidden>{SKILLS.map((s) => <li key={s} data-known={known.includes(s)} data-now={s === step && !all} />)}</ol>
      </div>
      <button onClick={onDone} aria-label="Close" title="Close"><X size={18} aria-hidden /></button>
    </section>
  );
}
