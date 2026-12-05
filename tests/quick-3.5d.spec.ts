import { expect, test, type Page } from './fixtures';
import { checkCurrent, checkNext, dbAll, dbPut, exerciseView, loggedRows, quickWith, shotOn } from './workout-helpers';
import { backToRows, card, openTargets, pastIntake, pickTarget, targetRow, waitForTargets, type Target } from './helpers/quick';
import { lastTimeNow } from './helpers/last-time';

// PLAN 3.5d: logging and Quick deck fixes. LAST TIME lines up by work set number and is – on warm up
// rows (set 1 keeps its last time after warm ups are logged); a warm up starts no rest timer; a More
// ideas tap scrolls the new card into view and glows once; the next member of a pair is a button in
// the bottom bar; the meta line never starts a line with a dot.

const DAY = 86_400_000;
const BAR185 = { kind: 'barbell', unit: 'lb', total: 185, barWeight: 45, perSide: [45, 25] };

async function seedHistory(page: Page) {
  await page.goto('./');
  await expect.poll(async () => (await dbAll(page, 'gyms')).length).toBeGreaterThan(0);
  const gym = (await dbAll<{ id: string; isActive: boolean }>(page, 'gyms')).find((g) => g.isActive)!;
  const startedAt = Date.now() - 3 * DAY;
  await dbPut(page, {
    sessions: [{ id: 'seed-s1', gymId: gym.id, startedAt, endedAt: startedAt + 3_600_000, imported: false, exerciseIds: ['barbell-back-squat'] }],
    sets: [0, 1, 2].map((i) => ({ id: `seed-s1-${i}`, sessionId: 'seed-s1', exerciseId: 'barbell-back-squat', order: i, kind: 'work', reps: 10 - i, load: BAR185, uncertain: false })),
    profile: [{ id: 'me', defaultUnit: 'lb', createdAt: 1, intakeDoneAt: 1, intake: { experience: '3y' } }],
  });
}

test.describe('3.5d logging', () => {
  test('LAST TIME is by work set: – on warm up rows, set 1 keeps its last time after logging, no rest after a warm up', async ({ page }) => {
    await seedHistory(page);
    await quickWith(page, [['back squat', 'Barbell Back Squat']]);
    const view = exerciseView(page, 'barbell-back-squat');
    const todo = view.getByTestId('set-todo');
    await expect(todo.getByTestId('weight-cell')).toHaveText(['45', '90', '140', '185', '185', '185']);
    // Since M17 one line lists last time's work sets and the current row's copy button names its own set:
    // a warm up row has none ("–"), the first working set has the first of them.
    await expect(view.getByTestId('set-last')).toContainText('185 lb × 10, 9, 8');
    expect(await lastTimeNow(view)).toBe('–');
    await shotOn(page, '3.5d', 'last-time-before', ['iPhone 15', 'iPhone SE']);
    // Log the three warm ups: no rest timer after any of them.
    for (let i = 1; i <= 3; i++) {
      expect(await lastTimeNow(view)).toBe('–');
      await checkNext(page, view, i);
      await expect(loggedRows(view)).toHaveCount(i);
    }
    await page.waitForTimeout(500);
    await expect(page.getByTestId('rest-timer')).toHaveCount(0);
    const loggedLast = (i: number) => loggedRows(view).nth(i).getByRole('button', { name: /Edit/ }).locator('span').first().innerText();
    // 3.5g: the three finished warm ups fold into one row; Show brings them back to read.
    await expect(view.getByTestId('warmups-done')).toHaveText(/3 warm ups done/);
    await view.getByTestId('warmups-done').getByRole('button').tap();
    expect(await Promise.all([0, 1, 2].map(loggedLast))).toEqual(['–', '–', '–']);
    // Set 1 (the first working set) still shows its own last time, after logging it too.
    expect(await lastTimeNow(view)).toBe('185 × 10');
    await checkNext(page, view, 4);
    await expect(loggedRows(view)).toHaveCount(4);
    expect(await loggedLast(3)).toBe('185 × 10');
    await expect.poll(() => lastTimeNow(view)).toBe('185 × 9');
    await expect(page.getByTestId('rest-timer')).toBeVisible();
    await shotOn(page, '3.5d', 'last-time-after', ['iPhone 15', 'iPhone SE']);
  });
});

