import type { RouteCollection } from './timeline';

export type Outcome = 'reached' | 'partly' | 'failed' | 'lost';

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
  goal: { official: string; secret?: string; target?: { name: string; coord: [number, number] } };
  outcome: { status: Outcome; text: string; foundInstead?: string };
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
