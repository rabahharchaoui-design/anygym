// What the verify-3.5b specs share: seeds, the target rows read back, and the data's own word on a move's gear.
import { expect, test, type Page } from '../fixtures';
import { dbAll, dbPut, seedFinished } from '../workout-helpers';
import { backToRows, card, firstGrouped, openTargets, pastIntake, pickTarget, PROFILE, readRow, readRows, targetRow, type Target } from './quick';
import { readFileSync } from 'node:fs';

export const SHOT = 'reports/shots/3.5b-verify';
export const STACK = { kind: 'stack', unit: 'lb', total: 50 };
export const HOTEL = ['dumbbells', 'adjustable_bench', 'cable_station', 'treadmill', 'bike'];
export const CHIPS = [15, 30, 45, 60];

export async function shot(page: Page, name: string) {
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${SHOT}/${name}-${test.info().project.name.replace(/ /g, '-')}.png` });
}
export async function open(page: Page, m = 30) {
  await page.goto(`./#/quick?min=${m}`);
  await expect(page.getByRole('heading', { name: 'Quick workout' })).toBeVisible();
  await expect(page.getByTestId('target-rows').or(page.getByRole('heading', { name: /Not enough here/ })).first()).toBeVisible();
}
// PLAN Q3a1: the target rows replaced the style cards; each check below is rewritten for them.
export const read = readRows;
export const openIds = (page: Page) => openTargets(page).evaluateAll((els) => els.map((e) => e.getAttribute('data-target')! as Target));
export const minOf = (meta: string) => Number(meta.match(/~(\d+) min/)![1]);
export const countOf = (meta: string) => Number(meta.match(/^(\d+)/)![1]);

export async function setGym(page: Page, equipment: string[]) {
  await pastIntake(page, equipment);
}
export async function seedHistory(page: Page) {
  // chest-free history: triceps yesterday, back/biceps 4 days ago. H2 (SPEC 20.3): a muscle counts as trained only after 3 working sets, so each lift gets 3.
  const three = { reps: 10, load: STACK };
  await seedFinished(page, { 'cable-tricep-pushdown': [three, three, three] }, 1);
  const gymId = (await dbAll<{ id: string; isActive: boolean }>(page, 'gyms')).find((g) => g.isActive)!.id;
  const start = Date.now() - 4 * 86_400_000;
  await dbPut(page, {
    sessions: [{ id: 'seed-4d', gymId, startedAt: start, endedAt: start + 3_000_000, imported: false, exerciseIds: ['cable-seated-close-grip-row', 'cable-single-arm-bicep-curl'] }],
    sets: ['cable-seated-close-grip-row', 'cable-single-arm-bicep-curl'].flatMap((exerciseId, e) =>
      [0, 1, 2].map((k) => ({ id: `seed-4d-${e * 3 + k}`, sessionId: 'seed-4d', exerciseId, order: e * 3 + k, kind: 'work', uncertain: false, reps: 10, load: STACK })),
    ),
  });
}
export async function usePlanSeed(page: Page) {
  await dbPut(page, { planState: [{ id: 'active', planId: 'five-day-split', startedAt: Date.now() - 86_400_000 * 7, weekIndex: 0, nextDayIndex: 1, doneDays: [0] }] });
}

/** Gives these exercises a finished session in the past (right load kinds), so a set can be logged without the weight wheel. */
export async function seedLoads(page: Page, ids: string[]) {
  const gymId = (await dbAll<{ id: string; isActive: boolean }>(page, 'gyms')).find((g) => g.isActive)!.id;
  const start = Date.now() - 6 * 86_400_000;
  // 3.5b round 4 (M6): the pump now opens on a main lift (Hip Thrust, a barbell lift without "barbell" in its id).
  const loadOf = (id: string) => (/^single-arm/.test(id) ? { kind: 'single', unit: 'lb', total: 30 } : /dumbbell|kettlebell/i.test(id) ? { kind: 'dumbbell_each', unit: 'lb', total: 20 } : /^barbell|^hip-thrust|^deadlift|^overhead-press/.test(id) ? { kind: 'barbell', unit: 'lb', total: 95, barWeight: 45, perSide: [25] } : { kind: 'stack', unit: 'lb', total: 50, stackValue: 50 });
  // 3.5d: no coach warm up rows here (they start no rest, and this test is about the group rest): 'months' gets none.
  await dbPut(page, {
    profile: [{ ...PROFILE, intake: { ...PROFILE.intake, experience: 'months' } }],
    sessions: [{ id: 'seed-loads', gymId, startedAt: start, endedAt: start + 3_000_000, imported: false, exerciseIds: ids }],
    sets: ids.map((id, i) => ({ id: `seed-loads-${i}`, sessionId: 'seed-loads', exerciseId: id, order: i, kind: 'work', uncertain: false, reps: 10, load: loadOf(id) })),
    // PLAN D0: catalog moves like Leverage Iso Row have no load word in the name, so the app asks once how they are loaded; the answer is seeded with the sets.
    exerciseSettings: ids.map((id) => ({ exerciseId: id, gymId: '', loadType: loadOf(id).kind })),
  });
  await page.reload();
}

