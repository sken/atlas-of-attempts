# Atlas of Attempts

*Where explorers set out to go — and where they actually went.*

Famous expeditions told through animated maps: each journey has a goal, a route
and an outcome. Built with Astro and MapLibre GL JS, hosted on Cloudflare Workers.
See `CLAUDE.md` for the project brief and data model.

## Run

```sh
npm install
npm run dev            # http://localhost:4321
npm run build          # checks routes and people data, then builds to dist/
npm run preview        # serves dist/ with wrangler, like production
npm run deploy         # build + wrangler deploy (needs Cloudflare login)
npm run deploy:embedded  # after npm run build: the same site as one Worker with the files
                         # inside it, for environments whose proxy breaks asset uploads
```

## Layout

| Path | What |
| --- | --- |
| `src/data/people/*.json` | People and their journeys: goal, outcome, turning points, earlier attempts |
| `src/data/routes/*.geojson` | Routes: `waypoint` points (dates, source) and `leg` lines (mode) between them |
| `src/lib/vocabulary.ts` | Allowed values for the hand-entered filters (goal kind, funding, …) |
| `src/lib/facets.ts` | Filters computed from a route: duration, distance, travel mode, winters, era, region |
| `src/lib/timeline.ts` | Turns a route into an animation timeline (real dates vs. screen time) |
| `src/components/JourneyMap.astro` | The animated map: globe, fog of the unexplored, ship, turning-point cards |
| `public/basemap/` | Natural Earth land and coastlines (generated, see below) |
| `scripts/check-routes.mjs` | Validates routes; runs before every build |
| `scripts/check-people.ts` | Validates people/journey data against the vocabulary; runs before every build |
| `scripts/build-basemap.mjs` | Regenerates `public/basemap/` from Natural Earth |

## Route data

A route is a GeoJSON FeatureCollection with two kinds of feature:

- **waypoint** (Point): `id`, `name`, `arrive`, optional `depart` (a stay, e.g. a
  wintering), `approx` when the date still needs checking, and `source`.
- **leg** (LineString): `from` and `to` waypoint ids and `mode`
  (`ship | foot | horse | canoe | sledge | rail`). Its first and last vertices sit on
  those waypoints; the vertices between follow real channels and coastlines.
  `schematic: true` marks an overland line that only joins the endpoints.
  `inland: true` marks a boat leg on a river, lake or canal. The basemap has no
  inland water, so the land check skips these legs.

`npm run check:routes` fails the build if legs don't chain, dates run backwards,
a waypoint has no source, or a ship/canoe leg crosses land. Land is the same
Natural Earth data the map draws: 10 m coastline in regions where routes thread
narrow channels (`REGIONS` in `build-basemap.mjs`), 50 m elsewhere. A new story
in a new narrow-water area should add a region there and re-run `npm run basemap`.

## Status

- Amundsen, Gjøa, 1903–06: live. Dates marked `approx` in
  `src/data/routes/amundsen-gjoa.geojson` (Godhavn, Dalrymple Rock, Matty Island,
  Gjøa Haven arrival, the Charles Hansson meeting, King Point, Eagle City, Herschel
  Island) still need checking against Amundsen's *The North West Passage* (1908).
  The King Point – Eagle City sledge line is schematic.
- Burke & Wills, 1860–61, and Stuart, 1861–62: live. Overland routes are
  reconstructed between dated places; the paths between them are rough and many
  dates are `approx` (Swan Hill, Menindee, Torowotto, Camp 119, where Gray died,
  the deaths on Cooper Creek; Stuart's departure, Chambers Creek arrival, Central
  Mount Stuart, Attack Creek, Newcastle Waters, Daly Waters, Katherine, the return).
  They need checking against Wills's field books and Stuart's *Journals* (1864).
  Burke and Wills's Mount Hopeless detour is schematic.
- John Muir, 1867–68 and 1911–12: live, linked as two attempts at the Amazon.
  No book text could be fetched while building them (Project Gutenberg and
  archive.org were blocked), so only the dates confirmed by search are exact
  (start 1 Sep 1867, Cedar Keys 23 Oct 1867, Island Belle in January 1868;
  August 1911 departure, Pará letter 19 Sep 1911, sailing for Mombasa 5 Feb 1912,
  New York 26 Mar 1912). The rest are `approx` and need checking against
  *A Thousand-Mile Walk to the Gulf* and *John Muir's Last Journey*. The
  homeward ports after Mombasa are a guess at the usual route via Suez.
- Humboldt, 1799–1804: live. Confirmed dates: A Coruña 5 Jun 1799, Cumaná
  16 Jul 1799, Havana 19 Dec 1800 and 19 Mar–29 Apr 1804, Chimborazo 23 Jun 1802,
  Philadelphia 20 May 1804, sailing 9 Jul 1804, Bordeaux 3 Aug 1804. The rest are
  `approx` and need checking against the *Personal Narrative* and the diaries
  (edition humboldt digital). River and overland paths are rough.
- Cook: listed on the home page as in preparation.
