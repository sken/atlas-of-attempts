// Turns a route (legs between dated waypoints) into an animation timeline.
//
// Real time and screen time are kept apart: a two-year wintering should not
// take two years of animation, and a long open-sea crossing should not drag.
// Each step of the timeline is either a move along a leg or a stay at a
// waypoint, with its own real dates and its own screen duration.

export type Mode = 'ship' | 'foot' | 'horse' | 'canoe' | 'sledge' | 'rail' | 'swim' | 'air';
export type LngLat = [number, number];

export interface WaypointProps {
  kind: 'waypoint';
  id: string;
  name: string;
  /** 'YYYY-MM-DD', or 'YYYY-MM-DDTHH:MM' where the source gives the time of day. */
  arrive: string;
  depart?: string;
  approx?: boolean;
  /** Id (or ids) in the journey's source list. */
  source: string | string[];
  note?: string;
}
export interface LegProps {
  kind: 'leg';
  from: string;
  to: string;
  mode: Mode;
  /** True when the line only joins the endpoints and the real path is not yet researched. */
  schematic?: boolean;
  /** River, lake or canal: water the basemap draws as land, so the land check skips this leg. */
  inland?: boolean;
}
export interface RouteCollection {
  type: 'FeatureCollection';
  features: Array<
    | { type: 'Feature'; properties: WaypointProps; geometry: { type: 'Point'; coordinates: LngLat } }
    | { type: 'Feature'; properties: LegProps; geometry: { type: 'LineString'; coordinates: LngLat[] } }
  >;
}

export interface Step {
  kind: 'move' | 'stay';
  /** Screen time, ms from start of animation. */
  t0: number;
  t1: number;
  /** Real time, ms since epoch. */
  d0: number;
  d1: number;
  /** For a move: leg index and the waypoints it runs between. For a stay: the waypoint. */
  leg?: number;
  from?: string;
  to?: string;
  at?: string;
  mode?: Mode;
  coords: LngLat[];
  /** Cumulative km along coords, same length. */
  km: number[];
}

export interface Timeline {
  steps: Step[];
  duration: number;
  start: number;
  end: number;
  waypoints: Map<string, WaypointProps & { coord: LngLat }>;
}

// Screen pacing.
const KM_PER_SECOND = 260;
const MIN_MOVE_MS = 1400;
const SHORT_STAY_MS = 500;
const LONG_STAY_BASE_MS = 2200;
const LONG_STAY_MS_PER_MONTH = 120;

const DAY = 86_400_000;
/** True for 'YYYY-MM-DDTHH:MM' (a time of day, local to the place) rather than a plain date. */
export const hasTime = (s: string) => s.length > 10;
// Plain dates count from noon. Times are local clock times, read as if UTC and
// always shown in UTC, so they come out as written.
export const parseDate = (s: string) => Date.parse(hasTime(s) ? `${s}:00Z` : `${s}T12:00:00Z`);

function haversineKm([lon1, lat1]: LngLat, [lon2, lat2]: LngLat) {
  const r = Math.PI / 180;
  const a =
    Math.sin(((lat2 - lat1) * r) / 2) ** 2 +
    Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(((lon2 - lon1) * r) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(a));
}

function cumulative(coords: LngLat[]) {
  const km = [0];
  for (let i = 1; i < coords.length; i++) km.push(km[i - 1] + haversineKm(coords[i - 1], coords[i]));
  return km;
}

