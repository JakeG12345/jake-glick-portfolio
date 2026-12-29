"use client";

import Image from "next/image";
import localFont from "next/font/local";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowRight, Menu, Play, Undo2 } from "lucide-react";
import { contactLinks } from "../cityModel";
import { imageUrl } from "../sydney/url";
import { Address } from "./Address";
import type { Pin } from "./Chart";
import styles from "./inside.module.css";
import { away, Logo } from "./Mark";
import { Look } from "./Pictures";
import Rail from "./Rail";
import type { Shot } from "./shots";
import type { Spot } from "./engine";
import type { Section, Site } from "./sites";

// The small website on the screen at a place. It opens from the picture that
// the camera has just flown into, and folds back into it on the way out.

const poppins = localFont({ src: [{ path: "./fonts/poppins-500.woff2", weight: "500" }, { path: "./fonts/poppins-800.woff2", weight: "800" }], preload: false, variable: "--poppins" });

const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
type Show = (shots: Shot[], from: number) => void;

/** Dark words on a light colour, and white ones on a dark colour. */
const wordsOn = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return r * 0.3 + g * 0.59 + b * 0.11 > 125 ? "#11161f" : "#fff";
};

const Buttons = ({ links, small, plain }: { links: Site["links"]; small?: boolean; /** None matters more than the others. */ plain?: boolean }) => links.length === 0 ? null : (
  <p className={styles.buttons} data-small={small} data-plain={plain}>
    {links.map((l) => <a key={l.href} href={l.href} {...away(l.href)}><Logo href={l.href} size={small ? 17 : 20} />{l.label}</a>)}
  </p>
);

/** The first picture large, and the rest in a row under it. */
function Shots({ shots, wide, onShow }: { shots: Shot[]; wide?: boolean; onShow: Show }) {
  if (!shots.length) return null;
  return (
    <div className={styles.shots}>
      {shots.map((shot, i) => (
        <button key={shot.src + i} onClick={() => onShow(shots, i)} aria-label={`${shot.title}, larger`}>
          <Image src={shot.src} alt="" width={1200} height={675} sizes={i ? "200px" : wide ? "(min-width: 900px) 660px, 100vw" : "(min-width: 900px) 400px, 100vw"} draggable={false} />
        </button>
      ))}
    </div>
  );
}

const Text = ({ text }: { text: string[] }) => text.length === 0 ? null : <div className={styles.text}>{text.map((p) => <p key={p}>{p}</p>)}</div>;

