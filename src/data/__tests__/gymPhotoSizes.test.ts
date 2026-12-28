// Open bug TF1 (first offline demo): how much one gym's photos weigh as shipped. They are downloaded
// quietly, so they stay well under 25 MB for every kind of gym (above it only first frames may go ahead).
import { statSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { equipmentPreset } from '../../db/gyms';
import { framesFirst, gymExerciseIds } from '../../lib/gymPhotos';
import type { GymKit } from '../../lib/picker';
import { planExerciseIds, planPhotoPaths } from '../../lib/planPhotos';
import { loadCandidateFile, setDeckCandidates } from '../candidateGate';
import { loadPrecheck } from '../candidatePrecheck';
import catalog from '../../../data/catalog.json';
import { candidateVerdicts, deckCandidateIds, type CatalogMove } from '../../lib/candidates/usable';
import { demoFor } from '../exerciseInfo';
import { DECK_SWAP_DATA, SWAP_DATA } from '../patterns';
import { PLANS } from '../plans';

const LIMIT = 25_000_000;
const bytes = (paths: readonly string[]) => paths.reduce((n, p) => n + statSync(`public/${p}`).size, 0);
const none = { equipment: [], dumbbellRange: null };
const KITS: Record<string, GymKit> = {
  'full gym': equipmentPreset('full', 'lb'),
  'dumbbell home': { equipment: ['dumbbells', 'adjustable_bench'], dumbbellRange: { min: 5, max: 50, step: 5 } },
  hotel: equipmentPreset('hotel', 'lb'),
  'no equipment': none,
};

describe('photo sizes per gym', () => {
  beforeAll(async () => {
    const [file, precheck] = await Promise.all([loadCandidateFile(), loadPrecheck()]);
    const careful = new Map(precheck.checkCarefully.map((id) => [id, precheck.notes[id] ?? '']));
    setDeckCandidates(deckCandidateIds(candidateVerdicts({ candidates: file.candidates, careful, hasPhotos: () => true, catalog: (catalog as { exercises: CatalogMove[] }).exercises }), []));
  });

  it.each(Object.entries(KITS))('%s: every photo file exists and the set stays under the limit, the decks\' extra moves included', (name, kit) => {
    const sure = framesFirst(gymExerciseIds(SWAP_DATA, kit), demoFor);
    const all = framesFirst(gymExerciseIds(DECK_SWAP_DATA, kit), demoFor);
    if (process.env.PHOTO_SIZES) console.log(`${name}: ${gymExerciseIds(SWAP_DATA, kit).filter(demoFor).length} exercises, ${sure.length} files, ${bytes(sure)} bytes, first frames ${bytes(sure.filter((p) => p.endsWith('/0.webp')))}; with deck moves ${all.length} files, ${bytes(all)} bytes`);
    expect(sure.length).toBeGreaterThan(0);
    expect(all.length).toBeGreaterThanOrEqual(sure.length);
    expect(bytes(all)).toBeLessThan(LIMIT);
  });

  it('a plan is a small part of it', () => {
    const sizes = PLANS.map((p) => bytes(planPhotoPaths(planExerciseIds(p), demoFor)));
    if (process.env.PHOTO_SIZES) console.log(`plans: ${PLANS.map((p, i) => `${p.id} ${planPhotoPaths(planExerciseIds(p), demoFor).length} files ${sizes[i]}`).join('; ')}`);
    expect(Math.max(...sizes)).toBeLessThan(LIMIT / 5);
  });
});
