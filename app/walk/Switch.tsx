"use client";

import { RotateCcw } from "lucide-react";
import { WAY_IDS, WAYS, type WayId } from "./ways";
import styles from "./walk.module.css";

/** For comparing: a number for each way of getting about, and one more button to begin again with no colour. */
export default function Switch({ way, onWay, onRestart }: { way: WayId; onWay: (way: WayId) => void; onRestart: () => void }) {
  return (
    <nav className={styles.ways} aria-label="Ways to get around">
      {WAY_IDS.map((id, i) => (
        <button key={id} aria-pressed={id === way} aria-label={`${i + 1}, ${WAYS[id].name}`} onClick={() => onWay(id)}>
          {i + 1}
          {id === way && <span>{WAYS[id].name}</span>}
        </button>
      ))}
      <button aria-label="Start again" title="Start again" onClick={onRestart}><RotateCcw size={17} aria-hidden /></button>
    </nav>
  );
}
