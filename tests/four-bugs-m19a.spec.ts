// PLAN M19a (docs/ux-polish-m19.md, M19a): four bugs, each journey on the phone.
//   1. A Quick workout, also "Your plan" built from "Got N min?", never moves the plan.
//   2. Finish with exercises left asks "Finish anyway / Keep going"; with nothing logged it asks
//      "Discard workout?" (through the same Discard as Today's, with its Undo and its refusal).
//   3. The "Workout saved" Undo works at once and for about 5 seconds.
//   4. The finish count up: tabular figures, each number's width fixed from its final value.
// Runs on iPhone 15, iPhone SE and the 320 floor (@matrix), normal and the largest text.
import { expect, test, type Locator, type Page } from './fixtures';
import type { PlanState } from '../src/db/types';
import { shotIn } from './helpers/auditShot';
import { largestText } from './helpers/largeText';
import { seedWorkingSets } from './helpers/planSeed';
import { pickTarget, PROFILE } from './helpers/quick';
import { doubleTap, waitOutCloseGuard } from './helpers/touch';
import { checkCurrent, dbAll, dbPut, exerciseView, loggedRows, navIdle, quickWith, usePlan, watchErrors, bar185 } from './workout-helpers';

const SHOTS = 'reports/monolith/m19a';
// The question itself is what this spec checks: never answered for it (tests/fixtures.ts).
test.use({ finishAsk: 'ask' });
const ON = ['iPhone 15', 'iPhone SE', '320 floor'];
const only = () => test.skip(!ON.includes(test.info().project.name), 'iPhone 15, iPhone SE and the 320 floor');
const DAY1 = /^Next up: Day 1 · Legs \(hamstring focus\)/;

type S = { id: string; endedAt?: number; imported?: boolean; planId?: string; quickStyle?: string; exerciseIds: string[] };
const planState = async (page: Page) => (await dbAll<PlanState>(page, 'planState'))[0]!;
// Where the plan stands. Today may write the rotation out in full (pendingDayIndices) when it opens; its
// first day is the day up next, so that is compared, never the list's presence.
const pointer = (s: PlanState) => ({ next: s.nextDayIndex, week: s.weekIndex, done: s.doneDays, partial: s.partial ?? {}, first: s.pendingDayIndices?.[0] ?? s.nextDayIndex });
const active = async (page: Page) => (await dbAll<S>(page, 'sessions')).filter((s) => s.endedAt === undefined && !s.imported);
const finishButton = (page: Page) => page.getByRole('button', { name: 'Finish', exact: true });
const ask = (page: Page) => page.getByTestId('finish-ask');

