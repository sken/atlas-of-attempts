// Checks every person in src/data/people against the data model:
// required fields present, filter values from the allowed lists, sourced
// numbers carry a source, and each journey's route file exists.
// Run `npm run check:people`; exits 1 on a problem.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  FUNDING,
  GOAL_KINDS,
  KNOWN_FOR,
  OUTCOMES,
  REGIONS,
  SOURCE_KINDS,
} from '../src/lib/vocabulary.ts';

const PEOPLE = 'src/data/people';
let problems = 0;
const fail = (msg: string) => {
  problems++;
  console.error(`  ✗ ${msg}`);
};
const oneOf = (label: string, value: unknown, allowed: readonly string[]) => {
  if (!allowed.includes(value as string)) fail(`${label}: "${value}" is not one of ${allowed.join(', ')}`);
};
const isDate = (s: unknown) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);

for (const file of readdirSync(PEOPLE).filter((f) => f.endsWith('.json'))) {
  console.log(file);
  const person = JSON.parse(readFileSync(join(PEOPLE, file), 'utf8'));
  for (const k of ['id', 'name', 'lived', 'nationality', 'journeys']) if (!(k in person)) fail(`missing ${k}`);
  if (!isDate(person.born)) fail('born must be an ISO date (YYYY-MM-DD)');

  for (const j of person.journeys ?? []) {
    const at = `journey ${j.id}`;
    for (const k of ['id', 'title', 'years', 'route', 'summary', 'goal', 'outcome', 'turningPoints', 'party', 'deaths', 'funding', 'sourceKind'])
      if (!(k in j)) fail(`${at}: missing ${k}`);
    if (!existsSync(join('src/data/routes', `${j.route}.geojson`))) fail(`${at}: no route file ${j.route}.geojson`);
    oneOf(`${at} goal.kind`, j.goal?.kind, GOAL_KINDS);
    oneOf(`${at} outcome.status`, j.outcome?.status, OUTCOMES);
    oneOf(`${at} funding`, j.funding, FUNDING);
    oneOf(`${at} sourceKind`, j.sourceKind, SOURCE_KINDS);
    for (const r of j.region ?? []) oneOf(`${at} region`, r, REGIONS);
    for (const k of j.knownFor ?? []) oneOf(`${at} knownFor`, k, KNOWN_FOR);
    for (const e of j.attemptOf?.earlier ?? []) oneOf(`${at} attemptOf.earlier ${e.who}`, e.outcome, OUTCOMES);

    for (const k of ['party', 'deaths'] as const) {
      const v = j[k];
      if (!v) continue;
      if (!v.source) fail(`${at} ${k}: no source`);
      const n = k === 'party' ? v.size : v.count;
      if (!Number.isInteger(n) || n < 0) fail(`${at} ${k}: needs a whole number`);
    }
    if (j.party && j.deaths && j.deaths.count > j.party.size) fail(`${at}: more deaths than people in the party`);
    for (const tp of j.turningPoints ?? []) if (!isDate(tp.date)) fail(`${at} turning point "${tp.title}": bad date`);
  }
}

if (problems) {
  console.error(`\n${problems} problem(s)`);
  process.exit(1);
}
console.log('  ✓ people data ok');
