// Plans generated from someone's answers (PLAN 3.5), saved on the phone in the plans table (the row
// keeps the whole definition, an additive field: no new store, no version bump). Every saved plan is
// registered with src/data/plans.ts when the app starts, so Today, the workout, History and Finish
// find it like a curated plan. A definition is never changed: the same answers give the same id, new
// answers a new plan, and a past workout keeps the plan it was started from.
import { definitionPlan, registerSavedPlan } from '../data/plans';
import type { Plan as PlanDefinition } from '../lib/plans';
import { savedNameOf } from '../lib/intake/easePlan';
import { db as defaultDb, type AnyGymDB } from './schema';
import { loadPlanRegistry } from './planRegistry';
import { writeFreeingRoom } from './writeFreeingRoom';

/** Saves a generated plan (once: the same id is the same plan, with the name it was saved under) and makes it known. Throws for a definition the app cannot run. */
export async function saveGeneratedPlan(raw: Record<string, unknown>, db: AnyGymDB = defaultDb, now = Date.now()): Promise<PlanDefinition> {
  const plan = definitionPlan(raw);
  if (!plan) throw new Error('Not a plan this app can run');
  const definition = await writeFreeingRoom(db, [db.plans], async () => {
    const saved = await db.plans.get(plan.id);
    if (saved) return saved.definition ?? raw;
    const name = savedNameOf(raw, plan, await db.plans.filter((p) => p.source === 'generated').toArray());
    const own = name === plan.name ? raw : { ...raw, name };
    await db.plans.add({ id: plan.id, name, source: 'generated', createdAt: now, definition: own });
    return own;
  });
  return registerSavedPlan(definition) ?? plan;
}

/** A saved generated plan as the Plan tab lists it: its id and when it was saved (as the row says). */
export type SavedPlanRow = { id: string; createdAt: number };

/**
 * The owner's decision 8 (Dec 20): every generated plan saved on this phone, newest first, read from
 * the plans table (never only the one in use), so a plan the person built stays theirs to pick again
 * after they try a curated one. Each id once; nothing is written.
 */
export async function savedPlanRows(db: AnyGymDB = defaultDb): Promise<SavedPlanRow[]> {
  const rows = await db.plans.filter((p) => p.source === 'generated' && !!p.definition).toArray();
  return rows.sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0)).map((r) => ({ id: r.id, createdAt: r.createdAt }));
}

/** App start (and after a restore): approvals, then every saved generated plan (db/planRegistry.ts). */
export const loadSavedPlans = (db: AnyGymDB = defaultDb): Promise<number> => loadPlanRegistry(db);
