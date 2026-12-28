import { readFileSync } from 'node:fs';
import { expect, type Locator, type Page } from '../fixtures';
import { checkCurrent, dbAll, dbPut } from '../workout-helpers';
import { shotIn } from './auditShot';
import { sureDemo } from './demoOracle';
import { quickMinutes, type DayRow } from '../../src/lib/quickStyles/estimate';
import { resolveMuscles, resolvePlanMuscles, type CatalogMuscles, type MuscleOverrides } from '../../src/lib/muscles';

/** The IndexedDB seams, for specs that import only from tests/helpers (PLAN M19b). */
export { dbAll, dbPut };
export { usePlan } from '../workout-helpers';
import { mouseFlick, stillBox, waitOutCloseGuard } from './touch';

// PLAN 3.5a: shared Quick workout helpers (tests/quick-3.5a.spec.ts and tests/video-3.5a.spec.ts).
// PLAN Q3a1: the ONE place that knows how a workout is picked on Quick's choose screen (the target
// rows). Specs that only need "get me into a deck" call pickTarget, so the screen can change under them.

export const PROFILE = { id: 'me', defaultUnit: 'lb', createdAt: 1, intakeDoneAt: 1, intake: { goal: 'muscle', goals: ['muscle'], experience: '1_2y', minutes: 45 } };
export const DUMBBELLS = ['dumbbells', 'adjustable_bench'];

type Gym = { id: string; isActive: boolean; equipment: string[]; dumbbellRange: unknown };

/** This phone has been through the intake (the build card is for people past it), at a gym with `equipment`. */
export async function pastIntake(page: Page, equipment?: string[]) {
  await page.goto('./');
  await expect.poll(async () => (await dbAll(page, 'gyms')).length).toBeGreaterThan(0);
  await dbPut(page, { profile: [PROFILE] });
  if (equipment) {
    const gym = (await dbAll<Gym>(page, 'gyms')).find((g) => g.isActive)!;
    await dbPut(page, { gyms: [{ ...gym, equipment, dumbbellRange: equipment.includes('dumbbells') ? { min: 5, max: 50, step: 5 } : null }] });
  }
  await page.reload();
}

/**
 * PLAN D0, Q3c: the Quick pool is bigger now (bodyweight moves have demos), and the empty state asks
 * the target rows, so no gym is "too empty" by its equipment alone, whatever the experience: even a
 * new lifter at a gym with no equipment gets the Push and Legs rows (bodyweight). This is the honest
 * empty state's way in: the person hid every move with "never show me this" (profile.dislikes.never),
 * so no target row can build a workout and Quick says so.
 */
export async function hideEveryMove(page: Page) {
  const ids = new Set<string>((JSON.parse(readFileSync('data/catalog.json', 'utf8')) as { exercises: { id: string }[] }).exercises.map((e) => e.id));
  for (const e of JSON.parse(readFileSync('data/exercise-map.json', 'utf8')) as { planId: string }[]) ids.add(e.planId);
  await dbPut(page, { profile: [{ ...PROFILE, dislikes: { never: [...ids] } }] });
  await page.reload();
}

/**
 * PLAN 3.5g: warm up rows come first in the set table. Logs the current row, and keeps logging while the
 * row just logged was a warm up, so it ends having logged the first WORK set.
 */
export async function logFirstWorkSet(page: Page) {
  const current = page.locator('[data-testid="set-todo"][data-state="current"]');
  for (let i = 0; i < 5; i++) {
    // The picker stops being a dialog about 35 ms before the exercise is drawn: a count read then is always 0.
    await expect(current).toBeVisible();
    const warm = (await current.getByRole('button', { name: /^Warm up set/ }).count()) > 0;
    await page.getByTestId('check-current').tap();
    await page.waitForTimeout(400);
    if (!warm) return;
  }
}

export const counter = () => {
  let n = 0;
  return {
    tap: async (l: Locator) => {
      await l.tap();
      n++;
    },
    get count() {
      return n;
    },
  };
};

export const card = (page: Page) => page.getByTestId('deck-card');

/** The eight targets of SPEC 20.3, in their base order (Best for today always first). */
export const TARGETS = ['best', 'push', 'pull', 'legs', 'chest', 'back', 'full', 'abs'] as const;
export type Target = (typeof TARGETS)[number] | 'plan';

