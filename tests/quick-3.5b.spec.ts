import { expect, test, type Page } from './fixtures';
import { dbAll, dbPut, shotOn, watchErrors } from './workout-helpers';
import { backToRows, card, deckItems, openTargets, pastIntake, pickTarget, PROFILE, readRows, TARGETS, targetIds, targetRow, targetRows, waitForTargets, type Target } from './helpers/quick';

// PLAN 3.5b (G, Nov 8), rewritten for PLAN Q3a1's target rows below: Quick workout ideas, diverse and full. Four cards that differ by style, each
// with a style chip, the gear it uses, 3 effort dots, the mini muscle map and "N exercises · M
// supersets · ~T min"; a More ideas row that swaps card 4; nothing empty below on an iPhone 15; the
// SE at 130% scrolls cleanly; beginners get an Easy start; Start carries sets, reps, rest and
// supersets into the workout.

// 3.5b round 4 (M9, SPEC 13.1): one vocabulary: "pairs" and "rounds" (never supersets, never "1 circuit").
const META = /^(\d+) exercises? (?:· (\d+) (rounds?|pairs?) )*· ~(\d+) min$/;
const SHOTS = ['iPhone SE', 'iPhone 15'];

async function openQuick(page: Page, minutes = 30) {
  await page.goto(`./#/quick?min=${minutes}`);
  // A fresh visit (the screen reads the log once when it opens).
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Quick workout' })).toBeVisible();
  await waitForTargets(page);
}

// PLAN Q3a1: the eight target rows replaced the style cards and More ideas. Each check below is the
// old one rewritten for the rows: what a row says, what its workout holds, how the screen fits.
const FACE = /^\d+ exercises? · ~(\d+) min$/;

