import { Award, BriefcaseBusiness, CalendarCheck, CalendarDays, ChartColumn, Clapperboard, Code, Download, Gamepad2, Globe, GraduationCap, Hammer, Landmark, Lock, MapPin, PenLine, Rocket, Send, Smartphone, Sparkles, Table2, Tent, TrendingUp, Trophy, Upload, Users, type LucideIcon } from "lucide-react";
import { contactLinks } from "../cityModel";
import { projectById, projects, type Project } from "../data/projects";
import siteData from "../data/site.json";
import { schoolProjects } from "../sydney/stops";
import { allOf, shotsOf, type Shot } from "./shots";
import { linksOf, madeAt, stopInfo, underInfo, UP } from "./stops";

// What is on the screen at each place: a small website of its own. Names,
// lines, facts and stories come from Studio, and so do the projects, their
// pictures and their links. This file only says how each website is put together.

type Way = { label: string; href: string };
export type Tile = { icon: LucideIcon; text: string };
/** One thing that was made: its pictures, what it is and where to see it. */
export type Card = { title: string; note?: string; line?: string; shots: Shot[]; links: Way[] };
export type Job = { role: string; company: string; date: string; image?: string; /** Where on the map it is. */ place?: string };
export type Step = { shot: Shot; when?: string; text?: string };
export type Section =
  /** Things it does, as pictures with a word or two. `flow` puts arrows between them. */
  | { kind: "tiles"; title?: string; tiles: Tile[]; flow?: boolean }
  /** What matters most, large, with its pictures beside it. */
  | { kind: "lead"; title?: string; card: Card; tiles?: Tile[] }
  | { kind: "cards"; title?: string; cards: Card[]; /** More of the same is on its way. */ more?: string }
  /** Pictures in the order things happened, each with when that was, or a few words, or both. Small square ones are for drawings. */
  | { kind: "story"; title?: string; square?: boolean; steps: Step[] }
  | { kind: "jobs"; title: string; jobs: Job[] }
  /** Where it has got to: what is happening, what comes after, and what is still to come. */
  | { kind: "road"; title?: string; steps: { text: string; note: string; now?: boolean }[] }
  | { kind: "wall"; shots: Shot[] };

export type Site = {
  id: string;
  title: string;
  line: string;
  facts: Tile[];
  /** The same pictures as on the screen outside. */
  screen: string[];
  /** The first is the one that matters. */
  links: Way[];
  sections: Section[];
};

/** A small picture for a fact, picked by what it says. */
const ICONS: [RegExp, LucideIcon][] = [
  [/camp/i, Tent],
  [/coming|soon|way|making|building/i, Hammer],
  [/founder/i, Rocket],
  [/certificate/i, Award],
  [/class of|school|graduate/i, GraduationCap],
  [/lead|developer|engineer/i, Code],
  [/work|intern/i, BriefcaseBusiness],
  [/team|teen/i, Users],
  [/ios|android|phone|mobile/i, Smartphone],
  [/private|stays/i, Lock],
  [/excel|sheet/i, Table2],
  [/online|web/i, Globe],
  [/20\d\d/, CalendarDays],
  [/sydney|eveleigh|bondi|surry|australia/i, MapPin],
];
const fact = (text: string, or = Sparkles): Tile => ({ text, icon: ICONS.find(([says]) => says.test(text))?.[1] ?? or });

const card = (p: Project, over: Partial<Card> = {}): Card => ({ title: p.title, note: p.year.replace(/\s*-\s*/, "–"), line: p.summary, shots: allOf(p), links: p.links, ...over });
const some = (ids: string[]) => ids.map((id) => projectById.get(id)).filter((p) => p !== undefined);
const lead = (id: string, title?: string, tiles?: Tile[]): Section[] => some([id]).map((p) => ({ kind: "lead", title, card: card(p), tiles }));
const picture = (src: string, title: string, year: string): Shot => ({ src, title, year, links: [] });

