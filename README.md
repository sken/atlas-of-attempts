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
                         # inside it, for environments whose proxy breaks asset uploads;
                         # pictures go to the Workers KV namespace atlas-of-attempts-files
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

- **waypoint** (Point): `id`, `name`, `arrive` (`YYYY-MM-DD`, or `YYYY-MM-DDTHH:MM`
  in local time where the source gives the time of day), optional `depart` (a stay, e.g. a
  wintering), `approx` when the date still needs checking, and `source`: an id
  (or list of ids) from the journey's `sources` list in the person file.
- **leg** (LineString): `from` and `to` waypoint ids and `mode`
  (`ship | foot | horse | canoe | sledge | rail | swim | air`). Its first and last vertices sit on
  those waypoints; the vertices between follow real channels and coastlines.
  `schematic: true` marks an overland line that only joins the endpoints.
  `inland: true` marks a boat leg on a river, lake or canal. The basemap has no
  inland water, so the land check skips these legs.

`npm run check:routes` fails the build if legs don't chain, dates run backwards,
a waypoint has no source, or a ship/canoe leg crosses land. Land is the same
Natural Earth data the map draws: 10 m coastline in regions where routes thread
narrow channels (`REGIONS` in `build-basemap.mjs`), 50 m elsewhere. A new story
in a new narrow-water area should add a region there and re-run `npm run basemap`.
`scripts/seapath.mjs` finds sea paths on that same land for route generators
(`seaPath`, and `repairLeg` to fix only the segments that cross land).

## Status

- Amundsen, Gjøa, 1903–06: live. Gjøa Haven (in sight 9 Sep, anchored 12 Sep 1903)
  and Herschel Island (13 Jul 1906) are checked against *The North West Passage*
  (1908, archive.org). Godhavn, Dalrymple Rock, Matty Island, the Charles Hansson
  meeting, King Point and Eagle City are still `approx`.
  The King Point – Eagle City sledge line is schematic.
- Burke & Wills, 1860–61, and Stuart, 1861–62: live. Overland routes are
  reconstructed between dated places; the paths between them are rough and many
  Burke & Wills dates are still `approx` at Swan Hill, Menindee, Torowotto, Camp 119,
  where Gray died and the deaths on Cooper Creek; check them against Wills's
  journals in *Successful Exploration* (1863, Gutenberg #5816). Stuart's dates are
  checked against his *Journals* (1864, Gutenberg #8911): departure 21 Oct 1861,
  Attack Creek 28 Mar, Newcastle Waters 5 Apr–15 May, Daly Waters 23 May, Katherine
  8 Jul, the beach 24 Jul 1862. The Chambers Creek arrival and the return to
  Adelaide (the journal ends at Moolooloo, 10 Dec 1862) are still `approx`.
  Burke and Wills's Mount Hopeless detour is schematic.
- John Muir, 1867–68 and 1911–12: live, linked as two attempts at the Amazon.
  The 1867 walk is checked against *A Thousand-Mile Walk to the Gulf* (Gutenberg
  #60749) from Louisville to Cedar Keys; the Havana dates are `approx`. The 1911–12
  dates confirmed by search are exact (August 1911 departure, Pará letter 19 Sep
  1911, sailing for Mombasa 5 Feb 1912, New York 26 Mar 1912); the rest are
  `approx` and need *John Muir's Last Journey* (2001, not public domain). The
  homeward ports after Mombasa are a guess at the usual route via Suez.
- Humboldt, 1799–1804: live. Confirmed dates: A Coruña 5 Jun 1799, Cumaná
  16 Jul 1799, Havana 19 Dec 1800 and 19 Mar–29 Apr 1804, Chimborazo 23 Jun 1802,
  Philadelphia 20 May 1804, sailing 9 Jul 1804, Bordeaux 3 Aug 1804. The rest are
  `approx` and need checking against the *Personal Narrative* (Gutenberg #6322,
  #7014, #7254; it stops in 1801) and the diaries (edition humboldt digital).
  River and overland paths are rough.
- Matthew Webb, Channel swim 1875 (category *first crossings*): live, with the
  failed first attempt of 12 Aug 1875. The swim follows the timed log in Randall,
  *Captain Webb* (1875, archive.org): times are exact, positions are worked out
  from its bearings and distances (nautical miles fit best), and the dawn,
  jellyfish and half-mile points are estimated between fixes. The first attempt's
  start time and the place he gave up are guesses (`approx`). A 10 m basemap
  covers the Strait of Dover.
- Gertrude Ederle, Channel swims 1925 and 1926 (category *first crossings*): live.
  Times are from the *Evening Star* (Washington) reports by Alec Rutherford (1925)
  and Julia Harpman (1926), cabled from the escort tugs; Chronicling America at
  loc.gov. Start 7.05 am at Cap Gris-Nez, ashore at Kingsdown 9.39 pm: 14 h 34 min
  (other sources give 14 h 39 min). Positions are estimated from the distances and
  bearings in the reports; where the 1925 attempt ended is a guess.
- Louis Blériot, Channel flight 1909 (category *first crossings*): live. Times and
  quotes from the *New-York Tribune*, 26 Jul 1909 (Chronicling America); the
  position off Deal is estimated. Travel mode `air`.
- Nansen's Fram expedition 1893–96: live as two stories, Nansen (voyage, drift,
  sledge journey to 86°14′, the winter on Franz Josef Land) and Sverdrup (the
  Fram's drift home, 1895–96). Dates and positions from *Farthest North* (1897,
  Gutenberg), with the noon positions it gives for the drift. Hammerfest:
  the book has Nansen arriving 21 Aug 1896, but the Fram's telegram reached him
  there on the 20th; the route uses 18 Aug, after Wikipedia. 10 m basemap regions
  cover the Norwegian coast, Yugor Strait, Franz Josef Land and north-west Spitsbergen.
- Franklin, Erebus and Terror 1845–48: live, linked to Amundsen's Gjøa as the
  earlier attempt. Dates to Baffin Bay from Wikipedia; the Wellington Channel loop,
  Beechey Island, the besetment and the desertion from the Victory Point note as
  printed by McClintock (1859). The note's positions are off by a few km from the
  10 m coast; points sit on the coast and the notes give the recorded figures.
  The march south (boat place, Terror Bay, Gladman Point, Starvation Cove) is
  placed from where remains were found and dated by estimate (`approx`).
  The Thames to Sheerness is an `inland` leg.
- James Cook, Endeavour 1768–71: live. Ports and dates from Cook's journal
  (Wharton 1893, Gutenberg), in Cook's ship's days; where Wikipedia differs (Rio
  de Janeiro, the Downs) the waypoint note says so. Sea tracks between ports are
  drawn, not logged: the journal's noon positions are used only at 40° S and off
  Rurutu. 10 m basemap regions for New Zealand and Cape York. The leg across 180°
  runs on past -180 so it does not wrap.
- Henry Larsen, St. Roch 1944: live. Halifax to Vancouver by the northern route
  in 86 days, dated from Larsen's report (1948; 1958 reprint on archive.org).
  New 10 m basemap regions for Newfoundland and the Inside Passage.
- Pictures: public-domain images on turning-point cards and in a Pictures list
  on the story page (`image` on a turning point, files in `public/images/`).
  First for Nansen and Sverdrup: 9 photographs and drawings from *Farthest North*
  (1897), each with its caption, page and why it is public domain. Amundsen:
  5 from *The North West Passage* (1908), cropped from the archive.org scans.
  Cook: 6 from Wharton's 1893 edition of the journal (Gutenberg #8106):
  facsimile pages for the transit and Batavia, Cook's own charts, a war canoe.