export type PatEntry = { id: string; requires?: string[][] | null; planId?: string };
export const PATS = JSON.parse(readFileSync('data/patterns.json', 'utf8')) as { patterns: Record<string, { candidates: PatEntry[] }> };
export const CATNAME = new Map((JSON.parse(readFileSync('data/catalog.json', 'utf8')) as { exercises: { id: string; name: string }[] }).exercises.map((e) => [e.id, e.name]));
export const PLANNAME = new Map((JSON.parse(readFileSync('data/plan-exercises.json', 'utf8')) as { id: string; name: string }[]).map((e) => [e.id, e.name]));
export const PLANPAT = (JSON.parse(readFileSync('data/patterns.json', 'utf8')) as { planExercises: Record<string, { pattern: string | null; requires: string[][] | null }> }).planExercises;
/** Everything the data knows about an exercise name: its patterns and gear alternatives. */
export function lookup(name: string) {
  const out: { pattern: string; requires: string[][] | null | undefined }[] = [];
  for (const [pat, v] of Object.entries(PATS.patterns))
    for (const c of v.candidates) {
      const n = c.planId && PLANNAME.get(c.planId) ? PLANNAME.get(c.planId) : CATNAME.get(c.id);
      if (n === name || CATNAME.get(c.id) === name) out.push({ pattern: pat, requires: c.requires });
    }
  for (const [pid, v] of Object.entries(PLANPAT)) if (PLANNAME.get(pid) === name) out.push({ pattern: v.pattern ?? '-', requires: v.requires });
  return out;
}
export const gearOk = (req: string[][] | null | undefined, eq: string[]) => !req || req.length === 0 || req.every((g) => g.some((id) => eq.includes(id)));

export type Inspected = { id: string; title: string; chip: string; meta: string; short: string; names: string[]; demo: boolean[]; ready: string[] };
export async function inspectAll(page: Page, m: number): Promise<Inspected[]> {
  if (!(await page.getByTestId(`min-${m}`).count())) await open(page, m);
  await page.getByTestId(`min-${m}`).tap();
  await expect(page.getByTestId(`min-${m}`)).toHaveAttribute('aria-pressed', 'true');
  await page.waitForTimeout(250);
  return inspectAllNoOpen(page);
}
export const fmt = (label: string, m: number, xs: Inspected[]) =>
  xs.map((x) => `${label} ${m}min | ${x.id} "${x.title}" ${x.meta} short=${JSON.stringify(x.short)} :: ${x.ready.join(' ; ')} :: demo=${x.demo.map((d) => (d ? 1 : 0)).join('')}`).join('\n');

// PLAN Q3a1: every target row that opens a workout (the idea cards before it), each deck walked.
export async function inspectAllNoOpen(page: Page): Promise<Inspected[]> {
  const out: Inspected[] = [];
  for (const id of await openIds(page)) {
    const c = await readRow(targetRow(page, id));
    const n = countOf(c.meta);
    await pickTarget(page, id);
    const names: string[] = [];
    const demo: boolean[] = [];
    for (let k = 0; k < n; k++) {
      await expect(card(page).locator('p').first()).toContainText(`${k + 1} of ${n}`);
      names.push((await page.getByTestId('deck-name').textContent())!);
      demo.push((await card(page).locator('[data-demo]').count()) > 0);
      await page.getByTestId('deck-keep').tap();
    }
    await expect(page.getByTestId('ready-list').locator('li').first()).toBeVisible();
    const ready = await page.getByTestId('ready-list').locator('li').allTextContents();
    out.push({ id: c.id, title: c.title, chip: c.builds, meta: c.meta, short: c.short, names, demo, ready: ready.map((r) => r.replace(/\s+/g, ' ')) });
    await backToRows(page);
  }
  return out;
}

// PLAN Q3a1: the Push row at 45 holds a pair (the pump card at 30 before it).
export async function startPump(page: Page, m = 45) {
  await open(page, m);
  const meta = (await readRow(targetRow(page, 'push'))).meta;
  const n = countOf(meta);
  await pickTarget(page, 'push');
  const paired = await firstGrouped(page);
  const names: string[] = [];
  for (let k = 0; k < n; k++) {
    await expect(card(page).locator('p').first()).toContainText(`${k + 1} of ${n}`);
    names.push((await page.getByTestId('deck-name').textContent())!);
    await page.getByTestId('deck-keep').tap();
  }
  return { n, names, meta, paired };
}