test.describe('3.5d round 3 logging', () => {
  test('All done counts work sets only: 3 warm ups and 3 work sets read "All 3 sets done"', async ({ page }) => {
    await seedHistory(page);
    await quickWith(page, [['back squat', 'Barbell Back Squat']]);
    const view = exerciseView(page, 'barbell-back-squat');
    for (let i = 1; i <= 6; i++) {
      await checkNext(page, view, i);
      await expect(loggedRows(view)).toHaveCount(i);
    }
    await expect(view.getByTestId('set-todo')).toHaveCount(0);
    await expect(view.getByTestId('set-target')).toHaveText('All 3 sets done');
  });
});

test.describe('3.5d Quick', () => {
  // PLAN Q3a1: More ideas went with the style cards; every workout is a row now. Rewritten for the row
  // that replaced it: a row low in the list scrolls into view whole, names its target, answers the
  // press and opens its own deck; Back brings the list back with that row in view.
  test('a row low in the list scrolls into view whole, names its target, answers the press and opens its deck', async ({ page }) => {
    await pastIntake(page);
    await page.goto('./#/quick?min=30');
    await waitForTargets(page);
    const id = (await openTargets(page).evaluateAll((els) => els.map((e) => e.getAttribute('data-target')!))).at(-1)! as Target;
    const row = targetRow(page, id);
    await shotOn(page, '3.5d', 'more-before', ['iPhone 15', 'iPhone SE']);
    await row.scrollIntoViewIfNeeded();
    await expect.poll(async () => {
      const b = await row.boundingBox();
      const h = page.viewportSize()!.height;
      return !!b && b.y >= 0 && b.y + b.height <= h + 1;
    }).toBe(true);
    await expect(row.getByTestId('concept-title')).not.toHaveText('');
    await page.waitForTimeout(300);
    // Where the row rests before the tap: Back brings the list back to the same place (no jump).
    const rest = (await row.boundingBox())!;
    const scrollTop = () => row.evaluate((e) => e.closest<HTMLElement>('[data-scroller]')!.scrollTop);
    const top = await scrollTop();
    await row.hover();
    await page.mouse.down();
    await expect(row).toHaveAttribute('data-pressed', 'true');
    await page.mouse.up();
    await expect(card(page)).toBeVisible();
    await shotOn(page, '3.5d', 'more-after', ['iPhone 15', 'iPhone SE']);
    await backToRows(page);
    // The list's scroll is put back at once (the shorter deck had clamped it), and once the fold back
    // has settled the row is whole on screen exactly where it was before the tap.
    expect(await scrollTop()).toBe(top);
    await expect.poll(async () => {
      const r = await row.boundingBox();
      return !!r && r.y >= 0 && r.y + r.height <= page.viewportSize()!.height + 1 && Math.abs(r.y - rest.y) <= 1 && Math.abs(r.height - rest.height) <= 1;
    }).toBe(true);
    // The press goes after a beat.
    await expect(row).not.toHaveAttribute('data-pressed', 'true', { timeout: 3000 });
  });

  test('no note under the cards', async ({ page }) => {
    await pastIntake(page, ['dumbbells', 'adjustable_bench']);
    await page.goto('./#/quick?min=30');
    // PLAN Q3a1: the rows, and no line of its own under them (each row says its own reason).
    await waitForTargets(page);
    await expect(page.getByTestId('quick-fewer')).toHaveCount(0);
    await expect(page.getByTestId('quick-nofit')).toHaveCount(0);
  });

  test('the new style names, and a meta line that never starts a line with a dot', async ({ page }) => {
    await pastIntake(page);
    for (const m of [15, 30]) {
      await page.goto(`./#/quick?min=${m}`);
      await waitForTargets(page);
      const titles = await page.getByTestId('concept-title').allTextContents();
      expect(titles.join('|')).not.toMatch(/Superset pump|finisher/);
      // PLAN Q3a1: a row's count line ("6 exercises · ~28 min") is one line: no line can start with a dot and ~T min never splits.
      const lines = await page.getByTestId('concept-meta').evaluateAll((els) =>
        els.map((e) => {
          const r = document.createRange();
          r.selectNodeContents(e);
          return { text: e.textContent ?? '', tops: new Set(Array.from(r.getClientRects()).map((q) => Math.round(q.top))).size };
        }),
      );
      for (const l of lines) {
        expect(l.text.trim().startsWith('·'), l.text).toBe(false);
        expect(l.tops, l.text).toBe(1);
      }
    }
    await shotOn(page, '3.5d', 'meta-line', ['iPhone SE', 'iPhone 15']);
  });

  test('inside a pair, Next in the pair is a button in the bottom bar after a set', async ({ page }) => {
    test.setTimeout(120_000);
    await pastIntake(page);
    // PLAN Q3a1: the Push row at 45 holds a pair (the pump card before it); the workout opens on its first member.
    await page.goto('./#/quick?min=45');
    await waitForTargets(page);
    await pickTarget(page, 'push');
    const items = await page.evaluate(() => (JSON.parse(sessionStorage.getItem('anygym.quickDeck')!) as { deck: { items: { id: string; group?: number }[] } }).deck.items);
    const paired = items.find((it, i) => it.group !== undefined && items.slice(i + 1).some((o) => o.group === it.group))!;
    expect(paired, JSON.stringify(items)).toBeDefined();
    await page.getByTestId('quick-start').tap();
    await expect(page.getByTestId('exercise-view').or(page.locator('[data-testid^="exercise-"]')).first()).toBeVisible();
    type S = { id: string; endedAt?: number; exerciseIds: string[] };
    const sess = (await dbAll<S>(page, 'sessions')).find((x) => x.endedAt === undefined)!;
    // Weights from last time, so the first tap logs a set (a first time lift asks for a weight).
    const gymId = (await dbAll<{ id: string; isActive: boolean }>(page, 'gyms')).find((g) => g.isActive)!.id;
    const start = Date.now() - 6 * DAY;
    // PLAN D0: G's approved catalog moves (Dumbbell_Shoulder_Press) have capitals: matched either way.
    const loadOf = (id: string) => (/^single-arm/i.test(id) ? { kind: 'single', unit: 'lb', total: 30 } : /dumbbell|kettlebell/i.test(id) ? { kind: 'dumbbell_each', unit: 'lb', total: 20 } : /^barbell|^hip-thrust|^deadlift|^overhead-press/.test(id) ? { kind: 'barbell', unit: 'lb', total: 95, barWeight: 45, perSide: [25] } : { kind: 'stack', unit: 'lb', total: 50, stackValue: 50 });
    await dbPut(page, {
      sessions: [{ id: 'seed-loads', gymId, startedAt: start, endedAt: start + 3_000_000, imported: false, exerciseIds: sess.exerciseIds }],
      sets: sess.exerciseIds.map((id, i) => ({ id: `seed-loads-${i}`, sessionId: 'seed-loads', exerciseId: id, order: i, kind: 'work', uncertain: false, reps: 10, load: loadOf(id) })),
    });
    await page.goto(`./#/workout/${sess.id}/${encodeURIComponent(paired.id)}`);
    await page.reload();
    await expect(checkCurrent(page)).toBeVisible();
    await expect(page.getByTestId('group-next')).toHaveCount(0);
    // PLAN D0: the pump card can open on a dumbbell press now (G approved its demo), which gets a warm
    // up set first: that one is logged first and never offers the pair's next move.
    if ((await page.getByRole('button', { name: /^Warm up set/ }).count()) > 0) {
      await checkCurrent(page).tap();
      await expect(page.getByRole('button', { name: /^Set 1, Warm up: .* Edit$/ })).toBeVisible();
      await expect(page.getByTestId('group-next')).toHaveCount(0);
    }
    // M17 double tap guard: after a warm up the next ✓ is under the last one's spot; checkNext waits it out.
    await checkNext(page, page.locator('body'), (await page.getByRole('button', { name: /^Set 1, Warm up: .* Edit$/ }).count()) > 0 ? 2 : 1);
    const next = page.getByTestId('group-next');
    await expect(next).toBeVisible();
    await expect(next).toContainText('Next in the pair:');
    const box = (await next.boundingBox())!;
    const vh = page.viewportSize()!.height;
    // In the bottom bar: inside the last 100 pt of the screen, at least 48 pt tall.
    expect(box.y + box.height).toBeGreaterThan(vh - 100);
    expect(box.height).toBeGreaterThanOrEqual(48);
    await shotOn(page, '3.5d', 'pair-next', ['iPhone 15', 'iPhone SE']);
    await next.tap();
    await expect(page.getByTestId('group-next')).toHaveCount(0);
  });
});
