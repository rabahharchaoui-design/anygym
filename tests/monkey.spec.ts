import { allowConsoleErrors, expect, test, type Page } from './fixtures';
import { monkey } from './helpers/monkey';
import { runWalker } from './helpers/monkeyRun';
import { live, PARK, pocketSeen, startRun } from './helpers/run';
import { touchSwipe } from './helpers/touchSwipe';
import { bar185, dbAll, seedFinished, usePlan } from './workout-helpers';

// SPEC 13.3 monkey test: 90 seconds of random taps and swipes on each main screen, no console
// errors, no stuck sheet, the app still responds (tests/helpers/monkey.ts). One test per screen
// so the eight screens run in parallel workers. MONKEY_SEED adds to every seed, for another walk. By default only the iPhone projects run it (90 s
// each is long); PW_FULL_MATRIX=1 runs it on the Android widths and the 320 floor too.

const DURATION = Number(process.env.MONKEY_MS ?? 90_000);
const SEED = Number(process.env.MONKEY_SEED ?? 0);

test.describe.configure({ retries: 0 });
// The finish question (PLAN M19a) is one more sheet to the monkey, closed by Escape or back like any other:
// the fixture's auto answer (Finish anyway) raced the monkey's own closing and its tap found the sheet gone.
test.use({ finishAsk: 'ask' });
test.beforeEach(() => {
  test.setTimeout(DURATION + 90_000);
  // Chromium's line for a known open finding, pinned in tests/swipe-after-close-75.spec.ts. Goes with it.
  allowConsoleErrors(/^console: Ignored attempt to cancel a touchend event with cancelable=false/);
});

/** A started plan day with some history, so every screen has real content to poke at. */
async function workout(page: Page): Promise<string> {
  await usePlan(page);
  await seedFinished(page, { 'barbell-back-squat': Array.from({ length: 4 }, () => ({ reps: 10, load: bar185 })) });
  await page.reload();
  await page.getByRole('button', { name: 'Start', exact: true }).tap();
  await expect(page).toHaveURL(/#\/workout\/[\w-]+$/);
  return (await dbAll<{ id: string; endedAt?: number }>(page, 'sessions')).find((s) => s.endedAt === undefined)!.id;
}

const SCREENS: Array<[name: string, seed: number, setup: (page: Page) => Promise<string>]> = [
  [
    'Today',
    11,
    async (page) => {
      await usePlan(page);
      return './';
    },
  ],
  ['Plans', 12, async () => './#/plans'],
  ['plan viewer', 13, async () => './#/plans/five-day-split'],
  ['day list', 14, async (page) => `./#/workout/${await workout(page)}`],
  ['exercise view', 15, async (page) => `./#/workout/${await workout(page)}/barbell-back-squat`],
  [
    'History',
    16,
    async (page) => {
      await page.goto('./');
      await seedFinished(page, { 'barbell-back-squat': [{ reps: 8, load: bar185 }] }, 3);
      await seedFinished(page, { 'barbell-back-squat': [{ reps: 9, load: bar185 }] }, 1);
      return './#/history';
    },
  ],
  ['Settings', 17, async () => './#/settings'],
];

for (const [name, seed, setup] of SCREENS) {
  test(`monkey: ${DURATION / 1000} s of random taps and swipes on ${name}`, async ({ page }) => {
    await page.goto('./');
    const home = await setup(page);
    await page.goto(home);
    await page.waitForTimeout(300);
    const stats = await monkey(page, { home, durationMs: DURATION, seed: seed + SEED });
    console.log(`monkey ${name}: ${JSON.stringify(stats)}`);
    expect(stats.taps + stats.swipes).toBeGreaterThan(50);
    // PLAN 1.7i (10): what the app visibly did, not what was attempted.
    expect(stats.effective, 'taps and swipes the app visibly reacted to').toBeGreaterThan(Math.min(40, DURATION / 2000));
  });
}

// PLAN 7.5: the Run tab, its start screen and a live run. The position is mocked as in the run specs.
test(`monkey: ${DURATION / 1000} s of random taps and swipes on Run, with runs started, paused, ended and discarded`, async ({ page, context }) => {
  await pocketSeen(page);
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ ...PARK, accuracy: 5 });
  await page.goto('./');
  await seedFinished(page, { 'barbell-back-squat': [{ reps: 8, load: bar185 }, { reps: 7, load: bar185 }] }, 3);
  const before = await dbAll(page, 'sets');
  await page.goto('./#/run');
  await expect(page.getByRole('heading', { level: 1, name: 'Run With Me' })).toBeVisible();
  const run = runWalker(page);
  const stats = await monkey(page, { home: './#/run', durationMs: DURATION, seed: 18 + SEED, run });
  console.log(`monkey Run: ${JSON.stringify({ ...stats, ...run.moves })}`);
  expect(stats.taps + stats.swipes).toBeGreaterThan(50);
  expect(stats.swipes, 'swipes the finger made').toBeGreaterThan(5);
  expect(stats.effective, 'taps and swipes the app visibly reacted to').toBeGreaterThan(Math.min(40, DURATION / 2000));
  // An ended run was started too, by the walker's own move or a random tap on Start.
  expect(run.moves.ends, 'runs ended').toBeGreaterThan(0);
  expect(await dbAll(page, 'sets'), 'no saved set was lost').toEqual(before);
});

// The monkey's finger is only worth its swipes if the app feels them: a page scrolls, a run turns its page.
test('the finger: a swipe up scrolls You @matrix', async ({ page }) => {
  await page.goto('./#/settings');
  await expect(page.getByRole('heading', { level: 1, name: 'You', exact: true })).toBeVisible();
  await expect(page.getByTestId('settings-gyms')).toBeVisible();
  const vp = page.viewportSize()!;
  const top = () => page.evaluate(() => Math.max(scrollY, ...[...document.querySelectorAll('main, main *')].map((e) => e.scrollTop)));
  expect(await top()).toBe(0);
  await touchSwipe(page, { x: vp.width / 2, y: vp.height * 0.7, dx: 0, dy: -200, steps: 10, stepMs: 25 });
  await expect.poll(top).toBeGreaterThan(80);
});

test('the finger: a swipe left turns a live run to its map @matrix', async ({ page, context }) => {
  const vp = page.viewportSize()!;
  await startRun(page, context);
  await expect(live(page)).toHaveAttribute('data-page', '0');
  await touchSwipe(page, { x: vp.width * 0.8, y: vp.height * 0.4, dx: -vp.width * 0.5, dy: 0, steps: 10, stepMs: 25 });
  await expect(live(page)).toHaveAttribute('data-page', '1');
});
