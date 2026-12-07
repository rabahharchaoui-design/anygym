// R10 (1): importing history on a full phone. The picture caches are freed once and the import tried
// once more; still full, the error goes on to the screen's honest message. Nothing is ever half
// imported: the import is one transaction, so a failure on its last write leaves the database as it was.
import 'fake-indexeddb/auto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AnyGymDB } from '../schema';
import { makeGym, machineStartFor } from '../gyms';
import { importedHashes, writeImport } from '../importHistory';
import { PLAN_EXERCISES } from '../../data/planExercises';
import { parseImportText } from '../../lib/import/anygymImportV1';
import { planImport, type LoadContext, type ReviewChoices } from '../../lib/import/importPlan';
import { loadSetupFor, machineIdFor } from '../../screens/workout/exerciseLoad';
import { PICTURE_CACHES } from '../../lib/photoWarm';
import { isStorageFull } from '../../lib/storageFull';

const FIXTURE = readFileSync(join(__dirname, '../../lib/import/__tests__/fixtures/synthetic-import-v1.json'), 'utf8');
const quota = () => Object.assign(new Error('The quota has been exceeded.'), { name: 'QuotaExceededError' });
const gym = makeGym({ name: 'Test gym', type: 'full', unit: 'lb' }, 1);
const contextFor = (id: string, name: string): LoadContext => ({
  gymUnit: gym.unit,
  olympic: gym.bars.olympic,
  smith: gym.bars.smith,
  machineStart: machineStartFor(gym, machineIdFor(id, name)),
  setupFor: (kind) => ({ unit: gym.unit, ...loadSetupFor(gym, kind, id, name) }),
});
const answers: ReviewChoices = { picks: { 3: 'dumbbell-bench-press' }, kinds: { 2: 'dumbbell_each' }, edits: {} };

let db: AnyGymDB;
let n = 0;
let deleted: string[] = [];
beforeEach(async () => {
  db = new AnyGymDB(`anygym-import-quota-r10-${n++}`);
  await db.open();
  deleted = [];
  vi.stubGlobal('caches', { delete: async (name: string) => (deleted.push(name), true) });
});
afterEach(async () => {
  vi.unstubAllGlobals();
  await db.delete();
});

async function plan() {
  const p = parseImportText(FIXTURE);
  if (!p.ok) throw new Error(p.error);
  return planImport(p, answers, { planExercises: PLAN_EXERCISES, contextFor, existing: await importedHashes(db) });
}
async function everything(): Promise<Record<string, unknown[]>> {
  const out: Record<string, unknown[]> = {};
  for (const t of db.tables) out[t.name] = await t.toArray();
  return out;
}
/** The import's last write (an answer it fills in) throws `times` times: every session and set was written before it. */
function fullOnLastWrite(times: number, error: () => Error = quota) {
  let left = times;
  db.exerciseSettings.hook('creating', () => {
    if (left > 0) {
      left--;
      throw error();
    }
  });
}

describe('Import history on a full phone (R10 1)', () => {
  it('storage full once: pictures go, the whole history is imported once', async () => {
    const p = await plan();
    fullOnLastWrite(1);
    const r = await writeImport(p.sessions, gym.id, p.fills, db);
    expect(deleted).toEqual([...PICTURE_CACHES]);
    expect(r.sessionIds).toHaveLength(5);
    expect(r.sets).toBe(16);
    expect(await db.sessions.count()).toBe(5);
    expect(await db.sets.count()).toBe(16);
  });

  it('still full after freeing: the error goes on, and nothing at all was imported', async () => {
    const p = await plan();
    const before = await everything();
    fullOnLastWrite(2);
    await expect(writeImport(p.sessions, gym.id, p.fills, db)).rejects.toSatisfy(isStorageFull);
    expect(deleted).toEqual([...PICTURE_CACHES]);
    expect(await everything()).toEqual(before);
  });

  it('any other failure half way: nothing freed, no retry, nothing imported (one transaction)', async () => {
    const p = await plan();
    const before = await everything();
    fullOnLastWrite(1, () => new Error('disk'));
    await expect(writeImport(p.sessions, gym.id, p.fills, db)).rejects.toThrow('disk');
    expect(deleted).toEqual([]);
    expect(await everything()).toEqual(before);
  });
});
