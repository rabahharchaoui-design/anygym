// PLAN R6 (7): the run's data always wins over cached pictures. A save that finds the phone's storage
// full frees the picture cache once and tries once more; any other error, or a second failure, goes
// on to the caller's error path unchanged.
import { describe, expect, it, vi } from 'vitest';
import { isStorageFull, saveFreeingRoom } from '../storageFull';

const quota = () => Object.assign(new Error('The quota has been exceeded.'), { name: 'QuotaExceededError' });

describe('saveFreeingRoom (PLAN R6 7)', () => {
  it('knows a storage full error, also wrapped by Dexie', () => {
    expect(isStorageFull(quota())).toBe(true);
    expect(isStorageFull({ name: 'AbortError', inner: quota() })).toBe(true);
    // A bulk write whose requests failed (Dexie's BulkError).
    expect(isStorageFull({ name: 'BulkError', failures: [new Error('disk'), quota()] })).toBe(true);
    expect(isStorageFull({ name: 'BulkError', failures: [new Error('disk')] })).toBe(false);
    expect(isStorageFull(new Error('disk'))).toBe(false);
    expect(isStorageFull(undefined)).toBe(false);
  });

  it('storage full: frees the pictures once, then the retry lands', async () => {
    const save = vi.fn().mockRejectedValueOnce(quota()).mockResolvedValueOnce('saved');
    const free = vi.fn(async () => true);
    await expect(saveFreeingRoom(save, free)).resolves.toBe('saved');
    expect(free).toHaveBeenCalledOnce();
    expect(save).toHaveBeenCalledTimes(2);
  });

  it('still full after freeing: the error goes on (one retry only)', async () => {
    const save = vi.fn().mockRejectedValue(quota());
    const free = vi.fn(async () => true);
    await expect(saveFreeingRoom(save, free)).rejects.toMatchObject({ name: 'QuotaExceededError' });
    expect(save).toHaveBeenCalledTimes(2);
    expect(free).toHaveBeenCalledOnce();
  });

  it('another error: nothing freed, no retry', async () => {
    const save = vi.fn().mockRejectedValue(new Error('disk'));
    const free = vi.fn(async () => true);
    await expect(saveFreeingRoom(save, free)).rejects.toThrow('disk');
    expect(free).not.toHaveBeenCalled();
    expect(save).toHaveBeenCalledOnce();
  });

  it('freeing that fails still retries the save', async () => {
    const save = vi.fn().mockRejectedValueOnce(quota()).mockResolvedValueOnce(undefined);
    await expect(saveFreeingRoom(save, () => Promise.reject(new Error('no caches')))).resolves.toBeUndefined();
    expect(save).toHaveBeenCalledTimes(2);
  });
});
