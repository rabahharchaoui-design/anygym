import { expect, test, type Page } from './fixtures';
import { dbAll, dbPut, seedFinished, shotOn, watchErrors } from './workout-helpers';
import { backToRows, card, deckItems, firstGrouped, gearMissing, hideEveryMove, logFirstWorkSet, openTargets, pastIntake, pickTarget, PROFILE, readRow, readRows, TARGETS, targetIds, targetRow, targetRows, waitForTargets, type Target } from './helpers/quick';
import { readFileSync } from 'node:fs';

// Tester checks for PLAN 3.5b (independent of tests/quick-3.5b.spec.ts).
const SHOT = 'reports/shots/3.5b-verify';
const STACK = { kind: 'stack', unit: 'lb', total: 50 };
const HOTEL = ['dumbbells', 'adjustable_bench', 'cable_station', 'treadmill', 'bike'];
const CHIPS = [15, 30, 45, 60];

async function shot(page: Page, name: string) {
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${SHOT}/${name}-${test.info().project.name.replace(/ /g, '-')}.png` });
}
async function open(page: Page, m = 30) {
  await page.goto(`./#/quick?min=${m}`);
  await expect(page.getByRole('heading', { name: 'Quick workout' })).toBeVisible();
  await expect(page.getByTestId('target-rows').or(page.getByRole('heading', { name: /Not enough here/ })).first()).toBeVisible();
}
// PLAN Q3a1: the target rows replaced the style cards; each check below is rewritten for them.
const read = readRows;
const openIds = (page: Page) => openTargets(page).evaluateAll((els) => els.map((e) => e.getAttribute('data-target')! as Target));
const minOf = (meta: string) => Number(meta.match(/~(\d+) min/)![1]);
const countOf = (meta: string) => Number(meta.match(/^(\d+)/)![1]);

