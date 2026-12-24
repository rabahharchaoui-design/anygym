// TF1 carry-over 2: Save on a set deleted for good meanwhile closes the sheet and says exactly
// "That set was deleted. Your edit was not saved." (the write itself is covered in src/db/__tests__).
import { beforeEach, expect, it, vi } from 'vitest';
import { SetDeletedError } from '../../../db/workouts';
import type { WorkoutSet } from '../../../db/types';

vi.mock('react', () => ({ useState: (initial: unknown) => [initial, () => {}] }));
const saveMutation = vi.fn();
vi.mock('../../../db/mutations', () => ({ saveMutation: (...a: unknown[]) => saveMutation(...a) }));
vi.mock('../../../lib/logQueue', () => ({ logQueue: { closed: () => false, mutate: (_s: string, run: () => Promise<void>) => run() } }));

const { useSetEdits } = await import('../useSetEdits');
const notices: string[] = [];
const set = { id: 'a', sessionId: 's', exerciseId: 'goblet', reps: 10, load: { kind: 'single', unit: 'lb', total: 53 } } as unknown as WorkoutSet;
const edits = () =>
  useSetEdits({ w: { entryOf: () => undefined } as never, sessionId: 's', finishing: { current: false }, deletes: {} as never, setHidden: () => {}, setToast: () => {}, notice: (t) => notices.push(t) });

beforeEach(() => {
  notices.length = 0;
  saveMutation.mockReset();
});

it('an edit of a deleted set closes the sheet with the exact words', async () => {
  saveMutation.mockRejectedValue(new SetDeletedError());
  expect(await edits().onSave(set, { reps: 12, load: set.load! })).toBe('closed');
  expect(notices).toEqual(['That set was deleted. Your edit was not saved.']);
});

it('any other failure still keeps the sheet open (failed), with no notice', async () => {
  saveMutation.mockRejectedValue(new Error('disk'));
  expect(await edits().onSave(set, { reps: 12, load: set.load! })).toBe('failed');
  expect(notices).toEqual([]);
});
