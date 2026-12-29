import { allProjects, projectById, projectImageSrc, type Project, type ProjectLink } from "../data/projects";
import siteData from "../data/site.json";
import type { StopInfo } from "../explore/geography";
import { oldProjects as archive } from "../explore/stops";
import { schoolProjects, stopInfo as shared } from "../sydney/stops";

// The walk has the same places as /map, and one more for each of the newest
// things. Those show for as long as one of their projects is on in Studio. All
// the words and pictures of a place are in Studio too, under Walk.
// The old projects hang in the void under the city, one below the other.

export type Way = Pick<ProjectLink, "label" | "href">;
/** One thing to tell about a place, with a picture or a video next to it. */
export type Told = {
  title: string;
  /** An empty line starts a new paragraph. */
  text: string;
  /** Its pictures and links come from this project, and it goes when the project is switched off. */
  project?: string;
  /** Instead of the pictures of the project. The first one is what a video shows before it plays. */
  images?: string[];
  video?: string;
  links?: Way[];
  /** A place on the map that it leads to. */
  to?: string;
};
/** What Studio has to say about a place. */
export type Said = {
  id: string;
  title: string;
  short: string;
  line: string;
  about?: string;
  /** What is on its screen: one picture, or four. */
  screen?: string[];
  /** Where the post about it is. */
  post?: string;
  links?: Way[];
  results?: { title: string; rows: { name: string; mark: string; note: string }[] };
  stories?: { title: string; square?: boolean; steps: { when: string; text: string; image: string }[] }[];
  blocks?: Told[];
};

/** An old project with an island of its own. Whatever it leaves out comes from the project itself, and one that is not a project at all says everything here. */
type Old = Partial<Said> & { id: string; line: string; year?: string; color?: string };

type Extra = { id: string; made: string[] };
const NEWEST: Extra[] = [
  { id: "roblox", made: ["last-harvest", "pack-town", "tasman-land"] },
  { id: "studio-kit", made: ["studio-kit", "signal-shelf", "story-videos"] },
];
/** Shown inside a place up here, so not among the old ones as well. */
const INSIDE = ["kwizi", "competitive-programming-archive", "cpp-aio-prep"];
const extra = NEWEST
  .filter(({ id }) => !shared.some((stop) => stop.id === id))
  .map((e) => ({ ...e, made: e.made.map((id) => projectById.get(id)).filter((p) => p !== undefined) }))
  .filter(({ made }) => made.length > 0);

export const picturesOf = (p: Project) => [projectImageSrc(p), ...(p.gallery ?? [])].filter((src) => !src.startsWith("/projects/generated/") && !src.endsWith(".svg"));

/** The way out of the void. */
export const UP = "up";

/** The projects that share a place of their own. */
export const madeAt = new Map<string, Project[]>(extra.map(({ id, made }) => [id, made]));

const under = siteData.walk.under as Old[];
const places = new Map([...under, ...(siteData.walk.places as Said[])].map((p) => [p.id, p]));
export const saidOf = (id: string): Partial<Said> | undefined => places.get(id);
/** Pictures of projects that are switched off stay off every screen. */
const off = new Set(allProjects.filter((p) => p.hidden).flatMap(picturesOf));
/** A screen has room for one picture, or for four. */
const onScreen = (images: string[]) => { const on = images.filter((src) => src && !off.has(src)); return on.slice(0, on.length < 4 ? 1 : 4); };
/** What it is called where there is little room. */
export const shortOf = (id: string) => saidOf(id)?.short || [...stopInfo, ...underInfo].find((stop) => stop.id === id)?.title || "";
const named = (stop: StopInfo): StopInfo => {
  const said = saidOf(stop.id);
  const screen = onScreen(said?.screen ?? []);
  return { ...stop, title: said?.title || stop.title, line: said?.line ?? stop.line, images: screen.length ? screen : stop.images };
};

const added = extra.map(({ id, made }): StopInfo => ({
  id,
  district: "flagship",
  color: made[0].color,
  title: made[0].title,
  year: made[0].year,
  line: made[0].summary,
  images: onScreen(made.flatMap((p) => picturesOf(p).slice(0, 1))),
}));
/** Jiu-jitsu is something that happened at school, so it is shown there for as long as the school is. */
const atSchool = shared.some((stop) => stop.id === "moriah-college");
const old = shared.filter((stop) => !(atSchool && stop.id === "moriah-jiu-jitsu"));
const last = old.findIndex((stop) => stop.id === "project-graveyard");
/** Every place on the walk, with the old projects last. */
export const stopInfo: StopInfo[] = (last < 0 ? [...old, ...added] : [...old.slice(0, last), ...added, ...old.slice(last)]).map(named);

const placed = new Set([...extra.flatMap(({ made }) => made.map((p) => p.id)), ...(atSchool ? schoolProjects.map((p) => p.id) : []), ...INSIDE]);
export const oldProjects = archive.filter((p) => !placed.has(p.id));

/** There is room for this many of them, besides the wall that has them all. */
export const ROOM = 12;
const wall = stopInfo.find((stop) => stop.id === "project-graveyard");
/** One island for each that has a picture to show, unless what it is about is switched off. */
const islands = under.flatMap(({ id, title, line, year, color, screen, blocks = [] }): StopInfo[] => {
  const p = projectById.get(id);
  const about = blocks.filter((b) => b.project);
  if (p ? !oldProjects.includes(p) : !title || (about.length > 0 && !about.some((b) => projectById.has(b.project!)))) return [];
  const own = onScreen(screen ?? []);
  const images = own.length || !p ? own : picturesOf(p).slice(0, 1);
  return !images.length ? [] : [{ id, district: "old", color: color || p?.color || "#7c8cff", title: title || p!.title, year: year || p?.year || "", line: line || p?.summary || "", images }];
});
const since = (stop: StopInfo) => parseInt(stop.year, 10) || 0;
/** What is in the void, for as long as there are old projects: first the wall, then those that Studio gives an island of their own, older and older, and the way back up. */
export const underInfo: StopInfo[] = !wall ? [] : [
  wall,
  ...islands.slice(0, ROOM).sort((a, b) => since(b) - since(a)),
  { id: UP, district: "old", color: "#ffe9a8", title: "Back up", year: "", line: "", images: [] },
];

/** Projects that are shown on an island together with others: where to find them. */
export const together = Object.fromEntries(under.flatMap(({ id, blocks = [] }) => blocks.flatMap((b) => (b.project && b.project !== id && !underInfo.some((s) => s.id === b.project) ? [[b.project, id]] : []))));

const MAIL = siteData.contactLinks.find((l) => l.href.startsWith("mailto:"))?.href ?? "";
/** Links as they are in Studio, where "mailto:" on its own is the address under Contact. */
export const waysOf = (links: Way[] = []): Way[] => links.map((l) => (l.href === "mailto:" ? { ...l, href: MAIL } : l)).filter((l) => l.label && l.href);

/** Where a place leads, for the card outside. */
export function linksOf(id: string): Way[] {
  const said = waysOf(saidOf(id)?.links);
  return said.length || madeAt.has(id) ? said : projectById.get(id)?.links ?? [];
}
