import { expect, test, type Page } from './fixtures';
import { openRun } from './helpers/run';

// TF1 LEFT (reports/codex/open-bugs-1201.md): a failed read of the run setup (the remembered run
// type and goal) left Start working on made-up defaults with no Retry. Now the Run tab says so with
// Try again (components/LoadError), Start waits until the read works, and with the unfinished-run
// check (RUNread) failing too only that one shows first: one error at a time.
test.use({ serviceWorkers: 'block' });

/** Fail the next `setup` reads of the run setup, and with `recovery` every read of the runs table. */
async function failReads(page: Page, setup: number, recovery: boolean) {
  await page.addInitScript(([s, r]) => {
    if (sessionStorage.getItem('tf-fail-armed') === null) {
      sessionStorage.setItem('tf-fail-armed', '1');
      sessionStorage.setItem('tf-fail-setup', String(s));
      sessionStorage.setItem('tf-fail-recovery', r ? 'on' : 'off');
    }
    const failNext = (which: string) => {
      const left = Number(sessionStorage.getItem(which) ?? '0');
      if (left <= 0) return;
      sessionStorage.setItem(which, String(left - 1));
      throw new DOMException('injected read failure', 'UnknownError');
    };
    const proto = IDBObjectStore.prototype;
    const { get, getAll, openCursor } = proto;
    proto.get = function (key) {
      if (this.name === 'kv' && key === 'anygym-run-setup') failNext('tf-fail-setup');
      return get.call(this, key);
    };
    // The unfinished-run check reads the runs table (db/runs getActiveRun): every read of it fails
    // while the flag is up (the test lowers it before Try again).
    const runsDown = (store: IDBObjectStore) => {
      if (store.name === 'runs' && sessionStorage.getItem('tf-fail-recovery') === 'on') throw new DOMException('injected read failure', 'UnknownError');
    };
    proto.getAll = function (...args: Parameters<IDBObjectStore['getAll']>) {
      runsDown(this);
      return getAll.apply(this, args);
    };
    proto.openCursor = function (...args: Parameters<IDBObjectStore['openCursor']>) {
      runsDown(this);
      return openCursor.apply(this, args);
    };
    // fix-bugs-1211b: getActiveRun reads the newest start first, through the startedAt index.
    const index = IDBIndex.prototype;
    const indexCursor = index.openCursor;
    index.openCursor = function (...args: Parameters<IDBIndex['openCursor']>) {
      runsDown(this.objectStore);
      return indexCursor.apply(this, args);
    };
    const indexAll = index.getAll;
    index.getAll = function (...args: Parameters<IDBIndex['getAll']>) {
      runsDown(this.objectStore);
      return indexAll.apply(this, args);
    };
  }, [setup, recovery] as const);
}

/** The run type saved in the run setup row, or null. */
const storedType = (page: Page) =>
  page.evaluate(() => new Promise<string | null>((resolve) => {
    const open = indexedDB.open('anygym');
    open.onsuccess = () => {
      const req = open.result.transaction('kv').objectStore('kv').get('anygym-run-setup');
      req.onsuccess = () => {
        open.result.close();
        const v = req.result as { value?: string } | undefined;
        resolve(v?.value ? ((JSON.parse(v.value) as { type?: string }).type ?? null) : null);
      };
      req.onerror = () => resolve(null);
    };
    open.onerror = () => resolve(null);
  }));

const SETUP_WORDS = 'Could not load your run settings';
const RECOVERY_WORDS = 'Could not check for a run you did not finish';

test('a failed run setup read says so; Start waits; Try again brings the saved goal back @matrix', async ({ page, context }) => {
  await openRun(page, context);
  // Remember a Distance run (the sheet opens with its goal; closing keeps the type).
  await page.getByTestId('run-type-distance').tap();
  await page.getByTestId('distance-custom').tap();
  await page.getByTestId('goal-done').tap();
  await expect(page.getByTestId('goal-sheet-distance')).toBeHidden();
  await expect(page.getByTestId('run-goal')).toContainText('Distance');
  await expect.poll(() => storedType(page), { message: 'the Distance run is saved' }).toBe('distance');

  await failReads(page, 1, false);
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Run With Me' })).toBeVisible();
  const error = page.getByTestId('load-error');
  await expect(error).toContainText(SETUP_WORDS);
  await expect(page.getByTestId('run-start'), 'Start is unavailable while the setup read has failed').toHaveCount(0);
  const retry = error.getByRole('button', { name: 'Try again', exact: true });
  expect((await retry.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await retry.tap();
  await expect(error).toHaveCount(0);
  await expect(page.getByTestId('run-start')).toBeEnabled();
  await expect(page.getByTestId('run-goal'), 'the saved Distance run, not a made-up free run').toContainText('Distance');
});

test('both reads failed: the unfinished-run message first, then the settings one, one at a time @matrix', async ({ page, context }) => {
  await failReads(page, 2, true);
  await openRun(page, context);
  const error = page.getByTestId('load-error');
  await expect(error).toHaveCount(1);
  await expect(error).toContainText(RECOVERY_WORDS);
  await expect(page.getByTestId('run-start')).toHaveCount(0);
  await page.evaluate(() => sessionStorage.setItem('tf-fail-recovery', 'off'));
  await error.getByRole('button', { name: 'Try again', exact: true }).tap();
  await expect(error).toHaveCount(1);
  await expect(error).toContainText(SETUP_WORDS);
  await expect(page.getByTestId('run-start')).toHaveCount(0);
  // The second setup read fails as well: still the one message, still no Start.
  await error.getByRole('button', { name: 'Try again', exact: true }).tap();
  await expect(error).toContainText(SETUP_WORDS);
  await expect(page.getByTestId('run-start')).toHaveCount(0);
  await error.getByRole('button', { name: 'Try again', exact: true }).tap();
  await expect(error).toHaveCount(0);
  await expect(page.getByTestId('run-start')).toBeEnabled();
});
