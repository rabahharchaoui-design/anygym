// PLAN 5.2: what the XP lib says for a seeded history, so a spec asserts against the lib itself
// (never against arithmetic of its own). Seeds are workouts with no records (the same weight each time).
import { levelWords, xpEvents, xpGain, xpLines, xpMomentOf, youLine, type XpWorkout } from '../../src/lib/xp';

export type SeedWorkout = { id: string; startedAt: number; endedAt: number; workSets: number };

const facts = (ws: readonly SeedWorkout[]): XpWorkout[] => ws.map((w) => ({ ...w, imported: false, liftedLb: 0, prs: 0 }));

/** The finish screen's words for `id`: the gain, the lines, the level, the next level line, and the level reached. */
export function expectedFinish(ws: readonly SeedWorkout[], id: string) {
  const m = xpMomentOf(xpEvents({ workouts: facts(ws), runs: [], levelUps: [] }), `workout:${id}`)!;
  const words = levelWords(m.after);
  const before = levelWords(m.before);
  return { gain: xpGain(m.gain), lines: xpLines(m.events).map((l) => `${l.what}${l.xp}`), level: `${words.level} ${words.name}`, toNext: words.toNext, levelUp: words.level !== before.level };
}

/** The You line for the whole history. */
export function expectedYou(ws: readonly SeedWorkout[]): string {
  const ev = xpEvents({ workouts: facts(ws), runs: [], levelUps: [] });
  return youLine(ev.reduce((n, e) => n + e.xp, 0));
}
