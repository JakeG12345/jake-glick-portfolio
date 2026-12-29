"use client";

import Image from "next/image";
import { useLayoutEffect, useRef } from "react";
import { MessageCircle, X } from "lucide-react";
import { contactLinks } from "../cityModel";
import Chart, { markerAt, type Pin } from "./Chart";
import Depth from "./Depth";
import Hello from "./Hello";
import styles from "./inside.module.css";

/** Everything there is, beside every page: the map, which leads out to the city, and a menu, which leads straight to a page. For the old projects both of them are the years. */
export default function Rail({ here, under, pins, row, seen, share, open, onVisit, onPin, onSpot, onShut }: {
  /** The page that is open. */
  here: string;
  under: boolean;
  pins: Pin[];
  /** The same places in the order they are read. */
  row: Pin[];
  seen: string[];
  share: number;
  /** On a phone it is out of the way until they ask for it. */
  open: boolean;
  /** To the page about a place. */
  onVisit: (id: string) => void;
  /** Out to that place on the map. */
  onPin: (id: string) => void;
  onSpot: (x: number, z: number) => void;
  onShut: () => void;
}) {
  const you = useRef<HTMLSpanElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const at = pins.find((p) => p.id === here);
  useLayoutEffect(() => {
    if (!you.current || !at) return;
    const [u, v] = markerAt(at.x, at.z);
    you.current.style.left = `${u * 100}%`;
    you.current.style.top = `${v * 100}%`;
  }, [at]);
  const pick = (id: string) => (id === here ? onShut() : onVisit(id));
  const been = seen.includes(here) ? seen : [...seen, here];
  useLayoutEffect(() => { list.current?.querySelector("[aria-current]")?.scrollIntoView({ block: "nearest" }); }, [here, open]);
  return (
    <aside className={styles.rail} data-open={open} aria-label={under ? "Old projects by year" : "Map and menu"}>
      {under ? <div className={styles.years}><Depth pins={pins} seen={been} near={here} share={share} large onPick={pick} /></div> : <>
      <div className={styles.map}><Chart pins={pins} seen={been} share={share} near={here} marker={you} onPin={onPin} onSpot={onSpot} /></div>
      <ul ref={list} className={styles.menu}>
        {row.map((p) => (
          <li key={p.id}>
            <button onClick={() => pick(p.id)} aria-current={p.id === here ? "page" : undefined} style={{ "--c": p.colour } as React.CSSProperties}>
              <Image src={(p.way ? undefined : p.cutout) ?? p.images[0] ?? "/walk/head-full.webp"} alt="" width={72} height={72} unoptimized={!!p.cutout || !!p.way} data-cut={!!p.cutout || !!p.way} draggable={false} />
              {p.short}
            </button>
          </li>
        ))}
      </ul>
      </>}
      <Hello links={contactLinks}><MessageCircle size={19} aria-hidden />Say hi</Hello>
      <button className={styles.shut} onClick={onShut} aria-label="Close the menu"><X size={22} aria-hidden /></button>
    </aside>
  );
}
