import { AtSign, BriefcaseBusiness, Code2, Globe2, Landmark, Mail, Smartphone, Video } from "lucide-react";
import { type Project, type ProjectLink, projects, projectImageSrc, featuredProject, projectById } from "./data/projects";
import cityData from "./data/city.json";
import siteData from "./data/site.json";

export const contactIcons: Record<string, typeof Mail> = {
  Email: Mail,
  GitHub: Code2,
  LinkedIn: BriefcaseBusiness,
  X: AtSign,
};
export const contactLinks = siteData.contactLinks.map((link) => ({
  ...link,
  Icon: contactIcons[link.label] ?? Globe2,
}));

export const landmarkButtons = [
  { id: "moriah-college", label: "Moriah", Icon: BriefcaseBusiness },
  { id: "quantium-work-experience", label: "Quantium", Icon: BriefcaseBusiness },
  { id: "whatsapp-wrapped", label: "Blackbird", Icon: BriefcaseBusiness },
];

// Projects are imported from ./data/projects to keep the scene component small
// and maintainable. See app/data/projects.ts for the full data set.

export type MapPoint = { x: number; z: number };

export const sydneyMap = {
  originLatitude: -33.8731,
  originLongitude: 151.2073,
  originX: -5.2,
  originZ: -4.8,
  latitudeScale: 415,
  longitudeScale: 365,
};

export function mapSydney(longitude: number, latitude: number, nudge: Partial<MapPoint> = {}): MapPoint {
  return {
    x: sydneyMap.originX + (longitude - sydneyMap.originLongitude) * sydneyMap.longitudeScale + (nudge.x ?? 0),
    z: sydneyMap.originZ + (sydneyMap.originLatitude - latitude) * sydneyMap.latitudeScale + (nudge.z ?? 0),
  };
}

export function nudgePoint(point: MapPoint, x = 0, z = 0): MapPoint {
  return { x: point.x + x, z: point.z + z };
}

export function pathPolygon(start: MapPoint, end: MapPoint, width: number): MapPoint[] {
  const dx = end.x - start.x;
  const dz = end.z - start.z;
  const length = Math.hypot(dx, dz);
  if (length < 0.01) return [];
  const normalX = (-dz / length) * (width / 2);
  const normalZ = (dx / length) * (width / 2);
  return [
    { x: start.x + normalX, z: start.z + normalZ },
    { x: end.x + normalX, z: end.z + normalZ },
    { x: end.x - normalX, z: end.z - normalZ },
    { x: start.x - normalX, z: start.z - normalZ },
  ];
}

export function plotPolygon(center: MapPoint, width: number, depth = width): MapPoint[] {
  return [
    { x: center.x - width / 2, z: center.z - depth / 2 },
    { x: center.x + width / 2, z: center.z - depth / 2 },
    { x: center.x + width / 2, z: center.z + depth / 2 },
    { x: center.x - width / 2, z: center.z + depth / 2 },
  ];
}

export function pointInPolygon(point: MapPoint, polygon: MapPoint[]) {
  let inside = false;
  for (
    let currentIndex = 0, previousIndex = polygon.length - 1;
    currentIndex < polygon.length;
    previousIndex = currentIndex, currentIndex += 1
  ) {
    const current = polygon[currentIndex];
    const previous = polygon[previousIndex];
    const intersects =
      current.z > point.z !== previous.z > point.z &&
      point.x < ((previous.x - current.x) * (point.z - current.z)) / (previous.z - current.z) + current.x;
    if (intersects) inside = !inside;
  }
  return inside;
}

export function pointInWalkableAreas(x: number, z: number, areas: MapPoint[][]) {
  return areas.some((area) => pointInPolygon({ x, z }, area));
}

