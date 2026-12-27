// Tester checks for PLAN 3.5b (independent of tests/quick-3.5b.spec.ts): round 4: words, pairs, large text and Start.
import { expect, test } from './fixtures';
import { dbAll, dbClear, shotOn, watchErrors } from './workout-helpers';
import { logFirstWorkSet, pastIntake } from './helpers/quick';
import { open, seedLoads, startPump } from './helpers/verify35b';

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
