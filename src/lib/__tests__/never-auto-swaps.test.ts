// The app never puts a move on the never list in by itself: a day at Start, Today's lines, Preview, the reveal's
// count, a gym switch in the middle of a workout and a plan made around their answers all ask lib/standIn.ts.
import { describe, expect, it, vi } from 'vitest';
import { catalogLevelOf } from '../../data/catalogLevel';
import { exerciseNameOf } from '../../data/importMatch';
import { profileFor } from '../../data/order';
import { countsEachSide, SWAP_DATA } from '../../data/patterns';
import { definitionPlan, PLANS } from '../../data/plans';
import { QUICK_DEPS } from '../../data/quick';
import { workoutAtGym } from '../../db/gymSwitch';
import { equipmentPreset } from '../../db/gyms';
import { adaptedPlanDay } from '../../db/planAdapt';
import type { EquipmentId, Gym, Session } from '../../db/types';
import { nextUpSwaps } from '../../hooks/useNextUpSwaps';
import { MIN_MOVES } from '../generatorRules';
import { easePlan } from '../intake/easePlan';
import { planFit, swappedLine } from '../intake/planFit';
import { neverRule } from '../neverList';
import { dayIdOf, type Plan } from '../plans';
import { previewConcept } from '../quick';
import { swapCandidates, swapLine, workoutIdOf } from '../swap';
vi.setConfig({ testTimeout: 60_000 });

const RANGE = { min: 5, max: 50, step: 5 };
const gym = (id: string, equipment: EquipmentId[], dumbbellRange: Gym['dumbbellRange'] = equipment.includes('dumbbells') ? RANGE : null) => ({ id, equipment, dumbbellRange }) as Gym;
const FULL = gym('full', equipmentPreset('full', 'lb').equipment, equipmentPreset('full', 'lb').dumbbellRange);
const DUMBBELLS = gym('dumbbells', ['dumbbells']);
const GYMS = [gym('hotel', equipmentPreset('hotel', 'lb').equipment, equipmentPreset('hotel', 'lb').dumbbellRange), DUMBBELLS, gym('rack', ['barbell_rack', 'flat_bench']), gym('none', [])];

const FIVE = PLANS.find((p) => p.id === 'five-day-split')!;
const LEGS = FIVE.days.findIndex((d) => d.blocks.some((b) => b.items.some((i) => i.exerciseId === 'barbell-back-squat')));
type Day = ReturnType<typeof adaptedPlanDay>;
const rowOf = (day: Day, slot: string) => day.swaps.find((s) => s.slot === slot);
const session = (plan: Plan, d: number, started: Day): Session => ({ id: 'x', gymId: 'full', planId: plan.id, dayId: dayIdOf(plan.days[d]!), weekIndex: 0, startedAt: 0, imported: false, exerciseIds: started.exerciseIds, swaps: started.swaps });
const autos = (day: { swaps: Day['swaps'] }) => day.swaps.filter((s) => s.auto).map((s) => s.current);

