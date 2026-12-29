"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import { Address } from "./Address";
import { away, Logo } from "./Mark";
import styles from "./hello.module.css";

/** How to get in touch, one click away from anywhere: the email address itself, and where else to find Jake. */
export default function Hello({ links, children }: { links: { label: string; href: string }[]; children: ReactNode }) {
  const [on, setOn] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!on) return;
    const off = (e: Event) => { if (!(e.target instanceof Node && box.current?.contains(e.target))) setOn(false); };
    const key = (e: KeyboardEvent) => { if (e.key !== "Escape") return; e.preventDefault(); setOn(false); };
    window.addEventListener("pointerdown", off, true);
    window.addEventListener("keydown", key);
    return () => { window.removeEventListener("pointerdown", off, true); window.removeEventListener("keydown", key); };
  }, [on]);
  const mail = links.find((l) => l.href.startsWith("mailto:"));
  return (
    <div ref={box} className={styles.hello}>
      <button className={styles.wave} onClick={() => setOn(!on)} aria-expanded={on}>{children}</button>
      {on && (
        <div className={styles.panel} role="dialog" aria-label="Say hi">
          {mail && <Address href={mail.href} />}
          <ul>{links.filter((l) => l !== mail).map((l) => <li key={l.href}><a href={l.href} {...away(l.href)}><Logo href={l.href} size={21} />{l.label}</a></li>)}</ul>
          <button className={styles.shut} onClick={() => setOn(false)} aria-label="Close"><X size={18} aria-hidden /></button>
        </div>
      )}
    </div>
  );
}