export function pointInWalkableAreasWithRadius(x: number, z: number, areas: MapPoint[][], radius: number) {
  if (!pointInWalkableAreas(x, z, areas)) return false;
  if (radius <= 0.01) return true;

  const sampleCount = 14;
  for (let i = 0; i < sampleCount; i += 1) {
    const angle = (i / sampleCount) * Math.PI * 2;
    const sampleX = x + Math.cos(angle) * radius;
    const sampleZ = z + Math.sin(angle) * radius;
    if (!pointInWalkableAreas(sampleX, sampleZ, areas)) return false;
  }
  return true;
}

export function segmentInWalkableAreas(start: MapPoint, end: MapPoint, areas: MapPoint[][], radius: number) {
  const distance = Math.hypot(end.x - start.x, end.z - start.z);
  const steps = Math.max(1, Math.ceil(distance / Math.max(0.16, radius * 0.55)));
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    if (!pointInWalkableAreasWithRadius(
      start.x + (end.x - start.x) * t,
      start.z + (end.z - start.z) * t,
      areas,
      radius,
    )) {
      return false;
    }
  }
  return true;
}

export const sydneyPlaces = {
  harbourBridge: mapSydney(151.2108, -33.8523, { x: -0.5, z: 0.2 }),
  milsonsPoint: mapSydney(151.2116, -33.8462, { x: -0.2, z: 0.55 }),
  northSydney: mapSydney(151.2073, -33.8399, { x: -0.2, z: 1.45 }),
  kirribilli: mapSydney(151.2165, -33.8485, { x: -0.25, z: 0.2 }),
  operaHouse: mapSydney(151.2153, -33.8568, { x: -0.25, z: 0.35 }),
  cbd: mapSydney(151.2073, -33.8731),
  centralStation: mapSydney(151.2068, -33.8831, { x: -0.65, z: 0.05 }),
  blackbird: mapSydney(151.2118, -33.8818, { x: 0.35, z: -0.25 }),
  eveleigh: mapSydney(151.1945, -33.8952, { x: 0.35, z: -0.05 }),
  bondiJunction: mapSydney(151.2507, -33.8927, { x: 0.2, z: -0.7 }),
  queensPark: mapSydney(151.2474, -33.8976, { x: -0.35, z: -0.15 }),
  sportsField: mapSydney(151.2489, -33.9013, { x: 1.45, z: 0.45 }),
  doverHeights: mapSydney(151.2802, -33.8707, { x: -0.25, z: 0.15 }),
  bondiBeach: mapSydney(151.2743, -33.8915, { x: -0.4, z: 0.15 }),
};

// One description of the crossing, shared by the model, the walkable area and
// the ball's height, so the deck you see is the deck you roll on.
export const HARBOUR_BRIDGE = {
  south: { x: sydneyPlaces.harbourBridge.x - 0.1, z: sydneyPlaces.harbourBridge.z + 2.95 },
  north: { x: sydneyPlaces.harbourBridge.x + 0.4, z: sydneyPlaces.harbourBridge.z - 0.3 },
  deckY: 0.72,
  deckWidth: 1.85,
  rampLength: 1.9,
};

/**
 * Height of the bridge deck at a world point, and how far outside the deck the
 * point is. Distance is 0 on the deck and grows past its edges so the caller can
 * decide whether the ball is on the bridge at all.
 */
export function harbourBridgeSurface(x: number, z: number) {
  const { south, north, deckY, deckWidth, rampLength } = HARBOUR_BRIDGE;
  const axisX = north.x - south.x;
  const axisZ = north.z - south.z;
  const span = Math.hypot(axisX, axisZ);
  if (span < 0.01) return { height: 0, distance: Number.POSITIVE_INFINITY };
  const ux = axisX / span;
  const uz = axisZ / span;
  const along = (x - south.x) * ux + (z - south.z) * uz;
  const across = Math.abs((x - south.x) * -uz + (z - south.z) * ux);
  const sideDistance = Math.max(0, across - deckWidth / 2);
  if (along < -rampLength || along > span + rampLength) {
    return { height: 0, distance: Number.POSITIVE_INFINITY };
  }
  let height = deckY;
  if (along < 0) height = deckY * (1 + along / rampLength);
  else if (along > span) height = deckY * (1 - (along - span) / rampLength);
  return { height: Math.max(0, height), distance: sideDistance };
}