describe('a day at a gym with dumbbells only', () => {
  const at = (never: string[], always: Record<string, string> = {}) => adaptedPlanDay(FIVE, LEGS, 0, DUMBBELLS, always, undefined, never);

  it('no never list: as it was', () => {
    expect(rowOf(at([]), 'barbell-back-squat')).toEqual({ slot: 'barbell-back-squat', current: 'Dumbbell_Squat', auto: true, reason: 'no barbell here' });
    expect(at([])).toEqual(adaptedPlanDay(FIVE, LEGS, 0, DUMBBELLS, {}, undefined));
  });

  it('the next one that fits comes in, and what is left with nothing says the real reason', () => {
    const day = at(['Dumbbell_Squat']);
    expect(rowOf(day, 'barbell-back-squat')).toEqual({ slot: 'barbell-back-squat', current: 'Bodyweight_Squat', auto: true, reason: 'no barbell here' });
    const press = rowOf(day, 'angled-machine-leg-press')!;
    expect(press).toMatchObject({ current: 'angled-machine-leg-press', noFit: true });
    expect(swapLine(press)).toBe("Nothing fits: no leg press, and what fits is already in today's list or on your never list. Skip it.");
    // Nothing here could ever do this one: today's words, nothing about the list.
    expect(swapLine(rowOf(day, 'machine-lying-leg-curl'))).toBe('Nothing fits: no leg curl here. Skip it.');
    expect(day.exerciseIds).not.toContain('Dumbbell_Squat');
  });

  it('one squat is in the day already: that is said too, and never that only one fits (a hotel)', () => {
    const hotel = GYMS[0]!;
    let said = 0;
    for (const plan of PLANS)
      plan.days.forEach((_, d) => {
        const never = ['Dumbbell_Squat'];
        const day = adaptedPlanDay(plan, d, 0, hotel, {}, undefined, never);
        for (const s of day.swaps.filter((x) => x.noFit)) {
          const fits = swapCandidates(SWAP_DATA, s.slot, hotel).map(workoutIdOf);
          const words = swapLine(s)!;
          if (words.includes('you asked never')) expect(fits.filter((x) => !never.includes(x)), `${plan.id} day ${d + 1} ${s.slot}`).toEqual([]);
          if (!words.includes("today's list")) continue;
          said++;
          expect(fits.some((x) => !never.includes(x) && day.exerciseIds.includes(x)), `${plan.id} day ${d + 1} ${s.slot}`).toBe(true);
        }
      });
    expect(said).toBeGreaterThan(0);
  });

  it('every one that fits on the list: nothing goes in', () => {
    expect(swapLine(rowOf(at(['Dumbbell_Squat', 'Bodyweight_Squat']), 'barbell-back-squat'))).toBe('Nothing fits: no barbell, and you asked never to see the ones that fit here. Skip it.');
  });

  it('a choice saved under another name counts: Dumbbell Bicep Curl', () => {
    const d = FIVE.days.findIndex((x) => x.blocks.some((b) => b.items.some((i) => i.exerciseId === 'barbell-bicep-curl')));
    const day = (never: string[]) => rowOf(adaptedPlanDay(FIVE, d, 0, DUMBBELLS, {}, undefined, never), 'barbell-bicep-curl')!;
    expect(day([]).current).toBe('Dumbbell_Bicep_Curl');
    expect(day(['bicep-curl']).current).toBe('Hammer_Curls');
  });

  it('"Always use this" is their own later word, so it stays', () => {
    expect(rowOf(at(['Dumbbell_Squat'], { 'barbell-back-squat': 'Dumbbell_Squat' }), 'barbell-back-squat')).toEqual({ slot: 'barbell-back-squat', current: 'Dumbbell_Squat', always: true });
  });
});

it('every plan day and gym, all that would go in on the never list: none does, and every place says the same', () => {
  let instead = 0, nothing = 0;
  for (const plan of PLANS)
    for (const g of GYMS) {
      const slots = new Set<string>(), none = new Set<string>();
      const never = [...new Set(plan.days.flatMap((_, d) => autos(adaptedPlanDay(plan, d, 0, g, {}, undefined))))];
      const rule = neverRule(SWAP_DATA, never);
      plan.days.forEach((_, d) => {
        const where = `${plan.id} day ${d + 1} at ${g.id}`;
        const day = adaptedPlanDay(plan, d, 0, g, {}, undefined, never);
        expect(autos(day).filter(rule), where).toEqual([]);
        instead += autos(day).length;
        for (const s of day.swaps) {
          (s.noFit ? none : slots).add(s.slot);
          if (s.noFit && s.reason!.includes('never')) nothing++;
        }
        // Today's lines and the switch in the middle of a workout.
        expect(nextUpSwaps({ plan, dayIndex: d, weekIndex: 0, gym: g, always: {}, never })?.flatMap((c) => (c.kind === 'swap' ? [c.to] : [])), where).toEqual(autos(day));
        const started = session(plan, d, adaptedPlanDay(plan, d, 0, FULL, {}, undefined, never));
        const moved = workoutAtGym(started, [], g, undefined, never);
        expect(autos(moved.state).filter(rule), where).toEqual([]);
        expect(workoutAtGym({ ...started, ...moved.state }, [], FULL, undefined, never).state.exerciseIds, `${where} and back`).toEqual(started.exerciseIds);
        for (const it of previewConcept({ plan, dayIndex: d, weekIndex: 0, gym: g, trim: null, never }, QUICK_DEPS)?.items ?? []) expect(day.exerciseIds, where).toContain(it.id);
      });
      const a = { equipment: [...g.equipment], ...(g.dumbbellRange ? { dumbbellRange: g.dumbbellRange } : {}) };
      const fit = planFit(SWAP_DATA, plan, { ...a, never });
      expect([fit.swapped, [...fit.noFit].sort()], `${plan.id} at ${g.id}`).toEqual([slots.size, [...none].sort()]);
      // A plan the gym can do is still offered: the list only changes what is said of it.
      expect(fit.fits).toBe(planFit(SWAP_DATA, plan, a).fits);
    }
  expect(instead).toBeGreaterThan(0);
  expect(nothing).toBeGreaterThan(0);
});

