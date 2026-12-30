// One write that makes its own room, also when it sits inside another one: only the outermost tries again.
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { PICTURE_CACHES } from '../../lib/photoWarm';
import { AnyGymDB } from '../schema';
import { writeFreeingRoom } from '../writeFreeingRoom';
import { failWrites } from './failWrites';
import { freedPictures, watchPictures } from './fullPhone';

let n = 0;
let db: AnyGymDB;
beforeEach(async () => {
  db = new AnyGymDB(`anygym-write-freeing-${n++}`);
  await db.open();
  watchPictures();
});
afterEach(async () => {
  vi.unstubAllGlobals();
  await db.delete();
});
const put = (key: string) => db.kv.put({ key, value: '1', at: 1 });
const keys = async () => (await db.kv.toArray()).map((r) => r.key);

it('inside another write: the outer one runs again from its start, the inner one never on its own', async () => {
  const runs = { outer: 0, inner: 0 };
  failWrites(db.kv, 'creating', 1);
  await writeFreeingRoom(db, [db.kv, db.gyms], async () => {
    runs.outer++;
    await db.gyms.count();
    await writeFreeingRoom(db, [db.kv], async () => (runs.inner++, put('inner')));
    await put('outer');
  });
  expect(runs).toEqual({ outer: 2, inner: 2 });
  expect(freedPictures()).toEqual([...PICTURE_CACHES]);
  expect(await keys()).toEqual(['inner', 'outer']);
});

it('inside a plain transaction nothing is freed or tried again: its owner hears the error', async () => {
  let inner = 0;
  failWrites(db.kv, 'creating');
  await expect(db.transaction('rw', db.kv, () => writeFreeingRoom(db, [db.kv], () => (inner++, put('a'))))).rejects.toMatchObject({ name: 'QuotaExceededError' });
  expect(inner).toBe(1);
  expect(freedPictures()).toEqual([]);
});