test.describe('Quick workout ideas: diverse and full', () => {
  test('the eight distinct target rows with an honest count line at 15, 30, 45 and 60; the deck bar says pairs and rounds @matrix', async ({ page }) => {
    const errors = watchErrors(page);
    await pastIntake(page);
    await openQuick(page, 30);
    for (const m of [15, 30, 45, 60]) {
      await page.getByTestId(`min-${m}`).tap();
      await expect(page.getByTestId(`min-${m}`)).toHaveAttribute('aria-pressed', 'true');
      await expect(targetRows(page)).toHaveCount(8);
      expect(await targetIds(page)).toEqual([...TARGETS]);
      await expect(page.getByTestId('quick-fewer')).toHaveCount(0);
      const rows = await readRows(page);
      expect(new Set(rows.map((r) => r.title)).size).toBe(8);
      for (const r of rows) {
        if (!r.available) {
          expect(r.missing, `${m} ${r.id}`).toMatch(/^Not enough moves we can show you here for an? .+ workout\.$|does not fit \d+ min here\. Try another time\.$/);
          continue;
        }
        const mm = r.meta.match(FACE);
        expect(mm, `${r.id}: ${r.meta}`).not.toBeNull();
        expect(Number(mm![1]), `${m} ${r.id}`).toBeLessThanOrEqual(m + 2);
      }
      expect(rows.filter((r) => r.available).length, `${m} min`).toBeGreaterThanOrEqual(2);
      for (const t of await targetRows(page).allTextContents()) expect(t).not.toMatch(/superset|circuits?\b/i);
      if (m === 30) await shotOn(page, '3.5b', 'cards-30', SHOTS);
      if (m === 15) await shotOn(page, '3.5b', 'cards-15', ['iPhone 15']);
      if (m === 60) await shotOn(page, '3.5b', 'cards-60', ['iPhone 15']);
    }
    // 3.5b round 4 (M9): one vocabulary, pairs and rounds, in the deck's bar (the card's ⓘ before it).
    await page.getByTestId('min-45').tap();
    await pickTarget(page, 'push');
    await expect(page.getByTestId('curate-meta')).toHaveText(META);
    await expect(page.getByTestId('curate-meta')).toContainText(/ · \d+ pairs? · /);
    await backToRows(page);
    await pickTarget(page, 'full');
    await expect(page.getByTestId('curate-meta')).toContainText(/ · \d+ rounds? · /);
    await expect(page.getByTestId('curate-meta')).not.toContainText(/superset/i);
    expect(errors).toEqual([]);
  });

  // 3.5b: More ideas swapped one card for another style; plan and fresh cards never moved. PLAN Q3a1: every
  // target is a row; with a plan and logged sets the order is fixed while choosing (a new chip moves nothing),
  // Your plan stays on top, every row is a 44 pt button and opens its own deck.
  test('with a plan and logged sets: Your plan on top, the order stays put across the chips, every row opens its own deck @matrix', async ({ page }) => {
    const errors = watchErrors(page);
    await pastIntake(page);
    const gymId = (await dbAll<{ id: string; isActive: boolean }>(page, 'gyms')).find((g) => g.isActive)!.id;
    const at = Date.now() - 4 * 86_400_000;
    const load = { kind: 'stack', unit: 'lb', total: 50 };
    await dbPut(page, {
      planState: [{ id: 'active', planId: 'five-day-split', startedAt: Date.now() - 7 * 86_400_000, weekIndex: 0, nextDayIndex: 1, doneDays: [0] }],
      sessions: [
        { id: 'seed', gymId, startedAt: at, endedAt: at + 3_000_000, imported: false, exerciseIds: ['cable-seated-close-grip-row', 'cable-single-arm-bicep-curl'] },
        { id: 'seed-y', gymId, startedAt: Date.now() - 86_400_000, endedAt: Date.now() - 86_000_000, imported: false, exerciseIds: ['cable-tricep-pushdown'] },
      ],
      sets: [
        // PLAN H2 (SPEC 20.3): 3 working sets per lift, so each one trains its group.
        ...['cable-seated-close-grip-row', 'cable-single-arm-bicep-curl'].flatMap((exerciseId, e) => [0, 1, 2].map((n) => ({ id: `seed-${e * 3 + n}`, sessionId: 'seed', exerciseId, order: e * 3 + n, kind: 'work', uncertain: false, reps: 10, load }))),
        ...[0, 1, 2].map((order) => ({ id: `seed-y-${order}`, sessionId: 'seed-y', exerciseId: 'cable-tricep-pushdown', order, kind: 'work', uncertain: false, reps: 10, load })),
      ],
    });
    await openQuick(page, 30);
    const before = await targetIds(page);
    expect(before[0]).toBe('plan');
    await page.getByTestId('min-45').tap();
    await waitForTargets(page);
    expect(await targetIds(page)).toEqual(before);
    for (const b of await openTargets(page).all()) expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    const titles: string[] = [];
    for (const id of await openTargets(page).evaluateAll((els) => els.map((e) => e.getAttribute('data-target')!))) {
      await pickTarget(page, id as Target);
      titles.push((await page.getByRole('heading', { level: 1 }).textContent())!);
      await backToRows(page);
    }
    // Best for today builds another row's day; every other row its own.
    expect(new Set(titles).size).toBeGreaterThanOrEqual(titles.length - 1);
    expect(errors).toEqual([]);
  });

  test('the screen is full on an iPhone 15: a row sits at the fold, Pick exercises myself is below the rows', async ({ page }, info) => {
    test.skip(info.project.name !== 'iPhone 15', 'the iPhone 15 viewport');
    const errors = watchErrors(page);
    await pastIntake(page);
    await openQuick(page, 30);
    await expect(targetRows(page)).toHaveCount(8);
    const vh = page.viewportSize()!.height;
    const blocks = [];
    for (const l of await targetRows(page).all()) blocks.push((await l.boundingBox())!);
    // Nothing empty below: the content goes past the fold, and the first block that does starts on screen or right at it.
    const last = blocks[blocks.length - 1]!;
    expect(last.y + last.height).toBeGreaterThanOrEqual(vh);
    const atFold = blocks.find((b) => b.y + b.height >= vh)!;
    expect(atFold.y).toBeLessThanOrEqual(vh + 24);
    const myself = (await page.getByTestId('pick-myself').boundingBox())!;
    expect(myself.y).toBeGreaterThanOrEqual(last.y + last.height - 1);
    await shotOn(page, '3.5b', 'fold-30', ['iPhone 15']);
    await page.getByTestId('pick-myself').scrollIntoViewIfNeeded();
    await shotOn(page, '3.5b', 'bottom-30', ['iPhone 15']);
    expect(errors).toEqual([]);
  });

  test('the SE at 130% text: the rows and Pick exercises myself scroll without overlap or clipping', async ({ page }, info) => {
    test.skip(!['iPhone SE', 'iPhone 15'].includes(info.project.name), 'SE and 15');
    const errors = watchErrors(page);
    await pastIntake(page);
    await openQuick(page, 30);
    await page.evaluate(() => (document.documentElement.style.fontSize = '130%'));
    await page.waitForTimeout(250);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    const boxes = [];
    for (const l of await targetRows(page).all()) boxes.push((await l.boundingBox())!);
    boxes.push((await page.getByTestId('pick-myself').boundingBox())!);
    for (let i = 1; i < boxes.length; i++) expect(boxes[i]!.y, `block ${i} overlaps the one above`).toBeGreaterThanOrEqual(boxes[i - 1]!.y + boxes[i - 1]!.height - 1);
    // Nothing in a row spills out of it, and no text is cut with an ellipsis.
    const spill = await targetRows(page).evaluateAll((els) =>
      els.flatMap((e) => {
        const box = e.getBoundingClientRect();
        return Array.from(e.querySelectorAll<HTMLElement>('span'))
          .filter((s) => {
            const b = s.getBoundingClientRect();
            return b.right > box.right + 1 || b.bottom > box.bottom + 1 || b.left < box.left - 1 || s.scrollWidth > s.clientWidth + 1;
          })
          .map((s) => s.textContent ?? '');
      }),
    );
    expect(spill).toEqual([]);
    await page.getByTestId('pick-myself').scrollIntoViewIfNeeded();
    await expect(page.getByTestId('pick-myself')).toBeInViewport({ ratio: 1 });
    await shotOn(page, '3.5b', 'cards-130', ['iPhone SE']);
    expect(errors).toEqual([]);
  });

  // 3.5b: a beginner got an Easy start card. PLAN Q3a1: a beginner gets every row, and no row's workout
  // holds a heavy barbell only lift (3.5b round 4 B3: machines and dumbbells first).
  test('a beginner: every row at every length starts on machines and dumbbells, never a heavy barbell lift @matrix', async ({ page }) => {
    test.setTimeout(120_000);
    const errors = watchErrors(page);
    await pastIntake(page);
    await dbPut(page, { profile: [{ ...PROFILE, intake: { ...PROFILE.intake, experience: 'new' } }] });
    await page.reload();
    await openQuick(page, 15);
    const HEAVY = ['barbell-back-squat', 'Barbell_Bench_Press_-_Medium_Grip', 'barbell-bent-over-row', 'barbell-straight-leg-romanian-deadlift', 'barbell-incline-bench-press', 'overhead-press'];
    for (const m of [15, 30, 45, 60]) {
      await page.getByTestId(`min-${m}`).tap();
      await waitForTargets(page);
      for (const id of await openTargets(page).evaluateAll((els) => els.map((e) => e.getAttribute('data-target')!))) {
        await pickTarget(page, id as Target);
        for (const ex of await deckItems(page)) expect(HEAVY, `${m} ${id} ${ex}`).not.toContain(ex);
        await backToRows(page);
      }
    }
    expect(errors).toEqual([]);
  });

  test('Start from any target row carries its sets, reps, rest and pairs into the workout @matrix', async ({ page }) => {
    test.setTimeout(120_000);
    const errors = watchErrors(page);
    await pastIntake(page);
    // PLAN Q3a1: one row of each kind at 45 (the cards before it): Push (a pair), Full body (a circuit), Legs (straight sets).
    const seen = new Set<string>();
    for (const target of ['push', 'full', 'legs'] as const) {
      await openQuick(page, 45);
      // The deck's bar says the pairs and rounds (the card's ⓘ did).
      await pickTarget(page, target);
      const meta = (await page.getByTestId('curate-meta').textContent())!;
      const id = (await page.evaluate(() => (JSON.parse(sessionStorage.getItem('anygym.quickDeck')!) as { key: string }).key))!;
      seen.add(id);
      const title = (await page.getByRole('heading', { level: 1 }).textContent())!;
      const count = Number(meta.match(/^(\d+)/)![1]);
      const supersets = Number(meta.match(/(\d+) pairs?/)?.[1] ?? 0);
      const rounds = Number(meta.match(/(\d+) rounds?/)?.[1] ?? 0);
      const minutes = Number(meta.match(/~(\d+) min/)![1]);
      // Keep every card: the ready list shows what will start.
      for (let k = 0; k < count; k++) {
        // One Keep per card: wait for each card to be on top (a tap mid fly is one decision).
        await expect(card(page).locator('p').first()).toContainText(`${k + 1} of ${count}`);
        await page.getByTestId('deck-keep').tap();
      }
      await expect(page.getByTestId('ready-list').locator('li')).toHaveCount(count);
      const lines = await page.getByTestId('ready-list').locator('li').allTextContents();
      await page.getByTestId('quick-start').tap();
      await expect(page.getByTestId('check-current')).toBeVisible();
      type S = { id: string; endedAt?: number; quickStyle?: string; exerciseIds: string[]; targets: Record<string, { sets: number; restSec: number; reps?: unknown; seconds?: unknown; pair?: { group: number; size: number } }> };
      const s = (await dbAll<S>(page, 'sessions')).find((x) => x.endedAt === undefined)!;
      expect(s.quickStyle).toMatch(/^(focus:[\w-]+|circuit(:[\w-]+)?)$/);
      expect(s.exerciseIds).toHaveLength(count);
      const groups = new Map<number, number>();
      s.exerciseIds.forEach((ex, k) => {
        const t = s.targets[ex]!;
        expect(t.sets).toBeGreaterThan(0);
        expect(t.restSec).toBeGreaterThan(0);
        expect(t.reps !== undefined || t.seconds !== undefined).toBe(true);
        // The ready list showed these sets.
        expect(lines[k]).toContain(`${t.sets} ${t.sets === 1 ? 'set' : 'sets'} ×`);
        if (t.pair) groups.set(t.pair.group, t.pair.size);
      });
      expect([...groups.values()].filter((n) => n === 2)).toHaveLength(supersets);
      const circuits = [...groups.values()].filter((n) => n >= 3).length;
      // A card says rounds exactly when it holds a circuit.
      expect(circuits > 0).toBe(rounds > 0);
      // The day list groups them and shows the card's own estimate.
      await page.getByRole('button', { name: /Back to the list|Back/ }).first().tap();
      await expect(page.getByTestId('workout-meta')).toContainText(`~${minutes} min`);
      // 3.5b round 4 (P15): the day list header carries the workout's own title (the deck's).
      await expect(page.getByTestId('workout-title')).toHaveText(title);
      await expect(page.getByTestId('pair-group')).toHaveCount(supersets + circuits);
      // M8: the rest is said once per group ("Rest 60 s after each round"), never on its rows.
      for (const g of await page.getByTestId('pair-group').all()) {
        await expect(g.getByTestId('group-rest')).toHaveText(/^Rest \d+ s after each round$/);
        await expect(g.getByText(/^\d+ s rest$/)).toHaveCount(0);
      }
      if (circuits) await expect(page.getByTestId('pair-group').first()).toContainText(/Circuit: \d+ rounds?, one after another|Pair: back to back/);
      // Done with this one: end it so the next card can start.
      await dbPut(page, { sessions: [{ ...s, endedAt: Date.now() }] });
    }
    expect(seen.size).toBe(3);
    expect(errors).toEqual([]);
  });

  test('3.5b round 3: the Classic 5 Day Split day 2 at 30 min starts with exactly the card: same rows, same minutes @matrix', async ({ page }) => {
    const errors = watchErrors(page);
    await pastIntake(page);
    await dbPut(page, { planState: [{ id: 'active', planId: 'five-day-split', startedAt: Date.now() - 7 * 86_400_000, weekIndex: 0, nextDayIndex: 1, doneDays: [0] }] });
    await openQuick(page, 30);
    // PLAN Q3a1: Your plan, the row on top.
    const plan = targetRow(page, 'plan');
    await expect(plan).toBeVisible();
    const meta = (await plan.getByTestId('concept-meta').textContent())!;
    const count = Number(meta.match(/^(\d+)/)![1]);
    const minutes = Number(meta.match(/~(\d+) min/)![1]);
    expect(minutes).toBeLessThanOrEqual(30);
    await pickTarget(page, 'plan');
    const names: string[] = [];
    for (let k = 0; k < count; k++) {
      await expect(card(page).locator('p').first()).toContainText(`${k + 1} of ${count}`);
      names.push((await page.getByTestId('deck-name').textContent())!);
      await page.getByTestId('deck-keep').tap();
    }
    await page.getByTestId('quick-start').tap();
    await expect(page.getByTestId('check-current')).toBeVisible();
    await page.getByRole('button', { name: /Back to the list|Back/ }).first().tap();
    // Exactly the card's exercises (never a curated pair's other half at a default 3 × 8 to 12).
    await expect(page.locator('[data-testid^="row-"]')).toHaveCount(count);
    for (const n of names) await expect(page.locator('[data-testid^="row-"]').filter({ hasText: n })).toHaveCount(1);
    await expect(page.getByTestId('workout-meta')).toContainText(`~${minutes} min`);
    await shotOn(page, '3.5b', 'plan-daylist-30', SHOTS);
    expect(errors).toEqual([]);
  });

  test('3.5b round 4 (B1): the hotel preset at 30 min: each row that opens one fits the minutes, the others say why @matrix', async ({ page }) => {
    const errors = watchErrors(page);
    await pastIntake(page, ['dumbbells', 'adjustable_bench', 'cable_station', 'treadmill', 'bike']);
    await openQuick(page, 30);
    for (const r of await readRows(page)) {
      if (!r.available) {
        expect(r.missing, r.id).not.toBe('');
        continue;
      }
      // PLAN Q3a1 call: a row shows its workout as built, with its real minutes (never padded).
      expect(Number(r.meta.match(FACE)![1]), r.id).toBeLessThanOrEqual(32);
    }
    await expect(page.getByText('All this gym can do')).toHaveCount(0);
    await expect(page.getByTestId('quick-fewer')).toHaveCount(0);
    await shotOn(page, '3.5b/round4', 'hotel-30', ['iPhone 15']);
    expect(errors).toEqual([]);
  });

  test('3.5b round 4 (B2, B3): a brand new lifter with knees on Go easy on: no loaded squat, lunge or leg extension in any row, and Legs opens or says why @matrix', async ({ page }) => {
    test.setTimeout(120_000);
    const errors = watchErrors(page);
    await pastIntake(page);
    await dbPut(page, { profile: [{ ...PROFILE, intake: { ...PROFILE.intake, experience: 'new', easyOn: ['knees'] } }] });
    await page.reload();
    await openQuick(page, 30);
    const legs = (await readRows(page)).find((r) => r.id === 'legs')!;
    if (!legs.available) expect(legs.missing).not.toBe('');
    await shotOn(page, '3.5b/round4', 'beginner-knees-30', ['iPhone 15']);
    const ids = await openTargets(page).evaluateAll((els) => els.map((e) => e.getAttribute('data-target')!));
    for (const id of ids) {
      await openQuick(page, 30);
      await pickTarget(page, id as Target);
      await page.getByTestId('quick-start').tap();
      // The first move may ask once how it is loaded (a machine press): the day list is read either way.
      await expect(page).toHaveURL(/#\/workout\/[^/]+\/[^/]+$/);
      type O = { id: string; endedAt?: number };
      const open = (await dbAll<O>(page, 'sessions')).find((x) => x.endedAt === undefined)!;
      await page.goto(`./#/workout/${open.id}`);
      await expect(page.getByTestId('workout-title')).toBeVisible();
      const names = await page.locator('[data-testid^="row-"]').allTextContents();
      for (const n of names) expect(n.replace(/bodyweight squat/gi, ''), id).not.toMatch(/leg extension|squat|lunge/i);
      type S = { id: string; endedAt?: number };
      const s = (await dbAll<S>(page, 'sessions')).find((x) => x.endedAt === undefined)!;
      await dbPut(page, { sessions: [{ ...s, endedAt: Date.now() }] });
    }
    expect(errors).toEqual([]);
  });

  test('3.5b round 4: a full gym at 30 and 60 on the 15, and the SE at 130%: every chip label whole @matrix', async ({ page }, info) => {
    const errors = watchErrors(page);
    await pastIntake(page);
    await openQuick(page, 30);
    await shotOn(page, '3.5b/round4', 'full-30', ['iPhone 15']);
    await page.getByTestId('min-60').tap();
    await expect(targetRows(page)).toHaveCount(8);
    await shotOn(page, '3.5b/round4', 'full-60', ['iPhone 15']);
    await page.evaluate(() => (document.documentElement.style.fontSize = '130%'));
    await page.waitForTimeout(250);
    // M11: no minute chip label is cut.
    for (const m of [15, 30, 45, 60]) {
      const cut = await page.getByTestId(`min-${m}`).evaluate((b) => b.scrollWidth > b.clientWidth + 1);
      expect(cut, `${m} min chip on ${info.project.name}`).toBe(false);
    }
    // P13: "· ~T min" is never split from its dot: a row's count line is one line.
    for (const el of await page.getByTestId('concept-meta').all()) {
      const lines = await el.evaluate((e) => {
        const r = document.createRange();
        r.selectNodeContents(e);
        return new Set(Array.from(r.getClientRects()).map((q) => Math.round(q.top))).size;
      });
      expect(lines, await el.textContent() ?? '').toBe(1);
    }
    await page.getByTestId('min-30').tap();
    await shotOn(page, '3.5b/round4', 'cards-30-130', ['iPhone SE']);
    expect(errors).toEqual([]);
  });

  test('3.5b round 4 shots: SE, 15 and Pro Max at 100% and 130%, no history: the eight rows, nothing clipped', async ({ page }, info) => {
    const errors = watchErrors(page);
    const all = ['iPhone SE', 'iPhone 15', 'iPhone 17 Pro Max'];
    await pastIntake(page);
    await openQuick(page, 30);
    await expect(targetRows(page)).toHaveCount(8);
    await shotOn(page, '3.5b/round4', 'quick-30-100', all);
    for (const scale of ['100%', '130%']) {
      await page.evaluate((v) => (document.documentElement.style.fontSize = v), scale);
      await page.waitForTimeout(250);
      for (const m of [15, 30, 45, 60]) expect(await page.getByTestId(`min-${m}`).evaluate((b) => b.scrollWidth > b.clientWidth + 1), `${m} at ${scale} on ${info.project.name}`).toBe(false);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    }
    await shotOn(page, '3.5b/round4', 'quick-30-130', all);
    await page.getByTestId('pick-myself').scrollIntoViewIfNeeded();
    await shotOn(page, '3.5b/round4', 'quick-30-130-bottom', all);
    expect(errors).toEqual([]);
  });
});
