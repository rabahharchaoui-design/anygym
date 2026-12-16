// The badges (docs/finish-celebration.md, Badges; public/art-manifest.json sets.m18 and sets.run_and_gym).
// Each id is the art's slug, so a stored badge finds its file with no mapping. Tiered badges are one
// family with three ids (-t1, -t2, -t3), each earned on its own and stored on its own. Pure data.
// PLAN 5.3 adds the 6 run and gym badges SPEC 17 names that have art: three earned by a workout
// (gymRules.ts) and three by a run (runRules.ts). Globetrotter and the 26 week streak have no art: not here.

export const M18_SINGLES = ['first-workout', 'streak-3', 'streak-7', 'streak-30', 'week-complete', 'new-pr', 'early-bird', 'night-owl', 'new-city', 'comeback'] as const;
/** PLAN 5.3: earned by a finished workout (gymRules.ts). */
export const GYM_BADGES = ['hotel-hero', 'iron-week', 'plate-master'] as const;
/** PLAN 5.3: earned by a finished run (runRules.ts), shortest first. */
export const RUN_BADGES = ['5k', '10k', 'half-marathon'] as const;
export const SINGLE_BADGES = [...M18_SINGLES, ...GYM_BADGES, ...RUN_BADGES] as const;
export const TIER_BADGES = ['workouts-t1', 'workouts-t2', 'workouts-t3', 'lifted-t1', 'lifted-t2', 'lifted-t3'] as const;
export const BADGE_IDS = [...SINGLE_BADGES, ...TIER_BADGES] as const;

export type BadgeId = (typeof BADGE_IDS)[number];
export type RunBadgeId = (typeof RUN_BADGES)[number];
export type BadgeFamilyId = 'workouts' | 'lifted';

export const isRunBadge = (id: BadgeId): id is RunBadgeId => (RUN_BADGES as readonly string[]).includes(id);

export const isBadgeId = (v: unknown): v is BadgeId => typeof v === 'string' && (BADGE_IDS as readonly string[]).includes(v);

/**
 * Streak badges count WEEKS in a row hitting the weekly goal (SPEC 17 wins over the doc's day
 * count: "never daily streaks that punish rest days"). The numbers are the art's slugs.
 */
export const STREAK_WEEKS: Readonly<Record<'streak-3' | 'streak-7' | 'streak-30', number>> = { 'streak-3': 3, 'streak-7': 7, 'streak-30': 30 };

export type Tier = { id: BadgeId; family: BadgeFamilyId; tier: 1 | 2 | 3; target: number };

/** Finished workouts logged in this app (imported ones are not counted: their split per lift would inflate it). */
export const WORKOUT_TIERS: readonly Tier[] = [
  { id: 'workouts-t1', family: 'workouts', tier: 1, target: 10 },
  { id: 'workouts-t2', family: 'workouts', tier: 2, target: 50 },
  { id: 'workouts-t3', family: 'workouts', tier: 3, target: 100 },
];

/** Total lifted in lb over those workouts' working sets: 1k, 10k, 100k lb. */
export const LIFTED_TIERS: readonly Tier[] = [
  { id: 'lifted-t1', family: 'lifted', tier: 1, target: 1_000 },
  { id: 'lifted-t2', family: 'lifted', tier: 2, target: 10_000 },
  { id: 'lifted-t3', family: 'lifted', tier: 3, target: 100_000 },
];

export const TIERS: readonly Tier[] = [...WORKOUT_TIERS, ...LIFTED_TIERS];