/** Every row on the choose screen ("Your plan" first when a plan day is active, then the eight targets). */
export const targetRows = (page: Page) => page.locator('[data-stage="choose"] [data-target]');
/** One row: a target, or "plan" for Your plan. */
export const targetRow = (page: Page, id: Target) => page.locator(`[data-stage="choose"] [data-target="${id}"]`);
/** The rows that open a workout (not the ones that say "not available here"), Your plan left out. */
export const openTargets = (page: Page) => page.locator('[data-stage="choose"] [data-target][data-available="true"]');

/** The choose screen is up with its rows worked out. */
export async function waitForTargets(page: Page) {
  await expect(page.getByTestId('target-rows')).toBeVisible();
}

/** The row ids on screen, in order. */
export const targetIds = (page: Page) => targetRows(page).evaluateAll((els) => els.map((e) => e.getAttribute('data-target')!));

/**
 * Opens a workout's curate deck from the choose screen: the row of `id` (default: the first target
 * that opens one here, Your plan left out) is tapped, and the deck's top card is up.
 */
export async function pickTarget(page: Page, id?: Target) {
  const row = id ? targetRow(page, id) : openTargets(page).first();
  await expect(row).toBeVisible();
  await row.tap();
  await expect(card(page)).toBeVisible();
}

/** One target row as the person reads it. */
export type RowRead = { id: string; title: string; fact: string; builds: string; meta: string; short: string; missing: string; tag: string; dimmed: boolean; available: boolean; button: boolean; h: number };

export async function readRow(row: Locator): Promise<RowRead> {
  return row.evaluate((e) => {
    const t = (id: string) => e.querySelector(`[data-testid="${id}"]`)?.textContent ?? '';
    return {
      id: e.getAttribute('data-target')!,
      title: t('concept-title'),
      fact: t('target-fact') || t('concept-why'),
      builds: t('target-builds'),
      meta: t('concept-meta'),
      short: t('concept-short'),
      missing: t('target-missing'),
      tag: t('target-tag'),
      dimmed: e.hasAttribute('data-dimmed'),
      available: e.getAttribute('data-available') !== 'false',
      button: e.tagName === 'BUTTON',
      h: e.getBoundingClientRect().height,
    };
  });
}

/** Every row on screen, read. */
export async function readRows(page: Page): Promise<RowRead[]> {
  const out: RowRead[] = [];
  for (const r of await targetRows(page).all()) out.push(await readRow(r));
  return out;
}

/**
 * Taps Keep and waits for its real result: the next card is on top, or Ready to go is up. A tap
 * while the last card is still flying out is dropped by design, and once the last card is kept the
 * buttons fade away, so a loop never taps again on a fixed delay (a busy phone is still flying).
 */
export async function keepCard(page: Page) {
  const top = () => page.evaluate(() => document.querySelector('[data-testid="deck-card"]')?.getAttribute('data-exercise') ?? null);
  const before = await top();
  await page.getByTestId('deck-keep').tap();
  await expect.poll(async () => (await page.getByTestId('ready-list').isVisible()) || (await top()) !== before).toBe(true);
}

/** A drag on the top card with the mouse (pointer events, as a finger would move it). */
export async function swipe(page: Page, dx: number, opts: { steps?: number; release?: boolean; slow?: boolean } = {}) {
  const box = await stillBox(card(page));
  const x = box.x + box.width / 2;
  const y = box.y + box.height * 0.45;
  if (!opts.slow && opts.release !== false) return mouseFlick(page, x, y, dx, 6, opts.steps ?? 12);
  await page.mouse.move(x, y);
  await page.mouse.down();
  if (opts.slow) {
    // About a finger's pace: one move per frame.
    const steps = opts.steps ?? 30;
    for (let i = 1; i <= steps; i++) {
      await page.mouse.move(x + (dx * i) / steps, y + 6);
      await page.waitForTimeout(16);
    }
  } else await page.mouse.move(x + dx, y + 6, { steps: opts.steps ?? 12 });
  if (opts.release !== false) await page.mouse.up();
}

export async function longPress(page: Page) {
  const box = await stillBox(card(page));
  await page.mouse.move(box.x + box.width / 2, box.y + box.height * 0.4);
  await page.mouse.down();
  await page.waitForTimeout(800);
  await page.mouse.up();
}



/**
 * PLAN Q3a1: what a move needs, read from data/patterns.json (each inner list is "one of these"), by its
 * catalog id or its plan id; null when the data says nothing (bodyweight, or not in the patterns).
 */
