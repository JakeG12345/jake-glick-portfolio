// Six ways to get round the same ink city. They share the map, the person, the
// places and the colours, and differ only in how you move and how much of the
// map you see. /ways has a switch for trying them all, and Studio says which
// one /walk uses.

type Gait = {
  /** Seconds for one hop. */
  time: number;
  /** Units a second: setting off, and once they are going. */
  slow: number;
  fast: number;
  /** The least height of a hop. */
  rise: number;
};

export type Way = {
  name: string;
  /** How many times their usual size they are. */
  size: number;
  hop: Gait;
  dash: Gait;
  /** One big jump, for the space bar. */
  big: { time: number; rise: number };
  /** In the boat, units a second: as it comes, and in a hurry. */
  boat: [slow: number, fast: number];
  /** The highest step they manage, in a hop and in a big jump. */
  climb: number;
  jump: number;
  /** Camera distance, and how many degrees it looks down, on a wide screen and on a tall one. */
  far: [wide: number, tall: number];
  down: [wide: number, tall: number];
  /** How close to a place counts as being there. */
  near: number;
  /** Stop this close to a place, and they go the rest of the way by themselves. */
  pull: number;
  /** Tap the ground this close and they go there on foot. Any further is a leap. */
  reach: number;
};

const foot: Way = {
  name: "On foot",
  size: 1,
  hop: { time: 0.33, slow: 4.8, fast: 8.7, rise: 0.5 },
  dash: { time: 0.35, slow: 11, fast: 16, rise: 0.62 },
  big: { time: 0.72, rise: 1.9 },
  boat: [7.4, 13],
  climb: 1.25,
  jump: 2.7,
  far: [11, 12.4],
  down: [24, 29],
  near: 2.3,
  pull: 0,
  reach: 5,
};

export const WAYS = {
  foot,
  giant: {
    name: "Giant",
    size: 4.4,
    hop: { time: 0.5, slow: 14, fast: 21, rise: 2.3 },
    dash: { time: 0.48, slow: 26, fast: 35, rise: 2.9 },
    big: { time: 0.95, rise: 8 },
    boat: [14, 26],
    climb: 99,
    jump: 99,
    far: [44, 50],
    down: [31, 37],
    near: 4.6,
    pull: 11,
    reach: 22,
  },
  roo: {
    name: "Kangaroo",
    size: 1,
    hop: { time: 0.52, slow: 12, fast: 17, rise: 1.7 },
    dash: { time: 0.58, slow: 21, fast: 26, rise: 2.5 },
    big: { time: 1.05, rise: 5.4 },
    boat: [10.5, 21],
    climb: 2.7,
    jump: 6.4,
    far: [14.5, 17],
    down: [25, 31],
    near: 3,
    pull: 7,
    reach: 6,
  },
  sling: { ...foot, name: "Slingshot", far: [13, 15] },
  map: { ...foot, name: "Big map", far: [13, 17], down: [27, 31] },
  swipe: { ...foot, name: "Swipe" },
} satisfies Record<string, Way>;

export type WayId = keyof typeof WAYS;
export const WAY_IDS = Object.keys(WAYS) as WayId[];
/** The way with this name or number, counting from 1. */
export const wayOf = (id: string | null | undefined): WayId | undefined => WAY_IDS.find((w, i) => w === id || String(i + 1) === id);