it('a swap already in the workout stays as it was stored while the gym can do it', () => {
  const stored = session(FIVE, LEGS, adaptedPlanDay(FIVE, LEGS, 0, DUMBBELLS, {}, undefined));
  const again = workoutAtGym(stored, [], DUMBBELLS, undefined, ['Dumbbell_Squat']);
  expect(again.changes).toEqual([]);
  expect(again.state).toEqual({ exerciseIds: stored.exerciseIds, swaps: stored.swaps });
});

it('the reveal never says nothing at the gym stands in when it is their list', () => {
  expect(swappedLine(0, 1)).toBe('1 move skipped: nothing at your gym stands in.');
  expect(swappedLine(0, 2, true)).toBe('2 moves skipped: nothing at your gym that you want to see stands in.');
});

it('a plan made around their answers counts the moves the day really has: one more stays when its swap is on the list', () => {
  const plan = PLANS.find((p) => p.id === 'six-week-volume')!;
  const never = ['wide-lunge', 'Dumbbell_Lunges', 'Bodyweight_Squat', 'Bodyweight_Walking_Lunge'];
  const made = easePlan(plan, { data: SWAP_DATA, gym: DUMBBELLS, easyOn: [], never, skilled: false, level: catalogLevelOf, profile: profileFor, name: (id) => exerciseNameOf(id) ?? id, eachSide: countsEachSide })!;
  expect(made.eased.moves).toContainEqual({ name: 'Wide Lunge', why: 'never', days: [{ day: 1, stays: true }] });
  const day = adaptedPlanDay(definitionPlan(made.raw)!, 0, 0, DUMBBELLS, {}, undefined, never);
  expect(day.exerciseIds.length - day.swaps.filter((s) => s.noFit).length).toBe(MIN_MOVES);
});

describe('dumbbells not set in kg yet, and a never list', () => {
  const SLOT = 'dumbbell-bench-press';
  const RACK = { ...gym('kg', ['dumbbells', 'barbell_rack', 'flat_bench'], null), unit: 'kg' } as Gym;
  const OFF = { ...RACK, equipment: ['barbell_rack', 'flat_bench'] } as Gym;
  const plan = PLANS.find((p) => p.days.some((d) => d.blocks.some((b) => b.items.some((i) => i.exerciseId === SLOT))))!;
  const d = plan.days.findIndex((x) => x.blocks.some((b) => b.items.some((i) => i.exerciseId === SLOT)));
  const at = (never: string[]) => adaptedPlanDay(plan, d, 0, RACK, {}, undefined, never);
  const all = swapCandidates(SWAP_DATA, SLOT, RACK).map(workoutIdOf);

  it('the first that fits is on the list: the next one comes in, and the reason is that they are not set', () => {
    const first = rowOf(at([]), SLOT)!.current;
    const day = at([first]);
    const row = rowOf(day, SLOT)!;
    expect(row).toMatchObject({ auto: true, reason: 'dumbbells not set in kg yet' });
    expect(all).toContain(row.current);
    expect([first, SLOT]).not.toContain(row.current);
    expect(day.exerciseIds).not.toContain(first);
    // The switch in the middle of a workout, and Preview's note, say the same.
    const moved = workoutAtGym(session(plan, d, adaptedPlanDay(plan, d, 0, FULL, {}, undefined, [first])), [], RACK, undefined, [first]);
    expect(moved.changes).toContainEqual({ kind: 'swap', from: SLOT, to: row.current, reason: 'dumbbells not set in kg yet' });
    const item = previewConcept({ plan, dayIndex: d, weekIndex: 0, gym: RACK, trim: null, never: [first] }, QUICK_DEPS)!.items.find((x) => x.slot === SLOT)!;
    expect(item).toMatchObject({ id: row.current, standsIn: { reason: 'your dumbbells are not set in kg yet' } });
  });

  it('all that fit are on the list: both reasons are said, and the first follows the gym as it is now', () => {
    const row = rowOf(at(all), SLOT)!;
    expect(row).toMatchObject({ current: SLOT, noFit: true });
    expect(swapLine(row, RACK)).toBe('Nothing fits: dumbbells not set in kg yet, and you asked never to see the ones that fit here. Skip it.');
    expect(swapLine(row, OFF)).toBe('Nothing fits: no dumbbells, and you asked never to see the ones that fit here. Skip it.');
    expect(swapLine(row, { ...RACK, dumbbellRange: RANGE })).toBe('Dumbbells are set now. Open it to do it.');
  });
});
