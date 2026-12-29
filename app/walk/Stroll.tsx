"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, CircleQuestionMark, LayoutGrid, MapIcon, Maximize, MessageCircle, Pointer, RotateCcw, X } from "lucide-react";
import { contactLinks } from "../cityModel";
import siteData from "../data/site.json";
import { LIST } from "../home";
import { imageUrl } from "../sydney/url";
import Chart, { markerAt, type Pin } from "./Chart";
import Depth, { depthAt } from "./Depth";
import Dock from "./Dock";
import type { Saved, Skill, Spot, Stick, Walk, WorldId } from "./engine";
import Hello from "./Hello";
import Inside from "./Inside";
import Lesson from "./Lesson";
import Mark from "./Mark";
import Pictures from "./Pictures";
import { buildPlaces, type Place } from "./places";
import { shotsOf, type Shot } from "./shots";
import { siteOf } from "./sites";
import { linksOf, shortOf, stopInfo, together, underInfo, UP } from "./stops";
import Switch from "./Switch";
import { buildUnder } from "./under";
import styles from "./walk.module.css";
import { wayOf, type WayId } from "./ways";

const KEEP = "walk";
/** Kept for good, so that nobody gets the same lesson twice. */
const TAUGHT = "walk-lesson";
/** Studio says which way of getting about people start with. */
const chosen = wayOf(siteData.walkWay) ?? "foot";
const wall = shotsOf("project-graveyard").map((shot) => shot.src).filter((src) => !src.endsWith(".svg")).slice(0, 12);
const pinOf = (p: Place): Pin => {
  const way = p.stop.id === UP ? "up" : p.hole ? "down" : undefined;
  return {
    id: p.stop.id, title: p.stop.title, short: shortOf(p.stop.id), colour: p.colour, x: p.x, z: p.z, way, tall: p.high > 8, year: p.whole ? "" : p.stop.year.slice(0, 4),
    images: way ? [way === "up" ? "/walk/hole-lit.webp" : "/walk/hole.webp"] : p.whole ? wall.slice(0, 4) : p.stop.images.slice(0, 1),
    cutout: p.pictured && p.stop.id !== "portfolio" ? `/walk/models/${p.stop.id}.webp` : undefined,
  };
};
/** For going through them one after another, in the order that Studio has them. */
const order = siteData.walk.places.map((p) => p.id);
const turnOf = ({ id }: Pin) => (order.indexOf(id) + order.length + 1) % (order.length + 1);
/** The city, and the void under it. */
type Realm = { places: Place[]; pins: Pin[]; row: Pin[] };
const realm = (places: Place[], sorted: boolean): Realm => {
  const pins = places.map(pinOf);
  return { places, pins, row: sorted ? [...pins].sort((a, b) => turnOf(a) - turnOf(b)) : pins };
};
const realms: Record<WorldId, Realm> = { top: realm(buildPlaces(stopInfo), true), under: realm(buildUnder(underInfo), false) };
const WORLDS: WorldId[] = ["top", "under"];
/** Places that are part of another one now, for old links. */
const MOVED: Record<string, string> = { ...together, "signal-shelf": "studio-kit", kwizi: "what-the-puck", "dungeon-game": "moriah-college" };
/** Which of the two a place is in. The way through to the other one is not a place. */
const find = (asked: string | null) => { const id = MOVED[asked ?? ""] ?? asked; return WORLDS.map((world) => ({ world, i: realms[world].places.findIndex((p) => p.stop.id === id && !p.hole) })).find(({ i }) => i >= 0); };
const pictures = new Map<string, Shot[]>(WORLDS.flatMap((w) => realms[w].places.map((p) => [p.stop.id, shotsOf(p.stop.id)] as const)));
const NONE: Shot[] = [];
/** Round the colour wheel from red, for a paint box in rainbow order. */
const hue = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return (Math.atan2(Math.sqrt(3) * (g - b), 2 * r - g - b) + Math.PI * 2) % (Math.PI * 2);
};
const wells = Object.fromEntries(WORLDS.map((w) => [w, realms[w].places.filter((p) => p.stop.id !== UP).sort((a, b) => hue(a.colour) - hue(b.colour))])) as Record<WorldId, Place[]>;

