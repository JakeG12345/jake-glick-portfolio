import { projectById, projectImageSrc, type Project, type ProjectLink } from "../data/projects";
import siteData from "../data/site.json";
import type { StopInfo } from "../explore/geography";
import { oldProjects as archive } from "../explore/stops";
import { stopInfo as shared } from "../sydney/stops";

// The walk has the same places as /map, and one more for each of the newest
// things. Those show for as long as one of their projects is on in Studio. The
// name of each place, and the one line about it, are in Studio too, under Walk.
// The old projects have a whole city to themselves, under this one.

type Extra = { id: string; made: string[] };
const NEWEST: Extra[] = [
  { id: "signal-shelf", made: siteData.walk.side },
  { id: "roblox", made: ["last-harvest", "pack-town", "tasman-land", "story-videos"] },
  { id: "studio-kit", made: ["studio-kit"] },
];
const extra = NEWEST
  .filter(({ id }) => !shared.some((stop) => stop.id === id))
  .map((e) => ({ ...e, made: e.made.map((id) => projectById.get(id)).filter((p) => p !== undefined) }))
  .filter(({ made }) => made.length > 0);

/** The picture that shows a project best, where that is not its cover. */
const FACES = ["/projects/last-harvest-5.jpg"];
export const picturesOf = (p: Project) =>
  [projectImageSrc(p), ...(p.gallery ?? [])]
    .filter((src) => !src.startsWith("/projects/generated/") && !src.endsWith(".svg"))
    .sort((a, b) => +FACES.includes(b) - +FACES.includes(a));

/** The way out of the city under this one. */
export const UP = "up";

/** The projects that share a place of their own. */
export const madeAt = new Map<string, Project[]>(extra.map(({ id, made }) => [id, made]));

/** What is on the screen at a place, where that is not simply the pictures of its project. */
const SCREENS: Record<string, string[]> = {
  "whatsapp-wrapped": ["/walk/camp-pitch.webp"],
  "quantium-work-experience": ["/walk/screen-quantium.webp"],
  "studio-kit": ["/walk/screen-marketing.webp"],
  "idea-aid": siteData.courses.slice(0, 1).map((course) => course.image),
};
const words = new Map(siteData.walk.places.map((p) => [p.id, p]));
/** What it is called where there is little room. */
export const shortOf = (id: string) => words.get(id)?.short || [...stopInfo, ...underInfo].find((stop) => stop.id === id)?.title || "";
const named = (stop: StopInfo): StopInfo => {
  const said = words.get(stop.id);
  return { ...stop, title: said?.title || stop.title, line: said?.line || stop.line, images: SCREENS[stop.id] ?? stop.images };
};

const added = extra.map(({ id, made }): StopInfo => ({
  id,
  district: "flagship",
  color: made[0].color,
  title: made[0].title,
  year: made[0].year,
  line: made[0].summary,
  images: id === "signal-shelf" ? picturesOf(made[0]).slice(0, 1) : made.flatMap((p) => picturesOf(p).slice(0, 1)),
}));
/** Jiu-jitsu is something that happened at school, so it is shown there for as long as the school is. */
const atSchool = shared.some((stop) => stop.id === "moriah-college");
const old = shared.filter((stop) => !(atSchool && stop.id === "moriah-jiu-jitsu"));
const last = old.findIndex((stop) => stop.id === "project-graveyard");
/** Every place on the walk, with the old projects last. */
export const stopInfo: StopInfo[] = (last < 0 ? [...old, ...added] : [...old.slice(0, last), ...added, ...old.slice(last)]).map(named);

const placed = new Set(extra.flatMap(({ made }) => made.map((p) => p.id)));
export const oldProjects = archive.filter((p) => !placed.has(p.id));

/** There is ground for this many of them, besides the wall that has them all. */
export const ROOM = 12;
const wall = stopInfo.find((stop) => stop.id === "project-graveyard");
/** The city under this one, for as long as there are old projects: first the wall, then those that Studio gives a place of their own, and the way back up. */
export const underInfo: StopInfo[] = !wall ? [] : [
  wall,
  ...siteData.walk.under.flatMap(({ id, line }) => {
    const p = oldProjects.find((q) => q.id === id);
    return p ? [{ id, district: "old", color: p.color, title: p.title, year: p.year, line: line || p.summary, images: picturesOf(p).slice(0, 1) }] : [];
  }).slice(0, ROOM),
  { id: UP, district: "old", color: "#ffe9a8", title: "Back up", year: "", line: "", images: [] },
];

/** Where a place leads, without saying the same address twice. */
export function linksOf(id: string): Pick<ProjectLink, "label" | "href">[] {
  const made = madeAt.get(id) ?? [projectById.get(id)].filter((p) => p !== undefined);
  return made.flatMap((p) => p.links).filter((link, i, all) => all.findIndex((l) => l.href === link.href) === i);
}
