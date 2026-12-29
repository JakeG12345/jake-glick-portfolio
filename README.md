# Jake Glick — Portfolio City

A walkable 3D Sydney built from Jake's work. Roll a football around the city,
stop at a building to read about the project it stands for, cross the Harbour
Bridge, and browse the full archive underneath.

Next.js 16 (App Router) · React 19 · Three.js · TypeScript.

## Run it

```bash
npm install
npm run dev
```

Then open `http://localhost:3000`.

If edits ever stop showing up, the dev server's file watcher has probably run
out of file descriptors (it logs `EMFILE` to `.next/dev/logs`). Restart it with
a higher limit:

```bash
ulimit -n 8192 && npm run dev
```

## The map

| Control | Does |
| --- | --- |
| `WASD` / arrow keys | Roll the ball |
| `Space` | Jump |
| Click the ground | Travel there |
| Click a building, or roll into its ring | Open that project |
| Dock buttons | Jump to a place |

- **11 stops**: seven work stops (What The Puck, Blackbird, Quantium, Jashby,
  Moriah Jiu-Jitsu, Idea Aid, Moriah College), three landmarks, and one Project
  Graveyard whose wall displays every project without a stop of its own.
- **Landmarks** (Town Hall, Opera House, Bondi) have no card or placard, and nothing
  on the map carries a name. Work stops show a screenshot only.
- Stops can be shown or hidden in `/studio` ("Show on map"). A hidden stop's
  project moves to the graveyard.
- `/?stop=<id>` opens the map with the ball already at that stop.
- The **Harbour Bridge** is a real surface: the ball climbs the ramps and rides
  the deck. One definition (`HARBOUR_BRIDGE`) drives the model, the walkable
  strip and the ball's height.
- Placards face the camera's fixed bearing rather than turning to follow you.
- The coastline, shallows and woodland are generated from the land polygons, so
  reshaping the land reshapes them too.

## The walk (`/walk`)

Sydney in ink, with only Jake's own places in colour. A small person hops
between them, starts out blank and gains one more part of their outfit at each
place. Once everything has been seen there are fireworks over the Bridge.

- The places are the map's stops plus the newest projects in
  `app/walk/stops.ts`. Hide a project in `/studio` and its place goes with it.
  Moriah Jiu-Jitsu is shown at the school for as long as the school is on.
- Where a place stands and what it looks like: `app/walk/places.ts`, with the
  logos in `app/walk/logos.ts`. The person: `app/walk/person.ts`.
- Everything a place says is under "Walk" in `/studio`: its name, the one line, a
  few paragraphs, what is on its screen, its buttons, results, stories in
  pictures, and blocks (a few words next to a large picture or a YouTube video).
  So is the order of the menu and "Next". A block that names a project shows that
  project's pictures and links, and goes when the project is hidden.
- `studio-kit` is "Currently working on". Anything that isn't active any more
  belongs with the old projects.
- `whatsapp-wrapped` is Blackbird's startup camp, told the way Jake's post about
  it does: the startups on day one, the hackathon on day two, and WhatsApp
  Wrapped as what was built there.
- Every screen opens: the camera glides straight into it, and it turns into a
  small website (`app/walk/Inside.tsx`). What is on each one is put together in
  `app/walk/sites.ts`, and how it looks is at the end of
  `app/walk/inside.module.css`. `/?in=<place>` opens one straight away.
- Beside every page are the map and a menu (`app/walk/Rail.tsx`; behind "Menu"
  on a phone). The menu and "Next" turn straight to another page, and the map
  leads out into the city. Whichever page is open, they are standing at its
  place once they are out again.
- On the water there is only the paper boat (`paddle` in `app/walk/engine.ts`):
  no hopping, shift or a thumb pulled further goes faster, and at land they hop
  ashore. How fast is `boat` in `app/walk/ways.ts`.
- The first visit shows how to get about (`app/walk/Lesson.tsx`): with a mouse a
  strip of four pictures that are ticked off as they are done, on a touch screen
  a pad under each thumb. The question mark at the top brings it back.
- On the side map a place is a question mark until it has been visited, and
  after that its picture, `public/walk/models/<place>.webp`.
- The old projects are down a hole in the ocean (`app/walk/hole.ts`), in a dark
  void: one island each, newest at the top, so falling deeper is going further
  back in time. How they fall is in `app/walk/fall.ts`, the islands in
  `app/walk/under.ts`, the void itself in `app/sydney/styles/under.ts`, and the
  thing that hangs next to each screen in `app/walk/emblems.ts` (without one it
  is a cut gem). Under the last island is the light that leads back to Sydney.
- Down there the arrow keys, the wheel, a swipe, a tap in the dark or the button
  fall to the next island, and the years at the side (`app/walk/Depth.tsx`) go
  to any of them. They take the place of the map and the menu inside pages too.
- Which old projects have an island is under "Walk" in `/studio` (`walk.under`
  in `app/data/site.json`). The year decides where it hangs. An island can also
  be for something that isn't a project, like the Arduino, or for a few of them
  together, like the Swift apps: those are blocks on its page. The wall at the
  top shows every old project. `/?under` starts down there. Without the Other
  projects place there is no hole.
- The black Sydney that was down there before is on the branch `black-sydney`.
- `/walk?at=<place>` leaps straight to that place.
- There are six ways to get around (`app/walk/ways.ts`): on foot, as a giant,
  on a kangaroo, by slingshot, by dragging the person across a big map, or by
  swiping from place to place. `/ways` has a switch for trying them all, and
  "Walk: how you get around" in `/studio` (`walkWay` in `app/data/site.json`)
  says which one people get. `/walk?way=<name or number>` shows one of them.
- To make it the home page, set "Home page layout" to `walk` in `/studio`
  (`homeLayout` in `app/data/site.json`). The tab icon, the share picture and
  every link follow, and the list of projects is at `/projects`.

## Editing content

With the dev server running, open `http://localhost:3000/studio`.

Studio is a local editor for everything the site says. It writes straight back
to the JSON files and the dev server hot-reloads, so a save shows up at once.
`⌘S` saves.

| Tab | File | Covers |
| --- | --- | --- |
| Projects | `app/data/projects.json` | all 49 archive entries, and the base copy for map stops built from them |
| Map stops | `app/data/city.json` | the 13 city stops: landmark copy, per-stop overrides, model height and heading |
| Site copy | `app/data/site.json` | hero, the words on the walk, stats, section headings, contact links, experience, footer |

Plot coordinates stay in `app/MuseumPortfolio.tsx` because they are derived from
real Sydney latitude/longitude, not hand-set.

Studio only exists under `next dev`. In a production build both `/studio` and
`/api/studio` return 404, so a deployed copy of the site has no write endpoint.

## Where things live

| Path | What |
| --- | --- |
| `app/MuseumPortfolio.tsx` | The scene, every 3D model, and the page |
| `app/data/*.json` | All copy (see above) |
| `app/data/projects.ts` | Types and image helpers |
| `app/studio/`, `app/api/studio/` | The content editor |
| `app/globals.css` | Site styles |
| `public/projects/` | Screenshots and generated card art |
| `docs/history/` | Screenshots from earlier iterations |

Adding a new city stop needs three things: an entry in `city.json`, a plot in
`cityProjectPlots`, and (optionally) a model wired into `createProjectModel`.

## Checks

```bash
npm run verify
```

Runs ESLint and a production build.
