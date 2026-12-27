import siteData from "./data/site.json";

// Studio says what the home page is. When that is the walk, the list of
// projects has its own address instead, and every link follows.
export const WALK_IS_HOME = siteData.homeLayout === "walk";
export const WALK = WALK_IS_HOME ? "/" : "/walk";
export const LIST = WALK_IS_HOME ? "/projects" : "/";
/** The city in one picture, for a shared link and for the tile on the list. A new picture needs a new name, because other sites remember the old one. */
export const WALK_PICTURE = "/walk/share-kangaroo.jpg";
