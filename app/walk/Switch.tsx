"use client";

import { WAY_IDS, WAYS, type WayId } from "./ways";
import styles from "./walk.module.css";

/** For comparing: a number for each way of getting about. */
export default function Switch({ way, onWay }: { way: WayId; onWay: (way: WayId) => void }) {
  return (
    <nav className={styles.ways} aria-label="Ways to get around">
      {WAY_IDS.map((id, i) => (
        <button key={id} aria-pressed={id === way} aria-label={`${i + 1}, ${WAYS[id].name}`} onClick={() => onWay(id)}>
          {i + 1}
          {id === way && <span>{WAYS[id].name}</span>}
        </button>
      ))}
    </nav>
  );
}