export function requiresOf(id: string): string[][] | null {
  const d = JSON.parse(readFileSync('data/patterns.json', 'utf8')) as { patterns: Record<string, { candidates: { id: string; planId?: string; requires?: string[][] | null }[] }>; planExercises: Record<string, { requires: string[][] | null }> };
  if (d.planExercises[id]) return d.planExercises[id]!.requires;
  for (const p of Object.values(d.patterns)) for (const c of p.candidates) if (c.id === id || c.planId === id) return c.requires ?? null;
  return null;
}

/** Every move's gear is at this gym (each "one of these" group has one piece here). */
export const gearMissing = (ids: readonly string[], equipment: readonly string[]) =>
  ids.flatMap((id) => (requiresOf(id) ?? []).filter((group) => !group.some((g) => equipment.includes(g))).map((group) => `${id} needs ${group.join(' or ')}`));

/** PLAN Q3a1: the open deck's moves in order (the deck the app keeps for a reload, sessionStorage). */
export async function deckItems(page: Page): Promise<string[]> {
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem('anygym.quickDeck'))).not.toBeNull();
  return page.evaluate(() => (JSON.parse(sessionStorage.getItem('anygym.quickDeck')!) as { deck: { items: { id: string }[] } }).deck.items.map((it) => it.id));
}

/**
 * PLAN Q4: Hide ("Never show me this", remembered) is the info sheet's last button (the row under the
 * deck is Swap, Remove and Keep, the three swipes): opens the top card's info and taps it.
 */
export async function hideTop(page: Page) {
  await card(page).getByTestId('deck-info').tap();
  await expect(page.getByTestId('fact-sheet')).toBeVisible();
  await page.getByTestId('deck-never').tap();
  // The sheet closes and the screen behind it scales back (SPEC 23.1 card stack): read it once still.
  await expect(page.getByTestId('fact-sheet')).toHaveCount(0);
  await stillBox(page.getByTestId('deck-hint'));
  // A tap right as a sheet closes is held back by design (the close guard): the next one comes after it, as a person's does.
  await waitOutCloseGuard(page);
}

/** Q4 follow-up: the catalog exercise with the longest name (read from data/catalog.json, never written out here). */
export function longestCatalogExercise(): { id: string; name: string } {
  const all = (JSON.parse(readFileSync('data/catalog.json', 'utf8')) as { exercises: { id: string; name: string }[] }).exercises;
  return all.reduce((a, b) => (b.name.length > a.name.length ? b : a));
}

/**
 * Q4 follow-up: an open deck with `ex` as its top card (the deck the app keeps for a reload is edited,
 * then the page reloaded: the same deck opens again, that move on top with the slot's sets and reps).
 */
export async function putOnTop(page: Page, ex: { id: string; name: string }) {
  await deckItems(page);
  await page.evaluate((e) => {
    const saved = JSON.parse(sessionStorage.getItem('anygym.quickDeck')!) as { deck: { index: number; items: { id: string; name: string }[] } };
    const it = saved.deck.items[saved.deck.index]!;
    it.id = e.id;
    it.name = e.name;
    sessionStorage.setItem('anygym.quickDeck', JSON.stringify(saved));
  }, ex);
  await page.reload();
  await expect(page.getByTestId('deck-name')).toHaveText(ex.name);
}

/** From an open deck back to the rows. */
export async function backToRows(page: Page) {
  await page.getByRole('button', { name: 'Back to the workouts' }).tap();
  await waitForTargets(page);
}

/** PLAN Q3a1: the open deck's first move that starts a pair or circuit (its group has a later member). */
export async function firstGrouped(page: Page): Promise<string> {
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem('anygym.quickDeck'))).not.toBeNull();
  const items = await page.evaluate(() => (JSON.parse(sessionStorage.getItem('anygym.quickDeck')!) as { deck: { items: { id: string; group?: number }[] } }).deck.items);
  const first = items.find((it, i) => it.group !== undefined && items.slice(i + 1).some((o) => o.group === it.group));
  expect(first, JSON.stringify(items)).toBeDefined();
  return first!.id;
}

/** Start workout's button under the deck (PLAN Q3b: the Monolith primary action, pinned). */
export const startButton = (page: Page) => page.getByTestId('quick-start').getByRole('button');

/**
 * PLAN Q3c, Q7: Today → Quick → a target → Start, counting every tap; lands on the first set with no
 * swipe and no card decided, one workout open, each of its moves with a sure demo (Quick builds with
 * nothing else). The deck is prebuilt: the tap on a row shows it with no loading state in between.
 * `shots`: a folder for the deck's screenshot (none in the golden run). Returns the target tapped.
 */
