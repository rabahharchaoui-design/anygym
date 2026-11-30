// What the app writes for each M18 badge (PLAN M18b): its name, and for a tier the text drawn NEXT
// TO the art, never on it ("10" workouts, "1k" lb: docs/finish-celebration.md, ALL 12 M18 BADGES).
// The art has no letters; these words are the badge's name when its picture cannot show. Pure.
import { STREAK_WEEKS, TIERS, type BadgeId } from './catalog';

export type TierText = { value: string; unit: string };

const NAMES: Readonly<Record<BadgeId, string>> = {
  'first-workout': 'First workout',
  // Weeks, never days (SPEC 17, M18a): "3 week streak".
  'streak-3': `${STREAK_WEEKS['streak-3']} week streak`,
  'streak-7': `${STREAK_WEEKS['streak-7']} week streak`,
  'streak-30': `${STREAK_WEEKS['streak-30']} week streak`,
  'week-complete': 'Week complete',
  'new-pr': 'New PR',
  'early-bird': 'Early bird',
  'night-owl': 'Night owl',
  'new-city': 'New city',
  comeback: 'Comeback',
  'workouts-t1': 'Workouts',
  'workouts-t2': 'Workouts',
  'workouts-t3': 'Workouts',
  'lifted-t1': 'Lifted',
  'lifted-t2': 'Lifted',
  'lifted-t3': 'Lifted',
};

/** The badge's name in plain words. */
export const badgeName = (id: BadgeId): string => NAMES[id];

/** "1k" from 1000, "100k" from 100000; smaller numbers as they are. */
const short = (n: number): string => (n >= 1000 && n % 1000 === 0 ? `${n / 1000}k` : String(n));

/** A tier's text beside the badge: "10" workouts, "10k" lb. Null for a single badge. */
export function tierText(id: BadgeId): TierText | null {
  const t = TIERS.find((x) => x.id === id);
  if (!t) return null;
  return t.family === 'workouts' ? { value: short(t.target), unit: 'workouts' } : { value: short(t.target), unit: 'lb' };
}

/** The whole badge in words, as a screen reader and the share image say it: "Lifted 10k lb", "Comeback". */
export function badgeLabel(id: BadgeId): string {
  const t = tierText(id);
  return t ? `${badgeName(id)} ${t.value} ${t.unit}` : badgeName(id);
}

/** The 512 picture of an earned badge, under the app's base ("badges/badge-new-pr.png"). */
export const badgeArt = (id: BadgeId): string => `badges/badge-${id}.png`;
