import { archiveProjects, districtOf, districts, tourStops } from "../cityModel";
import { projectById, projectImageSrc } from "../data/projects";
import siteData from "../data/site.json";
import type { DistrictInfo, StopInfo } from "./geography";

// Same stops, districts and order as /map, so Studio still controls them.
export const districtInfo: DistrictInfo[] = districts;

const real = (src: string) => !src.startsWith("/projects/generated/");
export const oldProjects = archiveProjects
  .filter((p) => real(projectImageSrc(p)))
  .sort((a, b) => b.year.localeCompare(a.year));

const COLLAGE = ["dungeon-game", "pack-town", "the-internet", "last-harvest", "space-invaders", "blender-donut"];

export const stopInfo: StopInfo[] = tourStops.map((stop) => {
  const district = districts.find((d) => d.id === districtOf(stop.id))!;
  const base = { id: stop.id, district: district.id, color: district.color };
  if (stop.id === "portfolio") {
    return { ...base, title: siteData.hero.name, year: "Sydney", line: siteData.hero.line, images: [siteData.hero.photo] };
  }
  if (stop.id === "project-graveyard") {
    const picks = COLLAGE.map((id) => projectById.get(id)).filter((p) => p !== undefined);
    return { ...base, title: "Old projects", year: "2021 - 2026", line: `${archiveProjects.length} more things I built or learned from.`, images: (picks.length === 6 ? picks : oldProjects.slice(0, 6)).map(projectImageSrc) };
  }
  const src = projectImageSrc(stop);
  return {
    ...base,
    title: projectById.get(stop.id)?.title ?? stop.title,
    year: stop.year,
    line: stop.summary,
    page: projectById.has(stop.id) ? `/projects/${stop.id}` : undefined,
    images: real(src) ? [src] : [],
  };
});
