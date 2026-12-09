// Checks every person in src/data/people against the data model:
// required fields present, filter values from the allowed lists, sourced
// numbers carry a source, and each journey's route file exists. Every source id
// used by a waypoint, a number or a quote must be in the journey's source list.
// Run `npm run check:people`; exits 1 on a problem.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  CATEGORIES,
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
const isDateTime = (s: unknown) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/.test(s);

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
    if (j.category !== undefined) oneOf(`${at} category`, j.category, CATEGORIES);
    oneOf(`${at} sourceKind`, j.sourceKind, SOURCE_KINDS);
    for (const r of j.region ?? []) oneOf(`${at} region`, r, REGIONS);
    for (const k of j.knownFor ?? []) oneOf(`${at} knownFor`, k, KNOWN_FOR);
    for (const e of j.attemptOf?.earlier ?? []) oneOf(`${at} attemptOf.earlier ${e.who}`, e.outcome, OUTCOMES);

    // The source list, and every reference to it
    const ids = new Set<string>();
    if (!Array.isArray(j.sources) || !j.sources.length) fail(`${at}: needs a sources list`);
    for (const s of j.sources ?? []) {
      if (!s.id || ids.has(s.id)) fail(`${at}: source without an id, or a duplicate id "${s.id}"`);
      ids.add(s.id);
      for (const k of ['author', 'title', 'url']) if (!s[k]) fail(`${at} source ${s.id}: missing ${k}`);
      oneOf(`${at} source ${s.id} kind`, s.kind, ['primary', 'secondary']);
      for (const u of [s.url, ...(s.parts ?? []).map((x: { url: string }) => x.url)])
        if (!/^https:\/\/[^\s]+$/.test(u ?? '')) fail(`${at} source ${s.id}: bad link ${u}`);
    }
    const known = (label: string, ref: unknown) => {
      const list = Array.isArray(ref) ? ref : [ref];
      if (!list.length) fail(`${label}: no source`);
      for (const r of list) if (!ids.has(r as string)) fail(`${label}: source "${r}" is not in the journey's sources`);
    };
    if (existsSync(join('src/data/routes', `${j.route}.geojson`))) {
      const route = JSON.parse(readFileSync(join('src/data/routes', `${j.route}.geojson`), 'utf8'));
      for (const f of route.features)
        if (f.properties.kind === 'waypoint') known(`${at} waypoint ${f.properties.id}`, f.properties.source);
    }
    for (const tp of j.turningPoints ?? []) {
      const img = tp.image;
      if (img) {
        const label = `${at} turning point "${tp.title}" image`;
        for (const k of ['file', 'caption', 'credit', 'cite', 'rights']) if (!img[k]) fail(`${label}: missing ${k}`);
        if (!Number.isInteger(img.width) || !Number.isInteger(img.height)) fail(`${label}: needs width and height`);
        if (img.file && !existsSync(join('public/images', img.file))) fail(`${label}: no file public/images/${img.file}`);
        known(label, img.source);
      }
      if (!tp.quote) continue;
      if (!tp.quote.text || !tp.quote.cite) fail(`${at} turning point "${tp.title}": quote needs text and cite`);
      known(`${at} turning point "${tp.title}" quote`, tp.quote.source);
    }

    for (const k of ['party', 'deaths'] as const) {
      const v = j[k];
      if (!v) continue;
      known(`${at} ${k}`, v.source);
      const n = k === 'party' ? v.size : v.count;
      if (!Number.isInteger(n) || n < 0) fail(`${at} ${k}: needs a whole number`);
    }
    if (j.party && j.deaths && j.deaths.count > j.party.size) fail(`${at}: more deaths than people in the party`);
    for (const tp of j.turningPoints ?? []) if (!isDateTime(tp.date)) fail(`${at} turning point "${tp.title}": bad date`);
  }
}

if (problems) {
  console.error(`\n${problems} problem(s)`);
  process.exit(1);
}
console.log('  ✓ people data ok');
