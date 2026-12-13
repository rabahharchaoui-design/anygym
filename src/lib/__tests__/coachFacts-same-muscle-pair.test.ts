// Open bug Dec 13 (Grok honesty audit 1212-2210, MAJOR; no bad data, SPEC 22 rule 5): a pair of two moves
// for the same muscle (Classic 5 Day Split, Chest and triceps: Barbell Incline Bench Press with Incline
// Plate Press) said "These two use different muscles, so doing them back to back costs neither one."
// The different-muscles fact now shows only when the catalog's sure main muscles really differ; a
// same-muscle pair says so (as the plan tip does), and moves whose muscles are not known get a plain line.
import { describe, expect, it } from 'vitest';
import { COACH_FACTS, FACT_FILE } from '../../data/coachFacts';
import { PLANS } from '../../data/plans';
import { QUICK_DEPS } from '../../data/quick';
import { musclesTogether, notesFor, validateFacts, type NoteItem } from '../coachFacts';
import { sameMusclePair } from '../order';
import { PATTERNS } from '../swap';

const primaryOf = QUICK_DEPS.primaryOf!;
const DIFFERENT = /different muscles|one rests while the other works/i;
const SAME = /same muscle/i;

type Checked = { plan: string; day: string; names: string[]; fact: string; text: string; primaries: (readonly string[])[]; patternShared: boolean };

/** Every move done back to back in every built-in plan day, with the note it gets. */
function groupedNotes(): Checked[] {
  const out: Checked[] = [];
  for (const plan of PLANS) {
    for (const day of plan.days) {
      const items: NoteItem[] = [];
      const groupOf: number[] = [];
      day.blocks.forEach((b, bi) => {
        for (const it of b.items) {
          items.push({ profile: QUICK_DEPS.profileOf(it.exerciseId, it.name), primaries: primaryOf(it.exerciseId), ...(b.kind === 'pair' && b.items.length > 1 ? { group: bi } : {}) });
          groupOf.push(bi);
        }
      });
      const notes = notesFor(COACH_FACTS, items);
      items.forEach((it, i) => {
        if (it.group === undefined) return;
        const mates = items.filter((x) => x.group === it.group);
        out.push({ plan: plan.name, day: day.name ?? String(day.n), names: mates.map((m) => m.profile.name), fact: notes[i]!.fact, text: `${notes[i]!.why} ${notes[i]!.more}`, primaries: mates.map((m) => m.primaries ?? []), patternShared: sameMusclePair(mates.map((m) => m.profile)) !== null });
      });
    }
  }
  return out;
}

describe('a pair says its moves use different muscles only when they do', () => {
  const all = groupedNotes();

  it('checks real pairs (the built-in plans have them)', () => {
    expect(all.filter((c) => c.fact.startsWith('pair-')).length).toBeGreaterThan(4);
  });

  it('no move done back to back gets a sentence its catalog muscles contradict', () => {
    const wrong: string[] = [];
    for (const c of all) {
      // Checked against the data itself, not the rule: "different" needs every move's catalog muscles,
      // none shared (and no shared pattern muscle, which the plan tip reads); "same" needs a shared
      // catalog muscle, or a shared pattern muscle where the catalog does not know a move.
      const known = c.primaries.every((p) => p.length);
      const catalogShared = c.primaries.some((p, i) => c.primaries.some((q, j) => j > i && p.some((m) => q.includes(m))));
      const differ = known && !catalogShared && !c.patternShared;
      const same = catalogShared || (!known && c.patternShared);
      if (DIFFERENT.test(c.text) && !differ) wrong.push(`${c.plan} / ${c.day}: ${c.names.join(' + ')} (${c.fact}) says different muscles, catalog: ${c.primaries.map((p) => p.join(',') || 'unknown').join(' | ')}`);
      if (SAME.test(c.text) && !same) wrong.push(`${c.plan} / ${c.day}: ${c.names.join(' + ')} (${c.fact}) says same muscle, catalog: ${c.primaries.map((p) => p.join(',') || 'unknown').join(' | ')}`);
    }
    expect(wrong).toEqual([]);
  });

  it('Classic 5 Day Split, Chest and triceps: the incline pair says same muscle, as the plan tip does', () => {
    const incline = all.filter((c) => c.names.some((n) => /Barbell Incline Bench Press/i.test(n)) && c.names.some((n) => /Incline Plate Press/i.test(n)));
    expect(incline.length).toBe(2);
    for (const c of incline) {
      expect(c.fact).toBe('pair-same');
      expect(c.text).not.toMatch(DIFFERENT);
    }
  });

  it('the rule: catalog known and disjoint is different, a shared muscle is same, unknown is not sure', () => {
    const curl = QUICK_DEPS.profileOf('Dumbbell_Bicep_Curl');
    const fly = QUICK_DEPS.profileOf('Dumbbell_Flyes');
    const bench = QUICK_DEPS.profileOf('barbell-incline-bench-press');
    const p = (profile: typeof curl, primaries?: string[]): NoteItem => ({ profile, ...(primaries ? { primaries } : {}) });
    expect(musclesTogether([p(curl, ['biceps']), p(fly, ['chest'])])).toBe('different');
    expect(musclesTogether([p(curl, ['chest', 'biceps']), p(fly, ['chest'])])).toBe('same');
    // The catalog does not know one: a shared pattern muscle still says same (the plan tip's rule), else not sure.
    expect(musclesTogether([p(bench, ['chest']), p(fly)])).toBe('same');
    expect(musclesTogether([p(curl, ['biceps']), p(fly, [])])).toBeNull();
    // Catalog disjoint but the patterns share a muscle: not sure, never "different".
    expect(musclesTogether([p(bench, ['front-deltoids']), p(fly, ['chest'])])).toBeNull();
  });

  it('a pair whose muscles are not known gets the plain line (no claim about muscles)', () => {
    const bench = QUICK_DEPS.profileOf('barbell-incline-bench-press');
    const row = QUICK_DEPS.profileOf('Bent_Over_Barbell_Row');
    const notes = notesFor(COACH_FACTS, [{ profile: row }, { profile: bench, group: 0 }, { profile: row, group: 0 }]);
    expect(notes[1]!.fact).toBe('pair-plain');
    expect(`${notes[1]!.why} ${notes[1]!.more}`).not.toMatch(DIFFERENT);
    expect(`${notes[1]!.why} ${notes[1]!.more}`).not.toMatch(SAME);
  });

  it('the facts file stays valid and muscles conditions are checked', () => {
    expect(validateFacts(FACT_FILE, PATTERNS)).toEqual([]);
    const bad = validateFacts({ version: 1, facts: [...COACH_FACTS, { id: 'x-y', role: 'angle', muscles: 'same', line: 'Fine', more: 'One. Two.' }] }, PATTERNS);
    expect(bad.some((e) => e.includes('muscles is same or different'))).toBe(true);
  });
});
