import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AnyGymDB } from '../schema';
import { readIntakeDraft, writeIntakeDraft } from '../intake';

// A redo's kept draft that could not be read is a failed read, not "no draft": the redo would start over
// and write over it. A first intake keeps its old rule (no draft known: start at the first question).
let db: AnyGymDB;
let n = 0;
beforeEach(async () => {
  db = new AnyGymDB(`anygym-redo-draft-read-${n++}`);
  await db.open();
});
afterEach(async () => {
  vi.restoreAllMocks();
  await db.delete();
});

describe('a kept draft that cannot be read', () => {
  it('fails for a redo, and the draft is there once the read works', async () => {
    await writeIntakeDraft('{"step":"days","answers":{}}', db, true);
    const get = vi.spyOn(db.kv, 'get').mockRejectedValue(new Error('read failed'));
    await expect(readIntakeDraft(db, true)).rejects.toThrow('read failed');
    get.mockRestore();
    expect(await readIntakeDraft(db, true)).toBe('{"step":"days","answers":{}}');
  });

  it('is null for a redo that never kept one, and for a first intake even when the read fails', async () => {
    expect(await readIntakeDraft(db, true)).toBeNull();
    vi.spyOn(db.kv, 'get').mockRejectedValue(new Error('read failed'));
    expect(await readIntakeDraft(db)).toBeNull();
  });
});