function saved(): Saved | null {
  try {
    const old = JSON.parse(sessionStorage.getItem(KEEP) ?? "null");
    if (!old || !Array.isArray(old.seen) || !Array.isArray(old.at)) return null;
    // Only places that are still on the map.
    const known = (world: WorldId, ids: string[] = []) => realms[world].places.map((p) => p.stop.id).filter((id) => ids.includes(id));
    return { ...old, seen: known("top", old.seen), below: known("under", old.below), world: old.world === "under" && realms.under.places.length ? "under" : "top" };
  } catch { return null; }
}

/** Milliseconds between screen refreshes while nothing is drawn. Low Power Mode halves the rate, which is not slowness. */
const refreshGap = () => new Promise<number>((done) => {
  const times: number[] = [];
  const count = (now: number) => {
    if (times.push(now) < 9) requestAnimationFrame(count);
    else done(times.slice(1).map((t, i) => t - times[i]).sort((a, b) => a - b)[2]);
  };
  requestAnimationFrame(count);
});

/** The other ways of getting about have a hint of their own instead of the lesson. */
const HINTS: Partial<Record<WayId, string>> = {
  sling: "Pull back anywhere and let go to fly the other way",
  map: "Drag the face on the map to pick yourself up, and let go to drop in",
  swipe: "Swipe, or use the arrow keys, to leap to the next place",
};

/** How many pages were opened one after the other since the map, so that one step leads back out to it. */
const depth = (): number => window.history.state?.deep ?? 0;
/** Change the address, in a way that Next's router hears about, with no "=" where there is nothing to say. */
function write(change: (query: URLSearchParams) => void, how: "pushState" | "replaceState" = "replaceState", deep = depth()) {
  const url = new URL(window.location.href);
  change(url.searchParams);
  url.search = url.searchParams.toString().replace(/=(?=&|$)/g, "");
  window.history[how]({ deep }, "", url);
}
/** The void has an address of its own, and so does a place that is open. */
const tell = (query: URLSearchParams, world: WorldId) => {
  query.delete("under");
  if (world === "under" && !query.has("in")) query.set("under", "");
};

/** The ring round a finger that is steering, or the band of the slingshot. */
function show(el: HTMLElement, at: Stick | null) {
  el.dataset.kind = at?.kind ?? "";
  if (!at) return;
  const [x, y] = [at.x - at.x0, at.y - at.y0];
  el.style.translate = `${at.x0}px ${at.y0}px`;
  el.style.setProperty("--x", `${x}px`);
  el.style.setProperty("--y", `${y}px`);
  el.style.setProperty("--far", `${Math.hypot(x, y)}px`);
  el.style.setProperty("--turn", `${Math.atan2(y, x)}rad`);
}

const Links = ({ links, always }: { links: { label: string; href: string }[]; always: boolean }) => (
  <p className={styles.links} data-always={always}>{links.map((link) => <Mark key={link.href} href={link.href} label={link.label} />)}</p>
);

