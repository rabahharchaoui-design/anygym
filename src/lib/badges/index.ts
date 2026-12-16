// The front door of the badges (PLAN M18a, 5.3): the list, the unlock rules and what is new. Pure.
export { BADGE_IDS, GYM_BADGES, isBadgeId, isRunBadge, M18_SINGLES, RUN_BADGES, type RunBadgeId, LIFTED_TIERS, SINGLE_BADGES, STREAK_WEEKS, TIER_BADGES, TIERS, WORKOUT_TIERS, type BadgeFamilyId, type BadgeId, type Tier } from './catalog';
export { earnedBy, newCity, type BadgeFacts, type RunCity } from './rules';
export { newBadges, type EarnedBadge } from './award';
export { badgeLabel, badgeName, tierText, type TierText } from './words';
export { FINISH_BADGES_MAX, finishBadges, type FinishBadges } from './finishPick';
export { artToWarm, badgeArt } from './art';
// PLAN 5.3: gymRules.ts and runRules.ts are imported directly by their lazy readers (db/gymBadges.ts,
// db/runEarned.ts), never through here, so they stay out of the app's first download.