/** What Studio has to say about a place. Any of the last three may be missing. */
type Said = {
  facts: string[];
  /** Where the post about it is. */
  post?: string;
  stories?: { title: string; square?: boolean; steps: { when: string; text: string; image: string }[] }[];
};
const said = new Map<string, Said>(siteData.walk.places.map((p) => [p.id, p]));
/** A picture of a project leads to that project, wherever it hangs. */
const known = new Map(projects.flatMap(allOf).map((shot) => [shot.src, shot]));
/** The stories of a place, each told in pictures, in the order Studio has them. */
const stories = (id: string) => (said.get(id)?.stories ?? []).flatMap(({ title, square, steps }): Section[] => {
  const told = steps.filter((step) => step.image).map(({ when, text, image }): Step => {
    const from = known.get(image);
    // Under a time it matters what happened, and under a name it is the name that matters.
    const shot = square ? picture(image, when || text, when && text) : picture(image, text || from?.title || title, when);
    return { when, text, shot: { ...shot, ...(from && { links: from.links, page: from.page }) } };
  });
  return told.length ? [{ kind: "story", title, square, steps: told }] : [];
});

/** Jobs that have a place of their own in the city. */
const JOBS_AT: Record<string, string> = { Jashby: "jashby", AIgile: "what-the-puck", Quantium: "quantium-work-experience" };

const MADE: Record<string, () => Section[]> = {
  portfolio: () => [
    ...stories("portfolio"),
    { kind: "jobs", title: "Where I've worked", jobs: siteData.experiences.map((e) => {
      const place = JOBS_AT[e.company];
      return { ...e, date: e.date.replace(/\s*-\s*/, " – "), ...(stopInfo.some((s) => s.id === place) && { place, image: `/walk/${place}.webp` }) };
    }) },
  ],
  jashby: () => [
    { kind: "tiles", tiles: [{ icon: Table2, text: "Real spreadsheets" }, { icon: Trophy, text: "Levels to beat" }, { icon: CalendarCheck, text: "A challenge a day" }] },
    ...some(["jashby"]).map((p): Section => ({ kind: "lead", card: card(p, { title: "Live at jashby.com", note: undefined, line: p.detail || p.summary, shots: [picture("/projects/live-jashby.png", "Jashby", "2025")] }) })),
  ],
  "what-the-puck": () => some(["what-the-puck"]).flatMap((p): Section[] => {
    const rest = allOf(p).filter((shot) => !said.get(p.id)?.stories?.some((told) => told.steps.some((s) => s.image === shot.src)));
    return [
      ...stories(p.id),
      { kind: "tiles", tiles: [{ icon: Gamepad2, text: "Built in Unity" }, { icon: Smartphone, text: "Launched on iOS & Android" }, { icon: Users, text: "Made with AIgile" }] },
      ...(rest.length ? [{ kind: "lead", card: card(p, { title: "My first big launch", note: undefined, line: p.detail || p.summary, shots: rest }) } as const] : []),
    ];
  }),
  "whatsapp-wrapped": () => [
    // Drawings of what the startups make, and then the app as it really was at those times on 8 July 2026, opened again from its history.
    ...stories("whatsapp-wrapped"),
    ...lead("whatsapp-wrapped", "What I built", [{ icon: Download, text: "Export a chat" }, { icon: Upload, text: "Drop it in" }, { icon: Landmark, text: "Walk around it" }]),
  ],
  "quantium-work-experience": () => [
    { kind: "tiles", title: "What I built", flow: true, tiles: [{ icon: Globe, text: "A live website" }, { icon: Code, text: "My web scraper" }, { icon: ChartColumn, text: "Data the team could use" }] },
  ],
  "moriah-college": () => [
    // The story is about that app, so it goes when the app is switched off.
    ...some(["moriah-jiu-jitsu"]).flatMap((p): Section[] => [{ kind: "lead", card: card(p, { shots: allOf(p).slice(0, 1) }) }, ...stories("moriah-college")]),
    { kind: "cards", title: "More from school", cards: schoolProjects.filter((p) => p.id !== "moriah-jiu-jitsu").map((p) => card(p)) },
  ],
  "idea-aid": () => [
    { kind: "cards", title: "Certificates", cards: siteData.courses.map((c) => ({ title: c.name, note: c.year, shots: [{ ...picture(c.image, c.name, c.year), links: [{ label: "Certificate", href: c.href }] }], links: [{ label: "See the certificate", href: c.href }] })) },
    ...lead("idea-aid", "My final project"),
  ],
  "signal-shelf": () => [
    ...lead("signal-shelf"),
    { kind: "cards", title: "Other small projects", cards: (madeAt.get("signal-shelf") ?? []).filter((p) => p.id !== "signal-shelf").map((p) => card(p)), more: "More on the way" },
  ],
  roblox: () => {
    const [first, ...others] = madeAt.get("roblox") ?? [];
    return [
      ...(first ? lead(first.id) : []),
      ...(others.length ? [{ kind: "cards", cards: others.map((p) => card(p)) } as const] : []),
    ];
  },
  "studio-kit": () => [
    { kind: "tiles", title: "One loop, run with AI", flow: true, tiles: [{ icon: TrendingUp, text: "Spot the trend" }, { icon: PenLine, text: "Write it" }, { icon: Clapperboard, text: "Make the video" }, { icon: Send, text: "Post it" }, { icon: ChartColumn, text: "Learn from it" }] },
    { kind: "road", title: "Where it's at", steps: [
      { text: "Building it", note: "Now", now: true },
      { text: "First business partners", note: "In the works" },
      { text: "Launch", note: "Coming soon" },
    ] },
  ],
  "project-graveyard": () => [{ kind: "wall", shots: shotsOf("project-graveyard") }],
};

