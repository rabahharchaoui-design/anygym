import { describe, expect, it } from 'vitest';
import {
  levelOf,
  levelProgress,
  levelReached,
  levelThreshold,
  levelWords,
  sumXp,
  xpEvents,
  xpLines,
  xpMomentOf,
  youLine,
  XP_CITY,
  XP_LEVEL_UP,
  XP_PER_KM,
  XP_PER_SET,
  XP_PR,
  XP_RUN,
  XP_RUN_RECORD,
  XP_SETS_CAP,
  XP_WORKOUT,
  type XpHistory,
  type XpRun,
  type XpWorkout,
} from '..';

const DAY = 86_400_000;
const T0 = new Date(2026, 10, 2, 9).getTime(); // a Monday
const w = (id: string, day: number, sets = 15, extra: Partial<XpWorkout> = {}): XpWorkout => ({ id, startedAt: T0 + day * DAY, endedAt: T0 + day * DAY + 3_600_000, imported: false, workSets: sets, liftedLb: 1000, prs: 0, ...extra });
const run = (id: string, day: number, extra: Partial<XpRun> = {}): XpRun => ({ id, startedAt: T0 + day * DAY, endedAt: T0 + day * DAY + 1_800_000, measured: true, km: 5, records: 0, ...extra });
const hist = (workouts: XpWorkout[] = [], runs: XpRun[] = [], levelUps: XpHistory['levelUps'] = []): XpHistory => ({ workouts, runs, levelUps });
const total = (h: XpHistory) => sumXp(xpEvents(h));
const NORMAL = XP_WORKOUT + 15 * XP_PER_SET; // 175

