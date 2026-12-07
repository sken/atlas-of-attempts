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
person
  └─ journeys[]
       ├─ id, title, years
       ├─ goal          { official, secret? }
       ├─ route         GeoJSON LineString/MultiLineString, timestamped waypoints,
       │                travel mode per leg: ship | foot | canoe | sledge | rail
       ├─ outcome       reached | partly | failed | lost  + "found instead"
       ├─ turningPoints [{ date, coords, title, text }]
       └─ attemptOf?    links repeated tries at the same goal (e.g. Muir 1867 → 1911)
```

Routes are **reconstructions** from dated waypoints. There is no GPS data for
historical voyages. Sea legs between waypoints should follow real channels and
coastlines, not straight lines across land. Store each waypoint's source.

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
