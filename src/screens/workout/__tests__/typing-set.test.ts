import { describe, expect, it } from 'vitest';
import type { WorkoutSet } from '../../../db/types';
import type { PendingRow } from '../../../lib/setTable';
import { typingSet } from '../typingSet';

const set = (id: string, over: Partial<WorkoutSet> = {}) => ({ id, kind: 'work', reps: 8, ...over }) as WorkoutSet;
const row = (index: number) => ({ index, type: 'normal' }) as PendingRow;
const none = () => undefined;

describe('typingSet: what the Set type sheet is open on, as it is now', () => {
  it('finds a logged set by its id when the list was read again (new objects, same sets)', () => {
    const opened = set('b');
    const now = [set('a'), set('b', { kind: 'drop' })];
    expect(typingSet({ setId: opened.id }, now, none)).toMatchObject({ n: 2, type: 'drop', set: now[1] });
  });
  it('follows a set that moved up, and is nothing when it is gone: never number 0', () => {
    expect(typingSet({ setId: 'b' }, [set('b')], none)?.n).toBe(1);
    expect(typingSet({ setId: 'b' }, [set('a')], none)).toBeNull();
    expect(typingSet({ setId: 'b' }, [], none)).toBeNull();
  });
  it('reads a row still to do where it is now, and is nothing once it was logged or removed', () => {
    expect(typingSet({ rowId: 'd' }, [set('a')], (id) => (id === 'd' ? row(2) : undefined))).toMatchObject({ n: 3, type: 'normal', rowId: 'd' });
    expect(typingSet({ rowId: 'd' }, [set('a')], none)).toBeNull();
  });
  it('is nothing with no target', () => expect(typingSet(null, [set('a')], none)).toBeNull());
});
