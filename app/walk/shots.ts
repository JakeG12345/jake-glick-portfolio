import type { Project } from "../data/projects";
import { projectById, projects } from "../data/projects";
import { madeAt, oldProjects, picturesOf, saidOf, stopInfo, underInfo, waysOf, type Told, type Way } from "./stops";

/** One picture to look at, what it shows and where it leads. */
export type Shot = {
  src: string;
  title: string;
  year: string;
  links: Way[];
  /** The project's own page, for anyone who wants to read. */
  page?: string;
  /** A cut-out on paper instead of a screenshot. */
  cutout?: boolean;
};

export const allOf = (p: Project): Shot[] => picturesOf(p).map((src) => ({ src, title: p.title, year: p.year, links: p.links, page: `/projects/${p.id}` }));
const cover = (p: Project) => allOf(p).slice(0, 1);
/** A picture of a project leads to that project, wherever it hangs. */
const known = new Map(projects.flatMap(allOf).map((shot) => [shot.src, shot]));
export const picture = (src: string, title: string, year = ""): Shot => ({ src, title, year, links: known.get(src)?.links ?? [], page: known.get(src)?.page });

/** What there is to tell about a place, each with its pictures and links. */
export const blocksOf = (id: string): (Told & { shots: Shot[]; links: Way[] })[] => (saidOf(id)?.blocks ?? []).flatMap((told) => {
  const p = projectById.get(told.project ?? "");
  if (told.project && !p) return [];
  const shots = told.images?.length ? told.images.map((src) => picture(src, told.title, p?.year)) : p ? allOf(p) : [];
  return [{ ...told, shots, links: (told.links ? waysOf(told.links) : p?.links ?? []).filter((l) => l.href !== told.video) }];
});

/** The best looking old projects, in the order they hang. Any others follow, newest first. */
const BEST = ["blender-donut", "degree6", "city-sights", "decentralised-twitter", "car-lifestory-web", "the-internet", "swiftui-foundations-data", "space-invaders", "bellevue-mower", "ios-calculator", "pragma", "simplesheets", "atari-breakout"];
const rank = (p: Project) => (BEST.indexOf(p.id) + BEST.length + 1) % (BEST.length + 1);
// A few prototypes only borrow a picture from a later version, so they stay off the wall.
const hung = oldProjects.filter((p) => p.image).sort((a, b) => rank(a) - rank(b));

/** Every picture there is of a place, for the card outside. */
export function shotsOf(id: string): Shot[] {
  // Jake's photo already stands there, larger than life.
  if (id === "portfolio") return [];
  if (id === "project-graveyard") return hung.flatMap(cover);
  const stop = [...stopInfo, ...underInfo].find((s) => s.id === id);
  const project = projectById.get(id);
  const own = madeAt.has(id) || !project ? [] : allOf(project);
  const all = [...(stop?.images ?? []).map((src) => own.find((s) => s.src === src) ?? picture(src, stop!.title)), ...blocksOf(id).flatMap((b) => b.shots.slice(0, 1)), ...own];
  return all.filter((shot, i) => all.findIndex((s) => s.src === shot.src) === i);
}
