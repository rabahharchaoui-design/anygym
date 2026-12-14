import 'fake-indexeddb/auto';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { AnyGymDB } from '../schema';
import { importedHashes, writeImport } from '../importHistory';
import { contentHash, parseImport } from '../../lib/import/anygymImportV1';
import { planImport, type LoadContext } from '../../lib/import/importPlan';

let db: AnyGymDB;
beforeEach(async () => { db = new AnyGymDB(`tfa-intermediate-hash-${crypto.randomUUID()}`); await db.open(); });
afterEach(async () => { await db.delete(); });

// SPEC 0 and 9.3: retain the imported history without duplicating a workout on reimport.
// reports/codex/audit-audit-commits-20261212-0.md, finding 1.
it.fails('recognizes a workout imported with the 06f377f3 hash', async () => {
  const parsed = parseImport({
    format: 'anygym-import-v1', unit: 'lb', exercises: [{
      name: 'Cable row', planExercise: 'Row', loadType: 'stack',
      sessions: [{ note: 'Slow', sets: [{ reps: 10, weight: 50 }] }],
    }],
  });
  if (!parsed.ok) throw new Error(parsed.error);
  const s = parsed.sessions[0]!;
  // 06f377f3 included entry and session positions and the session note in this hash.
  const oldHash = contentHash({ p: s.planExercise, e: s.exerciseIndex, n: s.name, i: s.sessionIndex, note: s.note, t: s.loadType, u: 'lb', s: s.sets });
  const context: LoadContext = {
    gymUnit: 'lb', olympic: 45, smith: null, machineStart: null,
    setupFor: () => { throw new Error('Stack imports need no plate setup'); },
  };
  const plan = async () => planImport(parsed, { picks: { 0: 'cable-row' }, kinds: {}, edits: {} }, {
    planExercises: [{ id: 'cable-row', name: 'Cable row', loadType: 'stack' }],
    contextFor: () => context, existing: await importedHashes(db),
  });
  const first = await plan();
  expect(first.sessions).toHaveLength(1);
  await writeImport([{ ...first.sessions[0]!, hash: oldHash }], 'gym', first.fills, db);
  const before = { sessions: await db.sessions.toArray(), sets: await db.sets.toArray() };
  const repeat = await plan();
  await writeImport(repeat.sessions, 'gym', repeat.fills, db);
  expect({ sessions: await db.sessions.toArray(), sets: await db.sets.toArray() }).toEqual(before);
});