async function setGym(page: Page, equipment: string[]) {
  await pastIntake(page, equipment);
}
async function seedHistory(page: Page) {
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
async function usePlanSeed(page: Page) {
  await dbPut(page, { planState: [{ id: 'active', planId: 'five-day-split', startedAt: Date.now() - 86_400_000 * 7, weekIndex: 0, nextDayIndex: 1, doneDays: [0] }] });
}


/** Gives these exercises a finished session in the past (right load kinds), so a set can be logged without the weight wheel. */
async function seedLoads(page: Page, ids: string[]) {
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


// ---- Round 4 recheck (tester) ----
const R4 = 'reports/shots/3.5b-verify/round4';
void R4; // 3.5d: unused, kept for the report; keeps `tsc --noEmit` (npm run build) green
type PatEntry = { id: string; requires?: string[][] | null; planId?: string };
const PATS = JSON.parse(readFileSync('data/patterns.json', 'utf8')) as { patterns: Record<string, { candidates: PatEntry[] }> };
const CATNAME = new Map((JSON.parse(readFileSync('data/catalog.json', 'utf8')) as { exercises: { id: string; name: string }[] }).exercises.map((e) => [e.id, e.name]));
const PLANNAME = new Map((JSON.parse(readFileSync('data/plan-exercises.json', 'utf8')) as { id: string; name: string }[]).map((e) => [e.id, e.name]));
const PLANPAT = (JSON.parse(readFileSync('data/patterns.json', 'utf8')) as { planExercises: Record<string, { pattern: string | null; requires: string[][] | null }> }).planExercises;
/** Everything the data knows about an exercise name: its patterns and gear alternatives. */
function lookup(name: string) {
  const out: { pattern: string; requires: string[][] | null | undefined }[] = [];
  for (const [pat, v] of Object.entries(PATS.patterns))
    for (const c of v.candidates) {
      const n = c.planId && PLANNAME.get(c.planId) ? PLANNAME.get(c.planId) : CATNAME.get(c.id);
      if (n === name || CATNAME.get(c.id) === name) out.push({ pattern: pat, requires: c.requires });
    }
  for (const [pid, v] of Object.entries(PLANPAT)) if (PLANNAME.get(pid) === name) out.push({ pattern: v.pattern ?? '-', requires: v.requires });
  return out;
}
const gearOk = (req: string[][] | null | undefined, eq: string[]) => !req || req.length === 0 || req.every((g) => g.some((id) => eq.includes(id)));
const ALL_GEAR = ['barbell_rack', 'dumbbells', 'adjustable_bench', 'cable_station', 'leg_press', 'smith_machine', 'pull_up_bar', 'dip_station', 'treadmill', 'bike'];
void ALL_GEAR; // 3.5d: unused, kept as data

type Inspected = { id: string; title: string; chip: string; meta: string; short: string; names: string[]; demo: boolean[]; ready: string[] };
async function inspectAll(page: Page, m: number): Promise<Inspected[]> {
  if (!(await page.getByTestId(`min-${m}`).count())) await open(page, m);
  await page.getByTestId(`min-${m}`).tap();
  await expect(page.getByTestId(`min-${m}`)).toHaveAttribute('aria-pressed', 'true');
  await page.waitForTimeout(250);
  return inspectAllNoOpen(page);
}
const fmt = (label: string, m: number, xs: Inspected[]) =>
  xs.map((x) => `${label} ${m}min | ${x.id} "${x.title}" ${x.meta} short=${JSON.stringify(x.short)} :: ${x.ready.join(' ; ')} :: demo=${x.demo.map((d) => (d ? 1 : 0)).join('')}`).join('\n');

test.describe('verify 3.5b round 4', () => {
  test('C1 hotel, no history: rows, lists, demos, gear, reason line, 30/45/60', async ({ page }) => {
    test.setTimeout(240_000);
    const errors = watchErrors(page);
    await pastIntake(page, HOTEL);
    for (const m of [30, 45, 60]) {
      const xs = await inspectAll(page, m);
      console.log(fmt('C1 hotel', m, xs));
      await open(page, m);
      console.log(`C1 hotel ${m} rows`, await targetRows(page).count(), 'fewer:', await page.getByTestId('quick-fewer').allTextContents(), 'main:', (await page.locator('main').innerText()).replace(/\n+/g, ' / ').slice(0, 600));
      await shotOn(page, '3.5b-verify/round4', `hotel-${m}`, ['iPhone 15', 'iPhone SE']);
      for (const x of xs) {
        expect(x.demo.every(Boolean), `${m} ${x.id} demos`).toBe(true);
        for (const nm of x.names) {
          const hits = lookup(nm);
          expect(hits.length, `${m} ${x.id} unresolved ${nm}`).toBeGreaterThan(0);
          expect(hits.some((h) => gearOk(h.requires, HOTEL)), `${m} ${x.id} gear for ${nm}`).toBe(true);
        }
        const under = m - minOf(x.meta);
        if (under > 2) expect.soft(x.short, `${m} ${x.id} should have reason`).not.toBe('');
        else expect.soft(x.short, `${m} ${x.id} should not have reason`).toBe('');
      }
    }
    expect(errors).toEqual([]);
  });

  for (const [joint, bad] of [
    ['knees', /leg extension|(?<!bodyweight )squat|lunge|step-up|jump|split/i],
    ['lower_back', /good morning|deadlift|hyperextension|back extension|bent.over|stiff|romanian|swing/i],
    ['shoulders', /overhead press|military|shoulder press|arnold|push press|upright|behind/i],
  ] as const) {
    // PLAN Q3a1: every target row (the cards and the More ideas swaps before it).
    test(`C2 beginner, ${joint} Go easy on, full gym: every row at 15/30/45/60`, async ({ page }) => {
      test.setTimeout(420_000);
      const errors = watchErrors(page);
      await pastIntake(page);
      await dbPut(page, { profile: [{ ...PROFILE, intake: { ...PROFILE.intake, experience: 'new', easyOn: [joint] } }] });
      await page.reload();
      const seen: Inspected[] = [];
      for (const m of [15, 30, 45, 60]) {
        const xs = await inspectAll(page, m);
        console.log(fmt(`C2 ${joint}`, m, xs));
        seen.push(...xs);
        // Each row either opens a workout or says why it cannot.
        for (const r of await read(page)) expect(r.available || r.missing !== '', `${m} ${r.id}`).toBe(true);
      }
      const hits = seen.flatMap((x) => x.names.filter((n) => bad.test(n)).map((n) => `${x.id}:${n}`));
      console.log(`C2 ${joint} flagged`, JSON.stringify([...new Set(hits)]));
      expect(hits).toEqual([]);
      await shotOn(page, '3.5b-verify/round4', `beginner-${joint}-30`, ['iPhone 15']);
      expect(errors).toEqual([]);
    });
  }

  // PLAN Q3a1: circuit -> the Full body row, pump -> the Push row, strength 60 -> the Legs row at 60.
  test('C3 full gym experienced, no history: Full body legs and compound opener, Legs 60, Push pairs', async ({ page }) => {
    test.setTimeout(300_000);
    const errors = watchErrors(page);
    await pastIntake(page);
    await dbPut(page, { profile: [{ ...PROFILE, intake: { ...PROFILE.intake, experience: '3y' } }] });
    await page.reload();
    const out: Record<number, Inspected[]> = {};
    for (const m of [15, 30, 45, 60]) {
      out[m] = await inspectAll(page, m);
      console.log(fmt('C3 full', m, out[m]!));
    }
    for (const m of [15, 30, 45, 60]) {
      const ci = out[m]!.find((x) => x.id === 'full');
      if (ci) {
        const pats = ci.names.map((n) => lookup(n).map((h) => h.pattern));
        console.log(`C3 full body ${m} patterns`, JSON.stringify(ci.names.map((n, i) => [n, pats[i]])));
        expect(pats.some((p) => p.some((x) => ['squat', 'hinge', 'lunge', 'glutes'].includes(x))), `full body ${m} leg`).toBe(true);
      }
      const pu = out[m]!.find((x) => x.id === 'push');
      if (pu) {
        const calves = pu.names.filter((n) => lookup(n).some((h) => h.pattern === 'calves'));
        expect(calves.length, `push ${m} calves ${calves}`).toBeLessThanOrEqual(1);
      }
    }
    const st = out[60]!.find((x) => x.id === 'legs')!;
    console.log('C3 legs 60', st.meta, st.names.length, 'short=', st.short);
    expect(lookup(st.names[0]!).some((h) => ['squat', 'hinge'].includes(h.pattern)), st.names[0]).toBe(true);
    expect(st.short).toBe('');
    // Push why lines (muscle naming) on the deck, 45
    await page.getByTestId('min-45').tap();
    await page.waitForTimeout(250);
    const pumpN = countOf((await readRow(targetRow(page, 'push'))).meta);
    await pickTarget(page, 'push');
    const whys: string[] = [];
    for (let k = 0; k < pumpN; k++) {
      await expect(card(page).locator('p').first()).toContainText(`${k + 1} of ${pumpN}`);
      whys.push(`${await page.getByTestId('deck-name').textContent()} => ${await card(page).locator('p').last().textContent()}`);
      await page.getByTestId('deck-keep').tap();
      await page.waitForTimeout(80);
    }
    console.log('C3 push deck whys', JSON.stringify(whys));
    await shotOn(page, '3.5b-verify/round4', 'full-experienced-30', ['iPhone 15']);
    expect(errors).toEqual([]);
  });
});

// PLAN Q3a1: every target row that opens a workout (the idea cards before it), each deck walked.
async function inspectAllNoOpen(page: Page): Promise<Inspected[]> {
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


const dbClear = (page: Page, stores: string[]) =>
  page.evaluate(
    (names) =>
      new Promise<void>((resolve, reject) => {
        const req = indexedDB.open('anygym');
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const db = req.result;
          const have = names.filter((n) => db.objectStoreNames.contains(n));
          const tx = db.transaction(have, 'readwrite');
          for (const n of have) tx.objectStore(n).clear();
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
      }),
    stores,
  );

// PLAN Q3a1: the Push row at 45 holds a pair (the pump card at 30 before it).
async function startPump(page: Page, m = 45) {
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

test.describe('verify 3.5b round 4 part 2', () => {
  test('C4 vocabulary: pairs and rounds, no superset; meta line keeps ~T min on one line @matrix', async ({ page }) => {
    test.setTimeout(120_000);
    const errors = watchErrors(page);
    await pastIntake(page);
    const seenWords: string[] = [];
    for (const m of [15, 30, 45, 60]) {
      await open(page, m);
      const txt = await page.locator('main').innerText();
      const hits = txt.match(/.{0,30}super.?set.{0,20}/gi) ?? [];
      const pairs = txt.match(/\b\d+ pairs?\b/gi) ?? [];
      const rounds = txt.match(/\b\d+ rounds?\b/gi) ?? [];
      console.log(`C4 list ${m}: superset-hits=${JSON.stringify(hits)} pairs=${JSON.stringify(pairs)} rounds=${JSON.stringify(rounds)} titles=${JSON.stringify(await page.getByTestId('concept-title').allTextContents())}`);
      seenWords.push(...hits);
      // ~T min on one line
      // PLAN Q3a1: a row's count line is one line (no parts to wrap).
      const bad = await page.locator('[data-testid="concept-meta"]').evaluateAll((els) =>
        els
          .map((e) => {
            const r = document.createRange();
            r.selectNodeContents(e);
            return { t: e.textContent!, lines: new Set(Array.from(r.getClientRects()).map((q) => Math.round(q.top))).size };
          })
          .filter((p) => p.lines > 1),
      );
      console.log(`C4 ${m} min-part wraps`, JSON.stringify(bad));
      expect(bad).toEqual([]);
      if (m === 15 || m === 30) await shotOn(page, '3.5b-verify/round4', `vocab-list-${m}`, ['iPhone 15', 'iPhone SE']);
    }
    // deck + ready + day list
    const { names } = await startPump(page);
    const ready = await page.getByTestId('ready-list').innerText();
    console.log('C4 ready list text', JSON.stringify(ready.replace(/\s+/g, ' ')), 'curate', await page.getByTestId('curate-meta').allTextContents().catch(() => []));
    console.log('C4 ready body', JSON.stringify((await page.locator('main').innerText()).replace(/\s+/g, ' ')));
    seenWords.push(...((await page.locator('main').innerText()).match(/super.?set/gi) ?? []));
    await page.getByTestId('quick-start').tap();
    await expect(page).toHaveURL(/#\/workout\//);
    const open4 = (await dbAll<{ id: string; endedAt?: number }>(page, 'sessions')).find((x) => x.endedAt === undefined)!;
    await page.goto(`./#/workout/${open4.id}`);
    await expect(page.getByTestId('pair-group').first()).toBeVisible();
    const day = await page.locator('main').innerText();
    console.log('C4 daylist', JSON.stringify(day.replace(/\s+/g, ' ')), 'pair-group', JSON.stringify(await page.getByTestId('pair-group').allInnerTexts()));
    seenWords.push(...(day.match(/super.?set/gi) ?? []));
    await shotOn(page, '3.5b-verify/round4', 'vocab-daylist', ['iPhone 15', 'iPhone SE']);
    console.log('C4 superset words seen:', JSON.stringify(seenWords), 'names', names.length);
    expect.soft(seenWords, 'the word superset shows somewhere').toEqual([]);
    expect(errors).toEqual([]);
  });

  test('C5 inside a started pair: no per row rest text, one header, only Next button highlighted, below rows', async ({ page }) => {
    test.setTimeout(150_000);
    const errors = watchErrors(page);
    await pastIntake(page);
    const { n, paired } = await startPump(page);
    await page.getByTestId('quick-start').tap();
    await expect(page).toHaveURL(/#\/workout\//);
    type S = { id: string; endedAt?: number; exerciseIds: string[]; targets: Record<string, { sets: number; restSec: number; pair?: { group: number; size: number } }> };
    const sess = (await dbAll<S>(page, 'sessions')).find((x) => x.endedAt === undefined)!;
    // PLAN Q3a1: the Push row's pair is not its first move: the workout is opened on the pair's first member.
    const first = paired;
    const second = sess.exerciseIds[sess.exerciseIds.indexOf(first) + 1]!;
    console.log('C5 targets', JSON.stringify(sess.targets[first]), 'n', n);
    await seedLoads(page, sess.exerciseIds);
    await page.goto(`./#/workout/${sess.id}/${encodeURIComponent(first)}`);
    await page.reload();
    const view = page.getByTestId(`exercise-${first}`);
    await expect(view).toBeVisible();
    const before = (await view.innerText()).replace(/\n+/g, ' / ');
    console.log('C5 view text before logging:', before);
    const rest = before.match(/[^/]*\brest\b[^/]*/gi) ?? [];
    console.log('C5 rest mentions in the exercise view', JSON.stringify(rest));
    const rows = page.locator('[aria-label="Sets"] > li');
    console.log('C5 rows', await rows.count(), 'row texts', JSON.stringify((await rows.allInnerTexts()).map((r) => r.replace(/\n+/g, ' '))));
    const rowRest = await rows.evaluateAll((els) => els.filter((e) => /rest|\d+\s*s\b|\d:\d\d/i.test(e.textContent ?? '')).map((e) => e.textContent));
    console.log('C5 rows that mention rest', JSON.stringify(rowRest));
    expect(rowRest).toEqual([]);
    expect(rest.length, `rest header lines ${JSON.stringify(rest)}`).toBeLessThanOrEqual(1);
    // highlight: which elements look "current/primary"
    const hi = await page.evaluate(() => {
      const out: string[] = [];
      for (const el of Array.from(document.querySelectorAll('[data-current], [data-active], [aria-current], [data-primary]'))) out.push(`${el.tagName}[${el.getAttributeNames().filter((a) => a.startsWith('data-') || a.startsWith('aria-')).join(',')}] ${(el.textContent ?? '').slice(0, 30)}`);
      return out;
    });
    console.log('C5 highlighted-ish elements', JSON.stringify(hi));
    await logFirstWorkSet(page); // PLAN 3.5g: warm up rows come first
    await page.waitForTimeout(700);
    await shotOn(page, '3.5b-verify/round4', 'c5-after-first-member', ['iPhone 15', 'iPhone SE']);
    expect(await page.getByTestId('rest-timer').count(), 'no rest after the first member').toBe(0);
    const next = page.getByTestId('group-next');
    await expect(next).toBeVisible();
    const nb = (await next.boundingBox())!;
    const lastRow = await rows.evaluateAll((els) => Math.max(...els.map((e) => e.getBoundingClientRect().bottom)));
    const vh = page.viewportSize()!.height;
    console.log(`C5 next button y=${nb.y} h=${nb.height} bottom=${nb.y + nb.height} rowsBottom=${lastRow} vh=${vh} tabbar`, await page.locator('nav').count());
    console.log('C5 view text after first member:', (await page.getByTestId(`exercise-${first}`).innerText()).replace(/\n+/g, ' / ').slice(0, 400));
    // 3.5d (10): in the bottom action bar, not under the rows.
    expect(nb.y + nb.height).toBeGreaterThan(vh - 100);
    void lastRow;
    expect(nb.height).toBeGreaterThanOrEqual(47.5);
    // no row overlap: every row's box is above the button
    // rows highlighted: capture the computed background of rows vs the button
    const style = await page.evaluate(() => {
      const bg = (el: Element | null) => (el ? getComputedStyle(el).backgroundColor + '|' + getComputedStyle(el).borderColor + '|' + getComputedStyle(el).boxShadow : null);
      const rs = Array.from(document.querySelectorAll('[aria-label="Sets"] > li')).map(bg);
      return { rows: rs, next: bg(document.querySelector('[data-testid="group-next"]')) };
    });
    console.log('C5 styles', JSON.stringify(style));
    await next.tap();
    await expect(page.getByTestId(`exercise-${second}`)).toBeVisible();
    await logFirstWorkSet(page); // PLAN 3.5g: warm up rows come first
    await page.waitForTimeout(700);
    expect(await page.getByTestId('rest-timer').count(), 'rest starts after the second member').toBe(1);
    await shotOn(page, '3.5b-verify/round4', 'c5-after-second-member', ['iPhone 15', 'iPhone SE']);
    console.log('C5 rest clock after second member', await page.getByTestId('rest-clock').innerText(), 'second view text', (await page.getByTestId(`exercise-${second}`).innerText()).replace(/\n+/g, ' / ').slice(0, 300));
    await page.getByRole('button', { name: /Back to the list|Back/ }).first().tap();
    await expect(page.getByTestId('pair-group').first()).toBeVisible();
    console.log('C5 daylist pair headers', JSON.stringify((await page.getByTestId('pair-group').allInnerTexts()).map((t) => t.split('\n').filter(Boolean).slice(0, 2).join(' | '))), 'targets rest', JSON.stringify(Object.values(sess.targets).map((t) => t.restSec)));
    await shotOn(page, '3.5b-verify/round4', 'c5-daylist', ['iPhone 15', 'iPhone SE']);
    expect(errors).toEqual([]);
  });

  test('C6 minute chips at 130% do not clip @matrix', async ({ page }) => {
    const errors = watchErrors(page);
    await pastIntake(page);
    await open(page, 30);
    for (const pct of ['100%', '130%']) {
      await page.evaluate((p) => (document.documentElement.style.fontSize = p), pct);
      await page.waitForTimeout(300);
      const info = await page.locator('[data-testid^="min-"]').evaluateAll((els) =>
        els.map((e) => {
          const r = e.getBoundingClientRect();
          return { id: e.getAttribute('data-testid'), x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), clipW: e.scrollWidth > e.clientWidth + 1, clipH: e.scrollHeight > e.clientHeight + 1, text: e.textContent, right: Math.round(r.right) };
        }),
      );
      const vw = page.viewportSize()!.width;
      console.log(`C6 ${test.info().project.name} ${pct} vw=${vw}`, JSON.stringify(info));
      for (const c of info) {
        expect(c.clipW, `${c.id} clipped wide`).toBe(false);
        expect(c.clipH, `${c.id} clipped tall`).toBe(false);
        expect(c.x).toBeGreaterThanOrEqual(0);
        expect(c.right).toBeLessThanOrEqual(vw);
        expect(c.h).toBeGreaterThanOrEqual(47.5);
      }
      for (let i = 0; i < info.length; i++)
        for (let j = i + 1; j < info.length; j++) {
          const a = info[i]!, b = info[j]!;
          const overlap = a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
          expect(overlap, `${a.id} overlaps ${b.id}`).toBe(false);
        }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
      await page.evaluate(() => window.scrollTo(0, 0));
      await shotOn(page, '3.5b-verify/round4', `chips-${pct}`, ['iPhone SE', 'Galaxy compact', 'iPhone 15']);
    }
    expect(errors).toEqual([]);
  });

  test('C7 start from a deck writes one session; reload during Start leaves a whole workout or none', async ({ page }) => {
    test.setTimeout(240_000);
    const errors = watchErrors(page);
    await pastIntake(page);
    type S = { id: string; endedAt?: number; exerciseIds: string[]; targets: Record<string, { sets: number }> };
    const results: string[] = [];
    // double tap Start: exactly one session
    let { n } = await startPump(page);
    const start = page.getByTestId('quick-start');
    await start.dblclick().catch(() => start.tap({ clickCount: 2 } as never));
    await page.waitForTimeout(1200);
    let ss = await dbAll<S>(page, 'sessions');
    console.log('C7 after double tap sessions', ss.length, ss.map((x) => x.exerciseIds.length));
    expect(ss.length).toBe(1);
    expect(ss[0]!.exerciseIds).toHaveLength(n);
    for (const delay of [0, 0, 5, 15, 40, 90, 200]) {
      await dbClear(page, ['sessions', 'sets']);
      // A reload that cut Start short brings the open deck back (3.5f, kept for the tab); each round starts from the ideas.
      await page.evaluate(() => sessionStorage.removeItem('anygym.quickDeck'));
      await page.goto('./');
      ({ n } = await startPump(page));
      await page.getByTestId('quick-start').tap({ noWaitAfter: true });
      if (delay) await page.waitForTimeout(delay);
      await page.reload();
      await page.waitForTimeout(1500);
      ss = await dbAll<S>(page, 'sessions');
      const sets = await dbAll<{ sessionId: string }>(page, 'sets');
      const whole = ss.length === 1 && ss[0]!.exerciseIds.length === n && ss[0]!.exerciseIds.every((id) => (ss[0]!.targets[id]?.sets ?? 0) > 0);
      const r = `delay=${delay} sessions=${ss.length} ex=${ss.map((x) => x.exerciseIds.length).join(',')} sets=${sets.length} whole=${whole} url=${page.url().split('#')[1]}`;
      results.push(r);
      console.log('C7', r);
      expect(ss.length === 0 || whole, r).toBe(true);
      expect(ss.length, r).toBeLessThanOrEqual(1);
      // never stuck: the app answers
      await expect(page.locator('main')).toBeVisible();
    }
    expect(errors).toEqual([]);
  });
});
