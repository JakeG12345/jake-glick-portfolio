import { projectById, type Project } from "../data/projects";
import siteData from "../data/site.json";
import { allOf, blocksOf, picture, shotsOf, type Shot } from "./shots";
import { linksOf, saidOf, stopInfo, underInfo, UP, waysOf, type Way } from "./stops";

// What is on the screen at each place: a small website of its own. Everything
// it says and shows comes from Studio: a few words about the place, its results,
// its stories, and then a block for each thing worth telling. This file only
// puts those in order.

/** A picture with a name under it. */
export type Card = { title: string; note?: string; shots: Shot[] };
export type Job = { role: string; company: string; date: string; image?: string; /** Where on the map it is. */ place?: string };
export type Step = { shot: Shot; when?: string; text?: string };
export type Section =
  /** One thing to tell, next to a large picture of it or a video. `flip` puts the picture on the other side. */
  | { kind: "block"; name: string; text: string[]; shots: Shot[]; video?: string; links: Way[]; /** A place on the map to jump to. */ to?: string; flip: boolean }
  | { kind: "cards"; title?: string; cards: Card[] }
  /** Pictures in the order things happened, each with when that was, or a few words, or both. Small square ones are for drawings. */
  | { kind: "story"; title?: string; square?: boolean; steps: Step[] }
  | { kind: "results"; title: string; rows: { name: string; mark: string; note: string }[] }
  | { kind: "jobs"; title: string; jobs: Job[] }
  | { kind: "wall"; shots: Shot[] };

export type Site = {
  id: string;
  title: string;
  line: string;
  /** A few paragraphs, under the line. */
  about: string[];
  /** The same pictures as on the screen outside. */
  screen: string[];
  /** The first is the one that matters. */
  links: Way[];
  sections: Section[];
};

const paragraphs = (text = "") => text.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);

/** The stories of a place, each told in pictures, in the order Studio has them. */
const stories = (id: string) => (saidOf(id)?.stories ?? []).flatMap(({ title, square, steps }): Section[] => {
  const told = steps.filter((step) => step.image).map(({ when, text, image }): Step => ({
    // Under a time it matters what happened, and under a name it is the name that matters.
    when, text, shot: square ? picture(image, when || text, when && text) : picture(image, text || title, when),
  }));
  return told.length ? [{ kind: "story", title, square, steps: told }] : [];
});

const results = (id: string): Section[] => {
  const { title = "", rows = [] } = saidOf(id)?.results ?? {};
  const told = rows.filter((row) => row.name && row.mark);
  return told.length ? [{ kind: "results", title, rows: told }] : [];
};

const blocks = (id: string): Section[] => blocksOf(id)
  .filter(({ to }) => !to || stopInfo.some((s) => s.id === to))
  .map(({ title, text, shots, video, links, to }, i) => ({ kind: "block", name: title, text: paragraphs(text), shots, links, video, to, flip: i % 2 > 0 }));

/** Jobs that have a place of their own in the city. */
const JOBS_AT: Record<string, string> = { Jashby: "jashby", AIgile: "what-the-puck", Quantium: "quantium-work-experience" };

/** What comes after that, where there is more. */
const MORE: Record<string, () => Section[]> = {
  portfolio: () => [{ kind: "jobs", title: "Where I've worked", jobs: siteData.experiences.map((e) => {
    const place = JOBS_AT[e.company];
    return { ...e, date: e.date.replace(/\s*-\s*/, " – "), ...(stopInfo.some((s) => s.id === place) && { place, image: `/walk/models/${place}.webp` }) };
  }) }],
  "idea-aid": () => [{ kind: "cards", title: "My certificates", cards: siteData.courses.map((c) => ({ title: c.name, note: c.year, shots: [{ src: c.image, title: c.name, year: c.year, links: [] }] })) }],
  "project-graveyard": () => [{ kind: "wall", shots: shotsOf("project-graveyard") }],
};

/** An old project fits on one page. Any pictures besides the one on its screen come after it. */
const old = (p: Project): Section[] => { const shots = allOf(p).slice(1); return shots.length ? [{ kind: "wall", shots }] : []; };
/** When it was made and with what, for one that has nothing else to say. */
const made = ({ year, stack }: Project) => {
  const [from, to] = year.split(/\s*-\s*/);
  const kit = stack.slice(0, 3);
  const last = kit.pop();
  return `Made ${to ? `from ${from} to ${to}` : `in ${from}`}${last ? ` with ${kit.length ? `${kit.join(", ")} and ` : ""}${last}` : ""}.`;
};

/** The button that matters says where it goes. */
const named = ({ label, href }: Way): Way => {
  if (label !== "Live site") return { label, href };
  const { hostname } = new URL(href);
  return { href, label: hostname.split(".").length > 2 ? "Open it" : hostname };
};

/** The website at a place. */
export function siteOf(id: string): Site | null {
  const up = stopInfo.find((s) => s.id === id);
  const stop = up ?? underInfo.find((s) => s.id === id && id !== UP);
  if (!stop) return null;
  const project = projectById.get(id);
  const said = saidOf(id);
  /** An old project speaks for itself, unless Studio has more to say about it. */
  const own = up || said?.about ? undefined : project;
  const sections = [...results(id), ...stories(id), ...blocks(id), ...(MORE[id]?.() ?? (project && !up ? old(project) : []))];
  // Where a block is about the same project, its links are down there.
  const ways = id === "portfolio" ? waysOf(siteData.contactLinks) : said?.blocks?.some((b) => b.project === id) ? waysOf(said.links) : linksOf(id);
  return {
    id,
    title: stop.title,
    line: own ? own.summary : stop.line,
    about: own ? paragraphs(own.detail || made(own)) : paragraphs(said?.about),
    screen: id === "project-graveyard" ? shotsOf(id).map((shot) => shot.src).slice(0, 12) : stop.images,
    links: [...ways.map(named), ...(said?.post ? [{ label: "Read my post", href: said.post }] : [])],
    sections: sections.map((part) => (part.kind === "block" ? { ...part, links: part.links.map(named) } : part)),
  };
}
