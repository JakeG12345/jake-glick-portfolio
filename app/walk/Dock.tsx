"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";
import type { Pin } from "./Chart";
import styles from "./walk.module.css";

/** Every place in a row along the bottom. The one they are at, or on the way to, stands in the middle. */
export default function Dock({ pins, seen, goal, onPick }: { pins: Pin[]; seen: string[]; goal: number; onPick: (i: number) => void }) {
  const row = useRef<HTMLUListElement>(null);
  useEffect(() => {
    const [list, item] = [row.current, row.current?.children[goal] as HTMLElement | undefined];
    if (list && item) list.scrollTo({ left: item.offsetLeft - (list.clientWidth - item.clientWidth) / 2, behavior: "smooth" });
  }, [goal]);
  return (
    <ul ref={row} className={styles.dock}>
      {pins.map((p, i) => (
        <li key={p.id}>
          <button aria-label={`Go to ${p.title}`} data-on={i === goal} data-seen={seen.includes(p.id)} style={{ "--c": p.colour } as React.CSSProperties} onClick={() => onPick(i)}>
            {!seen.includes(p.id) && i !== goal ? <b className={styles.what}>?</b> : p.cutout
              ? <Image className={styles.cutout} src={p.cutout} alt="" width={100} height={100} unoptimized draggable={false} />
              : <span className={styles.round}>{p.image && <Image src={p.image} alt="" width={96} height={96} draggable={false} />}</span>}
          </button>
        </li>
      ))}
    </ul>
  );
}