/** `choose` adds a switch for trying every way of getting about. */
export default function Stroll({ choose = false }: { choose?: boolean }) {
  const host = useRef<HTMLDivElement>(null);
  const side = useRef<HTMLElement>(null);
  const card = useRef<HTMLElement>(null);
  const marker = useRef<HTMLSpanElement>(null);
  const page = useRef<HTMLElement>(null);
  const stick = useRef<HTMLDivElement>(null);
  const walk = useRef<Walk | null>(null);
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [moved, setMoved] = useState(false);
  const [near, setNear] = useState(-1);
  /** Whether they are in the city or in the void, and what they have seen in each. */
  const [world, setWorld] = useState<WorldId>("top");
  const [visited, setVisited] = useState<Record<WorldId, string[]>>({ top: [], under: [] });
  const [map, setMap] = useState(false);
  /** On the way in through a screen, or back out. */
  const [dive, setDive] = useState<"going" | "in" | null>(null);
  /** The website that is open, and whether they flew into it. */
  const [inside, setInside] = useState<{ id: string; flown: boolean } | null>(null);
  /** What they know how to do. The lesson is on until they know it all, or have closed it. */
  const [known, setKnown] = useState<Skill[]>([]);
  const [lesson, setLesson] = useState(false);
  /** What there was before they started again, for as long as that can be undone. */
  const [before, setBefore] = useState<Saved | null>(null);
  const open = useRef<HTMLButtonElement>(null);
  /** Everything has been seen: the last card is on its way, or has been closed. */
  const [party, setParty] = useState(false);
  const [way, setWay] = useState<WayId>(chosen);
  /** The place they are at, or on their way to, for the row of places along the bottom. */
  const [goal, setGoal] = useState(0);
  const heading = useRef(0);
  const here = useRef<WorldId>("top");
  const flat = useRef(false);
  /** Where they are going once they are out of a page. */
  const onward = useRef<string | Spot | undefined>(undefined);

  useEffect(() => {
    let live = true;
    const keep = () => { if (walk.current) sessionStorage.setItem(KEEP, JSON.stringify(walk.current.saved)); };
    const params = new URLSearchParams(window.location.search);
    const first = wayOf(params.get("way")) ?? chosen;
    const head = (i: number) => { heading.current = i; setGoal(i); };
    const at = (i: number) => realms[here.current].places[i].stop.id;
    const enter = (id: string) => {
      // The browser's Back button leads out again.
      write((q) => { q.set("in", id); tell(q, here.current); }, "pushState", 1);
      setInside({ id, flown: true });
    };
    // Someone sent them a place's website, so that comes first, and the city after it.
    const sent = find(params.get("in"));
    if (sent) queueMicrotask(() => { if (live) setInside({ id: realms[sent.world].places[sent.i].stop.id, flown: false }); });
    Promise.all([import("./engine"), refreshGap()]).then(([{ Walk: Engine }, beat]) => {
      if (!live || !host.current) return;
      const old = saved();
      const wanted = sent ? undefined : find(params.get("at"));
      const start = (sent ?? wanted)?.world ?? (params.has("under") && realms.under.places.length ? "under" : "top");
      const next = new Engine(host.current, realms.top.places, realms.under.places, wall, {
        world: (id) => {
          here.current = id;
          setWorld(id);
          setMap(false);
          head(0);
          write((q) => tell(q, id));
          document.querySelector('meta[name="theme-color"]')?.setAttribute("content", id === "under" ? "#0b0e1b" : "#f6f1e6");
        },
        near: (i) => { setNear(i); if (i >= 0) { const { row, pins } = realms[here.current]; setMap(false); head(row.indexOf(pins[i])); } },
        seen: (top, under) => { setVisited({ top, under }); keep(); },
        moved: () => setMoved(true),
        did: (what) => setKnown((old) => (old.includes(what) ? old : [...old, what])),
        dive: (i, stage) => {
          setDive(stage === "out" ? null : stage);
          if (stage === "going") siteOf(at(i))?.screen.forEach((src, _, all) => { new window.Image().src = imageUrl(src, all.length); });
          if (stage === "in") enter(at(i));
        },
        screen: (box) => {
          const el = open.current;
          if (!el) return;
          el.dataset.on = String(!!box);
          // On the corner of the screen, or in the middle where something hangs next to it.
          if (box) el.style.translate = `${(box.x + (here.current === "under" ? 7 : box.w / 2)).toFixed(1)}px ${(box.y + box.h / 2).toFixed(1)}px`;
        },
        party: () => setParty(true),
        move: (x, z, yaw) => {
          if (!marker.current) return;
          marker.current.style.setProperty("--look", `${(-yaw).toFixed(3)}rad`);
          const [u, v] = markerAt(x, z);
          marker.current.style.left = `${(u * 100).toFixed(2)}%`;
          marker.current.style.top = `${(v * 100).toFixed(2)}%`;
        },
        deep: (depth, i) => {
          if (marker.current) marker.current.style.top = depthAt(depth, realms.under.places.length);
          if (heading.current !== i) head(i);
        },
        stick: (at) => { if (stick.current) show(stick.current, at); },
        swipe: (by) => { const { row } = realms[here.current]; const i = (heading.current + by + row.length) % row.length; head(i); next.go(row[i].id); },
        go: (id) => { head(realms[here.current].row.findIndex((p) => p.id === id)); next.go(id); },
      }, old, beat, first, start);
      walk.current = next;
      setWay(first);
      if (old) { setVisited({ top: old.seen, under: old.below }); setMoved(true); setParty(old.seen.length === realms.top.places.length); }
      setReady(true);
      if (wanted) {
        next.go(realms[start].places[wanted.i].stop.id);
        // Once is enough: after that they stay wherever they go.
        write((q) => q.delete("at"));
      }
      // If they have not closed it again while the city was loading.
      const page = find(new URLSearchParams(window.location.search).get("in"));
      if (page) next.within(page.i, page.world);
      if (!localStorage.getItem(TAUGHT)) setLesson(true);
    }).catch(() => {
      if (!live) return;
      setFailed(true);
      // No 3D on this device at all: the list shows the same things, after the website they came for.
      flat.current = !document.createElement("canvas").getContext("webgl2");
      if (flat.current && !new URLSearchParams(window.location.search).has("in")) router.replace(LIST);
    });
    window.addEventListener("pagehide", keep);
    return () => {
      live = false;
      keep();
      window.removeEventListener("pagehide", keep);
      walk.current?.dispose();
      walk.current = null;
    };
  }, [router]);

  const dark = world === "under";
  /** There is only one way to get about in the void. */
  const manner = dark ? "roo" : way;

  // Tell the camera which part of the screen is covered.
  useEffect(() => {
    const way = manner;
    const measure = () => {
      const wide = window.matchMedia("(min-width: 900px)").matches;
      const [w, h] = [window.innerWidth, window.innerHeight];
      const [low, high] = [document.querySelector(`.${styles.dock}, [data-way="map"] .${styles.chart}`), card.current];
      const over = (el: Element | null, most: number) => (el ? Math.min(h * most, h - el.getBoundingClientRect().top) : 0);
      const covered = way !== "swipe" || high ? side.current : null;
      const right = wide && covered ? w - covered.getBoundingClientRect().left : 0;
      // A big map takes up more of a phone than a card does.
      const bottom = wide ? (way === "swipe" ? over(low, 0.3) : way === "map" ? over(high, 0.42) : 0) : Math.max(over(high, way === "map" ? 0.68 : 0.5), way === "map" || way === "swipe" ? over(low, 0.6) : 0);
      // The years at the side of a phone.
      walk.current?.setInset(right || (!wide && dark ? 40 : 0), bottom);
      page.current?.style.setProperty("--low", `${Math.round(bottom)}px`);
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [near, ready, party, manner, dark]);

  /** Out through the screen again, and maybe on to the next place. */
  const out = useCallback(() => {
    const next = onward.current;
    onward.current = undefined;
    setInside(null);
    setDive(null);
    if (flat.current) router.replace(LIST);
    walk.current?.leave(next);
  }, [router]);
  const leave = useCallback((next?: string | Spot) => {
    onward.current = next;
    // Back does the rest, below.
    if (depth()) { window.history.go(-depth()); return; }
    write((q) => { q.delete("in"); tell(q, here.current); });
    out();
  }, [out]);
  useEffect(() => {
    const back = () => {
      const id = new URLSearchParams(window.location.search).get("in");
      if (!id) { write((q) => tell(q, here.current)); out(); }
      // Back to the page before, or forward again.
      else { const to = find(id); if (to) setInside({ id: realms[to.world].places[to.i].stop.id, flown: false }); }
    };
    window.addEventListener("popstate", back);
    return () => window.removeEventListener("popstate", back);
  }, [out]);
  /** From one page straight to another. */
  const visit = useCallback((id: string) => {
    if (!find(id)) { leave(id); return; }
    write((q) => { q.set("in", id); tell(q, here.current); }, "pushState", depth() && depth() + 1);
    setInside({ id, flown: false });
  }, [leave]);
  /** Behind a page they are standing at the place it is about, however they got there. */
  const covered = useCallback((id: string, flown: boolean) => {
    const to = find(id);
    if (flown || !to) walk.current?.rest(true);
    else walk.current?.within(to.i, to.world);
  }, []);

  const taught = useCallback(() => { setLesson(false); localStorage.setItem(TAUGHT, "1"); }, []);
  /** Show how it works, or put it away again. */
  const teach = () => { walk.current?.lesson(); setKnown([]); if (lesson) taught(); else setLesson(true); };
  useEffect(() => {
    if (!before) return;
    const t = setTimeout(() => setBefore(null), 9000);
    return () => clearTimeout(t);
  }, [before]);

  const step = useCallback(() => { setMap(false); if (near >= 0) walk.current?.open(near); }, [near]);
  const learnt = useCallback((what: Skill) => setKnown((old) => (old.includes(what) ? old : [...old, what])), []);
  const go = useCallback((id: string) => { setMap(false); learnt("go"); walk.current?.go(id); }, [learnt]);
  const fly = useCallback((x: number, z: number) => { setMap(false); learnt("go"); walk.current?.fly({ x, z }); }, [learnt]);
  const change = (to: WayId) => {
    setWay(to);
    setMoved(false);
    setMap(false);
    walk.current?.setWay(to);
    write((q) => q.set("way", to));
  };
  const restart = () => { setBefore(walk.current?.saved ?? null); setParty(false); walk.current?.restart(); };
  const undo = () => { if (before) walk.current?.restore(before); setBefore(null); };

  const { places, pins, row } = realms[world];
  const seen = visited[world];
  const stop = near >= 0 ? places[near]?.stop : null;
  const last = party && !stop && !dark;
  const shots = (stop && pictures.get(stop.id)) || NONE;
  const links = !stop ? [] : stop.id === "portfolio" ? contactLinks : linksOf(stop.id);
  const site = inside && siteOf(inside.id);
  const its = realms[find(site?.id ?? null)?.world ?? world];
  /** The island under the one they are on, or on their way to. Under the last of them is the light. */
  const [now, below] = dark ? [pins[goal], pins[goal + 1]] : [];

  return (
    <main ref={page} className={styles.page} data-ready={ready} data-near={stop?.id ?? ""} data-seen={seen.length} data-way={manner} data-world={world} data-dive={dive ?? ""}>
      <div ref={host} className={styles.stage} role="img" aria-label={dark ? "A dark void with old projects floating in it, each older than the one above, and a kangaroo falling past them" : "Sydney drawn in ink, with a small person hopping through it"} />
      <div className={`${styles.veil} ${ready ? "" : styles.veilOn}`} aria-hidden>
        {!failed && <Image className={styles.hopper} src="/walk/head-blank.webp" alt="" width={100} height={97} unoptimized priority />}
      </div>
      {failed && <p className={styles.failed}>The map could not start here. <Link href={LIST}>See the projects instead</Link></p>}
      {/* Only seen by someone who has waited a long time, even if none of the code ever got to them. */}
      {!ready && !failed && <p className={`${styles.failed} ${styles.late}`}>Still loading. <Link href={LIST} prefetch={false}>See the projects instead</Link></p>}

      <header className={styles.top}>
        <h1 className={styles.name}>{siteData.hero.name}</h1>
        <ul className={styles.wells} style={{ "--across": wells[world].length > 9 ? Math.ceil(wells[world].length / 2) : wells[world].length } as React.CSSProperties} aria-label={`${seen.length} of ${wells[world].length} places visited`}>
          {wells[world].map((p) => <li key={p.stop.id} data-on={seen.includes(p.stop.id)} style={{ "--c": p.colour } as React.CSSProperties} />)}
        </ul>
        {/* For anyone in a hurry. Fetched ahead only once the city has loaded. */}
        <Link href={LIST} className={styles.all} prefetch={ready ? null : false} aria-label="All projects" title="All projects"><LayoutGrid size={22} aria-hidden /></Link>
        <nav className={styles.tools}>
          <Hello links={contactLinks}><MessageCircle size={19} aria-hidden />Say hi</Hello>
          {!HINTS[way] && !dark && <button onClick={teach} aria-pressed={lesson} aria-label="How to get around" title="How to get around"><CircleQuestionMark size={21} aria-hidden /></button>}
          <button onClick={restart} disabled={!visited.top.length && !dark} aria-label="Start over with no colour" title="Start over"><RotateCcw size={19} aria-hidden /></button>
        </nav>
      </header>
      {dark && <button className={styles.up} onClick={() => go(UP)}><ArrowUp size={20} strokeWidth={2.8} aria-hidden />Back up</button>}
      {below && ready && !dive && !inside && (
        <button className={styles.down} style={{ "--c": below.colour } as React.CSSProperties} onClick={() => walk.current?.deeper(1)}>
          <ArrowDown size={22} strokeWidth={2.8} aria-hidden />{below.way ? "Back to Sydney" : below.year && below.year !== now?.year ? `Fall to ${below.year}` : "Keep falling"}
        </button>
      )}
      {before && <p className={styles.undo} role="status">Blank paper again.<button onClick={undo}>Undo</button></p>}

      {ready && !HINTS[way] && lesson && !dive && !inside && !dark && <Lesson known={known} near={!!stop} onDone={taught} />}
      {ready && !moved && !dark && HINTS[way] && (
        <p className={styles.hint} role="img" aria-label={HINTS[way]}><span className={styles.finger}><Pointer size={38} strokeWidth={1.6} /></span></p>
      )}
      <div ref={stick} className={styles.stick} aria-hidden><i /><b /></div>
      <button ref={open} className={styles.enter} style={{ "--c": stop ? places[near].colour : undefined } as React.CSSProperties} onClick={step} aria-label={stop ? `Go into ${stop.title}` : "Go in"} title="Go in" tabIndex={-1}><Maximize size={24} strokeWidth={2.4} aria-hidden /></button>
      {choose && ready && <Switch way={way} onWay={change} />}

      <aside ref={side} className={styles.side} data-map={!dark && (map || way === "map")} data-calm={moved}>
        {dark
          ? <div className={styles.fold}><Depth pins={pins} seen={seen} near={stop?.id ?? null} share={visited.top.length / realms.top.places.length} marker={marker} onPick={go} /></div>
          : way === "swipe" ? <Dock pins={row} seen={seen} goal={goal} onPick={(i) => { heading.current = i; setGoal(i); go(row[i].id); }} />
          : (
            <div className={styles.fold}>
              <Chart
                key={world} pins={pins} share={visited.top.length / realms.top.places.length} seen={seen} near={stop?.id ?? null} marker={marker} onPin={go} onSpot={fly}
                {...(way === "map" && { onCarry: (x: number, z: number) => walk.current?.carry({ x, z }), onDrop: () => walk.current?.release() })}
              />
              {way !== "map" && (
                <button className={styles.unfold} onClick={() => setMap(!map)} aria-expanded={map} aria-label={map ? "Close the map" : "Open the map"}>
                  {map ? <X size={18} aria-hidden /> : <MapIcon size={16} aria-hidden />}
                </button>
              )}
            </div>
          )}
        {(stop || last) && (
          <article ref={card} key={stop?.id ?? "end"} className={styles.card} data-end={!stop} style={{ "--c": stop ? places[near].colour : "#f3b53a" } as React.CSSProperties} aria-live="polite">
            {shots.length > 0 && <Pictures shots={shots} onPick={step} />}
            {stop ? (
              <>
                <div className={styles.head}>
                  <Image className={styles.thumb} src={shots[0]?.src ?? stop.images[0]} alt="" width={160} height={120} />
                  <div className={styles.title}>
                    <h2>{stop.title}</h2>
                    <p>{stop.line}</p>
                  </div>
                  {links.length > 0 && <Links links={links} always={false} />}
                </div>
                <button className={styles.open} onClick={step}><Maximize size={20} strokeWidth={2.4} aria-hidden /><span>Go inside</span></button>
              </>
            ) : (
              <div className={styles.end}>
                <button onClick={() => walk.current?.celebrate()} aria-label="Fireworks again"><Image src="/walk/figure.webp" alt="" width={359} height={460} unoptimized /></button>
                <div>
                  <h2>Say hi</h2>
                  <Links links={contactLinks} always />
                </div>
                <button className={styles.close} onClick={() => setParty(false)} aria-label="Close"><X size={18} aria-hidden /></button>
              </div>
            )}
          </article>
        )}
      </aside>
      {site && (
        <Inside
          site={site} under={its === realms.under} colour={its.pins.find((p) => p.id === site.id)!.colour} pins={its.pins} row={its.row} seen={visited[its === realms.under ? "under" : "top"]}
          share={visited.top.length / realms.top.places.length} flown={inside.flown} onOpen={covered} onVisit={visit} onLeave={leave}
        />
      )}
    </main>
  );
}
