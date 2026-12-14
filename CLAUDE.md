# Atlas of Attempts

A website about famous explorers, told through animated maps of their routes.
Tagline: *"Where explorers set out to go — and where they actually went."*

The idea: every expedition was an attempt at something. Each journey has a goal,
a route and an outcome, and the map shows how close they got.

## Stack (decided)

- **Astro** (same as skendlba.dev)
- **MapLibre GL JS** for the animated maps (open source, no API key lock-in)
- Route data as **GeoJSON** files in the repo
- Hosting on **Cloudflare Workers**. Do not use Vercel.
- Domain: atlasofattempts.com (to be registered via Cloudflare)

## Data model (per journey)

```
person                      src/data/people/<id>.json
  ├─ id, name, lived, born (ISO date), nationality
  └─ journeys[]
       ├─ id, title, years, vessel?, summary
       ├─ goal          { kind, official, secret?, target? }
       │                kind: passage | summit | quest | survey | personal
       ├─ category?     expedition (default) | first-crossing
       ├─ route         id of src/data/routes/<id>.geojson: dated waypoints
       │                (arrive, depart?, approx?, source; dates may carry a local
       │                time, YYYY-MM-DDTHH:MM, when the source gives one) and legs
       │                between them, travel mode per leg:
       │                ship | foot | horse | canoe | sledge | rail | swim | air;
       │                inland? on boat legs over rivers, lakes or canals (not in the basemap)
       ├─ outcome       reached | partly | failed | lost  + "found instead"
       ├─ turningPoints [{ date, at (waypoint id), title, text, approx?,
       │                quote? { text, source (id), cite },
       │                image? { file, width, height, caption, credit, source, cite,
       │                rights } }]: quotes only from a text we have read, checked
       │                word for word; images only public domain, see Pictures
       ├─ attemptOf?    links repeated tries at the same goal (e.g. Muir 1867 → 1911)
       ├─ party         { size, source, approx?, note? }   everyone who set out
       ├─ deaths        { count, source, approx?, note? }  who didn't come back
       ├─ funding       state | society | private | commercial
       ├─ sourceKind    journal | expedition-account | reconstruction
       ├─ sources[]     { id, author, title, year?, kind: primary | secondary, url,
       │                parts? [{label, url}] per volume, publicDomain?, usedFor? }
       │                every `source` above (waypoints, party, deaths) is an id
       │                or list of ids from here; shown numbered and linked
       ├─ region?       override of the computed region(s)
       ├─ knownFor?     first | survival | rivalry | science | tragedy | comeback
       └─ localHelp?    text: Indigenous guides or knowledge that made a difference
```

Allowed values live in `src/lib/vocabulary.ts`. `npm run check` validates
people and routes before every build.

## Filters

Every journey can be filtered by these. Computed ones come from the route and
dates (`src/lib/facets.ts`), so a new story needs no extra data for them.

| Filter | Values | From |
| --- | --- | --- |
| Goal type | passage · pole/summit · quest · science/survey · personal | `goal.kind` |
| Outcome | reached · partly · turned back · lost | `outcome.status` |
| Travel | ship · foot · horse/camel · canoe · sledge · rail · mixed (no mode ≥ 70% of distance) | computed |
| Era | before 1600 · 1600–1800 · 1800–1900 · after 1900 | computed |
| Region | arctic · antarctic · australia · americas · africa · europe · asia · ocean | computed, `region` overrides |
| Duration | under 6 months · 6–18 months · 18–36 months · longer | computed |
| Distance | under 2,000 · 2,000–10,000 · over 10,000 km | computed |
| Winters | none · one · several (midwinters passed during the journey) | computed |
| Party size | alone · 2–5 · 6–30 · 30–150 · over 150 | `party.size` |
| Deaths | none · some · all | `deaths.count` vs `party.size` |
| Leader's age | under 30 · 30–50 · over 50, at departure | computed from `born` |
| Funded by | state/navy · scientific society · private · commercial | `funding` |

