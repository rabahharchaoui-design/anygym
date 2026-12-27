// How demanding the exercise catalog says a move is (data/catalog.json `level`), for a stand-in that must not
// be a step up (lib/intake/easePlan.ts). A plan exercise answers through the catalog exercise it is.
import catalog from '../../data/catalog.json';
import { SWAP_DATA } from './patterns';

const RANK: Record<string, number> = { beginner: 0, intermediate: 1, expert: 2 };
const LEVEL = new Map((catalog as { exercises: Array<{ id: string; level?: string | null }> }).exercises.map((c) => [c.id, RANK[c.level ?? '']]));

/** 0 beginner, 1 intermediate, 2 expert; undefined when the catalog does not say. */
export const catalogLevelOf = (id: string): number | undefined => LEVEL.get(id) ?? LEVEL.get(SWAP_DATA.sameAs(id));
