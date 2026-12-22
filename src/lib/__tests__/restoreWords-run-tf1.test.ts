// TF1 decision 12: what a restore and the restore sheet say about an unfinished run.
import { describe, expect, it } from 'vitest';
import { RUN_BACK, restoredWords } from '../restoreWords';
import { summaryLine } from '../backup';

describe('restore words with an unfinished run', () => {
  it('says the run is back, never "Nothing new", and keeps the already here wording exactly', () => {
    expect(RUN_BACK).toBe('Your unfinished run is back: open Run to resume it.');
    expect(restoredWords('merge', 0, 0, true)).toBe('Your unfinished run is back: open Run to resume it.');
    expect(restoredWords('merge', 0, 3, true)).toBe('Your unfinished run is back: open Run to resume it.');
    expect(restoredWords('merge', 1, 3, true)).toBe('Restored 1 workout. 2 already here, left as they are. Your unfinished run is back: open Run to resume it.');
    expect(restoredWords('merge', 1, 2, true)).toBe('Restored 1 workout. 1 already here, left as it is. Your unfinished run is back: open Run to resume it.');
    expect(restoredWords('replace', 0, 0, true)).toBe('Restored 0 workouts. Your unfinished run is back: open Run to resume it.');
    expect(restoredWords('replace', 2, 2, true)).toBe('Restored 2 workouts. Your unfinished run is back: open Run to resume it.');
  });

  it('without a run nothing changes', () => {
    expect(restoredWords('merge', 0, 2)).toBe('Nothing new. Every workout is already here.');
    expect(restoredWords('merge', 1, 3)).toBe('Restored 1 workout. 2 already here, left as they are');
    expect(restoredWords('replace', 2, 2, false)).toBe('Restored 2 workouts');
  });

  it('the sheet names the unfinished run the file holds', () => {
    const at = new Date(2026, 11, 23).getTime();
    expect(summaryLine({ workouts: 0, sets: 0, gyms: 1, exportedAt: at, unfinishedRun: true })).toBe('This backup has 0 workouts, 0 sets, 1 gym, 1 unfinished run, from Dec 23, 2026.');
    expect(summaryLine({ workouts: 2, sets: 3, gyms: 1, exportedAt: at })).toBe('This backup has 2 workouts, 3 sets, 1 gym, from Dec 23, 2026.');
  });
});
