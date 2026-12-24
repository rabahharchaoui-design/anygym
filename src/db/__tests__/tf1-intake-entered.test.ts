// TF1 review c: the remembered unit-flip entry stays in the intake draft, never on the saved profile.
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { AnyGymDB } from '../schema';
import { saveIntake } from '../intake';

let db: AnyGymDB;
beforeEach(async () => {
  db = new AnyGymDB(`tf1-entered-${crypto.randomUUID()}`);
  await db.open();
});
afterEach(async () => {
  db.close();
  await db.delete();
});

it('saveIntake keeps the height and drops the draft-only entry', async () => {
  const p = await saveIntake({ goal: 'muscle', height: { unit: 'in', ft: 5, in: 7 }, entered: { height: { unit: 'cm', cm: 171 } } }, db);
  expect(p.intake?.height).toEqual({ unit: 'in', ft: 5, in: 7 });
  expect(p.intake && 'entered' in p.intake).toBe(false);
  expect((await db.profile.toArray())[0]?.intake?.entered).toBeUndefined();
});
