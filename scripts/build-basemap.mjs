// Builds the land layers the maps draw on, from Natural Earth (public domain).
//
//   node scripts/build-basemap.mjs [dir-with-raw-natural-earth-geojson]
//
// Without a directory, the raw files are downloaded to .cache/natural-earth.
// Output (committed to the repo):
//   public/basemap/land-10m-<region>.geojson  detailed coast for regions
//                                        where routes thread narrow channels
//   public/basemap/land-50m.geojson     the rest of the world, with those
//                                        regions cut out so the coarse coast
//                                        never covers a channel
//   public/basemap/coast-*.geojson      the same split, as coastlines: the land
//                                        polygons' outlines would also trace the
//                                        cut edges
//   public/basemap/land-110m.geojson,   the whole world, coarse and light, for
//     coast-110m.geojson                overview maps such as the home globe.
//                                        Not used by check-routes: too coarse
//                                        for channels.
// Together the land-50m/land-10m files cover all land once; story maps draw them all.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const RAW = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/';
const dir = resolve(process.argv[2] ?? '.cache/natural-earth');
const out = resolve('public/basemap');
mkdirSync(dir, { recursive: true });
mkdirSync(out, { recursive: true });

// Regions that need 10 m coastline detail. [west, south, east, north]
const REGIONS = {
  // Northwest Passage: Canadian Arctic Archipelago to Bering Strait
  arctic: [-170, 60, -55, 80],
  // Oslofjord and Skagerrak, where the Gjøa set out
  oslofjord: [7, 57, 12, 60.5],
  // Strait of Dover, where Webb swam the Channel
  dover: [0.8, 50.6, 2.4, 51.4],
  // The Fram, 1893-96: Norway's coast inside the skerries (Bergen to Vardø),
  // Yugor Strait, Franz Josef Land and northwest Spitsbergen
  westnorway: [4, 59.5, 7, 60.5],
  norway: [4, 60.5, 32, 71.5],
  yugor: [57, 68.5, 62, 71],
  franzjosef: [42, 79.5, 66, 82],
  spitsbergen: [9, 79, 13, 80.2],
  // Cook's Endeavour, 1769-70: New Zealand, charted all round
  newzealand: [166, -48, 179, -34],
  // and the Endeavour River and Endeavour Strait, Queensland, 1770
  capeyork: [141.5, -16, 146, -10],
  // The St. Roch, 1944: Nova Scotia, Newfoundland and the Strait of Belle Isle,
  // and the Inside Passage behind Vancouver Island
  newfoundland: [-67, 43.5, -52, 53],
  bccoast: [-129, 48.5, -122.8, 51.2],
};

for (const f of [
  'ne_50m_land', 'ne_10m_land', 'ne_10m_minor_islands',
  'ne_50m_coastline', 'ne_10m_coastline', 'ne_10m_minor_islands_coastline',
  'ne_110m_land', 'ne_110m_coastline',
]) {
  const p = join(dir, `${f}.geojson`);
  if (existsSync(p)) continue;
  console.log(`downloading ${f}`);
  const res = await fetch(`${RAW}${f}.geojson`);
  if (!res.ok) throw new Error(`${f}: HTTP ${res.status}`);
  writeFileSync(p, Buffer.from(await res.arrayBuffer()));
}

const mapshaper = (args) =>
  execFileSync('npx', ['mapshaper', ...args], { stdio: 'inherit' });

// Cut each region out of the 50 m land as a rectangle.
const holes = join(dir, 'region-boxes.geojson');
writeFileSync(
  holes,
  JSON.stringify({
    type: 'FeatureCollection',
    features: Object.values(REGIONS).map(([w, s, e, n]) => ({
      type: 'Feature',
      properties: {},
      geometry: { type: 'Polygon', coordinates: [[[w, s], [e, s], [e, n], [w, n], [w, s]]] },
    })),
  }),
);
mapshaper([
  join(dir, 'ne_50m_land.geojson'),
  '-filter-fields', '', '-explode',
  '-erase', holes,
  '-o', join(out, 'land-50m.geojson'), 'precision=0.001', 'geojson-type=FeatureCollection',
]);

mapshaper([
  join(dir, 'ne_50m_coastline.geojson'),
  '-filter-fields', '',
  '-erase', holes,
  '-o', join(out, 'coast-50m.geojson'), 'precision=0.001', 'geojson-type=FeatureCollection',
]);

for (const [name, bbox] of Object.entries(REGIONS)) {
  mapshaper([
    '-i', join(dir, 'ne_10m_coastline.geojson'), join(dir, 'ne_10m_minor_islands_coastline.geojson'),
    'combine-files',
    '-merge-layers', 'force',
    '-clip', `bbox=${bbox.join(',')}`,
    '-filter-fields', '',
    '-simplify', 'interval=150',
    '-o', join(out, `coast-10m-${name}.geojson`), 'precision=0.0005', 'geojson-type=FeatureCollection',
  ]);
}

for (const [name, bbox] of Object.entries(REGIONS)) {
  mapshaper([
    '-i', join(dir, 'ne_10m_land.geojson'), join(dir, 'ne_10m_minor_islands.geojson'),
    'combine-files',
    '-merge-layers', 'force',
    '-clip', `bbox=${bbox.join(',')}`,
    '-filter-fields', '', '-explode',
    '-simplify', 'interval=150', 'keep-shapes',
    '-o', join(out, `land-10m-${name}.geojson`), 'precision=0.0005', 'geojson-type=FeatureCollection',
  ]);
}

// Overview: the whole world at 110 m, no regions cut out.
for (const kind of ['land', 'coast']) {
  mapshaper([
    join(dir, `ne_110m_${kind === 'land' ? 'land' : 'coastline'}.geojson`),
    '-filter-fields', '',
    '-o', join(out, `${kind}-110m.geojson`), 'precision=0.01', 'geojson-type=FeatureCollection',
  ]);
}