/** Walkable surface height at a point: flat ground everywhere but the bridge. */
export function surfaceHeightAt(x: number, z: number) {
  const bridge = harbourBridgeSurface(x, z);
  return bridge.distance === 0 ? bridge.height : 0;
}

// Everything that is not a main stop lives in one place: the graveyard.
export const archiveDistricts = {
  graveyard: {
    center: nudgePoint(sydneyPlaces.northSydney, -9.8, 3.2),
    entry: nudgePoint(sydneyPlaces.northSydney, -4.25, 1.15),
  },
};
export const GRAVEYARD_ID = "project-graveyard";

// Plots are spaced so that no two models (or their placards) overlap when seen
// from the fixed camera: every pair clears the sum of their footprint radii
// plus room for a placard.
export const cityProjectPlots = {
  whatsappWrapped: nudgePoint(sydneyPlaces.blackbird, 3.4, 1.2),
  jashby: nudgePoint(sydneyPlaces.bondiJunction, 9.8, -8.2),
  quantium: nudgePoint(sydneyPlaces.eveleigh, -5.85, 3.4),
  // Swapped with Car Lifestory: the house takes the seaward plot.
  doverHome: nudgePoint(sydneyPlaces.doverHeights, 6.24, 2.05),
  // Out on the shoreline notch, so the diorama's surf meets the open water
  // rather than sitting in the middle of the suburb.
  bondiBeach: nudgePoint(sydneyPlaces.bondiBeach, 4.3, -0.33),
  // On Bennelong Point rather than out in the shipping channel.
  sydneyHarbour: nudgePoint(sydneyPlaces.operaHouse, 2.2, 0.9),
  carLifestory: nudgePoint(sydneyPlaces.doverHeights, 2.45, -2.45),
  whatThePuck: nudgePoint(sydneyPlaces.sportsField, 7.3, 4.8),
  moriahJiuJitsu: nudgePoint(sydneyPlaces.queensPark, -0.9, -2.5),
  // South with Idea Aid, so school and courses form one education district.
  moriahCollege: { x: -6.2, z: 13.2 },
  degree6: nudgePoint(sydneyPlaces.centralStation, -7.25, -2.85),
  ideaAid: nudgePoint(sydneyPlaces.queensPark, -7.9, 6.2),
  // Town Hall, in the city core where a town hall belongs.
  portfolio: nudgePoint(sydneyPlaces.cbd, -3.15, 2.35),
  graveyard: archiveDistricts.graveyard.center,
};

// Map stops are assembled from city.json so the /studio editor can rewrite the
// copy, while the plot coordinates stay here as derived geography.
export type CityEntry = {
  id: string;
  base: "featured" | "standalone";
  plot: keyof typeof cityProjectPlots;
  height: number;
  heading?: number;
  /** Set from /studio ("Show on map"): the stop is left off the map. */
  hidden?: boolean;
  /** Which district the stop belongs to (see site.json districts). */
  district?: string;
  content: Record<string, unknown>;
};

// A stop hidden in /studio, or a featured stop whose project is hidden, is left
// off the map. Its project (if any) then shows in the graveyard instead.
export const cityItems: Project[] = (cityData as CityEntry[]).flatMap((entry) => {
  if (entry.hidden) return [];
  if (entry.base === "featured" && !projectById.has(entry.id)) return [];
  const placed = {
    ...entry.content,
    ...cityProjectPlots[entry.plot],
    height: entry.height,
    ...(entry.heading === undefined ? {} : { heading: entry.heading }),
  };
  return [
    entry.base === "featured"
      ? featuredProject(entry.id, placed as Partial<Project>)
      : ({ id: entry.id, ...placed } as Project),
  ];
});

