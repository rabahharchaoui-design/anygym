// Levels (PLAN 5.2, SPEC 17: "Levels with names and a progress bar"). SPEC gives no thresholds, so
// a simple curve: reaching level n takes 125(n-1)^2 + 25(n-1) XP in all. At 3 workouts a week
// (about 175 XP each) level 2 comes with the first workout, level 3 in week 2, level 5 in week 4 and
// level 10 near week 20: early levels come fast, later ones take a few weeks each, never a wall.
// Pure: a total in, a level out.

/** Names for the first ten levels; every level after the tenth keeps the last name. */
export const LEVEL_NAMES: readonly string[] = ['Newcomer', 'Starter', 'Regular', 'Committed', 'Strong', 'Seasoned', 'Iron', 'Steel', 'Titan', 'Legend'];

/** Total XP that reaches level `n` (1 for none). */
export function levelThreshold(n: number): number {
  const k = Math.max(0, Math.floor(n) - 1);
  return 125 * k * k + 25 * k;
}

/** The level a total reaches (1 at 0 XP; a negative or broken total is level 1). */
export function levelOf(total: number): number {
  if (!(total > 0)) return 1;
  let n = Math.max(1, Math.floor(Math.sqrt(total / 125)));
  while (levelThreshold(n + 1) <= total) n += 1;
  while (n > 1 && levelThreshold(n) > total) n -= 1;
  return n;
}

export const levelName = (n: number): string => LEVEL_NAMES[Math.min(LEVEL_NAMES.length, Math.max(1, Math.floor(n))) - 1]!;

export type LevelProgress = {
  level: number;
  name: string;
  total: number;
  /** XP earned inside this level. */
  into: number;
  /** XP from this level to the next. */
  span: number;
  /** XP still needed for the next level. */
  toNext: number;
  /** 0 to 1, the progress bar. */
  fraction: number;
};

export function levelProgress(total: number): LevelProgress {
  const t = total > 0 ? Math.floor(total) : 0;
  const level = levelOf(t);
  const from = levelThreshold(level);
  const span = levelThreshold(level + 1) - from;
  const into = t - from;
  return { level, name: levelName(level), total: t, into, span, toNext: span - into, fraction: into / span };
}

/** The level reached between two totals (the highest one), or null when none was. */
export function levelReached(before: number, after: number): number | null {
  const to = levelOf(after);
  return to > levelOf(before) ? to : null;
}