/** Today → Start Day 1 → one squat set through the real check: exercises are left. */
async function startDayAndLogOne(page: Page) {
  await usePlan(page);
  await page.getByRole('button', { name: 'Start', exact: true }).tap();
  await expect(page).toHaveURL(/#\/workout\//);
  await page.getByTestId('row-barbell-back-squat').tap();
  const view = exerciseView(page, 'barbell-back-squat');
  if (!(await checkCurrent(view).isEnabled())) {
    await view.getByTestId('weight-cell').first().tap();
    const sheet = page.getByRole('dialog', { name: 'Pick the weight', exact: true });
    await sheet.getByRole('button', { name: 'Done', exact: true }).tap();
    await expect(sheet).toHaveCount(0);
  }
  await checkCurrent(view).tap();
  await expect(loggedRows(view)).toHaveCount(1);
  await page.getByRole('button', { name: 'Back to the list' }).tap();
}

/** An empty workout from Today's "Pick exercises myself", one exercise added, nothing logged. */
async function startEmpty(page: Page) {
  await page.goto('./');
  await page.getByTestId('quick-card').tap();
  await expect(page).toHaveURL(/#\/workout\//);
  const sheet = page.getByRole('dialog', { name: 'Add exercise' });
  await expect(sheet).toBeVisible();
  await sheet.getByRole('searchbox', { name: 'Search exercises' }).fill('back squat');
  await sheet.getByRole('button', { name: 'Barbell Back Squat', exact: true }).tap();
  await sheet.getByRole('button', { name: 'Add 1' }).tap();
  await expect(sheet).toHaveCount(0);
  if (/\/workout\/[^/]+\/./.test(page.url())) await page.getByRole('button', { name: 'Back to the list' }).tap();
  await expect(finishButton(page)).toBeVisible();
}

/** Both answers fit on screen, inside its width, at least 44 pt each, and never overlap. */
async function answersFit(page: Page, names: [string, string]) {
  // The sheet has sprung into place (its box stops moving).
  let last = '';
  await expect
    .poll(async () => {
      const now = JSON.stringify(await ask(page).boundingBox());
      const still = now === last;
      last = now;
      return still;
    }, { intervals: [100] })
    .toBe(true);
  const vw = page.viewportSize()!.width;
  const vh = page.viewportSize()!.height;
  const boxes = [];
  for (const name of names) {
    const b = (await ask(page).getByRole('button', { name, exact: true }).boundingBox())!;
    expect(b.height, `${name} at least 44 pt tall`).toBeGreaterThanOrEqual(44);
    expect(b.width, `${name} at least 44 pt wide`).toBeGreaterThanOrEqual(44);
    expect(b.x).toBeGreaterThanOrEqual(0);
    expect(b.x + b.width).toBeLessThanOrEqual(vw + 0.5);
    expect(b.y + b.height, `${name} on screen`).toBeLessThanOrEqual(vh + 0.5);
    boxes.push(b);
  }
  const [a, b] = boxes as [NonNullable<(typeof boxes)[0]>, NonNullable<(typeof boxes)[0]>];
  expect(a.y + a.height <= b.y + 0.5 || b.y + b.height <= a.y + 0.5, 'the two answers do not overlap').toBe(true);
  // Every line of the question inside the screen's width (nothing cut at the 320 floor).
  const cut = await ask(page).evaluate((root) => Array.from(root.querySelectorAll<HTMLElement>('h2, p, button')).filter((el) => el.scrollWidth > el.clientWidth + 1 || el.getBoundingClientRect().right > innerWidth + 0.5).map((el) => el.textContent));
  expect(cut).toEqual([]);
}

const shotName = (base: string, large: boolean) => `${base}${large ? '-largest' : ''}`;

test.describe('M19a bug 1: a Quick workout never moves the plan', () => {
  test.beforeEach(only);

  test('"Got N min?" → Your plan → every set → Finish: saved, and Next up stays Day 1 @matrix', async ({ page }) => {
    const errors = watchErrors(page);
    await usePlan(page);
    // Past the intake: Today offers "Got N min? I'll build it".
    await dbPut(page, { profile: [PROFILE] });
    await page.reload();
    const before = pointer(await planState(page));
    await expect(page.getByTestId('build-card')).toContainText(/^Got \d+ min\? I'll build it/);
    await page.getByTestId('build-card').tap();
    await pickTarget(page, 'plan');
    await page.getByTestId('quick-start').tap();
    await expect(checkCurrent(page)).toBeVisible();
    const [s] = await active(page);
    expect(s!.planId).toBe('five-day-split');
    // Every exercise of it, 6 sets each: all of the (trimmed) day and more.
    const rows: unknown[] = [];
    let order = 0;
    for (const id of s!.exerciseIds) for (let k = 0; k < 6; k++) rows.push({ id: `m19a-${id}-${k}`, sessionId: s!.id, exerciseId: id, order: order++, kind: 'work', uncertain: false, reps: 8, load: bar185 });
    await dbPut(page, { sets: rows });
    await page.reload();
    await page.getByRole('button', { name: 'Back to the list' }).tap();
    await finishButton(page).tap();
    await expect(page.getByTestId('finish-title')).toBeVisible();
    expect((await dbAll<S>(page, 'sessions')).find((x) => x.id === s!.id)!.endedAt).toBeGreaterThan(0);
    expect(pointer(await planState(page))).toEqual(before);
    await page.getByRole('button', { name: 'Done', exact: true }).tap();
    await expect(page.getByTestId('day-card-title')).toHaveText(DAY1);
    expect(pointer(await planState(page))).toEqual(before);
    expect(errors).toEqual([]);
  });
});

test.describe('M19a bug 2: Finish asks when exercises are left or nothing is logged', () => {
  test.beforeEach(only);

  for (const large of [false, true]) {
    test(`exercises left: Keep going stays, Finish anyway saves (${large ? 'largest text' : 'normal text'}) @matrix`, async ({ page }) => {
      const errors = watchErrors(page);
      await startDayAndLogOne(page);
      if (large) await largestText(page);
      await finishButton(page).tap();
      await expect(ask(page)).toBeVisible();
      await expect(ask(page)).toHaveAttribute('data-ask', 'left');
      await expect(ask(page).getByRole('heading')).toHaveText(/^\d+ exercises left$/);
      await answersFit(page, ['Finish anyway', 'Keep going']);
      await shotIn(page, SHOTS, shotName('ask-left', large));
      // Keep going: nothing finished, still in the workout. A double tap acts once.
      await doubleTap(page, ask(page).getByRole('button', { name: 'Keep going', exact: true }));
      await expect(ask(page)).toHaveCount(0);
      await expect(page).not.toHaveURL(/\/done$/);
      await expect(finishButton(page)).toBeVisible();
      expect(await active(page)).toHaveLength(1);
      // Finish anyway: saved once, the finish screen.
      await waitOutCloseGuard(page);
      await finishButton(page).tap();
      await expect(ask(page)).toBeVisible();
      await doubleTap(page, ask(page).getByRole('button', { name: 'Finish anyway', exact: true }));
      await expect(page).toHaveURL(/\/done$/);
      await expect(page.getByTestId('finish-title')).toHaveText('Workout saved · 1 set');
      expect(await active(page)).toHaveLength(0);
      expect((await dbAll(page, 'sets')).length).toBe(1);
      expect(errors).toEqual([]);
    });
  }

  test('every exercise done: no question, straight to the finish screen @matrix', async ({ page }) => {
    const errors = watchErrors(page);
    await startDayAndLogOne(page);
    await seedWorkingSets(page, 999);
    await finishButton(page).tap();
    await expect(page).toHaveURL(/\/done$/);
    await expect(ask(page)).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  for (const large of [false, true]) {
    test(`nothing logged: "Discard workout?", Keep going keeps it, Discard goes through Today's Discard with Undo (${large ? 'largest text' : 'normal text'}) @matrix`, async ({ page }) => {
      const errors = watchErrors(page);
      await startEmpty(page);
      const [s] = await active(page);
      if (large) await largestText(page);
      await finishButton(page).tap();
      await expect(ask(page)).toBeVisible();
      await expect(ask(page)).toHaveAttribute('data-ask', 'empty');
      await expect(ask(page).getByRole('heading')).toHaveText('Discard workout?');
      await answersFit(page, ['Discard', 'Keep going']);
      await shotIn(page, SHOTS, shotName('ask-discard', large));
      await doubleTap(page, ask(page).getByRole('button', { name: 'Keep going', exact: true }));
      await expect(ask(page)).toHaveCount(0);
      expect((await active(page)).map((x) => x.id)).toEqual([s!.id]);
      await waitOutCloseGuard(page);
      await finishButton(page).tap();
      await doubleTap(page, ask(page).getByRole('button', { name: 'Discard', exact: true }));
      // Today, with the same toast and Undo as its own Discard.
      await expect(page.getByTestId('toast-text')).toHaveText('Empty workout discarded');
      expect(await active(page)).toHaveLength(0);
      const undo = page.getByRole('button', { name: 'Undo', exact: true });
      await expect(undo).toBeEnabled();
      await undo.tap();
      await expect.poll(async () => (await active(page)).map((x) => x.id)).toEqual([s!.id]);
      expect((await active(page))[0]!.exerciseIds).toEqual(s!.exerciseIds);
      expect(errors).toEqual([]);
    });
  }

  /** A Log whose write failed, held in the durable drafts row (SV3: Discard refuses while it is unresolved). */
  const plantUnsentLog = (page: Page, id: string) =>
    page.evaluate((sid) => {
      const req = indexedDB.open('anygym');
      return new Promise<void>((resolve, reject) => {
        req.onsuccess = () => {
          const tx = req.result.transaction('kv', 'readwrite');
          tx.objectStore('kv').put({ key: 'anygym-drafts', value: JSON.stringify({ [sid]: { 'barbell-back-squat:0': { id: 'm19a-unsent', submitted: 1 } } }), at: Date.now() });
          tx.oncomplete = () => {
            req.result.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
      });
    }, id);

  test('a Log that did not save is something logged: no Discard question, Finish refuses with its own sheet, the workout kept @matrix', async ({ page }) => {
    const errors = watchErrors(page);
    await startEmpty(page);
    const [s] = await active(page);
    await plantUnsentLog(page, s!.id);
    await finishButton(page).tap();
    // Finish refuses as before (SV1/2.0e: its own sheet), never discards.
    await expect(page.getByTestId('unsaved-sheet')).toBeVisible();
    await expect(ask(page)).toHaveCount(0);
    expect((await active(page)).map((x) => x.id)).toEqual([s!.id]);
    expect(errors).toEqual([]);
  });

  test('a Log that fails while the question is open: Discard is refused with words (the Discard rule of Today) and the workout stays @matrix', async ({ page }) => {
    const errors = watchErrors(page);
    await startEmpty(page);
    const [s] = await active(page);
    await finishButton(page).tap();
    await expect(ask(page)).toHaveAttribute('data-ask', 'empty');
    await plantUnsentLog(page, s!.id);
    await ask(page).getByRole('button', { name: 'Discard', exact: true }).tap();
    await expect(page.getByTestId('toast-text')).toContainText('did not save');
    expect((await active(page)).map((x) => x.id)).toEqual([s!.id]);
    await expect(page).toHaveURL(/#\/workout\//);
    expect(errors).toEqual([]);
  });
});

test.describe('M19a bug 2 and SV1: Finish while a set is still saving', () => {
  test.beforeEach(only);

  test('no question in front of it: it says it is still saving, waits, then finishes with that set (SV1 as before) @matrix', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('./');
    await quickWith(page, [['back squat', 'Barbell Back Squat']]);
    const view = exerciseView(page, 'barbell-back-squat');
    await expect(view.getByTestId('set-todo').first()).toBeVisible();
    await navIdle(page);
    if (!(await checkCurrent(view).isEnabled())) {
      await view.getByTestId('weight-cell').first().tap();
      const sheet = page.getByRole('dialog', { name: 'Pick the weight', exact: true });
      await sheet.getByRole('button', { name: 'Done', exact: true }).tap();
      await expect(sheet).toHaveCount(0);
    }
    // Every Log set write waits behind a readwrite transaction held open on the sets store.
    await page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          const w = window as Window & { __m19aHold?: boolean };
          w.__m19aHold = true;
          const req = indexedDB.open('anygym');
          req.onsuccess = () => {
            const store = req.result.transaction('sets', 'readwrite').objectStore('sets');
            let first = true;
            const spin = () => {
              if (first) (first = false), resolve();
              if (w.__m19aHold) store.get('m19a-hold').onsuccess = spin;
            };
            spin();
          };
        }),
    );
    await checkCurrent(view).tap();
    await finishButton(page).tap();
    await expect(page.getByText('Still saving a set. Finishing once it is saved.')).toBeVisible();
    await expect(ask(page)).toHaveCount(0);
    await expect(page).not.toHaveURL(/\/done$/);
    await page.evaluate(() => void ((window as Window & { __m19aHold?: boolean }).__m19aHold = false));
    await expect(page).toHaveURL(/\/done$/);
    await expect(ask(page)).toHaveCount(0);
    expect((await dbAll(page, 'sets')).length).toBe(1);
    expect(await active(page)).toHaveLength(0);
    expect(errors).toEqual([]);
  });
});

test.describe('M19a bug 3: the "Workout saved" Undo works for about 5 seconds', () => {
  test.beforeEach(only);

  /** Finish a whole Day 1 (no question), then Done: Today with "Workout saved · N sets · Undo". */
  async function savedToast(page: Page): Promise<{ id: string; before: ReturnType<typeof pointer>; undo: Locator; shownAt: number }> {
    await startDayAndLogOne(page);
    const before = pointer(await planState(page));
    await seedWorkingSets(page, 999);
    const [s] = await active(page);
    await finishButton(page).tap();
    await expect(page.getByTestId('finish-title')).toBeVisible();
    await page.getByRole('button', { name: 'Done', exact: true }).tap();
    await expect(page.getByTestId('toast-text')).toHaveText(/^Workout saved · \d+ sets$/);
    const shownAt = Date.now();
    return { id: s!.id, before, undo: page.getByRole('button', { name: 'Undo', exact: true }), shownAt };
  }

  test('Undo is tappable within a second and still at 4 s; it opens the workout again and puts the plan back @matrix', async ({ page }) => {
    const errors = watchErrors(page);
    const t = await savedToast(page);
    await expect(t.undo).toBeEnabled({ timeout: 1000 });
    expect(Date.now() - t.shownAt, 'armed within about a second').toBeLessThan(1500);
    await page.waitForTimeout(Math.max(0, t.shownAt + 4000 - Date.now()));
    await expect(t.undo).toBeVisible();
    await expect(t.undo).toBeEnabled();
    await t.undo.tap();
    await expect(page).toHaveURL(new RegExp(`#/workout/${t.id}`));
    expect((await active(page)).map((x) => x.id)).toEqual([t.id]);
    expect(pointer(await planState(page))).toEqual(t.before);
    expect(errors).toEqual([]);
  });

  test('the toast and its Undo go after about 5 seconds, never sooner @matrix', async ({ page }) => {
    const t = await savedToast(page);
    await expect(t.undo).toBeEnabled({ timeout: 1000 });
    await expect(t.undo).toHaveCount(0, { timeout: 8000 });
    const life = Date.now() - t.shownAt;
    expect(life, 'up for about 5 s').toBeGreaterThanOrEqual(4500);
    expect(life).toBeLessThan(7000);
    expect(await active(page)).toHaveLength(0);
  });
});

test.describe('M19a bug 4: the finish count up never overlaps', () => {
  test.beforeEach(only);

  /** The numbers' boxes and each digit's box, every frame of the count up (about 1.6 s). */
  const sample = (page: Page) =>
    page.evaluate(
      () =>
        new Promise<{ widths: Record<string, number[]>; overlaps: string[]; tabular: string[] }>((resolve) => {
          const widths: Record<string, number[]> = {};
          const overlaps: string[] = [];
          const tabular: string[] = [];
          const t0 = performance.now();
          const frame = () => {
            for (const el of Array.from(document.querySelectorAll<HTMLElement>('[data-testid="finish-screen"] [data-seq="stat"] [data-testid]'))) {
              const id = el.dataset.testid!;
              (widths[id] ??= []).push(Math.round(el.getBoundingClientRect().width * 10) / 10);
              const fv = getComputedStyle(el).fontVariantNumeric;
              if (!fv.includes('tabular-nums') && !tabular.includes(id)) tabular.push(id);
              const digits = Array.from(el.querySelectorAll<HTMLElement>('[aria-hidden="true"] > span')).map((d) => d.getBoundingClientRect());
              for (let i = 1; i < digits.length; i++) if (digits[i]!.left < digits[i - 1]!.right - 0.5) overlaps.push(`${id} ${i}`);
            }
            if (performance.now() - t0 < 1600) requestAnimationFrame(frame);
            else resolve({ widths, overlaps, tabular });
          };
          requestAnimationFrame(frame);
        }),
    );

  async function seedDone(page: Page) {
    await page.goto('./');
    const gym = await page.evaluate(
      () =>
        new Promise<string>((resolve) => {
          const req = indexedDB.open('anygym');
          req.onsuccess = () => {
            const q = req.result.transaction('gyms', 'readonly').objectStore('gyms').getAll();
            q.onsuccess = () => resolve((q.result as Array<{ id: string; isActive?: boolean }>).find((g) => g.isActive)?.id ?? '');
          };
        }),
    );
    expect(gym).not.toBe('');
    const start = Date.now() - 2 * 3600_000;
    // 52 sets of 185 x 8 (76,960 lb): a 2 digit count and a 5 digit count side by side.
    const sets = Array.from({ length: 52 }, (_, i) => ({ id: `m19a-c-${i}`, sessionId: 'm19a-count', exerciseId: 'barbell-back-squat', order: i, kind: 'work', uncertain: false, reps: 8, load: bar185 }));
    await dbPut(page, { sessions: [{ id: 'm19a-count', gymId: gym, startedAt: start, endedAt: start + 75 * 60_000, imported: false, exerciseIds: ['barbell-back-squat'] }], sets });
  }

  for (const large of [false, true]) {
    test(`tabular figures, each number as wide all through as when it lands, no digit over another (${large ? 'largest text' : 'normal text'}) @matrix`, async ({ page }) => {
      const errors = watchErrors(page);
      await seedDone(page);
      if (large) {
        // The largest text set before the screen is drawn, so the count up runs at that size.
        await page.goto('./#/history');
        await largestText(page);
      }
      await page.goto('./#/workout/m19a-count/done');
      await expect(page.getByTestId('finish-sets')).toBeAttached();
      if (large) await largestText(page);
      const s = await sample(page);
      expect(s.tabular).toEqual([]);
      expect(s.overlaps).toEqual([]);
      for (const [id, w] of Object.entries(s.widths)) expect(Math.max(...w) - Math.min(...w), `${id} keeps its width while it counts`).toBeLessThanOrEqual(0.5);
      await expect(page.getByTestId('finish-sets')).toHaveText('52');
      await shotIn(page, SHOTS, shotName('count-up', large));
      expect(errors).toEqual([]);
    });
  }

  test('Reduce Motion: the final numbers at once @matrix', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await seedDone(page);
    await page.goto('./#/workout/m19a-count/done');
    await expect(page.getByTestId('finish-sets')).toBeAttached();
    // Each digit strip is at its final digit within two frames of the screen: no roll.
    const moving = await page.evaluate(
      () =>
        new Promise<number>((resolve) =>
          requestAnimationFrame(() =>
            requestAnimationFrame(() => {
              const strips = Array.from(document.querySelectorAll<HTMLElement>('[data-testid="finish-sets"] [aria-hidden="true"] > span'));
              resolve(strips.filter((d) => d.getAnimations({ subtree: true }).length > 0 || getComputedStyle(d, '::before').transitionDuration !== '0s').length);
            }),
          ),
        ),
    );
    expect(moving).toBe(0);
    await expect(page.getByTestId('finish-sets')).toHaveText('52');
  });
});
