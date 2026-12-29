"use client";

import { useEffect, useState } from "react";
import { Check, Pointer, X } from "lucide-react";
import type { Skill } from "./engine";
import styles from "./lesson.module.css";

// How to get about, shown all at once and ticked off as they do it, so there is
// nothing to click through. With a mouse it is a strip of four small pictures.
// On a touch screen the pictures lie where the thumbs go, and are gone once used.

const MOUSE: { skill: Skill; text: string }[] = [
  { skill: "walk", text: "Arrow keys to move" },
  { skill: "run", text: "Hold shift to go faster" },
  { skill: "look", text: "Drag to look around" },
  { skill: "go", text: "Click a place or the map to go there" },
];
const TOUCH: { skill: Skill; text: string; more?: string }[] = [
  { skill: "walk", text: "Drag here to move", more: "Further is faster" },
  { skill: "look", text: "Drag here to look around" },
  { skill: "go", text: "Tap a place or the map to go there" },
];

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
    <svg viewBox="0 0 96 72" className={styles.walk} aria-hidden>
      {[[34, 6, "M48 26V14m-5 5 5-5 5 5"], [5, 38, "M25 52H13m5 5-5-5 5-5"], [34, 38, "M48 46v12m-5-5 5 5 5-5"], [63, 38, "M71 52h12m-5-5 5 5-5 5"]].map(([x, y, d], i) => (
        <g key={i} data-first={i === 0}>
          <rect x={x} y={y} width="28" height="28" rx="6" fill="#fff" stroke="currentColor" strokeWidth="2.6" />
          <path d={d as string} {...INK} strokeWidth="2.6" />
        </g>
      ))}
    </svg>
  );
  if (of === "run") return (
    <svg viewBox="0 0 96 72" className={styles.run} aria-hidden>
      <g data-first>
        <rect x="6" y="38" width="58" height="28" rx="6" fill="#fff" stroke="currentColor" strokeWidth="2.6" />
        <path d="M19 46l-7 7h4v6h6v-6h4z" {...INK} strokeWidth="2.2" />
        <text x="33" y="57" fontSize="14" fontWeight="700" fill="currentColor">shift</text>
      </g>
      <g className={styles.dash}>
        <path d="M34 12h14M30 20h14M36 28h12" {...INK} strokeWidth="2.6" />
        <g transform="translate(66 20)"><Head /></g>
      </g>
    </svg>
  );
  if (of === "look") return (
    <svg viewBox="0 0 96 72" className={styles.look} aria-hidden>
      <g transform="translate(48 34)">
        <path className={styles.cone} d="M0 0-20-30A36 36 0 0 1 20-30Z" fill="#ffd45e" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
        <Head />
      </g>
      <path d="M24 58h48M30 52l-6 6 6 6M66 52l6 6-6 6" {...INK} strokeWidth="2.6" />
      <Hand className={styles.drag} />
    </svg>
  );
  return (
    <svg viewBox="0 0 96 72" className={styles.go} aria-hidden>
      <path d="M14 58C22 2 54 2 66 42" {...INK} strokeDasharray="1 8" />
      <path d="M62 64V50M86 64V50" {...INK} />
      <rect x="54" y="28" width="40" height="25" rx="4" fill="#ffd45e" stroke="currentColor" strokeWidth="2.6" />
      <Head className={styles.flyer} />
      <Hand className={styles.press} />
    </svg>
  );
}

/** Where a thumb goes, and how it moves. */
const Thumb = ({ of }: { of: Skill }) => (
  <span className={styles.pad} data-of={of} aria-hidden>
    {of === "go" ? <Pointer size={30} strokeWidth={2} /> : <><i /><b /></>}
  </span>
);

export default function Lesson({ known, near, onDone }: { known: Skill[]; /** Someone is standing at a place, so its card is on show. */ near: boolean; onDone: () => void }) {
  const [touch] = useState(() => window.matchMedia("(pointer: coarse)").matches);
  const all = (touch ? TOUCH : MOUSE).every(({ skill }) => known.includes(skill));
  useEffect(() => {
    if (!all) return;
    const t = setTimeout(onDone, touch ? 0 : 1500);
    return () => clearTimeout(t);
  }, [all, touch, onDone]);

  if (touch) {
    // Both thumbs first. Tapping comes once they know those two.
    const thumbs = TOUCH.slice(0, 2).filter(({ skill }) => !known.includes(skill));
    const show = thumbs.length ? thumbs : TOUCH.slice(2).filter(({ skill }) => !known.includes(skill));
    return (
      <ul className={styles.thumbs} data-near={near} aria-label="How to get around">
        {show.map(({ skill, text, more }) => <li key={skill} data-of={skill}><Thumb of={skill} /><p>{text}{more && <small>{more}</small>}</p></li>)}
      </ul>
    );
  }
  return (
    <section className={styles.lesson} data-near={near} aria-label="How to get around">
      <ul>
        {MOUSE.map(({ skill, text }) => (
          <li key={skill} data-known={known.includes(skill)}>
            <Picture of={skill} />
            <p>{text}</p>
            {known.includes(skill) && <span><Check size={17} strokeWidth={3.4} aria-label="Done" /></span>}
          </li>
        ))}
      </ul>
      <button onClick={onDone} aria-label="Close" title="Close"><X size={18} aria-hidden /></button>
    </section>
  );
}
