import Image from "next/image";
import type { CSSProperties, RefObject } from "react";
import type { Pin } from "./Chart";
import styles from "./depth.module.css";

// The way down through the old projects, with the years: what the map is to the
// city. Every row is as high as the others, so how deep they are is also how far
// down the list they are.

/** Where the marker goes, for a depth counted in islands. */
export const depthAt = (depth: number, rows: number) => `${((Math.max(-0.12, Math.min(rows - 0.7, depth)) + 0.5) / rows) * 100}%`;

export default function Depth({ pins, seen, near, share, marker, large, onPick }: {
  pins: Pin[];
  seen: string[];
  near: string | null;
  /** How much of their colour the visitor has, 0 to 1. */
  share: number;
  marker?: RefObject<HTMLSpanElement | null>;
  /** With room for a small picture of each. */
  large?: boolean;
  onPick: (id: string) => void;
}) {
  const at = pins.findIndex((p) => p.id === near);
  return (
    <nav className={styles.depth} data-large={large} style={{ "--n": pins.length } as CSSProperties} aria-label="Old projects by year">
      <div className={styles.rows}>
      <ol>
        {pins.map((p, i) => (
          <li key={p.id} style={{ "--c": p.colour } as CSSProperties}>
            <button onClick={() => onPick(p.id)} data-seen={seen.includes(p.id)} data-way={p.way} aria-current={p.id === near ? (large ? "page" : "location") : undefined} aria-label={p.way ? "Back up to Sydney" : [p.title, p.year].filter(Boolean).join(", ")}>
              <b>{p.year !== pins[i - 1]?.year && p.year}</b>
              <i />
              {large && !p.way && p.images[0] && <Image src={p.images[0]} alt="" width={96} height={54} draggable={false} />}
              <span>{p.short}</span>
            </button>
          </li>
        ))}
      </ol>
      {(marker || at >= 0) && (
        <span ref={marker} className={styles.you} style={marker ? undefined : { top: depthAt(at, pins.length) }} aria-hidden>
          <Image src="/walk/head-blank.webp" alt="" width={100} height={97} unoptimized />
          <Image src="/walk/head-full.webp" alt="" width={100} height={97} unoptimized style={{ opacity: share }} />
        </span>
      )}
      </div>
    </nav>
  );
}
