import { describe, expect, it } from 'vitest';
import { draftFor, draftText } from '../redoDraft';
import type { FunnelState, IntakeAnswers } from '../funnel';

// TF1-intake (open-bugs-1201 "Settings Schedule resumes an older unfinished redo that sits at its reveal"):
// a redo draft is resumed only by the visit that wrote it.
const reveal: FunnelState = { step: 'reveal', answers: { goal: 'muscle', days: 3 } };
const weekdays: FunnelState = { step: 'weekdays', answers: { goal: 'strength', days: 3 } };

describe('redo drafts (TF1-intake)', () => {
  it('Schedule never resumes a whole redo left on its reveal', () => {
    expect(draftFor(draftText(reveal, undefined), 'weekdays')).toBeNull();
  });
  it('Schedule resumes its own draft on its step and on its reveal', () => {
    expect(draftFor(draftText(weekdays, 'weekdays'), 'weekdays')?.step).toBe('weekdays');
    expect(draftFor(draftText(reveal, 'weekdays'), 'weekdays')?.step).toBe('reveal');
  });
  it('Focus and the whole redo never resume a Schedule draft', () => {
    expect(draftFor(draftText(reveal, 'weekdays'), 'focus')).toBeNull();
    expect(draftFor(draftText(reveal, 'weekdays'), undefined)).toBeNull();
  });
  it('the whole redo resumes its own draft wherever it was left', () => {
    expect(draftFor(draftText(weekdays, undefined), undefined)?.step).toBe('weekdays');
  });
  it('nothing or nonsense resumes nothing', () => {
    expect(draftFor(null, 'weekdays')).toBeNull();
    expect(draftFor('{', undefined)).toBeNull();
  });
});

// TF1 decision 13 (review Dec 21, second finding): a kept draft never brings back another gym's answers.
describe('redo drafts and the active gym (decision 13)', () => {
  const home = { answers: { place: 'home', equipmentFor: 'home', equipment: ['resistance_bands'], units: { weight: 'kg', distance: 'mi', measure: 'in' } } as const, gymId: 'home-gym' };
  const fullDraft: FunnelState = {
    step: 'experience',
    answers: { goal: 'muscle', days: 4, place: 'full', equipmentFor: 'full', equipment: ['barbell_rack'], dumbbellRange: { min: 5, max: 50, step: 5 }, units: { weight: 'lb', distance: 'km', measure: 'cm' } },
  };
  const start = { answers: { ...home.answers, equipment: [...home.answers.equipment], units: { ...home.answers.units } }, gymId: home.gymId };

  it('a whole redo left at another gym takes the active gym answers and keeps the rest', () => {
    const d = draftFor(draftText(fullDraft, undefined, { ...start, gymId: 'old-gym' }), undefined, start)!;
    expect(d.step).toBe('experience');
    expect(d.answers).toMatchObject({ goal: 'muscle', days: 4, place: 'home', equipmentFor: 'home', equipment: ['resistance_bands'] });
    expect(d.answers.dumbbellRange).toBeUndefined();
    // The weight unit is the gym's; the other units stay as the person left them.
    expect(d.answers.units).toEqual({ weight: 'kg', distance: 'km', measure: 'cm' });
  });

  it('an older draft that does not say its gym is treated the same way', () => {
    const d = draftFor(JSON.stringify(fullDraft), undefined, start)!;
    expect(d.answers.place).toBe('home');
  });

  it('a whole redo left at the gym active now, the gym unchanged since, keeps what the person changed in it', () => {
    const d = draftFor(draftText(fullDraft, undefined, start), undefined, start)!;
    expect(d.answers.place).toBe('full');
    expect(d.answers.equipment).toEqual(['barbell_rack']);
    // The order the gym lists its kit in never counts as a change.
    const reordered = { ...start, answers: { ...start.answers, equipment: [...start.answers.equipment].reverse() } };
    expect(draftFor(draftText(fullDraft, undefined, start), undefined, reordered)!.answers.place).toBe('full');
  });

  // Round 2 (tester, Dec 24): the same gym edited after the draft was kept.
  it('the same gym with a different kit, rack, place or unit since: the gym answers of now win, the rest is kept', () => {
    const kept = draftText(fullDraft, undefined, start);
    const changes: Array<Partial<IntakeAnswers>> = [
      { equipment: ['resistance_bands', 'pull_up_bar'] },
      { equipment: ['resistance_bands', 'dumbbells'], dumbbellRange: { min: 2, max: 20, step: 2 } },
      { place: undefined, equipmentFor: undefined },
      { units: { weight: 'lb', distance: 'mi', measure: 'in' } },
    ];
    for (const change of changes) {
      const now = { ...start, answers: { ...start.answers, ...change } };
      const d = draftFor(kept, undefined, now)!;
      expect(d.answers.equipment, JSON.stringify(change)).toEqual(now.answers.equipment);
      expect(d.answers.place).toBe(now.answers.place);
      expect(d.answers).toMatchObject({ goal: 'muscle', days: 4 });
    }
  });

  it('a Focus areas draft always takes the active gym (that visit never asks about the gym)', () => {
    const focus: FunnelState = { ...fullDraft, step: 'focus' };
    const d = draftFor(draftText(focus, 'focus', start), 'focus', start)!;
    expect(d.answers.place).toBe('home');
  });

  it('a gym with no place said leaves the place unanswered, never the draft one', () => {
    const none = { answers: { equipment: [], units: { weight: 'lb', distance: 'mi', measure: 'in' } } as IntakeAnswers, gymId: 'room' };
    const d = draftFor(draftText(fullDraft, undefined, { ...start, gymId: 'old-gym' }), undefined, none)!;
    expect(d.answers.place).toBeUndefined();
    expect(d.answers.equipmentFor).toBeUndefined();
    expect(d.answers.equipment).toEqual([]);
  });

  it('the draft text says the gym it started at', () => {
    expect(JSON.parse(draftText(fullDraft, 'focus', { ...start, gymId: 'g1' }))).toMatchObject({ only: 'focus', gymId: 'g1', step: 'experience', gymKit: expect.any(String) });
    expect(JSON.parse(draftText(fullDraft, undefined))).toEqual(fullDraft);
  });
});
