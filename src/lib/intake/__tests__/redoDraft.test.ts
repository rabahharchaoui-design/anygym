import { describe, expect, it } from 'vitest';
import { draftFor, draftText } from '../redoDraft';
import type { FunnelState } from '../funnel';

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