describe('XP events (PLAN 5.2)', () => {
  it('an empty history has no XP and is level 1', () => {
    expect(xpEvents(hist())).toEqual([]);
    expect(levelProgress(0)).toMatchObject({ level: 1, name: 'Newcomer', into: 0, toNext: levelThreshold(2) });
  });

  it('one workout earns the workout and its sets', () => {
    const ev = xpEvents(hist([w('a', 0)]));
    expect(ev.map((e) => [e.kind, e.count, e.xp])).toEqual([
      ['workout', 1, XP_WORKOUT],
      ['sets', 15, 15 * XP_PER_SET],
    ]);
    expect(xpMomentOf(ev, 'workout:a')).toMatchObject({ gain: NORMAL, before: 0, after: NORMAL });
  });

  it('a normal week of 3 workouts earns 525 XP', () => {
    expect(total(hist([w('a', 0), w('b', 2), w('c', 4)]))).toBe(3 * NORMAL);
  });

  it('a Quick workout counts like any workout (nothing marks it apart)', () => {
    expect(total(hist([w('q', 0, 8)]))).toBe(XP_WORKOUT + 8 * XP_PER_SET);
  });

  it('sets are capped per workout', () => {
    expect(total(hist([w('a', 0, 200)]))).toBe(XP_WORKOUT + XP_SETS_CAP * XP_PER_SET);
  });

  it('empty, unfinished and imported workouts earn nothing (SPEC 17.1)', () => {
    const h = hist([w('empty', 0, 0), w('going', 1, 10, { endedAt: undefined }), w('imp', 2, 10, { imported: true, endedAt: undefined }), w('imp2', 3, 10, { imported: true })]);
    expect(xpEvents(h)).toEqual([]);
    expect(xpMomentOf(xpEvents(h), 'workout:empty')).toBeNull();
  });

  it('an imported history next to real workouts adds nothing', () => {
    const real = [w('a', 0), w('b', 2)];
    const imported = Array.from({ length: 50 }, (_, i) => w(`i${i}`, -100 + i, 20, { imported: true, endedAt: undefined, prs: 3 }));
    expect(total(hist([...imported, ...real]))).toBe(total(hist(real)));
  });

  it('a deleted workout (or Undo of Finish, which unfinishes it) takes its XP back', () => {
    const all = [w('a', 0), w('b', 2, 15, { prs: 1 })];
    expect(total(hist(all))).toBe(2 * NORMAL + XP_PR);
    expect(total(hist([all[0]!]))).toBe(NORMAL);
    expect(total(hist([all[0]!, { ...all[1]!, endedAt: undefined }]))).toBe(NORMAL);
  });

  it('records earn XP per new record row', () => {
    expect(xpMomentOf(xpEvents(hist([w('a', 0, 10, { prs: 2 })])), 'workout:a')!.gain).toBe(XP_WORKOUT + 10 * XP_PER_SET + 2 * XP_PR);
  });

  it('a run earns the run, its whole km (capped) and its records', () => {
    expect(total(hist([], [run('r', 0, { km: 5, records: 2 })]))).toBe(XP_RUN + 5 * XP_PER_KM + 2 * XP_RUN_RECORD);
    expect(total(hist([], [run('r', 0, { km: 80 })]))).toBe(XP_RUN + 25 * XP_PER_KM);
  });

  it('an unmeasured or unfinished run earns nothing', () => {
    expect(total(hist([], [run('r', 0, { measured: false, km: 0 }), run('s', 1, { endedAt: undefined })]))).toBe(0);
  });

  it('a new city earns once, at the first counted workout or run there', () => {
    const h = hist([w('a', 0, 10, { city: 'Lisbon' }), w('b', 1, 10, { city: ' Lisbon ' }), w('c', 2, 10, { city: 'Porto' })], [run('r', 3, { city: 'Porto' }), run('s', 4, { city: 'Faro' })]);
    const cities = xpEvents(h).filter((e) => e.kind === 'city');
    expect(cities.map((e) => e.source)).toEqual(['workout:a', 'workout:c', 'run:s']);
    expect(cities.every((e) => e.xp === XP_CITY)).toBe(true);
  });

  it('an earlier unmeasured run in a town takes the newness (the badge rule) and earns nothing itself', () => {
    const h = hist([w('a', 1, 10, { city: 'Oslo' })], [run('r', 0, { city: 'Oslo', measured: false, km: 0 })]);
    expect(xpEvents(h).filter((e) => e.kind === 'city')).toEqual([]);
  });

  it('a used Level up card earns once', () => {
    expect(total(hist([], [], [{ cardId: 'levelup:2026-11-02', at: T0 }, { cardId: 'levelup:2026-11-02', at: T0 + 5 }]))).toBe(XP_LEVEL_UP);
  });

  it('badges earn nothing (not in SPEC 17 list): the history has no badge input at all', () => {
    expect(Object.keys(hist())).toEqual(['workouts', 'runs', 'levelUps']);
  });

  it('the same workout or run given twice is counted once', () => {
    expect(total(hist([w('a', 0), w('a', 0)], [run('r', 1), run('r', 1)]))).toBe(NORMAL + XP_RUN + 5 * XP_PER_KM);
  });

  it('the same history in any order gives the same events', () => {
    const ws = [w('a', 0, 12, { city: 'X', prs: 1 }), w('b', 2, 9), w('c', 2, 20, { city: 'Y' }), w('d', 6, 3)];
    const rs = [run('r', 1, { city: 'X', records: 1 }), run('s', 6, { city: 'Z' })];
    const lu = [{ cardId: 'c1', at: T0 + 7 * DAY }];
    const base = xpEvents(hist(ws, rs, lu));
    for (let i = 0; i < 20; i++) {
      const shuffle = <T,>(xs: T[]) => xs.map((x) => ({ x, k: Math.sin(i * 97 + xs.indexOf(x) * 13) })).sort((p, q) => p.k - q.k).map((p) => p.x);
      expect(xpEvents(hist(shuffle(ws), shuffle(rs), lu))).toEqual(base);
    }
  });

  it('property: adding a workout never lowers the total', () => {
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let trial = 0; trial < 200; trial++) {
      const ws = Array.from({ length: Math.floor(rnd() * 8) }, (_, i) => w(`w${trial}-${i}`, Math.floor(rnd() * 30), Math.floor(rnd() * 25), { prs: Math.floor(rnd() * 3), ...(rnd() < 0.5 ? { city: ['A', 'B', 'C'][Math.floor(rnd() * 3)] } : {}) }));
      const extra = w(`x${trial}`, Math.floor(rnd() * 30), Math.floor(rnd() * 25), { ...(rnd() < 0.5 ? { city: ['A', 'B', 'C'][Math.floor(rnd() * 3)] } : {}) });
      expect(total(hist([...ws, extra]))).toBeGreaterThanOrEqual(total(hist(ws)));
    }
  });

  it('a workout moment: before counts only earlier things, after includes it', () => {
    const ev = xpEvents(hist([w('a', 0), w('b', 2), w('c', 4)], [run('r', 3)]));
    const b = xpMomentOf(ev, 'workout:b')!;
    expect(b).toMatchObject({ before: NORMAL, gain: NORMAL, after: 2 * NORMAL });
    expect(xpMomentOf(ev, 'workout:c')!.before).toBe(2 * NORMAL + XP_RUN + 5 * XP_PER_KM);
  });

  it('breakdown lines add up to the gain', () => {
    const m = xpMomentOf(xpEvents(hist([w('a', 0, 12, { prs: 1, city: 'Rome' })])), 'workout:a')!;
    expect(xpLines(m.events).map((l) => `${l.what} ${l.xp}`)).toEqual(['Workout +100', '12 sets +60', '1 new record +50', 'New city +100']);
    expect(m.events.reduce((n, e) => n + e.xp, 0)).toBe(m.gain);
  });
});

