// XP in words (PLAN 5.2): the breakdown lines, the level line and the You line. Every number comes
// from the events and levels here; screens print these strings and do no arithmetic.
import type { XpEvent, XpKind } from './events';
import type { Moment } from '../../ui/celebrate/types';
import { levelName, levelProgress } from './levels';
import { plural } from '../words';

/** 1240 reads "1,240". */
export const xpNumber = (n: number): string => Math.max(0, Math.floor(n)).toLocaleString('en-US');

const WHAT: Record<XpKind, (count: number) => string> = {
  workout: () => 'Workout',
  sets: (n) => plural(n, 'set', 'sets'),
  pr: (n) => plural(n, 'new record', 'new records'),
  city: () => 'New city',
  run: () => 'Run',
  distance: (n) => `${n} km`,
  run_record: (n) => plural(n, 'run record', 'run records'),
  level_up: () => 'Level up accepted',
};

export type XpLine = { key: string; what: string; xp: string };

/** One line per event: "15 sets" and "+75". */
export const xpLines = (events: readonly XpEvent[]): XpLine[] => events.map((e) => ({ key: e.key, what: WHAT[e.kind](e.count), xp: `+${xpNumber(e.xp)}` }));

/** "+175 XP". */
export const xpGain = (gain: number): string => `+${xpNumber(gain)} XP`;

export type LevelWords = { level: string; name: string; toNext: string; fraction: number; label: string };

/** "Level 3", "Regular", "375 XP to level 4" and the bar's fraction, for a total. */
export function levelWords(total: number): LevelWords {
  const p = levelProgress(total);
  const toNext = `${xpNumber(p.toNext)} XP to level ${p.level + 1}`;
  return { level: `Level ${p.level}`, name: p.name, toNext, fraction: p.fraction, label: `Level ${p.level}, ${p.name}. ${toNext}.` };
}

/** The You tab's line: "Level 4 · 1,240 XP". */
export const youLine = (total: number): string => `Level ${levelProgress(total).level} · ${xpNumber(total)} XP`;

/** The level up as the celebration engine's BIG moment (PLAN 3.6b: level up is BIG); its id marks where it settles. */
export function levelUpMoment(source: string, level: number): Moment {
  const name = levelName(level);
  return { id: `level:${source}`, kind: 'level_up', big: true, weight: level, title: 'Level up', hero: `Level ${level}`, caption: name, detail: `Level ${level}, ${name}` };
}