Planned use on desktop: goal type, outcome, travel, era and region as filter
chips; duration, distance and party size as sliders or sort orders. Deaths,
funding, leader's age, `knownFor` and `localHelp` show on the story page.
Party size and deaths need a source like waypoints do; mark disputed numbers
`approx`.

Category **first European crossing of Australia** (built): Burke & Wills
1860–61, died returning; Stuart 1861–62, made it and back. Always frame it as
the first *European* crossing. Both journeys share `attemptOf.goal`
`first-european-crossing-of-australia`. Overland legs with horses or camels use
travel mode `horse`; `foot` is for walking without pack animals.

Category **first crossings** (built, `category: "first-crossing"`): Matthew
Webb's Channel swim, 24–25 Aug 1875, and his failed first attempt of 12 Aug,
linked by `attemptOf.goal` `first-channel-swim`. Swims are dated to the minute
from the timed log in Randall, *Captain Webb* (1875). The first attempt's start
time and where he gave up are not in any source we have read: both are `approx`
and the map then shows dates without clock times.
Gertrude Ederle, first woman to swim it, 6 Aug 1926, and her failed attempt of
18 Aug 1925 (`attemptOf.goal` `first-woman-channel-swim`). Times and positions
come from reports cabled from the escort tugs and printed in the *Evening Star*
(Washington), read on the Library of Congress's Chronicling America. US newspapers
from 1926 and earlier are public domain. Their OCR is noisy: check every quote
against the page by eye.
Louis Blériot, first aeroplane across the Channel, 25 Jul 1909 (`attemptOf.goal`
`first-channel-flight`, Latham's failed try of 19 Jul in `earlier`). Travel mode
`air`: no land check. Times and his own account from the *New-York Tribune*,
26 Jul 1909 (Chronicling America); the take-off time follows Wikipedia.

**Nansen's Fram expedition, 1893–96** (built): two journeys. Nansen (`nansen`,
`fram-1893`): the voyage, the drift, the sledge march with Johansen to 86°14′ on
8 Apr 1895, the winter hut and the meeting with Jackson. Sverdrup (`sverdrup`,
`fram-drift-1895`): the Fram's drift after Nansen left, out of the ice on
13 Aug 1896. Both from *Farthest North* (Gutenberg #30197, #34120; Sverdrup's
narrative is in vol. II). The drift is mode `ship`.