/** A video from YouTube. Nothing is fetched from there until someone plays it. */
function Video({ href, poster, title }: { href: string; poster?: string; title: string }) {
  const [on, setOn] = useState(false);
  const id = /(?:v=|youtu\.be\/|embed\/|shorts\/)([\w-]{6,})/.exec(href)?.[1];
  if (!id) return null;
  return (
    <div className={styles.video}>
      {on
        ? <iframe src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`} title={title} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen />
        : (
          <button onClick={() => setOn(true)} aria-label={`Play the video: ${title}`}>
            {poster && <Image src={poster} alt="" width={1280} height={720} sizes="(min-width: 900px) 660px, 100vw" draggable={false} />}
            <i><Play size={38} fill="currentColor" aria-hidden /></i>
          </button>
        )}
    </div>
  );
}

function Part({ part, onShow, onGo, onJump }: { part: Section; onShow: Show; onGo: (place: string) => void; onJump: (place: string) => void }) {
  if (part.kind === "block") return (
    <article className={styles.block} data-flip={part.flip} data-plain={!part.video && !part.shots.length}>
      {part.video ? <Video href={part.video} poster={part.shots[0]?.src} title={part.name} /> : <Shots shots={part.shots.slice(0, 5)} wide onShow={onShow} />}
      <div className={styles.about}>
        <h2>{part.name}</h2>
        <Text text={part.text} />
        <Buttons links={part.links} small />
        {part.to && <p className={styles.buttons}><button onClick={() => onJump(part.to!)}>Take me there<ArrowRight size={20} aria-hidden /></button></p>}
      </div>
    </article>
  );
  if (part.kind === "results") return (
    <ul className={styles.results}>
      {part.rows.map(({ name, mark, note }) => <li key={name}><b>{mark}</b><h3>{name}</h3>{note && <p>{note}</p>}</li>)}
    </ul>
  );
  if (part.kind === "cards") return (
    <ul className={styles.cards}>
      {part.cards.map((card) => <li key={card.title}><Shots shots={card.shots.slice(0, 1)} wide onShow={() => onShow(part.cards.flatMap((c) => c.shots), part.cards.indexOf(card))} /><h3>{card.title}{card.note && <small>{card.note}</small>}</h3></li>)}
    </ul>
  );
  if (part.kind === "story") return (
    <ol className={styles.story} data-many={part.steps.length > 3} data-square={part.square} style={{ "--n": Math.min(part.steps.length, 5) } as React.CSSProperties}>
      {part.steps.map(({ shot, when, text }, i) => (
        <li key={shot.src}>
          <button onClick={() => onShow(part.steps.map((s) => s.shot), i)} aria-label={`${[when, text].filter(Boolean).join(", ")}, larger`}>
            <Image src={shot.src} alt="" width={part.square ? 1000 : 1200} height={part.square ? 1000 : 675} sizes={part.square ? "240px" : "(min-width: 900px) 380px, 100vw"} draggable={false} />
          </button>
          {when && <b>{when}</b>}
          {text && <p>{text}</p>}
        </li>
      ))}
    </ol>
  );
  if (part.kind === "jobs") return (
    <ol className={styles.jobs}>
      {part.jobs.map((job) => (
        <li key={job.company}>
          <span data-model={!!job.place}>{job.image ? <Image src={job.image} alt="" width={160} height={160} sizes="80px" /> : <i aria-hidden>{job.company[0]}</i>}</span>
          <div><h3>{job.place ? <button onClick={() => onGo(job.place!)}>{job.company}</button> : job.company}</h3><p>{job.role}</p></div>
          <small>{job.date}</small>
          {job.place && <ArrowRight size={22} aria-hidden />}
        </li>
      ))}
    </ol>
  );
  return (
    <div className={styles.wall}>
      {part.shots.map((shot, i) => <button key={shot.src + i} onClick={() => onShow(part.shots, i)} aria-label={shot.title} title={shot.title}><Image src={shot.src} alt="" width={320} height={240} sizes="(min-width: 900px) 260px, 34vw" draggable={false} /></button>)}
    </div>
  );
}

export default function Inside({ site, colour, under, pins, row, seen, share, flown, onOpen, onVisit, onLeave }: {
  site: Site;
  colour: string;
  /** It is one of the old projects, from the void under the city. */
  under: boolean;
  /** The places on the map, and the same ones in the order they are read. */
  pins: Pin[];
  row: Pin[];
  seen: string[];
  share: number;
  /** They came in through the screen, so the page starts as the picture that was on it. */
  flown: boolean;
  /** The page covers everything else. */
  onOpen: (id: string, flown: boolean) => void;
  /** Straight to the page about another place. */
  onVisit: (id: string) => void;
  /** Folded away again, and maybe on the way to somewhere on the map. */
  onLeave: (next?: string | Spot) => void;
}) {
  const next = row.length > 1 ? row[(row.findIndex((p) => p.id === site.id) + 1) % row.length] : undefined;
  const box = useRef<HTMLDialogElement>(null);
  const page = useRef<HTMLDivElement>(null);
  const screen = useRef<HTMLDivElement>(null);
  const going = useRef(false);
  const [menu, setMenu] = useState(false);
  const [look, setLook] = useState<{ shots: Shot[]; from: number } | null>(null);
  const show = useCallback<Show>((shots, from) => setLook({ shots, from }), []);

  /** The move that makes the picture in the page cover all of it, as it did when they flew in. */
  const cover = () => {
    const r = screen.current!.getBoundingClientRect();
    const [w, h] = [window.innerWidth, window.innerHeight];
    const k = Math.max(w / r.width, h / r.height) * 1.01;
    return { transform: `translate(${w / 2 - r.left - r.width / 2}px, ${h / 2 - r.top - r.height / 2}px) scale(${k})` };
  };

  useLayoutEffect(() => {
    const el = box.current!;
    if (!el.open) el.showModal();
  }, []);
  useLayoutEffect(() => {
    page.current?.focus({ preventScroll: true });
    if (!flown || calm()) return;
    screen.current?.animate([cover(), { transform: "none" }], { duration: 760, delay: 140, easing: "cubic-bezier(0.32, 0.9, 0.24, 1)", fill: "backwards" });
  }, [site.id, flown]);
  useEffect(() => { const t = setTimeout(() => onOpen(site.id, flown), flown ? 160 : 60); return () => clearTimeout(t); }, [site.id, flown, onOpen]);

  const visit = useCallback((id: string) => { setMenu(false); setLook(null); onVisit(id); }, [onVisit]);
  const leave = useCallback((to?: string | Spot) => {
    if (going.current) return;
    going.current = true;
    setMenu(false);
    const [el, scroller] = [box.current!, page.current!];
    if (calm()) { onLeave(to); return; }
    el.dataset.leaving = "true";
    const visible = screen.current!.getBoundingClientRect().bottom > 60;
    if (!visible) scroller.scrollTo({ top: 0, behavior: "instant" });
    const fold = screen.current!.animate([{ transform: "none" }, cover()], { duration: 330, easing: "cubic-bezier(0.6, 0, 0.8, 0.4)", fill: "forwards" });
    fold.onfinish = () => onLeave(to);
  }, [onLeave]);

  return (
    <dialog
      ref={box}
      className={`${styles.site} ${poppins.variable}`}
      data-place={site.id}
      data-under={under}
      data-flown={flown}
      style={{ "--c": colour } as React.CSSProperties}
      aria-label={site.title}
      onCancel={(e) => { if (e.target === e.currentTarget) { e.preventDefault(); if (menu) setMenu(false); else leave(); } }}
    >
      <Rail here={site.id} under={under} pins={pins} row={row} seen={seen} share={share} open={menu} onVisit={visit} onPin={leave} onSpot={(x, z) => leave({ x, z })} onShut={() => setMenu(false)} />
      {menu && <div className={styles.shade} onClick={() => setMenu(false)} aria-hidden />}
      <nav className={styles.bar}>
        <button onClick={() => leave()}><Undo2 size={20} aria-hidden />{under ? "Back" : "Map"}</button>
        <button onClick={() => setMenu(true)} aria-expanded={menu}><Menu size={20} aria-hidden />Menu</button>
        <span>{site.title}</span>
        {next && <button onClick={() => visit(next.id)} aria-label={`Next: ${next.title}`}><em>{next.short}</em><ArrowRight size={20} aria-hidden /></button>}
      </nav>
      <div key={site.id} ref={page} className={styles.page} tabIndex={-1}>
        <header className={styles.hero}>
          <div className={styles.words}>
            <h1 data-long={site.title.length > 18}>{site.title}</h1>
            {site.line && <p>{site.line}</p>}
            <Text text={site.about} />
            {site.id === "portfolio" && <Address href={site.links.find((l) => l.href.startsWith("mailto:"))?.href ?? ""} />}
            {site.id === "portfolio" ? <Buttons links={site.links.filter((l) => !l.href.startsWith("mailto:"))} plain /> : <Buttons links={site.links} />}
          </div>
          <div ref={screen} className={styles.screen} data-many={site.screen.length > 4 ? "wall" : site.screen.length > 1}>
            {site.screen.map((src) => (
              // The one from the city is already here, and the sharp one comes over it.
              <span key={src} style={{ backgroundImage: `url("${imageUrl(src, site.screen.length)}")` }}>
                <Image src={src} alt="" width={1200} height={675} sizes={site.screen.length > 4 ? "(min-width: 900px) 25vw, 50vw" : "(min-width: 900px) 60vw, 100vw"} loading="eager" draggable={false} />
              </span>
            ))}
          </div>
        </header>
        {site.sections.map((part, i) => (
          <section key={i} className={styles.part}>
            {"title" in part && part.title && <h2>{part.title}</h2>}
            <Part part={part} onShow={show} onGo={visit} onJump={leave} />
          </section>
        ))}
        <footer className={styles.end}>
          <div>
            <h2>Say hi</h2>
            <Buttons links={contactLinks.map(({ label, href }) => ({ label, href }))} small />
          </div>
          {next && (
            <button onClick={() => visit(next.id)} style={{ "--c": next.colour, "--on-c": wordsOn(next.colour) } as React.CSSProperties}>
              {next.images[0] && <Image src={next.images[0]} alt="" width={320} height={180} sizes="160px" data-hole={!!next.way} />}
              <span><small>Next</small>{next.short}</span>
              <ArrowRight size={26} aria-hidden />
            </button>
          )}
        </footer>
      </div>
      {look && <Look shots={look.shots} from={look.from} onClose={() => setLook(null)} />}
    </dialog>
  );
}