export async function threeTaps(page: Page, shots?: string): Promise<string> {
  const taps = counter();
  await taps.tap(page.getByTestId('build-card'));
  await waitForTargets(page);
  await page.evaluate(() => {
    const w = window as unknown as { __loading?: boolean };
    w.__loading = false;
    new MutationObserver(() => {
      if (document.querySelector('[data-testid="targets-loading"], [data-testid="preview-loading"], [aria-busy="true"]')) w.__loading = true;
    }).observe(document.body, { subtree: true, childList: true, attributes: true });
  });
  const row = openTargets(page).first();
  const target = (await row.getAttribute('data-target'))!;
  await taps.tap(row);
  await expect(card(page)).toBeVisible({ timeout: 1000 });
  expect(await page.evaluate(() => (window as unknown as { __loading?: boolean }).__loading)).toBe(false);
  await expect(page.getByTestId('deck-count')).toHaveText(/^1 of \d+$/);
  if (shots) await shotIn(page, shots, `deck-${target}`);
  await taps.tap(startButton(page));
  await expect(checkCurrent(page)).toBeVisible();
  await expect(page).toHaveURL(/#\/workout\/[^/]+\/[^/]+$/);
  expect(taps.count).toBe(3);
  const open = (await dbAll<{ endedAt?: number; exerciseIds: string[] }>(page, 'sessions')).filter((s) => s.endedAt === undefined);
  expect(open).toHaveLength(1);
  expect(open[0]!.exerciseIds.length).toBeGreaterThan(0);
  expect(open[0]!.exerciseIds.filter((id) => !sureDemo(id))).toEqual([]);
  return target;
}

/** PLAN Q7: one item of the open deck's list as the app keeps it (its lib prescription). */
export type ListItem = DayRow & { slot?: string };

/** PLAN Q7: the lib's minutes for a list (the one estimator the review line and the workout header use). */
export const quickListMinutes = (items: readonly ListItem[]): number => quickMinutes(items);

/**
 * PLAN Q6: the regions the catalog says a list of moves works (sure muscles only, the app's own rule:
 * src/lib/muscles resolveMuscles over data/catalog.json and data/muscle-overrides.json; a plan id goes
 * through data/exercise-map.json, match none is no map). `unsure`: ids with no sure muscles.
 */
export function catalogRegions(ids: readonly string[]): { regions: string[]; unsure: string[] } {
  const json = <T>(p: string): T => JSON.parse(readFileSync(p, 'utf8')) as T;
  const catalog = new Map(json<{ exercises: CatalogMuscles[] }>('data/catalog.json').exercises.map((e) => [e.id, e]));
  const overrides = json<MuscleOverrides>('data/muscle-overrides.json');
  const map = new Map(json<{ planId: string; match: string; catalogId: string | null }[]>('data/exercise-map.json').map((e) => [e.planId, e]));
  const out = new Set<string>();
  const unsure: string[] = [];
  for (const id of ids) {
    const m = catalog.has(id) ? resolveMuscles(catalog.get(id), overrides) : resolvePlanMuscles(map.get(id), catalog, overrides);
    if (!m || !m.primary.length) unsure.push(id);
    else for (const r of Object.keys(m.shading)) out.add(r);
  }
  return { regions: [...out].sort(), unsure };
}

/**
 * Keep stands clear of what is pinned at the foot: the minutes line over Start, or Start where a deck has no
 * such line. At rest on every phone from 600 high; on a shorter one (the 320 floor at 130% text) the page
 * scrolls instead (Q4, Q5: the photo shrinks first), and Keep then comes fully clear, still under the top.
 */
export async function expectKeepClear(page: Page) {
  const keep = page.getByTestId('deck-keep');
  const minutes = page.getByTestId('review-minutes');
  const pinned = (await minutes.count()) ? minutes : page.getByTestId('quick-start');
  const covered = async () => {
    const k = (await keep.boundingBox())!;
    return k.y + k.height - (await pinned.boundingBox())!.y;
  };
  const by = await covered();
  if (page.viewportSize()!.height < 600 && by > 1) {
    await page.locator('[data-stage="deck"]').evaluate((s, dy) => s.scrollBy({ top: dy, behavior: 'instant' }), Math.ceil(by) + 8);
    await expect.poll(covered, 'Keep scrolls clear of the pinned minutes and Start').toBeLessThanOrEqual(1);
  }
  expect.soft(await covered(), 'Keep is clear of the pinned minutes and Start').toBeLessThanOrEqual(1);
  expect.soft((await keep.boundingBox())!.y, 'Keep is on the screen').toBeGreaterThanOrEqual(0);
}