export const cityItemIds = new Set(cityItems.map((item) => item.id));

// Districts group the stops into the four parts of the tour. Labels, colours
// and order live in site.json; each stop's district lives in city.json.
export const districts = siteData.districts;
const stopDistricts = new Map(
  (cityData as CityEntry[]).filter((entry) => entry.district).map((entry) => [entry.id, entry.district as string]),
);
export const districtOf = (id: string) => stopDistricts.get(id) ?? null;
// The guided tour: every stop that belongs to a district, district by district.
// A district's landmark (Town Hall for About me) opens it.
export const tourStops: Project[] = districts.flatMap((district) =>
  cityItems
    .filter((item) => stopDistricts.get(item.id) === district.id)
    .sort((a, b) => Number(b.category === "Landmark") - Number(a.category === "Landmark")),
);

// Every project without its own stop is shown on the graveyard's display wall.
export const archiveProjects = projects.filter((project) => !cityItemIds.has(project.id));
export const mapItems = cityItems;
export const mapItemIds = cityItemIds;
export const selectableItems = [
  ...mapItems,
  ...projects.filter((project) => !mapItemIds.has(project.id)),
];
// Landmarks are places to walk to, not work to read about, so they travel the
// camera without opening a detail card.
export const landmarkStopIds = new Set(
  mapItems.filter((item) => item.category === "Landmark").map((item) => item.id),
);
export const mapShortcutButtons = [
  ...landmarkButtons,
  { id: GRAVEYARD_ID, label: "Graveyard", Icon: Landmark },
].filter((button) => mapItemIds.has(button.id));

export const experiences = siteData.experiences;

export const cityStats = [
  [siteData.stats.repos, "public GitHub repos"],
  [String(mapItems.length), "map stops"],
  [String(projects.length), "archive items"],
  [siteData.stats.gradYear, siteData.stats.gradLabel],
];

export const ARCHIVE_PREVIEW = 14;
export function archiveRank(project: Project) {
  if (project.featured) return 0;
  return projectImageSrc(project).startsWith("/projects/generated/") ? 2 : 1;
}

export const filters = ["All", "Product", "Game", "Mobile", "Data story", "Learning"] as const;
export const PLAYER_BALL_RADIUS = 0.36;
export const PLAYER_SPEED = 11.2;

// The camera keeps a fixed offset from the player, so the bearing it looks from
// never changes. Plaques are built facing that bearing instead of turning to
// chase the player every frame.
export const CAMERA_VIEWS = {
  wide: { offset: { x: 8.1, y: 16.4, z: 13.7 }, look: { x: 0.9, y: 1.05, z: -1.05 } },
  narrow: { offset: { x: 12.6, y: 21.4, z: 18.6 }, look: { x: 1.65, y: 1.05, z: -0.55 } },
} as const;
export const cameraYaw = (view: (typeof CAMERA_VIEWS)[keyof typeof CAMERA_VIEWS]) =>
  Math.atan2(view.offset.x, view.offset.z);
// Tilt the plaque face up toward the raised camera so it reads flat on screen.
export const PLAQUE_TILT = -0.42;
export const PLAYER_BOUNDS = {
  minX: -27.2 + PLAYER_BALL_RADIUS,
  maxX: 33.0 - PLAYER_BALL_RADIUS,
  minZ: -26.6 + PLAYER_BALL_RADIUS,
  maxZ: 24.9 - PLAYER_BALL_RADIUS,
};
export const MOVEMENT_KEYS = ["arrowup", "arrowdown", "arrowleft", "arrowright", "w", "a", "s", "d"];
export const JUMP_SPEED = 5.4;
export const GRAVITY = 15.5;
export type CityRouteKind = "road" | "rail" | "bridge";
export type CityRoute = {
  start: MapPoint;
  end: MapPoint;
  width: number;
  kind: CityRouteKind;
  walkWidth?: number;
};

