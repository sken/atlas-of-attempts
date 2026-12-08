// Allowed values for the filters entered by hand on each journey. The rest
// (duration, distance, travel mode, winters, era, region) are computed from
// the route: see facets.ts. scripts/check-people.ts checks the data against
// these lists before every build.

// Kind of story. Leave it out for an expedition; 'first-crossing' is a first
// attempt at a crossing that isn't exploration, such as swimming the Channel.
export const CATEGORIES = ['expedition', 'first-crossing'] as const;
export const OUTCOMES = ['reached', 'partly', 'failed', 'lost'] as const;
export const GOAL_KINDS = ['passage', 'summit', 'quest', 'survey', 'personal'] as const;
export const FUNDING = ['state', 'society', 'private', 'commercial'] as const;
export const KNOWN_FOR = ['first', 'survival', 'rivalry', 'science', 'tragedy', 'comeback'] as const;
export const SOURCE_KINDS = ['journal', 'expedition-account', 'reconstruction'] as const;
export const REGIONS = ['arctic', 'antarctic', 'australia', 'americas', 'africa', 'europe', 'asia', 'ocean'] as const;

export type Category = (typeof CATEGORIES)[number];
export type Outcome = (typeof OUTCOMES)[number];
export type GoalKind = (typeof GOAL_KINDS)[number];
export type Funding = (typeof FUNDING)[number];
export type KnownFor = (typeof KNOWN_FOR)[number];
export type SourceKind = (typeof SOURCE_KINDS)[number];
export type Region = (typeof REGIONS)[number];

export const categoryLabel: Record<Category, string> = {
  expedition: 'Expeditions',
  'first-crossing': 'First crossings',
};
export const goalKindLabel: Record<GoalKind, string> = {
  passage: 'Passage',
  summit: 'Pole or summit',
  quest: 'Quest',
  survey: 'Science and survey',
  personal: 'Personal journey',
};
export const fundingLabel: Record<Funding, string> = {
  state: 'State or navy',
  society: 'Scientific society',
  private: 'Private',
  commercial: 'Commercial',
};
export const regionLabel: Record<Region, string> = {
  arctic: 'Arctic',
  antarctic: 'Antarctic',
  australia: 'Australia',
  americas: 'The Americas',
  africa: 'Africa',
  europe: 'Europe',
  asia: 'Asia',
  ocean: 'Open ocean',
};
