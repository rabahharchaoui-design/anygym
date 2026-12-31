// PLAN 3.5b: Quick workout ideas, round 2: "Your plan, short", the timers and the reason lines.
import { describe, expect, it, vi } from 'vitest';
import { QUICK_DEPS } from '../../data/quick';
import { PLANS } from '../../data/plans';
import { profileFor } from '../../data/order';
import type { ExperienceId } from '../intake/options';
import { isHeavy, type Muscle } from '../order';
import { estimateDayMinutes } from '../plans';
import { dayWorkout, quickEntry, restAfter, upNext, type WorkoutEntry } from '../planWorkout';
import { applyTrim, trimmedPlan } from '../timeBudget';
import { buildIdeas, daysSince, planConcept, QUICK_MINUTES, restedLine, shortLine } from '../quick';
import { FULL, NOW, DAY, placeGym } from './fixtures/quick-3.5b';
// PLAN 3.6u: a heavy test (slowest about 664 ms on a laptop; the GitHub runner is about six to eight times slower and
// one timed out at the 5 s default). An explicit limit sized for the runner, never a retry.
vi.setConfig({ testTimeout: 30_000 });

describe('3.5b round 2', () => {
  const split = PLANS.find((p) => p.id === 'five-day-split')!;

  it('#1 "Your plan, short" is fitted like the style cards: never over the chip, within 2 min under or a reason, card 1 at every chip', () => {
    for (const plan of PLANS)
      for (const gym of [FULL, placeGym('hotel')])
        for (const experience of ['new', '1_2y'] as ExperienceId[])
          for (const [dayIndex] of plan.days.entries()) {
            if (!planConcept({ plan, dayIndex, weekIndex: 0, minutes: 60, gym, experience }, QUICK_DEPS)) continue;
            for (const m of QUICK_MINUTES) {
              const label = `${plan.id} day ${dayIndex + 1} ${experience} ${m}`;
              const c = planConcept({ plan, dayIndex, weekIndex: 0, minutes: m, gym, experience }, QUICK_DEPS);
              // The day can be done here: the card is always there, the honest smaller one if need be.
              expect(c, label).not.toBeNull();
              expect(c!.minutes, label).toBeLessThanOrEqual(m);
              if (c!.minutes < m - 2) expect(shortLine(c!), label).not.toBeNull();
              // The workout starts as the card says: the same trimmed day, the same estimate.
              const day = applyTrim(plan.days[dayIndex]!, c!.plan!.trim, 0);
              expect(estimateDayMinutes(day, 0), label).toBe(c!.minutes);
              const cards = buildIdeas({ base: { goals: ['muscle'], experience, gym }, minutes: m, recent: [], plan: c }, QUICK_DEPS).cards;
              expect(cards[0]!.id, label).toBe('plan');
              // A heavy lift is never in a pair made to fit.
              for (const b of day.blocks) if (b.roundRest) for (const it of b.items) expect(isHeavy(profileFor(it.exerciseId)), `${label} ${it.exerciseId}`).toBe(false);
            }
          }
  });

  it('#1 the five day split day 2 at 30 min on a full gym is a real 30 min workout (was "3 exercises · ~31 min")', () => {
    const c = planConcept({ plan: split, dayIndex: 1, weekIndex: 0, minutes: 30, gym: FULL, experience: '1_2y' }, QUICK_DEPS)!;
    expect(c.title).toBe('Your plan, short');
    expect(c.items.length).toBeGreaterThanOrEqual(5);
    expect(c.minutes).toBeLessThanOrEqual(30);
    expect(c.minutes).toBeGreaterThanOrEqual(28);
    // The day list of that workout: its fitted pairs rest after each round.
    const entries = dayWorkout(trimmedPlan(split, 1, c.plan!.trim, 0), 1, 0);
    // PLAN D0: the band rotations and the chest fly have no sure demo now (G), so the day may fit
    // without pairing; when it pairs, the pairs rest after each round.
    expect(entries.some((e) => e.roundRest)).toBe((c.plan!.trim?.pairs?.length ?? 0) > 0);
    expect(entries.some((e) => e.finisher)).toBe(false);
  });

  it('#4 the timers follow the estimate: a 30 min Pairs, back to back (3.5d: was Superset pump) walked set by set rests only after each round', () => {
    const pump = buildIdeas({ base: { goals: ['muscle'], experience: '1_2y', gym: FULL }, minutes: 30, recent: [] }, QUICK_DEPS).cards.find((c) => c.id === 'pump')!;
    const members = new Map<number, string[]>();
    for (const it of pump.items) if (it.group !== undefined) members.set(it.group, [...(members.get(it.group) ?? []), it.id]);
    const entries: WorkoutEntry[] = pump.items.map((it, i) => {
      const ids = it.group !== undefined ? members.get(it.group)! : [];
      const pair = ids.length > 1 ? { group: it.group!, index: ids.indexOf(it.id), size: ids.length } : undefined;
      return quickEntry(it.id, it.name, 'stack', i, undefined, { sets: it.sets, restSec: it.restSec, ...(it.reps !== undefined ? { reps: it.reps } : {}), ...(pair ? { pair } : {}) });
    });
    const walk = (rule: (e: WorkoutEntry[], d: Record<string, number>, id: string) => number) => {
      const done: Record<string, number> = {};
      let cur = upNext(entries, done);
      let seconds = 0;
      while (cur) {
        done[cur] = (done[cur] ?? 0) + 1;
        seconds += 40 + rule(entries, done, cur);
        cur = upNext(entries, done, cur);
      }
      return { seconds };
    };
    const now = walk((e, d, id) => restAfter(e, d, id) ?? 0);
    const before = walk((e, d, id) => (upNext(e, d, id) === null ? 0 : e.find((x) => x.exerciseId === id)!.restSec));
    // The estimate: every set 40 s, rest once per round, 60 s per change of exercise; the walk has no last rest.
    const lastRest = pump.items[pump.items.length - 1]!.restSec;
    const changesSec = (pump.items.length - 1) * 60;
    expect(Math.abs(Math.round((now.seconds + changesSec + lastRest) / 60) - pump.minutes)).toBeLessThanOrEqual(1);
    // Resting after every member (the old behaviour) would run well past the card.
    expect(Math.round((before.seconds + changesSec) / 60)).toBeGreaterThan(pump.minutes + 2);
  });

  // 3.5g: curated plan pairs are back to back like Quick's: no rest after the first lift, the rest after the round.
  it('#4 curated plan pairs rest once the round is done (3.5g)', () => {
    const entries = split.days.flatMap((_, i) => dayWorkout(split, i, 0)).filter((e) => e.kind === 'pair');
    const pair = entries[0]!;
    expect(pair.roundRest).toBe(true);
    const done = { [pair.exerciseId]: 1 };
    expect(restAfter(entries, done, pair.exerciseId)).toBe(0);
  });

  it('#5 a card more than 2 min under the chip says why in one plain line', () => {
    const hotel = placeGym('hotel');
    for (const experience of ['new', '1_2y'] as ExperienceId[])
      for (const m of QUICK_MINUTES)
        for (const c of buildIdeas({ base: { goals: ['muscle'], experience, gym: hotel }, minutes: m, recent: [] }, QUICK_DEPS).cards) {
          if (c.minutes >= m - 2) continue;
          expect(shortLine(c), `${experience} ${m} ${c.id}`).toMatch(/^(No more moves of this kind here|No more rested moves here|Fewer sets while you're new|As long as this style goes|All of today's plan this gym can do)$/);
        }
    expect(shortLine({ id: 'easy', short: 'caps', newer: true })).toBe("Fewer sets while you're new");
    expect(shortLine({ id: 'pump', short: 'moves' })).toBe('No more moves of this kind here');
    expect(shortLine({ id: 'pump' })).toBeNull();
  });

  it('#6 the fresh why line names the longest rested muscles the card trains, with the shorter of their rests', () => {
    const lastTrained: Partial<Record<Muscle, number>> = { back: NOW - 4 * DAY, biceps: NOW - 4 * DAY, chest: NOW - 9 * DAY, quads: NOW - 6 * DAY, triceps: NOW - 1 * DAY };
    const ideas = buildIdeas({ base: { goals: ['muscle'], experience: '1_2y', gym: FULL }, minutes: 45, recent: ['triceps'], lastTrained, now: NOW }, QUICK_DEPS);
    const fresh = ideas.cards.find((c) => c.id === 'fresh')!;
    expect(fresh).toBeDefined();
    const trained = new Map<string, number>();
    for (const it of fresh.items)
      for (const m of profileFor(it.id).targets) {
        const at = lastTrained[m];
        if (at === undefined) continue;
        const w = { 'front delts': 'shoulders', 'side delts': 'shoulders', 'rear delts': 'rear shoulders', 'lower back': 'lower back' }[m as string] ?? m;
        trained.set(w, Math.min(trained.get(w) ?? Infinity, daysSince(at, NOW)));
      }
    const named = [...trained.entries()].sort((a, b) => b[1] - a[1]).slice(0, 2);
    const words = named.map(([w]) => w);
    const want = `${words.join(' and ').replace(/^./, (c) => c.toUpperCase())} rested ${Math.min(...named.map(([, d]) => d))} days`;
    expect(fresh.line).toBe(want);
    // Every muscle named is one the card works.
    for (const w of words) expect(fresh.items.some((it) => profileFor(it.id).targets.some((m) => m === w || (w === 'shoulders' && /delts/.test(m))))).toBe(true);
    expect(restedLine(fresh.items, QUICK_DEPS, {}, NOW)).toBeNull();
  });
});
