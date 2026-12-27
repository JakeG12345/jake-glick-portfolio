"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import styles from "./hello.module.css";

/** The email address. Most people copy it instead of opening whatever their computer thinks is their mail. */
export function Address({ href }: { href: string }) {
  const [done, setDone] = useState(false);
  const address = href.replace("mailto:", "");
  const copy = () => navigator.clipboard?.writeText(address).then(() => { setDone(true); setTimeout(() => setDone(false), 1800); }, () => {});
  return (
    <span className={styles.address}>
      <a href={href}>{address}</a>
      <button onClick={copy} aria-label={done ? "Copied" : "Copy the email address"} title="Copy">{done ? <Check size={18} aria-hidden /> : <Copy size={18} aria-hidden />}</button>
    </span>
  );
}
