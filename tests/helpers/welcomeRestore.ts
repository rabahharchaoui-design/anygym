// The welcome screen's Restore a backup (issue 21), the way a person uses it, and the old phone the file comes from.
import { readFileSync } from 'node:fs';
import { expect, type Page } from '../fixtures';
import { bar185, dbAll, dbPut, seedFinished } from '../workout-helpers';
import { newPhone } from './newPhone';

export const FEMALE = { weight: 'lb', distance: 'mi', measure: 'in', body: 'female' };
export type G = { id: string; name: string; isActive: boolean; createdAt: number };
const STORES = ['gyms', 'profile', 'sessions', 'sets', 'planState', 'runs', 'kv'];
export const everything = async (page: Page) => Object.fromEntries(await Promise.all(STORES.map(async (s) => [s, await dbAll(page, s)] as const)));

export const button = (page: Page) => page.getByRole('button', { name: 'Restore a backup', exact: true });
export const sheet = (page: Page) => page.getByRole('dialog', { name: 'Restore backup' });

/** A first launch, on the welcome screen with its draft saved (so nothing else is still to be written). */
export async function welcome(page: Page) {
  await page.goto('./');
  await expect(page).toHaveURL(/#\/welcome$/);
  await expect(page.getByTestId('intake')).toHaveAttribute('data-step', 'goal');
  await expect.poll(async () => (await dbAll<{ key: string }>(page, 'kv')).some((r) => r.key === 'anygym.intakeDraft')).toBe(true);
}

/** Opens the phone's file picker from the welcome screen, the way a person does. */
export async function openPicker(page: Page) {
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), button(page).tap()]);
  return chooser;
}

export const jsonFile = (text: string) => ({ name: 'anygym-backup.json', mimeType: 'application/json', buffer: Buffer.from(text) });

/** The old phone: one gym "My Gym" (its own weights) and, unless `bare`, a profile (its questions answered with Female) and a workout; backed up from You. `own`: what else its gym says; `others`: its other gyms, not in use. */
export async function backupOfOldPhone(page: Page, bare = false, own: Record<string, unknown> = {}, others: Record<string, unknown>[] = []): Promise<string> {
  await page.addInitScript(() => {
    for (const k of ['share', 'canShare']) Object.defineProperty(Navigator.prototype, k, { value: undefined, configurable: true });
  });
  await welcome(page);
  const gym = (await dbAll<G>(page, 'gyms'))[0]!;
  await dbPut(page, { gyms: [{ ...gym, id: 'old-gym', stackStep: 10, createdAt: 1000, ...own }, ...others.map((o, i) => ({ ...gym, id: `other-gym-${i}`, isActive: false, ...o }))] });
  await page.evaluate(
    (id) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('anygym');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const tx = open.result.transaction('gyms', 'readwrite');
          tx.objectStore('gyms').delete(id);
          tx.oncomplete = () => (open.result.close(), resolve());
          tx.onerror = () => reject(tx.error);
        };
      }),
    gym.id,
  );
  if (!bare) {
    await dbPut(page, { profile: [{ id: 'me', defaultUnit: 'lb', createdAt: 1, intakeDoneAt: 1, intake: { goal: 'muscle', units: FEMALE } }] });
    await seedFinished(page, { 'barbell-incline-bench-press': [{ reps: 10, load: bar185 }] });
  }
  await page.goto('./#/settings');
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('backup').tap()]);
  const text = readFileSync(await download.path(), 'utf8');
  await newPhone(page);
  return text;
}

