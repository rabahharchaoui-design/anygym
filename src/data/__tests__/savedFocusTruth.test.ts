// A saved plan's focus words are checked against what its moves train today (lib/plan/focusSaved.ts).
// The fixture is a plan the app really built with no equipment and a Hamstrings focus, when Split
// Squats was still counted as a hamstring move.
import { describe, expect, it } from 'vitest';
import old from '../../lib/__tests__/fixtures/old-hamstring-plan.json';
import { samples } from '../../lib/__tests__/focusMeasure36g';
import { focusHeadline } from '../../lib/plan/focusPriority';
import { normalizePlan, type Plan } from '../../lib/plans';
import { generate } from '../generator';
import { definitionPlan, resolvePlanExercise } from '../plans';

const said = (p: Plan) => ({ headline: p.focusReport ? focusHeadline(p.focusReport) : null, days: p.days.map((d) => d.focusWhy?.[0] ?? null) });
/** The same saved plan read without the check: what it said when it was built. */
const asSaved = (raw: unknown) => normalizePlan(raw, resolvePlanExercise);
const NOTHING = { headline: null, days: old.days.map(() => null) };
type Report = (typeof old)['focusReport'];
const edited = (change: (r: Report) => unknown) => ({ ...old, focusReport: change(structuredClone(old.focusReport)) });

describe('a saved plan says only what is still true of its focus', () => {
  it('hamstring extras on Split Squats: said when it was built, not said now; the stored plan is untouched', () => {
    const before = structuredClone(old);
    expect(said(asSaved(old)).headline).toBe('extra hamstrings work');
    expect(said(asSaved(old)).days.join()).toContain('for hamstrings');
    expect(said(definitionPlan(old)!)).toEqual(NOTHING);
    expect(old).toEqual(before);
    // The workouts themselves are the same.
    const blocks = (p: Plan) => p.days.map((d) => d.blocks);
    expect(blocks(definitionPlan(old)!)).toEqual(blocks(asSaved(old)));
  });
  it('another pick of the same plan keeps its line', () => {
    const quads = { ...old.focusReport.priorities[0]!, id: 'quads', extra: 2, total: 3 };
    const plan = definitionPlan(edited((r) => ({ ...r, priorities: [...r.priorities, quads], dayExtra: r.dayExtra.map((d, i) => (i ? d : [...d, { id: 'quads', extra: 2 }])) })))!;
    expect(said(plan)).toEqual({ headline: 'extra quads work', days: ['Extra today: 2 sets for quads', ...old.days.slice(1).map(() => null)] });
  });
  it('"first today" goes when the first lift no longer trains the pick', () => {
    const plan = definitionPlan(edited((r) => ({ ...r, priorities: [], dayExtra: old.days.map(() => []), dayLead: ['quads', 'hamstrings', ...old.days.slice(2).map(() => null)] })))!;
    expect(said(plan).days.slice(0, 2)).toEqual(['Quads first today', null]);
  });
  it('a report from before the day data loses its finished sentences too', () => {
    const { dayExtra: _e, dayLead: _l, ...report } = old.focusReport;
    const raw = { ...old, focusReport: report };
    expect(said(asSaved(raw)).days.join()).toContain('for hamstrings');
    expect(said(definitionPlan(raw)!)).toEqual(NOTHING);
  });
  it('every plan built today reads exactly as built, in the words and in the report', () => {
    let n = 0;
    for (const s of samples()) {
      const r = generate(s.input);
      if (!r.ok) continue;
      n++;
      const saved = JSON.parse(JSON.stringify(r.plan)) as typeof r.plan;
      expect(definitionPlan(saved), s.input.focusPicks!.join()).toEqual(asSaved(saved));
      expect(definitionPlan(saved)!.days.map((d) => d.focusWhy ?? []), s.input.focusPicks!.join()).toEqual(r.plan.days.map((d) => d.focusWhy ?? []));
    }
    expect(n).toBeGreaterThan(350);
  }, 40_000);
});