/** An old project fits on one page. Any pictures besides the one on its screen come after it. */
const old = (p: Project): Section[] => { const shots = allOf(p).slice(1); return shots.length ? [{ kind: "wall", shots }] : []; };

/** The button that matters says where it goes. */
const named = ({ label, href }: Way): Way => {
  const { hostname } = new URL(href);
  return { href, label: label !== "Live site" ? label : hostname.split(".").length > 2 ? "Open it" : hostname };
};
const MAIL = contactLinks.find((l) => l.href.startsWith("mailto:"));

/** The website at a place. */
export function siteOf(id: string): Site | null {
  const up = stopInfo.find((s) => s.id === id);
  const stop = up ?? underInfo.find((s) => s.id === id && id !== UP);
  if (!stop) return null;
  const project = projectById.get(id);
  const sections = MADE[id]?.() ?? (!project ? [] : up ? lead(id) : old(project));
  const facts = (said.get(id)?.facts ?? [stop.year]).filter(Boolean).map((text) => fact(text));
  // There is no more to an old project than this, so it says what it was made with.
  if (project && !up) facts.push(...project.stack.slice(0, 4).map((text) => fact(text, Code)));
  const post = said.get(id)?.post;
  const links = id === "portfolio" ? contactLinks.map(({ label, href }) => ({ label, href }))
    : id === "studio-kit" && MAIL ? [{ label: "Got a business? Say hi", href: MAIL.href }]
    : id === "idea-aid" ? siteData.courses.map((c) => ({ label: `${c.name.split(":")[0]} certificate`, href: c.href }))
    // What was built there has its own links, further down.
    : id === "whatsapp-wrapped" ? []
    : id === "signal-shelf" ? (projectById.get(id)?.links ?? []).map(named)
    : linksOf(id).map(named);
  const screen = id === "project-graveyard" ? shotsOf(id).map((shot) => shot.src).slice(0, 12) : stop.images.slice(0, 4);
  return { id, title: stop.title, line: project && !up ? project.summary : stop.line, facts, screen, links: post ? [...links, { label: "Read my post", href: post }] : links, sections };
}