describe('levels (PLAN 5.2)', () => {
  const T = [0, 0, 150, 550, 1200, 2100, 3250, 4650, 6300, 8200, 10350];
  it('thresholds of the first 10 levels', () => {
    for (let n = 1; n <= 10; n++) expect(levelThreshold(n)).toBe(T[n]);
  });
  it('each side of every boundary', () => {
    for (let n = 2; n <= 11; n++) {
      const t = levelThreshold(n);
      expect(levelOf(t - 1)).toBe(n - 1);
      expect(levelOf(t)).toBe(n);
      expect(levelOf(t + 1)).toBe(n);
    }
    expect(levelOf(-5)).toBe(1);
    expect(levelOf(Number.NaN)).toBe(1);
    expect(levelOf(10_000_000)).toBe(levelOf(10_000_000));
    expect(levelThreshold(levelOf(10_000_000))).toBeLessThanOrEqual(10_000_000);
    expect(levelThreshold(levelOf(10_000_000) + 1)).toBeGreaterThan(10_000_000);
  });
  it('names, then the last name for every level after 10', () => {
    expect(levelProgress(T[3]!).name).toBe('Regular');
    expect(levelProgress(T[10]!).name).toBe('Legend');
    expect(levelProgress(levelThreshold(15)).name).toBe('Legend');
  });
  it('progress and words', () => {
    expect(levelProgress(700)).toMatchObject({ level: 3, into: 150, span: 650, toNext: 500 });
    expect(levelWords(700)).toMatchObject({ level: 'Level 3', name: 'Regular', toNext: '500 XP to level 4' });
    expect(youLine(1240)).toBe('Level 4 · 1,240 XP');
  });
  it('levelReached', () => {
    expect(levelReached(100, 175)).toBe(2);
    expect(levelReached(175, 350)).toBeNull();
    expect(levelReached(0, 1300)).toBe(4);
  });
  it('a normal week (3 workouts of 15 sets) reaches the first 10 levels on this schedule', () => {
    const weeks: number[] = [];
    for (let n = 2; n <= 10; n++) {
      const workouts = Math.ceil(levelThreshold(n) / NORMAL);
      weeks.push(Math.ceil(workouts / 3));
    }
    expect(weeks).toEqual([1, 2, 3, 4, 7, 9, 12, 16, 20]);
  });
});
