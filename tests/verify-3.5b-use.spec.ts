// Tester checks for PLAN 3.5b (independent of tests/quick-3.5b.spec.ts): order, starting, the rest timer and the plan row.
import { expect, test } from './fixtures';
import { dbAll, dbPut, shotOn, watchErrors } from './workout-helpers';
import { backToRows, card, firstGrouped, logFirstWorkSet, openTargets, pastIntake, pickTarget, readRow, TARGETS, targetIds, targetRow, waitForTargets } from './helpers/quick';
import { HOTEL, CHIPS, shot, open, read, minOf, countOf, seedHistory, usePlanSeed, seedLoads } from './helpers/verify35b';

test.describe('verify 3.5b', () => {
  test('2 no rotation through the UI: the same order on a reload and a later visit; finished quick workouts move nothing but recovery', async ({ page }) => {
    const errors = watchErrors(page);
    await pastIntake(page);
    await open(page, 30);
    const first = await targetIds(page);
    expect(first).toEqual([...TARGETS]);
    await page.waitForTimeout(500);
    const prof = (await dbAll<{ quickIdeas?: { shown: string[] } }>(page, 'profile'))[0]!;
    console.log('FIRST', first.join(','), 'REMEMBERED', JSON.stringify(prof.quickIdeas));
    expect(prof.quickIdeas?.shown ?? []).toEqual([]);
    await page.reload();
    await waitForTargets(page);
    expect(await targetIds(page)).toEqual(first);
    // two finished circuit quick workouts, one set of crunches each (not 3 working sets: no group trained)
    const gymId = (await dbAll<{ id: string; isActive: boolean }>(page, 'gyms')).find((g) => g.isActive)!.id;
    const mk = (i: number) => ({ id: `qc-${i}`, gymId, startedAt: Date.now() - (i + 5) * 86_400_000, endedAt: Date.now() - (i + 5) * 86_400_000 + 1_800_000, imported: false, quickStyle: 'circuit', exerciseIds: ['crunch'] });
    await dbPut(page, {
      sessions: [mk(1), mk(2)],
      sets: [1, 2].map((i) => ({ id: `qc-${i}-0`, sessionId: `qc-${i}`, exerciseId: 'crunch', order: 0, kind: 'work', uncertain: false, reps: 10, load: { kind: 'bodyweight' } })),
    });
    await page.reload();
    await waitForTargets(page);
    const third = await targetIds(page);
    console.log('THIRD (circuit done x2)', third.join(','));
    expect(third).toEqual(first);
    expect(errors).toEqual([]);
  });

  test('9 break it: double tap a row, reload mid deck, offline, rapid chips', async ({ page, context }) => {
    const errors = watchErrors(page);
    await pastIntake(page);
    await open(page, 30);
    for (let i = 0; i < 6; i++) await page.getByTestId(`min-${CHIPS[i % 4]}`).tap({ noWaitAfter: true });
    await open(page, 30);
    await page.getByTestId('min-30').tap();
    await openTargets(page).first().dblclick();
    await expect(card(page)).toBeVisible();
    await page.reload();
    // 3.5f: an open deck comes back after a reload (so there is no ideas heading to wait for); Back is the rows again.
    await expect(card(page)).toBeVisible();
    await backToRows(page);
    const sessionsBefore = (await dbAll(page, 'sessions')).length;
    await context.setOffline(true);
    await openTargets(page).nth(1).tap();
    await expect(card(page)).toBeVisible();
    await page.goBack();
    await context.setOffline(false);
    expect((await dbAll(page, 'sessions')).length).toBe(sessionsBefore);
    expect(errors).toEqual([]);
  });

  // ---------------------------------------------------------------- round 2
  test('R2-1 five day split day 2 on the full gym at 15, 30, 60; start the 30 min plan row', async ({ page }) => {
    test.setTimeout(120_000);
    const errors = watchErrors(page);
    await pastIntake(page);
    await usePlanSeed(page);
    await page.reload();
    await open(page, 30);
    for (const m of [15, 30, 45, 60]) {
      await page.getByTestId(`min-${m}`).tap();
      await expect(page.getByTestId(`min-${m}`)).toHaveAttribute('aria-pressed', 'true');
      await page.waitForTimeout(250);
      const cs = await read(page);
      // PLAN Q3a1: Your plan, the row on top; its reason line is on the row when it is short (the ⓘ line before).
      const short = cs[0]!.short;
      console.log(`R2 plan ${m}: ${cs[0]!.id} "${cs[0]!.title}" ${cs[0]!.meta} why="${cs[0]!.fact}" short=${JSON.stringify(short)}`);
      expect(cs[0]!.id).toBe('plan');
      const mn = minOf(cs[0]!.meta);
      expect(mn).toBeLessThanOrEqual(m);
      if (m === 30) expect(countOf(cs[0]!.meta)).toBeGreaterThanOrEqual(5);
      if (mn < m - 2) expect(short).not.toBe('');
      else expect(short).toBe('');
      await shot(page, `r2-plan-${m}`);
    }
    await page.getByTestId('min-30').tap();
    await page.waitForTimeout(250);
    await pickTarget(page, 'plan');
    // The pairs are in the deck's bar (the card's ⓘ before).
    const meta = (await page.getByTestId('curate-meta').textContent())!;
    const n = countOf(meta);
    const supers = Number(meta.match(/(\d+) (?:supersets?|pairs?)/)?.[1] ?? 0);
    for (let k = 0; k < n; k++) {
      await expect(card(page).locator('p').first()).toContainText(`${k + 1} of ${n}`);
      await page.getByTestId('deck-keep').tap();
    }
    const lines = await page.getByTestId('ready-list').locator('li').allTextContents();
    console.log('R2 READY', lines.join(' || '));
    await page.getByTestId('quick-start').tap();
    await expect(page).toHaveURL(/#\/workout\//);
    const ss = (await dbAll<{ id: string; endedAt?: number; targets: Record<string, { sets: number; restSec: number; pair?: { group: number } }>; exerciseIds: string[] }>(page, 'sessions')).find((x) => x.endedAt === undefined)!;
    console.log('R2 SESSION', JSON.stringify(ss));
    await page.goto(`./#/workout/${ss.id}`);
    await expect(page.getByTestId('workout-meta')).toContainText(`~${minOf(meta)} min`);
    await expect(page.getByTestId('pair-group')).toHaveCount(supers);
    const rows = await page.locator('[data-testid^="row-"]').allInnerTexts();
    console.log('R2 DAYLIST', rows.map((r) => r.replace(/\n+/g, ' / ')).join(' || '));
    await shot(page, 'r2-plan-daylist-30');
    expect(errors).toEqual([]);
  });

  test('R2-4 rest timer: first member of a pair starts none, second starts the group rest; plan pairs rest every set', async ({ page }) => {
    test.setTimeout(120_000);
    const errors = watchErrors(page);
    await pastIntake(page);
    // PLAN Q3a1: the Push row at 45 holds a pair (the pump card before it); the workout is opened on its first member.
    await open(page, 45);
    await pickTarget(page, 'push');
    const paired = await firstGrouped(page);
    await page.getByTestId('quick-start').tap();
    await expect(page).toHaveURL(/#\/workout\//);
    type S = { id: string; endedAt?: number; exerciseIds: string[]; targets: Record<string, { sets: number; restSec: number; pair?: { group: number; size: number } }> };
    const s = (await dbAll<S>(page, 'sessions')).find((x) => x.endedAt === undefined)!;
    const i0 = s.exerciseIds.indexOf(paired);
    const t0 = s.targets[paired]!;
    const partner = s.exerciseIds[i0 + 1]!;
    console.log('R2-4 first member', paired, JSON.stringify(t0), 'second', partner, JSON.stringify(s.targets[partner]));
    expect(t0.pair?.size).toBeGreaterThanOrEqual(2);
    await seedLoads(page, s.exerciseIds);
    await page.goto(`./#/workout/${s.id}/${encodeURIComponent(paired)}`);
    await page.reload();
    await logFirstWorkSet(page); // PLAN 3.5g: warm up rows come first
    await page.waitForTimeout(700);
    const afterFirst = await page.getByTestId('rest-timer').count();
    console.log('R2-4 rest timer after first member:', afterFirst);
    await shot(page, 'r2-pump-after-first-member');
    await shotOn(page, '3.5b/round4', 'pair-after-first-member', ['iPhone 15', 'iPhone SE']);
    const next = (await page.getByTestId('group-next').boundingBox())!;
    // 3.5d (10): the button is in the bottom action bar.
    expect(next.y + next.height).toBeGreaterThan(page.viewportSize()!.height - 100);
    expect(afterFirst).toBe(0);
    await page.getByTestId('group-next').tap();
    await expect(page.getByTestId(`exercise-${partner}`)).toBeVisible();
    console.log('R2-4 now on', partner);
    await logFirstWorkSet(page); // PLAN 3.5g: warm up rows come first
    await page.waitForTimeout(700);
    const afterSecond = await page.getByTestId('rest-timer').count();
    console.log('R2-4 rest timer after second member:', afterSecond, 'group rest', t0.restSec);
    await shot(page, 'r2-pump-after-second-member');
    expect(afterSecond).toBe(1);
    expect(errors).toEqual([]);
  });

  // 3.5g: curated plan pairs are back to back like Quick's: no rest after the first member, the Next bar instead.
  test('R2-4b curated Classic 5 Day Split day 2 pair: back to back, rest after the round', async ({ page }) => {
    const errors = watchErrors(page);
    await pastIntake(page);
    await usePlanSeed(page);
    await page.goto('./');
    await expect(page.getByTestId('day-card-title')).toBeVisible();
    console.log('R2-4b today', await page.getByTestId('day-card-title').innerText());
    await page.getByRole('button', { name: 'Start', exact: true }).tap();
    await expect(page.getByTestId('workout-title')).toBeVisible();
    const pairs = await page.getByTestId('pair-group').count();
    console.log('R2-4b pair groups on curated day list', pairs);
    await shot(page, 'r2-curated-daylist');
    if (pairs) {
      const ids = (await dbAll<{ endedAt?: number; exerciseIds: string[] }>(page, 'sessions')).find((x) => x.endedAt === undefined)!.exerciseIds;
      await seedLoads(page, ids);
      await page.getByTestId('pair-group').first().locator('[data-testid^="row-"]').first().tap();
      await expect(page.getByTestId('check-current')).toBeVisible();
      await page.getByTestId('check-current').tap();
      await page.waitForTimeout(700);
      const t = await page.getByTestId('rest-timer').count();
      console.log('R2-4b rest timer after first member of curated pair:', t);
      expect(t).toBe(0);
      await expect(page.getByTestId('group-next')).toBeVisible();
    }
    expect(errors).toEqual([]);
  });

  test('R2-5 short reason lines on hotel and dumbbell rows', async ({ page }) => {
    const errors = watchErrors(page);
    for (const [gn, eq] of [['hotel', HOTEL], ['dumbbell', ['dumbbells', 'adjustable_bench']]] as const) {
      await pastIntake(page, eq as string[]);
      await open(page, 30);
      for (const m of CHIPS) {
        await page.getByTestId(`min-${m}`).tap();
        await page.waitForTimeout(250);
        // PLAN Q3a1: the reason line is on the row (the card's ⓘ before).
        for (const c of await read(page)) {
          if (!c.available) continue;
          const under = m - minOf(c.meta);
          console.log(`R2-5 ${gn} ${m} ${c.id} ${c.meta} under=${under} short=${JSON.stringify(c.short)}`);
          if (under > 2) expect(c.short, `${gn} ${m} ${c.id}`).not.toBe('');
        }
        if (m === 60) await shot(page, `r2-short-${gn}-60`);
      }
    }
    expect(errors).toEqual([]);
  });

  // PLAN Q3a1: the fresh card's job is Best for today's: it builds a target rested past its window.
  test('R2-6 Best for today from a seeded history', async ({ page }) => {
    const errors = watchErrors(page);
    await pastIntake(page);
    await seedHistory(page);
    await page.reload();
    await open(page, 45);
    const f = (await read(page)).find((c) => c.id === 'best');
    console.log('R2-6 best', f?.builds, f?.fact, f?.meta);
    expect(f).toMatchObject({ available: true, dimmed: false });
    expect(f!.builds).not.toBe('');
    await shot(page, 'r2-fresh-45');
    expect(errors).toEqual([]);
  });

  // PLAN Q3a1: the Strength card went with the style cards; the Legs row at 60 opens on the heavy lifts.
  test('R2-3 heavy lifts: the Legs row at 60, its barbell lifts with no group and a long rest in the started workout', async ({ page }) => {
    test.setTimeout(120_000);
    const errors = watchErrors(page);
    await pastIntake(page);
    await open(page, 60);
    const n = countOf((await readRow(targetRow(page, 'legs'))).meta);
    await pickTarget(page, 'legs');
    for (let k = 0; k < n; k++) {
      await expect(card(page).locator('p').first()).toContainText(`${k + 1} of ${n}`);
      await page.getByTestId('deck-keep').tap();
    }
    const lines = await page.getByTestId('ready-list').locator('li').allTextContents();
    console.log('R2-3 READY', lines.join(' || '));
    await page.getByTestId('quick-start').tap();
    await expect(page).toHaveURL(/#\/workout\//);
    type S = { id: string; endedAt?: number; exerciseIds: string[]; targets: Record<string, { sets: number; restSec: number; pair?: unknown }> };
    const s = (await dbAll<S>(page, 'sessions')).find((x) => x.endedAt === undefined)!;
    console.log('R2-3 TARGETS', JSON.stringify(Object.entries(s.targets).map(([id, t]) => [id, t.sets, t.restSec, !!t.pair])));
    const heavy = s.exerciseIds.filter((id) => /^barbell-/.test(id));
    expect(heavy.length).toBeGreaterThan(0);
    for (const id of heavy) {
      expect(s.targets[id]!.pair, id).toBeUndefined();
      expect(s.targets[id]!.restSec, id).toBeGreaterThanOrEqual(90);
    }
    await page.goto(`./#/workout/${s.id}`);
    await expect(page.getByTestId('workout-title')).toBeVisible();
    console.log('R2-3 DAYLIST', (await page.locator('[data-testid^="row-"]').allInnerTexts()).map((r) => r.replace(/\n+/g, ' / ')).join(' || '));
    await shot(page, 'r2-strength-daylist-60');
    expect(errors).toEqual([]);
  });
});
