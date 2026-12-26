import { projectById, projectImageSrc, type Project, type ProjectLink } from "../data/projects";
import siteData from "../data/site.json";
import { oldProjects } from "../explore/stops";
import { schoolProjects } from "../sydney/stops";

/** One picture to look at, what it shows and where it leads. */
export type Shot = {
  src: string;
  title: string;
  year: string;
  links: Pick<ProjectLink, "label" | "href">[];
  /** The project's own page, for anyone who wants to read. */
  page?: string;
  /** A cut-out on paper instead of a screenshot. */
  cutout?: boolean;
};

const of = (p: Project): Shot[] =>
  [projectImageSrc(p), ...(p.gallery ?? [])]
    .filter((src) => !src.startsWith("/projects/generated/"))
    .map((src) => ({ src, title: p.title, year: p.year, links: p.links, page: `/projects/${p.id}` }));
const cover = (p: Project) => of(p).slice(0, 1);

/** The best looking old projects, in the order they hang. Any others follow, newest first. */
const BEST = ["blender-donut", "pack-town", "degree6", "city-sights", "dungeon-game", "last-harvest", "decentralised-twitter", "car-lifestory-web", "kwizi", "the-internet", "swiftui-foundations-data", "space-invaders", "story-videos", "quant-trading-bot", "bellevue-mower", "tasman-land", "ios-calculator", "pragma", "signal-shelf", "simplesheets", "atari-breakout"];
const rank = (p: Project) => (BEST.indexOf(p.id) + BEST.length + 1) % (BEST.length + 1);
// A few prototypes only borrow a picture from a later version, so they stay off the wall.
const hung = oldProjects.filter((p) => p.image).sort((a, b) => rank(a) - rank(b));

/** Every picture there is of a place. */
export function shotsOf(id: string): Shot[] {
  // Jake's photo already stands there, larger than life.
  if (id === "portfolio") return [];
  if (id === "project-graveyard") return hung.flatMap(cover);
  // Jiu-jitsu has its own place next door, so its picture goes last here.
  if (id === "moriah-college") return [...schoolProjects].sort((a, b) => +(a.id === "moriah-jiu-jitsu") - +(b.id === "moriah-jiu-jitsu")).flatMap(cover);
  // Nothing to show from a week at someone else's office, so the model stands in.
  if (id === "quantium-work-experience") return [{ src: "/walk/quantium-work-experience-large.webp", title: "Quantium", year: "2024", links: [], cutout: true }];
  const project = projectById.get(id);
  const shots = project ? of(project) : [];
  if (id === "idea-aid") {
    // The Harvard course it was built for, and the one after it.
    shots.push(...siteData.courses.map((c) => ({ src: c.image, title: c.name, year: c.year, links: [{ label: "Certificate", href: c.href }] })));
  }
  return shots;
}
