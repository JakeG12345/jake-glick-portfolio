import { ArrowUpRight, Mail } from "lucide-react";
import { LOGOS } from "./logos";
import styles from "./walk.module.css";

const KNOWN: [RegExp, string][] = [
  [/github\.com/, LOGOS.github],
  [/linkedin\.com/, LOGOS.linkedin],
  [/(^|\/\/|\.)(x|twitter)\.com/, LOGOS.x],
  [/youtube\.com|youtu\.be/, LOGOS.youtube],
  [/tiktok\.com/, LOGOS.tiktok],
  [/instagram\.com/, LOGOS.instagram],
];

/** The logo of where a link goes, known without reading it. Or else a letter, or an arrow. */
export function Logo({ href, size = 20 }: { href: string; size?: number }) {
  const logo = KNOWN.find(([where]) => where.test(href))?.[1];
  if (logo) return <svg viewBox="0 0 24 24" width={size - 1} height={size - 1} fill="currentColor" aria-hidden><path d={logo} /></svg>;
  return href.startsWith("mailto:") ? <Mail size={size + 1} aria-hidden /> : <ArrowUpRight size={size + 4} aria-hidden />;
}

/** Links to other sites open beside this one. */
export const away = (href: string) => (href.startsWith("mailto:") ? {} : { target: "_blank", rel: "noreferrer" });

/** A link shown as the logo of where it goes. */
export default function Mark({ href, label }: { href: string; label: string }) {
  return <a className={styles.logo} href={href} aria-label={label} title={label} {...away(href)}><Logo href={href} /></a>;
}
