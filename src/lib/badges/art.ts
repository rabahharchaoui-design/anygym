// Which picture a badge wears (PLAN M18d, docs/finish-celebration.md ALL 12 M18 BADGES HAVE
// ART). Each id is the art's slug (public/badges, public/art-manifest.json sets.m18): the 512 file
// for the 96 pt and 64 pt slots (never upscaled), the -locked file for a badge not earned yet (never
// a CSS grayscale of the earned one). Pure: paths under the app's base, no fetching.
import { BADGE_IDS, isRunBadge, type BadgeId } from './catalog';

/** The 512 picture of a badge, earned or locked ("badges/badge-new-pr.png", "badges/badge-new-pr-locked.png"). */
export const badgeArt = (id: BadgeId, locked = false): string => `badges/badge-${id}${locked ? '-locked' : ''}.png`;

/**
 * The earned pictures a next workout could need on its finish screen: every badge not owned yet (a
 * single workout can pass more than one tier). Saved ahead while a workout is open, so a badge earned
 * in a gym with no signal still shows its art. Owned badges are left out: their art was shown when
 * they were earned and is kept by the service worker as it is viewed.
 */
export function artToWarm(owned: readonly BadgeId[]): string[] {
  // PLAN 5.3: a run badge is never earned by a workout, so its art is not saved ahead for one.
  return BADGE_IDS.filter((id) => !owned.includes(id) && !isRunBadge(id)).map((id) => badgeArt(id));
}