export function buildTimeline(route: RouteCollection): Timeline {
  const waypoints: Timeline['waypoints'] = new Map();
  const legs: Array<{ props: LegProps; coords: LngLat[] }> = [];
  for (const f of route.features) {
    if (f.properties.kind === 'waypoint') {
      waypoints.set(f.properties.id, { ...(f.properties as WaypointProps), coord: f.geometry.coordinates as LngLat });
    } else {
      legs.push({ props: f.properties as LegProps, coords: f.geometry.coordinates as LngLat[] });
    }
  }

  const steps: Step[] = [];
  let t = 0;
  const stay = (id: string) => {
    const w = waypoints.get(id)!;
    const d0 = parseDate(w.arrive);
    const d1 = parseDate(w.depart ?? w.arrive);
    const days = (d1 - d0) / DAY;
    if (days < 1) return;
    const ms = days < 20 ? SHORT_STAY_MS : LONG_STAY_BASE_MS + (days / 30) * LONG_STAY_MS_PER_MONTH;
    // A stay keeps the mode of the leg that got there (waiting at Eagle City, the sledge is still the sledge).
    const mode = steps.findLast((s) => s.kind === 'move')?.mode ?? legs[0].props.mode;
    steps.push({ kind: 'stay', t0: t, t1: t + ms, d0, d1, at: id, mode, coords: [w.coord], km: [0] });
    t += ms;
  };

  legs.forEach((leg, i) => {
    if (i === 0) stay(leg.props.from);
    const from = waypoints.get(leg.props.from)!;
    const to = waypoints.get(leg.props.to)!;
    const km = cumulative(leg.coords);
    const ms = Math.max(MIN_MOVE_MS, (km.at(-1)! / KM_PER_SECOND) * 1000);
    steps.push({
      kind: 'move',
      t0: t,
      t1: t + ms,
      d0: parseDate(from.depart ?? from.arrive),
      d1: parseDate(to.arrive),
      leg: i,
      from: leg.props.from,
      to: leg.props.to,
      mode: leg.props.mode,
      coords: leg.coords,
      km,
    });
    t += ms;
    stay(leg.props.to);
  });

  return { steps, duration: t, start: steps[0].d0, end: steps.at(-1)!.d1, waypoints };
}

/** Index of the step that contains screen time t. */
export function stepAt(tl: Timeline, t: number) {
  let lo = 0;
  let hi = tl.steps.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (tl.steps[mid].t0 <= t) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

/** First screen time at which the real date d is reached. */
export function timeForDate(tl: Timeline, d: number) {
  for (const s of tl.steps) {
    if (d <= s.d1) {
      if (d <= s.d0 || s.d1 === s.d0) return s.t0;
      return s.t0 + ((d - s.d0) / (s.d1 - s.d0)) * (s.t1 - s.t0);
    }
  }
  return tl.duration;
}

function along(step: Step, f: number): { pos: LngLat; index: number } {
  const target = f * step.km.at(-1)!;
  let i = 1;
  while (i < step.km.length - 1 && step.km[i] < target) i++;
  const a = step.coords[i - 1];
  const b = step.coords[i] ?? a;
  const seg = step.km[i] - step.km[i - 1] || 1;
  const g = Math.min(1, Math.max(0, (target - step.km[i - 1]) / seg));
  return { pos: [a[0] + (b[0] - a[0]) * g, a[1] + (b[1] - a[1]) * g], index: i };
}

export interface Frame {
  date: number;
  pos: LngLat;
  step: Step;
  stepIndex: number;
  /** Every leg's path drawn so far, one line per leg, each with its mode. */
  trail: Array<{ mode: Mode; coords: LngLat[] }>;
}

export function frameAt(tl: Timeline, t: number): Frame {
  t = Math.min(Math.max(t, 0), tl.duration);
  const stepIndex = stepAt(tl, t);
  const step = tl.steps[stepIndex];
  const f = step.t1 > step.t0 ? (t - step.t0) / (step.t1 - step.t0) : 1;
  const date = step.d0 + (step.d1 - step.d0) * f;

  const trail: Frame['trail'] = [];
  for (let i = 0; i < stepIndex; i++) {
    const s = tl.steps[i];
    if (s.kind === 'move') trail.push({ mode: s.mode!, coords: s.coords });
  }
  let pos = step.coords[0];
  if (step.kind === 'move') {
    const a = along(step, f);
    pos = a.pos;
    trail.push({ mode: step.mode!, coords: [...step.coords.slice(0, a.index), pos] });
  }
  return { date, pos, step, stepIndex, trail };
}
