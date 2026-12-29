import { projectById, projectImageSrc } from "../data/projects";
import { stopInfo as shared } from "../explore/stops";

// Things made at school, shown there instead of a plain sign. Studio still decides which projects appear.
const MADE_AT_SCHOOL = ["moriah-jiu-jitsu", "python-ist-practice", "competitive-programming-archive", "dungeon-game"];
export const schoolProjects = MADE_AT_SCHOOL.map((id) => projectById.get(id)).filter((p) => p !== undefined);

export const stopInfo = shared.map((stop) =>
  stop.id === "moriah-college" ? { ...stop, images: schoolProjects.map(projectImageSrc) } : stop);
