// Checks every route in src/data/routes:
//  - each leg starts and ends at a waypoint, legs chain in order
//  - waypoint dates never run backwards; every waypoint names a source (ids, checked by check-people)
//  - sea legs (ship, canoe, swim) never cross land, except legs marked `inland`
//    (rivers, lakes, canals: the basemap has no inland water)
//
// Land comes from public/basemap (10 m coast in regional files, 50 m
// elsewhere), the same land the map draws. Run `npm run check:routes`; exits 1 on a problem.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as turf from '@turf/turf';

const ROUTES = 'src/data/routes';
const BASEMAP = 'public/basemap';
const SEA_MODES = new Set(['ship', 'canoe', 'swim']);
const MODES = new Set(['ship', 'foot', 'horse', 'canoe', 'sledge', 'rail', 'swim', 'air']);
// Allowance at a waypoint that is a harbour: a coastal town may sit on the
// land polygon at 10 m resolution.
const HARBOUR_KM = 2;

const read = (p) => JSON.parse(readFileSync(p, 'utf8'));
const polys = (fc) =>
  fc.features.flatMap((f) => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates));

// The basemap files together cover all land once (see build-basemap.mjs).
const land = readdirSync(BASEMAP)
  // 110 m is the overview layer: too coarse for channels, and it repeats the rest.
  .filter((f) => f.startsWith('land-') && f.endsWith('.geojson') && f !== 'land-110m.geojson')
  .flatMap((f) => polys(read(join(BASEMAP, f))).map((c) => ({ file: f, c, bbox: turf.bbox(turf.polygon(c)) })));

const overlaps = (a, b) => a[0] <= b[2] && a[2] >= b[0] && a[1] <= b[3] && a[3] >= b[1];

function landHits(a, b) {
  const seg = turf.lineString([a, b]);
  const sb = turf.bbox(seg);
  // Sample every 500 m so a segment wholly inside land is caught too.
  const pts = turf.lineChunk(seg, 0.5, { units: 'kilometers' }).features.map((f) => f.geometry.coordinates[0]);
  pts.push(b);
  const hits = [];
  for (const p of land) {
    if (!overlaps(sb, p.bbox)) continue;
    const poly = turf.polygon(p.c);
    for (const pt of pts) if (turf.booleanPointInPolygon(pt, poly)) hits.push({ pt, file: p.file });
  }
  return hits;
}

let problems = 0;
const fail = (msg) => {
  problems++;
  console.error(`  ✗ ${msg}`);
};

for (const file of readdirSync(ROUTES).filter((f) => f.endsWith('.geojson'))) {
  console.log(file);
  const fc = read(join(ROUTES, file));
  const wps = new Map();
  const legs = [];
  for (const f of fc.features) {
    if (f.properties.kind === 'waypoint') wps.set(f.properties.id, f);
    else if (f.properties.kind === 'leg') legs.push(f);
    else fail(`feature without kind: ${JSON.stringify(f.properties)}`);
  }

  for (const [id, w] of wps) {
    const p = w.properties;
    const srcs = Array.isArray(p.source) ? p.source : [p.source];
    if (!srcs.length || !srcs.every((s) => typeof s === 'string' && s)) fail(`waypoint ${id} has no source`);
    // Dates compare as strings, so 'YYYY-MM-DD' and 'YYYY-MM-DDTHH:MM' mix safely.
    const DATE = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/;
    if (!p.arrive) fail(`waypoint ${id} has no arrive date`);
    for (const d of [p.arrive, p.depart]) if (d && !DATE.test(d)) fail(`waypoint ${id}: bad date ${d}`);
    if (p.depart && p.depart < p.arrive) fail(`waypoint ${id} departs before it arrives`);
  }

  let lastDate = '';
  let prevTo = null;
  for (const [i, leg] of legs.entries()) {
    const p = leg.properties;
    const label = `leg ${i} (${p.from} → ${p.to}, ${p.mode})`;
    if (!MODES.has(p.mode)) fail(`${label}: unknown mode`);
    const from = wps.get(p.from);
    const to = wps.get(p.to);
    if (!from || !to) {
      fail(`${label}: unknown waypoint`);
      continue;
    }
    if (prevTo && prevTo !== p.from) fail(`${label}: does not start where the last leg ended (${prevTo})`);
    prevTo = p.to;
    const cs = leg.geometry.coordinates;
    const near = (a, b) => turf.distance(a, b) < 0.01;
    if (!near(cs[0], from.geometry.coordinates)) fail(`${label}: first vertex is not at ${p.from}`);
    if (!near(cs.at(-1), to.geometry.coordinates)) fail(`${label}: last vertex is not at ${p.to}`);

    const leave = from.properties.depart ?? from.properties.arrive;
    if (leave < lastDate) fail(`${label}: leaves ${leave}, before ${lastDate}`);
    if (to.properties.arrive < leave) fail(`${label}: arrives before it leaves`);
    lastDate = to.properties.depart ?? to.properties.arrive;

    if (!SEA_MODES.has(p.mode) || p.inland) continue;
    for (let j = 0; j < cs.length - 1; j++) {
      const real = landHits(cs[j], cs[j + 1]).filter(
        ({ pt }) =>
          turf.distance(pt, from.geometry.coordinates) > HARBOUR_KM && turf.distance(pt, to.geometry.coordinates) > HARBOUR_KM,
      );
      if (real.length) {
        const h = real[0].pt.map((n) => n.toFixed(3));
        fail(`${label}: segment ${j} [${cs[j]}] → [${cs[j + 1]}] crosses land (${real[0].file}) near ${h}`);
      }
    }
  }
  console.log(problems ? '' : `  ✓ ${legs.length} legs, ${wps.size} waypoints`);
}

if (problems) {
  console.error(`\n${problems} problem(s)`);
  process.exit(1);
}
