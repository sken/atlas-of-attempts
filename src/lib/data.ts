import type { RouteCollection } from './timeline';
import type { Category, Funding, GoalKind, KnownFor, Outcome, Region, SourceKind } from './vocabulary';
export * from './vocabulary';

/** One entry in a journey's source list; waypoints, numbers and quotes point to it by id. */
export interface Source {
  id: string;
  author: string;
  title: string;
  year?: number;
  /** primary: by someone on the journey. secondary: written about it later. */
  kind: 'primary' | 'secondary';
  url: string;
  /** Separate links for each volume of a multi-volume book. */
  parts?: Array<{ label: string; url: string }>;
  /** Out of copyright: free to read and quote in full. */
  publicDomain?: boolean;
  usedFor?: string;
}

/** One source id, or several. */
export type SourceRef = string | string[];
export const sourceIds = (ref: SourceRef): string[] => (Array.isArray(ref) ? ref : [ref]);

/** A number that needs a source, like a waypoint date. */
export interface Sourced {
  source: SourceRef;
  approx?: boolean;
  note?: string;
}

/** An out-of-copyright picture, shown on a turning point's card and in the story. */
export interface Picture {
  /** Path under public/images/. */
  file: string;
  width: number;
  height: number;
  /** The source's own caption, word for word. */
  caption: string;
  /** What it is and who made it, as the source says: 'Photograph', 'Drawing by …'. */
  credit: string;
  /** Source id from the journey's sources, and where in it. */
  source: string;
  cite: string;
  /** Why it is public domain, in the US and the EU. */
  rights: string;
}

export interface TurningPoint {
  date: string;
  /** Waypoint id in the journey's route. */
  at: string;
  title: string;
  text: string;
  approx?: boolean;
  /** Words from someone who was there, checked against the source. */
  quote?: { text: string; source: string; cite: string };
  image?: Picture;
}

export interface Journey {
  id: string;
  title: string;
  years: string;
  vessel?: string;
  route: string;
  summary: string;
  goal: {
    kind: GoalKind;
    official: string;
    secret?: string;
    target?: { name: string; coord: [number, number] };
  };
  outcome: { status: Outcome; text: string; foundInstead?: string };
  /** People who set out, the leader included. */
  party: Sourced & { size: number };
  /** Who didn't come back: none, some or all of the party. */
  deaths: Sourced & { count: number };
  funding: Funding;
  /** Kind of story; leave out for an expedition. */
  category?: Category;
  /** Overrides the region computed from the route. */
  region?: Region[];
  knownFor?: KnownFor[];
  /** Indigenous guides or knowledge that made a difference. */
  localHelp?: string;
  /** Best surviving record of the journey. */
  sourceKind: SourceKind;
  sources: Source[];
  turningPoints: TurningPoint[];
  attemptOf?: {
    goal: string;
    earlier?: Array<{ who: string; year: number; outcome: Outcome; note?: string }>;
    previous?: string;
  };
}

export interface Person {
  id: string;
  name: string;
  lived: string;
  /** ISO date, for the leader's age at departure. */
  born: string;
  nationality: string;
  journeys: Journey[];
}

const peopleFiles = import.meta.glob<Person>('../data/people/*.json', { eager: true, import: 'default' });
const routeFiles = import.meta.glob<RouteCollection>('../data/routes/*.geojson', {
  eager: true,
  query: '?raw',
  import: 'default',
}) as unknown as Record<string, string>;

export const people: Person[] = Object.values(peopleFiles);

export function getRoute(id: string): RouteCollection {
  const raw = routeFiles[`../data/routes/${id}.geojson`];
  if (!raw) throw new Error(`No route file src/data/routes/${id}.geojson`);
  return JSON.parse(raw);
}

export const outcomeLabel: Record<Outcome, string> = {
  reached: 'Reached',
  partly: 'Partly reached',
  failed: 'Turned back',
  lost: 'Lost',
};
