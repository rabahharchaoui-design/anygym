// Open bug "records and route scans on every run autosave" (fix-bugs-1211b): the app shell's live
// read of the run in progress re-runs on every autosave; it must read the live row, not every
// finished route. Reads are counted at the IndexedDB level: rows returned by getAll, get, and each
// cursor step on the runs store.
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { AnyGymDB } from '../schema';
import { finishRunRow, getActiveRun, saveLiveRun, startRunRow } from '../runs';
import type { Run, RunPoint } from '../types';

let db: AnyGymDB;
let reads = 0;
const isRuns = (src: IDBObjectStore | IDBIndex) => ('objectStore' in src ? src.objectStore : src).name === 'runs';
function countRows<T extends object>(proto: T, method: string) {
  const original = (proto as Record<string, (...a: unknown[]) => IDBRequest>)[method]!;
  vi.spyOn(proto as Record<string, (...a: unknown[]) => IDBRequest>, method).mockImplementation(function (this: IDBObjectStore | IDBIndex, ...args: unknown[]) {
    const req = original.apply(this, args);
    if (isRuns(this)) {
      req.addEventListener('success', () => {
        const r = req.result as unknown;
        if (Array.isArray(r)) reads += r.length;
        else if (r && typeof r === 'object' && 'value' in (r as object)) reads++;
        else if (r !== undefined && !(r instanceof IDBCursor)) reads++;
      });
    }
    return req;
  });
}
beforeEach(async () => {
  db = new AnyGymDB(`anygym-active-run-reads-${Math.random()}`);
  await db.open();
  for (const proto of [IDBObjectStore.prototype, IDBIndex.prototype]) for (const m of ['getAll', 'get', 'openCursor']) countRows(proto, m);
  const step = IDBCursor.prototype.continue;
  vi.spyOn(IDBCursor.prototype, 'continue').mockImplementation(function (this: IDBCursor, key?: IDBValidKey) {
    if (isRuns(this.source as IDBObjectStore | IDBIndex)) reads++;
    return step.call(this, key);
  });
});
afterEach(async () => {
  vi.restoreAllMocks();
  await db.delete();
});

const points: RunPoint[] = Array.from({ length: 500 }, (_, i) => [1, 2, i, 5]);
const base: Run = { id: 'live', startedAt: 10_000, type: 'free', movingSec: 0, elapsedSec: 0, distanceM: 0, points: [], gaps: [], splits: [] };

it('each autosave reads one run row to find the run in progress, never the 100 finished routes', async () => {
  await db.runs.bulkPut(Array.from({ length: 100 }, (_, i) => ({ ...base, id: `done-${i}`, startedAt: i, endedAt: i + 1, points })));
  await startRunRow(base, 's0', db);
  for (let i = 1; i <= 3; i++) {
    await saveLiveRun({ ...base, elapsedSec: i * 5 }, `s${i}`, db);
    reads = 0;
    expect((await getActiveRun(db))?.id).toBe('live');
    expect(reads).toBe(1);
  }
});

it('same answers as before: none when every run is finished, the newest open one when old ones were left open', async () => {
  await db.runs.bulkPut([{ ...base, id: 'old-open', startedAt: 1 }, { ...base, id: 'older-open', startedAt: 0 }, { ...base, id: 'done', startedAt: 5, endedAt: 6 }]);
  expect((await getActiveRun(db))?.id).toBe('old-open');
  await finishRunRow({ ...base, id: 'old-open', startedAt: 1, endedAt: 2 }, db);
  await finishRunRow({ ...base, id: 'older-open', startedAt: 0, endedAt: 2 }, db);
  expect(await getActiveRun(db)).toBeUndefined();
  expect(await getActiveRun(new AnyGymDB(`anygym-empty-${Math.random()}`))).toBeUndefined();
});
