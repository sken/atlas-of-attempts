// The paper-chart look shared by every map: sea, graticule, land and coast on a
// globe. Pages add their own route sources and layers on top.
import { setWorkerUrl } from 'maplibre-gl';
import type { LayerSpecification, SourceSpecification, StyleSpecification } from 'maplibre-gl';
// MapLibre finds its worker next to its own module; bundled, it isn't there.
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';

// Preview builds (npm run build:preview) load MapLibre from a CDN; a worker can't be
// started from another origin, so start it from a blob that imports the CDN copy.
const cdn = import.meta.env.PUBLIC_MAPLIBRE_CDN as string | undefined;
setWorkerUrl(
  cdn
    ? URL.createObjectURL(new Blob([`import '${cdn}maplibre-gl-worker.mjs';`], { type: 'text/javascript' }))
    : workerUrl,
);

/** Basemap files in public/basemap, see scripts/build-basemap.mjs. */
export const DETAILED = ['50m', '10m-arctic', '10m-oslofjord', '10m-dover', '10m-westnorway', '10m-norway', '10m-yugor', '10m-franzjosef', '10m-spitsbergen', '10m-newzealand', '10m-capeyork', '10m-newfoundland', '10m-bccoast'];
/** One light file for the whole world, for overview zooms. */
export const OVERVIEW = ['110m'];

export function cssVar(name: string) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

function graticule(): GeoJSON.FeatureCollection {
  const features: GeoJSON.Feature[] = [];
  for (let lon = -180; lon < 180; lon += 15) {
    const coords = [];
    for (let lat = -80; lat <= 80; lat += 2) coords.push([lon, lat]);
    features.push({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: coords } });
  }
  for (let lat = -75; lat <= 75; lat += 15) {
    const coords = [];
    for (let lon = -180; lon <= 180; lon += 2) coords.push([lon, lat]);
    features.push({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: coords } });
  }
  return { type: 'FeatureCollection', features };
}

export function chartStyle(
  basemap: string[],
  extra: { sources?: Record<string, SourceSpecification>; layers?: LayerSpecification[] } = {},
): StyleSpecification {
  const sources: Record<string, SourceSpecification> = { graticule: { type: 'geojson', data: graticule() } };
  for (const name of basemap) {
    sources[`land-${name}`] = { type: 'geojson', data: `/basemap/land-${name}.geojson` };
    sources[`coast-${name}`] = { type: 'geojson', data: `/basemap/coast-${name}.geojson` };
  }
  return {
    version: 8,
    projection: { type: 'globe' },
    sky: { 'atmosphere-blend': 0 },
    sources: { ...sources, ...extra.sources },
    layers: [
      { id: 'sea', type: 'background', paint: { 'background-color': cssVar('--sea') } },
      {
        id: 'graticule',
        type: 'line',
        source: 'graticule',
        paint: { 'line-color': '#ffffff', 'line-opacity': 0.55, 'line-width': 0.6 },
      },
      ...basemap.map(
        (name): LayerSpecification => ({
          id: `land-${name}`,
          type: 'fill',
          source: `land-${name}`,
          paint: { 'fill-color': cssVar('--land') },
        }),
      ),
      ...basemap.map(
        (name): LayerSpecification => ({
          id: `coast-${name}`,
          type: 'line',
          source: `coast-${name}`,
          paint: { 'line-color': cssVar('--coast'), 'line-width': ['interpolate', ['linear'], ['zoom'], 2, 0.4, 7, 1.1] },
        }),
      ),
      ...(extra.layers ?? []),
    ],
  };
}
