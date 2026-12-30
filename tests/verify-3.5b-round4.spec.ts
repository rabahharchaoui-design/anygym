// Tester checks for PLAN 3.5b (independent of tests/quick-3.5b.spec.ts): round 4: every row and its deck.
import { expect, test } from './fixtures';
import { dbPut, shotOn, watchErrors } from './workout-helpers';
import { card, pastIntake, pickTarget, PROFILE, readRow, targetRow, targetRows } from './helpers/quick';
import { HOTEL, open, read, minOf, countOf, lookup, gearOk, type Inspected, inspectAll, fmt } from './helpers/verify35b';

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
