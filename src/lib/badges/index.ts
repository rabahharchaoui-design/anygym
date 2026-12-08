// The front door of the M18 badges (PLAN M18a): the list, the unlock rules and what is new. Pure.
export { BADGE_IDS, isBadgeId, LIFTED_TIERS, SINGLE_BADGES, STREAK_WEEKS, TIER_BADGES, TIERS, WORKOUT_TIERS, type BadgeFamilyId, type BadgeId, type Tier } from './catalog';
export { earnedBy, newCity, type BadgeFacts, type RunCity } from './rules';
export { newBadges, type EarnedBadge } from './award';
export { badgeLabel, badgeName, tierText, type TierText } from './words';
export { FINISH_BADGES_MAX, finishBadges, type FinishBadges } from './finishPick';
export { artToWarm, badgeArt } from './art';