**Franklin's lost expedition, Erebus and Terror, 1845–48** (built, `franklin`,
`erebus-terror-1845`, outcome `lost`): linked to the Gjøa by `attemptOf.previous`
on Amundsen's journey. The only first-hand record is the Victory Point note
(1847, with the 1848 margin), quoted from McClintock, *In the Arctic Seas*
(Gutenberg #37669). Everything after 26 Apr 1848 is reconstructed from where
remains were found: those waypoints are `approx`. Credit the Inuit testimony
(Rae, Hall, Schwatka; Kamookak and Kogvik for the wrecks) in `localHelp`.

**Cook, Endeavour, 1768–71** (built, `cook`, `endeavour-1768`, outcome `partly`:
transit observed, no southern continent). Dates and quotes from Cook's journal,
Wharton's 1893 edition (Gutenberg #8106). Cook's day runs noon to noon and he
never corrected for crossing 180°, so his dates in the western Pacific are a day
behind today's calendar; we keep his dates, as Wikipedia does. The Pacific
crossing to New Zealand writes east longitudes past -180 (178°E as -182) so the
line doesn't wrap; such legs skip the land check. Party 94 and deaths 38 from
Wharton's crew list. Tupaia goes in `localHelp`.

**Larsen, St. Roch, 1944** (built, `larsen`, `st-roch-1944`, outcome `reached`):
Halifax to Vancouver in 86 days by the northern route (Lancaster Sound, Melville
Sound, Prince of Wales Strait), the first ship to do it and the first passage in
one season. Linked after the Gjøa by `attemptOf.previous`. Only the 1944 voyage:
the 1940–42 voyage is an `earlier` entry. Dates and quotes from Larsen's report,
*The North-West Passage, 1940–1942 and 1944* (1948), read in the 1958 reprint on
archive.org (`northwestpassage00lars`); page numbers are from that reprint. It is
out of copyright in Canada but perhaps not in the US, so it is not marked
`publicDomain`, and its photographs are not used. Larsen gives no 1944 crew list:
party 9 is his "generally carry nine men", marked `approx`. 10 m basemap regions
`newfoundland` and `bccoast` (the Inside Passage).

Routes are **reconstructions** from dated waypoints. There is no GPS data for
historical voyages. Sea legs between waypoints should follow real channels and
coastlines, not straight lines across land. Store each waypoint's source.
Link every source; prefer public-domain editions (Project Gutenberg, archive.org)
and mark them `publicDomain`, so readers can check dates and quotes themselves.
`scripts/seapath.mjs` helps route generators: `seaPath(a, b)` finds a sea path
on the check's own land, `repairLeg(coords)` reroutes only the segments of a
drawn leg that cross land.

## Pictures

Turning points can carry a public-domain picture (`image`), shown on the map card
and in a Pictures list on the story page. Files go in `public/images/<person>/`.
Caption word for word from the source, credit as the source gives it (Photograph,
Drawing by …), and `rights` says why it is free in the US (published before 1931)
and in the EU (creator died over 70 years ago, or uncredited and published over
70 years ago). Prefer pictures from a source already in the journey's list.
Built: Nansen and Sverdrup, from *Farthest North* (1897); Amundsen, from *The
North West Passage* (1908), cropped from the archive.org scans; Cook, from
Wharton's 1893 edition (Gutenberg #8106): two facsimile journal pages, Cook's
charts of the Society Isles and New Zealand, the track to Java, a war canoe.
Signed paintings
whose artist we can't identify (in Amundsen: the fire, the grounding, the
whalers) stay out until the artist and their death date are known.
The embedded-worker deploy (`npm run deploy:embedded`) keeps text files in the
Worker's code and uploads pictures and other binary files to the Workers KV
namespace `atlas-of-attempts-files` (R2 isn't enabled on the account).

## First stories

1. **Amundsen, Gjøa, 1903–06.** First complete Northwest Passage transit.
   Oslo (16 Jun 1903) → Greenland → Lancaster Sound → Beechey Island (22 Aug 1903)
   → Peel Sound → Gjøa Haven (two winters, left 13 Aug 1905) → Simpson Strait
   → winter at King Point/Herschel Island → Nome (31 Aug 1906).
   Story angle: the one success after centuries of failed attempts.
   **Build this first.**
2. **John Muir.** 1867 Thousand-Mile Walk (Louisville → Florida → Cuba; meant to
   reach South America, stopped by malaria) and 1911–12 voyage to South America
   and Africa at age 73 (Amazon, Brazil, Andes, South Africa, Lake Victoria/Nile).
   Story angle: failed young, made it at 73. Linked to Humboldt (Muir idolised him).
3. **Humboldt, 1799–1804.** Americas; largely overland and by river (Orinoco).
   Turning point: Chimborazo 1802, turned back a few hundred metres below the summit.
   Route data may later be reused in the Humboldt iPad game.
4. **Cook, Endeavour, 1768–71.** Transit of Venus (official) + search for
   Terra Australis (secret, not found). Grounded on the Great Barrier Reef in 1770.
   Built.

## Sources for route reconstruction

- PBS NOVA "Arctic Passage" interactive map (Amundsen vs Franklin waypoints)
- Amundsen, *The North West Passage* (1908), public domain on archive.org,
  includes the route chart
- Muir, *A Thousand-Mile Walk to the Gulf*, Project Gutenberg (#60749), with route map
- University of the Pacific digital archive: John Muir Journals 1867–1913
- *John Muir's Last Journey* (ed. Branch, 2001): dated chapters + timeline appendix

## Visual ideas

- Unexplored areas as white space that the animated route "fills in"
- A ship/marker moving along the track with a date counter
- Pauses at winterings and turning points
- Later: overlay every attempt at the same goal on one map
  (e.g. all Northwest Passage attempts, ending with the Gjøa)
