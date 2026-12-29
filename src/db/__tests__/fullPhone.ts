// The three full phone checks every save that makes its own room passes: full once (pictures go, saved
// on the second try), still full (the same error, the database as it was), another error (tried once).
import type { Table } from 'dexie';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PICTURE_CACHES } from '../../lib/photoWarm';
import type { AnyGymDB } from '../schema';
import { failWrites } from './failWrites';

let freed: string[] = [];
export const freedPictures = () => freed;

/** Counts the picture caches cleared from here on. The test's own afterEach unstubs. */
export function watchPictures() {
  freed = [];
  vi.stubGlobal('caches', { delete: async (name: string) => (freed.push(name), true) });
}

export const everything = async (db: AnyGymDB): Promise<Record<string, unknown[]>> => Object.fromEntries(await Promise.all(db.tables.map(async (t) => [t.name, await t.toArray()] as const)));

export type FullPhoneCase = {
  what: string;
  /** Sets the phone up and gives the save under test. */
  ready: () => Promise<() => Promise<unknown>>;
  /** The write that finds no room: the last one of the save where it has several. */
  full: (db: AnyGymDB) => Table;
  on: 'creating' | 'updating' | 'deleting';
  saved: () => Promise<void>;
};

export function fullPhoneCases(db: () => AnyGymDB, cases: readonly FullPhoneCase[]) {
  describe.each(cases)('$what on a full phone', ({ ready, full, on, saved }) => {
    let save: () => Promise<unknown>;
    let before: Record<string, unknown[]>;
    beforeEach(async () => {
      save = await ready();
      before = await everything(db());
      watchPictures();
    });

    it('full once: pictures go, it is saved once', async () => {
      const tries = failWrites(full(db()), on, 1);
      await save();
      expect(tries()).toBeGreaterThan(1);
      expect(freedPictures()).toEqual([...PICTURE_CACHES]);
      await saved();
    });

    it('still full: the same error, everything as it was', async () => {
      const tries = failWrites(full(db()), on);
      await expect(save()).rejects.toMatchObject({ name: 'QuotaExceededError' });
      expect(tries()).toBe(2);
      expect(freedPictures()).toEqual([...PICTURE_CACHES]);
      expect(await everything(db())).toEqual(before);
    });

    it('another error: tried once, nothing freed', async () => {
      const tries = failWrites(full(db()), on, 1, () => new Error('disk'));
      await expect(save()).rejects.toThrow('disk');
      expect(tries()).toBe(1);
      expect(freedPictures()).toEqual([]);
      expect(await everything(db())).toEqual(before);
    });
  });
}
