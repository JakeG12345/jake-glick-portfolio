import { projectById, projectImageSrc, type Project, type ProjectLink } from "../data/projects";
import type { StopInfo } from "../explore/geography";
import { oldProjects as archive } from "../explore/stops";
import { stopInfo as shared } from "../sydney/stops";

// The walk has the same places as /map, and one more for each of the newest
// things. Those show for as long as one of their projects is on in Studio.

type Extra = { id: string; title?: string; made: string[] };
const NEWEST: Extra[] = [
  { id: "signal-shelf", made: ["signal-shelf"] },
  { id: "roblox", title: "Roblox games", made: ["last-harvest", "pack-town", "tasman-land", "story-videos"] },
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

/** The projects that share a place of their own. */
export const madeAt = new Map<string, Project[]>(extra.map(({ id, made }) => [id, made]));

const added = extra.map(({ id, title, made }): StopInfo => ({
  id,
  district: "flagship",
  color: made[0].color,
  title: title ?? made[0].title,
  year: made[0].year,
  line: made[0].summary,
  images: made.flatMap((p) => picturesOf(p).slice(0, 1)),
}));
const last = shared.findIndex((stop) => stop.id === "project-graveyard");
/** Every place on the walk, with the old projects last. */
export const stopInfo: StopInfo[] = last < 0 ? [...shared, ...added] : [...shared.slice(0, last), ...added, ...shared.slice(last)];

const placed = new Set(extra.flatMap(({ made }) => made.map((p) => p.id)));
export const oldProjects = archive.filter((p) => !placed.has(p.id));

/** Where a place leads, without saying the same address twice. */
export function linksOf(id: string): Pick<ProjectLink, "label" | "href">[] {
  const made = madeAt.get(id) ?? [projectById.get(id)].filter((p) => p !== undefined);
  return made.flatMap((p) => p.links).filter((link, i, all) => all.findIndex((l) => l.href === link.href) === i);
}
