import { allowConsoleErrors, expect, test, type Page } from './fixtures';
import { pastIntake } from './helpers/quick';
import { bar185, seedFinished } from './workout-helpers';

// A lazy screen (Quick, Run, You, History) is never drawn without its styles. WebKit does not apply a
// stylesheet that has loaded while another one is still on its way, and a stylesheet that failed once is
// never asked for again, so a screen's own styles may not be a download of their own: they ship in the
// first CSS file (src/screens/lazyScreenStyles.ts). Read on the screen's first drawn frame.

test.use({ serviceWorkers: 'block' });

test.beforeEach(() => {
  test.skip(test.info().project.use.browserName !== 'webkit', 'WebKit iPhones');
});

const SPLIT_SHEET = /\/assets\/(?!index-)[^/]+\.css$/;

type Screen = {
  name: string;
  /** What Today or the tab bar opens it with. */
  door: string;
  /** Its JavaScript file, fetched by the warm-up together with the other tabs' files. */
  file: RegExp;
  /** Another screen's stylesheet: its name while the screens had their own. The art's is held with it. */
  other: RegExp;
  /** An element of the screen and what only its module styles give it. */
  part: string;
  prop: string;
  value: string;
};
const SCREENS: Screen[] = [
  { name: 'Quick workout', door: 'build-card', file: /\/QuickScreen-[^/]+\.js$/, other: /\/(RunScreen|artpack)-[^/]+\.css$/, part: '[data-stage="choose"] [role="group"]:has([data-testid="min-30"])', prop: 'display', value: 'grid' },
  { name: 'Run', door: 'tab-run', file: /\/RunScreen-[^/]+\.js$/, other: /\/(History|artpack)-[^/]+\.css$/, part: '[data-testid="run-types"]', prop: 'display', value: 'flex' },
  { name: 'You', door: 'tab-you', file: /\/SettingsScreen-[^/]+\.js$/, other: /\/(RunScreen|artpack)-[^/]+\.css$/, part: '[data-testid="settings-gyms"]', prop: 'display', value: 'flex' },
  { name: 'History', door: 'tab-history', file: /\/HistoryScreen-[^/]+\.js$/, other: /\/(RunScreen|artpack)-[^/]+\.css$/, part: 'ul[aria-label="Finished workouts and runs"]', prop: 'list-style-type', value: 'none' },
  { name: 'the History calendar', door: 'tab-history', file: /\/HistoryScreen-[^/]+\.js$/, other: /\/(RunScreen|artpack)-[^/]+\.css$/, part: '[data-testid="cal-grid"]', prop: 'display', value: 'grid' },
];

/** Past the intake with one finished workout, then a fresh page whose warm-up has brought the screen's file. */
async function warmed(page: Page, screen: Screen, rules: () => Promise<unknown>) {
  await pastIntake(page);
  await seedFinished(page, { 'barbell-back-squat': [{ reps: 8, load: bar185 }] });
  await rules();
  const file = page.waitForResponse(screen.file);
  await page.reload();
  await file;
}

/** Opens the screen and reads the part's style on the first frame that has it, and once it is settled. */
async function openAndRead(page: Page, { door, part, prop }: Screen) {
  await page.evaluate(
    ([sel, name]) => {
      const w = window as unknown as { __first?: string };
      const look = () => {
        const el = document.querySelector(sel!);
        if (el && el.getClientRects().length) w.__first = getComputedStyle(el).getPropertyValue(name!);
        else requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
    },
    [part, prop] as const,
  );
  await page.getByTestId(door).tap();
  await expect(page.locator(part)).toBeVisible();
  await page.waitForFunction(() => (window as unknown as { __first?: string }).__first !== undefined);
  return page.evaluate(([sel, name]) => ({ first: (window as unknown as { __first: string }).__first, now: getComputedStyle(document.querySelector(sel!)!).getPropertyValue(name!) }), [part, prop] as const);
}

for (const screen of SCREENS) {
  test(`${screen.name} is styled on its first frame while another screen's stylesheet is still on its way`, async ({ page }) => {
    let release = () => {};
    const held = new Promise<void>((done) => (release = done));
    await warmed(page, screen, () =>
      page.route(screen.other, async (route) => {
        await held;
        await route.continue().catch(() => undefined);
      }),
    );
    try {
      expect(await openAndRead(page, screen)).toEqual({ first: screen.value, now: screen.value });
    } finally {
      release();
    }
  });

  test(`${screen.name} opens styled after every separate stylesheet failed once`, async ({ page }) => {
    // Provoked on purpose: the first request of each stylesheet that is a file of its own.
    allowConsoleErrors(/\/assets\/[^ ]+\.css/);
    const failed = new Set<string>();
    await warmed(page, screen, () =>
      page.route(SPLIT_SHEET, (route) => {
        const url = route.request().url();
        if (failed.has(url)) return route.continue();
        failed.add(url);
        return route.abort('connectionfailed');
      }),
    );
    expect(await openAndRead(page, screen)).toEqual({ first: screen.value, now: screen.value });
  });
}