// Plots that have a visible stop on them. Spur roads only run to these.
export const activePlots = new Set<MapPoint>(
  (cityData as CityEntry[])
    .filter((entry) => cityItemIds.has(entry.id))
    .map((entry) => cityProjectPlots[entry.plot]),
);
export const isPlot = (point: MapPoint) => (Object.values(cityProjectPlots) as MapPoint[]).includes(point);

export const cityRoutes: CityRoute[] = ([
  { start: sydneyPlaces.northSydney, end: sydneyPlaces.milsonsPoint, width: 0.36, walkWidth: 1.48, kind: "road" },
  { start: sydneyPlaces.milsonsPoint, end: sydneyPlaces.kirribilli, width: 0.28, walkWidth: 1.24, kind: "road" },
  { start: sydneyPlaces.milsonsPoint, end: sydneyPlaces.harbourBridge, width: 0.5, walkWidth: 1.4, kind: "bridge" },
  { start: sydneyPlaces.northSydney, end: sydneyPlaces.milsonsPoint, width: 0.13, kind: "rail" },
  { start: sydneyPlaces.milsonsPoint, end: sydneyPlaces.harbourBridge, width: 0.13, kind: "rail" },
  { start: sydneyPlaces.harbourBridge, end: sydneyPlaces.operaHouse, width: 0.48, walkWidth: 1.35, kind: "bridge" },
  { start: sydneyPlaces.operaHouse, end: sydneyPlaces.cbd, width: 0.38, walkWidth: 1.26, kind: "road" },
  { start: sydneyPlaces.cbd, end: sydneyPlaces.blackbird, width: 0.34, walkWidth: 1.18, kind: "road" },
  { start: sydneyPlaces.blackbird, end: sydneyPlaces.eveleigh, width: 0.32, walkWidth: 1.18, kind: "road" },
  { start: sydneyPlaces.cbd, end: sydneyPlaces.bondiJunction, width: 0.36, walkWidth: 1.12, kind: "road" },
  { start: sydneyPlaces.bondiJunction, end: sydneyPlaces.queensPark, width: 0.32, walkWidth: 1.08, kind: "road" },
  { start: sydneyPlaces.queensPark, end: sydneyPlaces.sportsField, width: 0.3, walkWidth: 1.04, kind: "road" },
  { start: sydneyPlaces.bondiJunction, end: sydneyPlaces.doverHeights, width: 0.3, walkWidth: 1.04, kind: "road" },
  { start: sydneyPlaces.doverHeights, end: sydneyPlaces.bondiBeach, width: 0.28, walkWidth: 1.02, kind: "road" },
  { start: sydneyPlaces.bondiJunction, end: sydneyPlaces.bondiBeach, width: 0.28, walkWidth: 1.02, kind: "road" },
  { start: sydneyPlaces.centralStation, end: sydneyPlaces.eveleigh, width: 0.16, kind: "rail" },
  { start: sydneyPlaces.blackbird, end: cityProjectPlots.whatsappWrapped, width: 0.3, walkWidth: 1.18, kind: "road" },
  { start: sydneyPlaces.bondiJunction, end: cityProjectPlots.jashby, width: 0.3, walkWidth: 1.14, kind: "road" },
  { start: sydneyPlaces.eveleigh, end: cityProjectPlots.quantium, width: 0.3, walkWidth: 1.14, kind: "road" },
  { start: sydneyPlaces.doverHeights, end: cityProjectPlots.doverHome, width: 0.26, walkWidth: 1.02, kind: "road" },
  { start: sydneyPlaces.bondiBeach, end: cityProjectPlots.bondiBeach, width: 0.26, walkWidth: 1.02, kind: "road" },
  { start: sydneyPlaces.operaHouse, end: cityProjectPlots.sydneyHarbour, width: 0.3, walkWidth: 1.12, kind: "road" },
  { start: sydneyPlaces.doverHeights, end: cityProjectPlots.carLifestory, width: 0.28, walkWidth: 1.06, kind: "road" },
  { start: sydneyPlaces.sportsField, end: cityProjectPlots.whatThePuck, width: 0.28, walkWidth: 1.06, kind: "road" },
  { start: sydneyPlaces.queensPark, end: cityProjectPlots.moriahJiuJitsu, width: 0.28, walkWidth: 1.06, kind: "road" },
  { start: sydneyPlaces.centralStation, end: cityProjectPlots.degree6, width: 0.28, walkWidth: 1.06, kind: "road" },
  { start: sydneyPlaces.queensPark, end: cityProjectPlots.ideaAid, width: 0.28, walkWidth: 1.06, kind: "road" },
  { start: sydneyPlaces.cbd, end: cityProjectPlots.portfolio, width: 0.3, walkWidth: 1.14, kind: "road" },
  { start: sydneyPlaces.northSydney, end: archiveDistricts.graveyard.entry, width: 0.28, walkWidth: 1.24, kind: "road" },
  { start: archiveDistricts.graveyard.entry, end: archiveDistricts.graveyard.center, width: 0.24, walkWidth: 1.16, kind: "road" },
] as CityRoute[]).filter((route) => !isPlot(route.end) || activePlots.has(route.end));

