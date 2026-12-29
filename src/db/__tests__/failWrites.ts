// A phone with no room, for the full phone tests: the next `times` writes of this kind on this table
// throw (storage full by default; every one when `times` is left out). Returns how many were tried.
import type { Table } from 'dexie';

export const quota = () => Object.assign(new Error('The quota has been exceeded.'), { name: 'QuotaExceededError' });

export function failWrites<T, K>(table: Table<T, K>, on: 'creating' | 'updating' | 'deleting', times = Infinity, error: () => Error = quota): () => number {
  let tried = 0;
  (table.hook as unknown as (e: string, f: () => void) => void)(on, () => {
    if (++tried <= times) throw error();
  });
  return () => tried;
}
