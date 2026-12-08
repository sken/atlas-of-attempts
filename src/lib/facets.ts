// Filter values computed from a journey's route and dates, so no story needs
// them entered by hand. Hand-entered filters live on the journey (data.ts).

import type { Journey, Person, Region } from './data';
import { parseDate, type LngLat, type Mode, type RouteCollection, type WaypointProps, type LegProps } from './timeline';

export interface Facets {
  /** Days from the first departure to the last arrival. */
  days: number;
  /** Same span in hours, for journeys shorter than a couple of days. */
  hours: number;
  durationBand: 'under-6-months' | '6-18-months' | '18-36-months' | 'longer';
  km: number;
  distanceBand: 'under-2000' | '2000-10000' | 'over-10000';
  /** Share of the distance per travel mode, 0–1. */
  modeShare: Partial<Record<Mode, number>>;
  /** The mode covering at least 70% of the distance, else 'mixed'. */
  travel: Mode | 'mixed';
  /** Midwinters passed during the journey (15 Jan in the north, 15 Jul in the south). */
  winters: number;
  wintersBand: 'none' | 'one' | 'several';
  startYear: number;
  era: 'before-1600' | '1600-1800' | '1800-1900' | 'after-1900';
  /** Regions covering at least 20% of the distance, largest first, unless the journey overrides it. */
  regions: Region[];
  partyBand: 'alone' | '2-5' | '6-30' | '30-150' | 'over-150';
  deathsBand: 'none' | 'some' | 'all';
  leaderAge: number;
  ageBand: 'under-30' | '30-50' | 'over-50';
}

const DAY = 86_400_000;
const date = parseDate;

function haversineKm([lon1, lat1]: LngLat, [lon2, lat2]: LngLat) {
  const r = Math.PI / 180;
  const a =
    Math.sin(((lat2 - lat1) * r) / 2) ** 2 +
    Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(((lon2 - lon1) * r) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(a));
}

// Rough boxes, checked in order; the first that contains a point wins.
const REGION_BOXES: Array<[Region, (lon: number, lat: number) => boolean]> = [
  ['arctic', (_, lat) => lat >= 60],
  ['antarctic', (_, lat) => lat <= -60],
  ['australia', (lon, lat) => lon >= 112 && lon <= 155 && lat >= -45 && lat <= -10],
  ['europe', (lon, lat) => lon >= -25 && lon <= 45 && lat >= 36],
  ['africa', (lon, lat) => lon >= -20 && lon <= 52 && lat >= -36 && lat < 37],
  ['asia', (lon, lat) => lon > 45 && lat >= -10],
  ['americas', (lon) => lon >= -170 && lon <= -34],
];

function regionOf([lon, lat]: LngLat): Region {
  return REGION_BOXES.find(([, inside]) => inside(lon, lat))?.[0] ?? 'ocean';
}

export function computeFacets(person: Person, journey: Journey, route: RouteCollection): Facets {
  const waypoints = new Map<string, WaypointProps>();
  const legs: Array<{ props: LegProps; coords: LngLat[] }> = [];
  for (const f of route.features) {
    if (f.properties.kind === 'waypoint') waypoints.set(f.properties.id, f.properties as WaypointProps);
    else legs.push({ props: f.properties as LegProps, coords: f.geometry.coordinates as LngLat[] });
  }

  const first = waypoints.get(legs[0].props.from)!;
  const last = waypoints.get(legs.at(-1)!.props.to)!;
  const start = date(first.depart ?? first.arrive);
  const end = date(last.arrive);
  const days = Math.round((end - start) / DAY);

  let km = 0;
  const byMode: Partial<Record<Mode, number>> = {};
  const byRegion: Partial<Record<Region, number>> = {};
  let latSum = 0;
  for (const leg of legs) {
    for (let i = 1; i < leg.coords.length; i++) {
      const d = haversineKm(leg.coords[i - 1], leg.coords[i]);
      km += d;
      byMode[leg.props.mode] = (byMode[leg.props.mode] ?? 0) + d;
      const mid: LngLat = [
        (leg.coords[i - 1][0] + leg.coords[i][0]) / 2,
        (leg.coords[i - 1][1] + leg.coords[i][1]) / 2,
      ];
      const r = regionOf(mid);
      byRegion[r] = (byRegion[r] ?? 0) + d;
      latSum += mid[1] * d;
    }
  }
  const modeShare = Object.fromEntries(Object.entries(byMode).map(([m, d]) => [m, d / km])) as Facets['modeShare'];
  const top = Object.entries(modeShare).sort((a, b) => b[1] - a[1])[0];
  const travel = top[1] >= 0.7 ? (top[0] as Mode) : 'mixed';

  // Winter is midwinter in the hemisphere where most of the distance lies.
  const south = latSum / km < 0;
  let winters = 0;
  for (let y = new Date(start).getUTCFullYear(); y <= new Date(end).getUTCFullYear(); y++) {
    const mid = Date.UTC(y, south ? 6 : 0, 15);
    if (mid >= start && mid <= end) winters++;
  }

  const regions =
    journey.region ??
    (Object.entries(byRegion)
      .filter(([, d]) => d / km >= 0.2)
      .sort((a, b) => b[1] - a[1])
      .map(([r]) => r) as Region[]);

  const startYear = new Date(start).getUTCFullYear();
  const born = date(person.born);
  const leaderAge = Math.floor((start - born) / (365.2425 * DAY));
  const size = journey.party.size;
  const dead = journey.deaths.count;

  return {
    days,
    hours: (end - start) / 3_600_000,
    durationBand: days < 183 ? 'under-6-months' : days < 548 ? '6-18-months' : days < 1096 ? '18-36-months' : 'longer',
    km: Math.round(km),
    distanceBand: km < 2000 ? 'under-2000' : km <= 10000 ? '2000-10000' : 'over-10000',
    modeShare,
    travel,
    winters,
    wintersBand: winters === 0 ? 'none' : winters === 1 ? 'one' : 'several',
    startYear,
    era: startYear < 1600 ? 'before-1600' : startYear < 1800 ? '1600-1800' : startYear < 1900 ? '1800-1900' : 'after-1900',
    regions,
    partyBand: size === 1 ? 'alone' : size <= 5 ? '2-5' : size <= 30 ? '6-30' : size <= 150 ? '30-150' : 'over-150',
    deathsBand: dead === 0 ? 'none' : dead >= size ? 'all' : 'some',
    leaderAge,
    ageBand: leaderAge < 30 ? 'under-30' : leaderAge <= 50 ? '30-50' : 'over-50',
  };
}