export const cityNavigationNodes = [
  ...activePlots,
  archiveDistricts.graveyard.entry,
  sydneyPlaces.northSydney,
  sydneyPlaces.milsonsPoint,
  sydneyPlaces.kirribilli,
  sydneyPlaces.harbourBridge,
  sydneyPlaces.operaHouse,
  sydneyPlaces.cbd,
  sydneyPlaces.blackbird,
  sydneyPlaces.eveleigh,
  sydneyPlaces.centralStation,
  sydneyPlaces.bondiJunction,
  sydneyPlaces.queensPark,
  sydneyPlaces.sportsField,
  sydneyPlaces.doverHeights,
  sydneyPlaces.bondiBeach,
];

export function findWalkableRoute(start: MapPoint, destination: MapPoint, areas: MapPoint[][], radius: number) {
  if (!pointInWalkableAreasWithRadius(destination.x, destination.z, areas, radius)) return null;

  const nodes = [start, ...cityNavigationNodes, destination];
  const destinationIndex = nodes.length - 1;
  const distances = nodes.map(() => Number.POSITIVE_INFINITY);
  const previous = nodes.map(() => -1);
  const visited = nodes.map(() => false);
  distances[0] = 0;

  for (let step = 0; step < nodes.length; step += 1) {
    let current = -1;
    let currentDistance = Number.POSITIVE_INFINITY;
    for (let index = 0; index < nodes.length; index += 1) {
      if (!visited[index] && distances[index] < currentDistance) {
        current = index;
        currentDistance = distances[index];
      }
    }
    if (current === -1 || current === destinationIndex) break;

    visited[current] = true;
    for (let next = 0; next < nodes.length; next += 1) {
      if (visited[next] || next === current) continue;
      if (!segmentInWalkableAreas(nodes[current], nodes[next], areas, radius)) continue;
      const edgeDistance = Math.hypot(nodes[current].x - nodes[next].x, nodes[current].z - nodes[next].z);
      const candidateDistance = currentDistance + edgeDistance;
      if (candidateDistance < distances[next]) {
        distances[next] = candidateDistance;
        previous[next] = current;
      }
    }
  }

  if (previous[destinationIndex] === -1) return null;

  const route: MapPoint[] = [];
  for (let index = destinationIndex; index !== 0; index = previous[index]) {
    route.unshift(nodes[index]);
  }
  return route;
}

export function isEditableTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  const tagName = target.tagName.toLowerCase();
  return target.isContentEditable || tagName === "input" || tagName === "textarea" || tagName === "select";
}

export function linkIcon(kind: ProjectLink["kind"]) {
  if (kind === "repo") return Code2;
  if (kind === "video") return Video;
  if (kind === "store") return Smartphone;
  return Globe2;
}
