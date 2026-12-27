// Tester checks for PLAN 3.5b (independent of tests/quick-3.5b.spec.ts): the rows, their minutes and gear.
import { expect, test } from './fixtures';
import { dbAll, dbPut, watchErrors } from './workout-helpers';
import { backToRows, card, deckItems, gearMissing, hideEveryMove, openTargets, pastIntake, pickTarget, PROFILE, readRow, targetIds, targetRow, targetRows, waitForTargets } from './helpers/quick';
import { HOTEL, CHIPS, shot, open, read, openIds, minOf, countOf, setGym, seedHistory, usePlanSeed } from './helpers/verify35b';

test.describe('verify 3.5b', () => {
  test('1 diversity: full gym with plan and history, then without', async ({ page }) => {
    const errors = watchErrors(page);
    await pastIntake(page);
    await seedHistory(page);
    await page.reload();
    await open(page, 30);
    const none = await read(page);
    console.log('NO PLAN', JSON.stringify(none.map((c) => [c.id, c.fact, c.tag, c.meta])));
    expect(none.some((c) => c.id === 'plan')).toBe(false);
    expect(none.map((c) => c.id)[0]).toBe('best');
    await usePlanSeed(page);
    await page.reload();
    await open(page, 30);
    const cs = await read(page);
    console.log('WITH PLAN', JSON.stringify(cs.map((c) => [c.id, c.title, c.fact, c.meta])));
    expect(cs).toHaveLength(9);
    expect(cs[0]!.id).toBe('plan');
    expect(cs[0]!.title).toMatch(/Your plan, short/);
    expect(cs[1]!.id).toBe('best');
    expect(new Set(cs.map((c) => c.title)).size).toBe(9);
    await shot(page, 'full-plan-history-30');
    expect(errors).toEqual([]);
  });

  test('3/4 density: every row fits the chip and its moves fit the gym, across presets and chips', async ({ page }) => {
    test.setTimeout(300_000);
    const errors = watchErrors(page);
    const gyms: Record<string, string[] | undefined> = { full: undefined, dumbbell: ['dumbbells', 'adjustable_bench'], hotel: HOTEL };
    const out: string[] = [];
    for (const [gn, eq] of Object.entries(gyms)) {
      await setGym(page, eq as string[]);
      await open(page, 30);
      const equipment = (await dbAll<{ isActive: boolean; equipment: string[] }>(page, 'gyms')).find((g) => g.isActive)!.equipment;
      for (const m of CHIPS) {
        await page.getByTestId(`min-${m}`).tap();
        await expect(page.getByTestId(`min-${m}`)).toHaveAttribute('aria-pressed', 'true');
        await page.waitForTimeout(150);
        const cs = await read(page);
        out.push(`${gn} ${m}: ${cs.map((c) => `${c.id}[${c.meta || c.missing}|${c.short}]`).join('  ')}`);
        await expect(page.getByTestId('mini-map')).toHaveCount(0);
        for (const c of cs) {
          if (!c.available) continue;
          expect(minOf(c.meta), `${gn} ${m} ${c.id} over`).toBeLessThanOrEqual(m + 2);
          expect(c.h).toBeGreaterThanOrEqual(44);
          // A row well under the chip says why (the card's ⓘ line before).
          if (minOf(c.meta) < m - 2) expect(c.short, `${gn} ${m} ${c.id} short`).not.toBe('');
        }
        // Gear only from the gym: every move of every row (the card's gear icons before).
        if (m === 30)
          for (const id of await openIds(page)) {
            await pickTarget(page, id);
            expect(gearMissing(await deckItems(page), equipment), `${gn} ${id}`).toEqual([]);
            await backToRows(page);
          }
        if (m === 30 && gn === 'dumbbell') await shot(page, 'dumbbell-30');
        if (m === 30 && gn === 'hotel') await shot(page, 'hotel-30');
        if (m === 60 && gn === 'hotel') await shot(page, 'hotel-60');
        if (m === 60 && gn === 'full') await shot(page, 'full-60');
      }
    }
    console.log(out.join('\n'));
    expect(errors).toEqual([]);
  });

  test('3b start a row with a pair: day list shows same minutes, groups, sets/reps/rest carried', async ({ page }) => {
    const errors = watchErrors(page);
    await pastIntake(page);
    // PLAN Q3a1: the Push row at 45 holds a pair (the pump card at 30 before it).
    await open(page, 45);
    const meta = (await readRow(targetRow(page, 'push'))).meta;
    const n = countOf(meta);
    await pickTarget(page, 'push');
    for (let k = 0; k < n; k++) {
      await expect(card(page).locator('p').first()).toContainText(`${k + 1} of ${n}`);
      await page.getByTestId('deck-keep').tap();
    }
    const lines = await page.getByTestId('ready-list').locator('li').allTextContents();
    console.log('READY', lines.join(' || '));
    await page.getByTestId('quick-start').tap();
    await expect(page).toHaveURL(/#\/workout\//);
    const ss = (await dbAll<{ id: string; endedAt?: number; targets: Record<string, { sets: number; restSec: number; pair?: { group: number; size: number } }>; exerciseIds: string[] }>(page, 'sessions')).find((x) => x.endedAt === undefined)!;
    console.log('TARGETS', JSON.stringify(ss.targets));
    expect(ss.exerciseIds).toHaveLength(n);
    await page.goto(`./#/workout/${ss.id}`);
    await expect(page.getByTestId('workout-meta')).toContainText(`~${minOf(meta)} min`);
    const groups = new Set(Object.values(ss.targets).filter((t) => t.pair).map((t) => t.pair!.group));
    expect(groups.size).toBeGreaterThan(0);
    await expect(page.getByTestId('pair-group')).toHaveCount(groups.size);
    await shot(page, 'daylist-pump-30');
    expect(errors).toEqual([]);
  });

  test('5 fold, the rows keep their order across chips, SE 130%', async ({ page }, info) => {
    const errors = watchErrors(page);
    await pastIntake(page);
    await seedHistory(page);
    await usePlanSeed(page);
    await page.reload();
    await open(page, 30);
    const vh = page.viewportSize()!.height;
    const blocks = [];
    for (const l of await targetRows(page).all()) blocks.push((await l.boundingBox())!);
    const last = blocks[blocks.length - 1]!;
    const myself = (await page.getByTestId('pick-myself').boundingBox())!;
    console.log(`${info.project.name} vh=${vh} rows end ${last.y + last.height} myself y=${myself.y} bottom=${myself.y + myself.height}`);
    expect(myself.y).toBeGreaterThanOrEqual(last.y + last.height - 1);
    await shot(page, 'fold-30');
    for (const b of await openTargets(page).all()) expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    // PLAN Q3a1: More ideas swapped one card and kept the plan; now no row moves while choosing.
    const before = await targetIds(page);
    expect(before[0]).toBe('plan');
    await page.getByTestId('min-45').tap();
    await waitForTargets(page);
    expect(await targetIds(page)).toEqual(before);
    await shot(page, 'after-swap-30');
    await page.getByTestId('pick-myself').scrollIntoViewIfNeeded();
    await shot(page, 'bottom-30');
    if (info.project.name === 'iPhone SE') {
      for (const pct of ['100%', '130%']) {
        await page.evaluate((p) => (document.documentElement.style.fontSize = p), pct);
        await page.waitForTimeout(300);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
        const bx = [];
        for (const l of await targetRows(page).all()) bx.push((await l.boundingBox())!);
        for (let i = 1; i < bx.length; i++) expect(bx[i]!.y).toBeGreaterThanOrEqual(bx[i - 1]!.y + bx[i - 1]!.height - 1);
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.getByRole('main').evaluate((m) => (m.scrollTop = 0)).catch(() => undefined);
        await shot(page, `se-${pct}-top`);
        await page.getByTestId('pick-myself').scrollIntoViewIfNeeded();
        await shot(page, `se-${pct}-bottom`);
      }
    }
    expect(errors).toEqual([]);
  });

  // 3.5b: every chip had an Easy start (Low impact) card for a beginner or a sore knee. PLAN Q3a1: every
  // chip has rows that open a workout, and none holds what the rules keep from this person.
  test('6 inclusive: beginner and Go easy on; hotel: all four chips', async ({ page }) => {
    test.setTimeout(300_000);
    const errors = watchErrors(page);
    const HEAVY = ['barbell-back-squat', 'Barbell_Bench_Press_-_Medium_Grip', 'barbell-bent-over-row', 'barbell-straight-leg-romanian-deadlift', 'barbell-incline-bench-press', 'overhead-press'];
    // Issue 19: the leg press and a squat with no weight stay.
    const KNEES = /lunge|leg.extension|(?<!^Bodyweight_)squat/i;
    for (const [label, eq, intake] of [
      ['beginner-full', undefined, { experience: 'new' }],
      ['easyon-full', undefined, { experience: '3y', easyOn: ['knees'] }],
      ['beginner-hotel', HOTEL, { experience: 'new' }],
    ] as const) {
      await pastIntake(page, eq as string[] | undefined);
      await dbPut(page, { profile: [{ ...PROFILE, intake: { ...PROFILE.intake, ...intake } }] });
      await page.reload();
      await open(page, 30);
      for (const m of CHIPS) {
        await page.getByTestId(`min-${m}`).tap();
        await page.waitForTimeout(150);
        const ids = await openIds(page);
        console.log(label, m, ids.join(' '));
        expect(ids.length, `${label} ${m}`).toBeGreaterThan(0);
        for (const id of ids) {
          await pickTarget(page, id);
          const moves = await deckItems(page);
          if (label.startsWith('beginner')) for (const x of moves) expect(HEAVY, `${label} ${m} ${id}`).not.toContain(x);
          if (label === 'easyon-full') for (const x of moves) expect(x, `${label} ${m} ${id}`).not.toMatch(KNEES);
          await backToRows(page);
        }
      }
      await shot(page, `inclusive-${label}`);
    }
    expect(errors).toEqual([]);
  });

  test('7 honesty: home and outdoors empty state; hotel rows', async ({ page }) => {
    const errors = watchErrors(page);
    for (const [label, eq] of [['home', []], ['outdoors', []], ['hotel', HOTEL]] as const) {
      await pastIntake(page, eq as string[]);
      // PLAN D0: home and outdoors still get bodyweight ideas (demos are approved); the honest empty state needs every move hidden (helpers/quick.ts).
      if (label !== 'hotel') await hideEveryMove(page);
      await open(page, 30);
      if (label !== 'hotel') {
        expect(await targetRows(page).count()).toBe(0);
        await expect(page.getByRole('heading', { name: /Not enough here/ })).toBeVisible();
        await expect(page.getByRole('button', { name: 'Pick exercises myself' })).toBeVisible();
        await shot(page, `honest-${label}`);
        continue;
      }
      for (const m of CHIPS) {
        await page.getByTestId(`min-${m}`).tap();
        await page.waitForTimeout(150);
        // Every row opens a workout or says why it cannot (PLAN Q3a1).
        for (const r of await read(page)) expect(r.available || r.missing !== '', `${m} ${r.id}`).toBe(true);
        console.log(label, m, 'rows that open', await openTargets(page).count(), (await page.locator('main').innerText()).replace(/\n+/g, ' / ').slice(0, 220));
      }
      await shot(page, `honest-${label}`);
    }
    expect(errors).toEqual([]);
  });

  // 3.5b: the style cards rotated per visit and done styles went down. PLAN Q3a1: the rows have no rotation:
  // their order comes from the log's recovery alone, the same on a reload and a later visit, and a Quick
  // workout's style never moves a row (nothing is remembered about what was shown).
});
