import type { RouteCollection } from './timeline';
import type { Funding, GoalKind, KnownFor, Outcome, Region, SourceKind } from './vocabulary';
export * from './vocabulary';

/** A number that needs a source, like a waypoint date. */
export interface Sourced {
  source: string;
  approx?: boolean;
  note?: string;
}

export interface TurningPoint {
  date: string;
  /** Waypoint id in the journey's route. */
  at: string;
  title: string;
  text: string;
  approx?: boolean;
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
  /** Overrides the region computed from the route. */
  region?: Region[];
  knownFor?: KnownFor[];
  /** Indigenous guides or knowledge that made a difference. */
  localHelp?: string;
  /** Best surviving record of the journey. */
  sourceKind: SourceKind;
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
