import { expect, test } from './fixtures';
import { dbAll } from './workout-helpers';

// IndexedDB v110 is Dexie v11. Frozen from release commit 8df23b1f; do not
// import the current schema here: this must continue to describe that release.
const stores: Record<string, { key: string | string[]; indexes: Array<string | string[]> }> = {
  profile: { key: 'id', indexes: [] }, gyms: { key: 'id', indexes: ['createdAt'] },
  plans: { key: 'id', indexes: [] }, planDays: { key: 'id', indexes: ['planId'] },
  sessions: { key: 'id', indexes: ['startedAt', 'gymId'] },
  sets: { key: 'id', indexes: ['sessionId', 'exerciseId', ['sessionId', 'order']] },
  runs: { key: 'id', indexes: ['startedAt'] },
  exerciseSettings: { key: ['exerciseId', 'gymId'], indexes: ['exerciseId'] },
  planState: { key: 'id', indexes: [] }, orderCounters: { key: 'sessionId', indexes: [] },
  submissions: { key: 'id', indexes: ['sessionId'] }, tombstones: { key: 'id', indexes: ['sessionId'] },
  kv: { key: 'key', indexes: [] }, journal: { key: 'id', indexes: ['sessionId'] },
  reportQueue: { key: 'id', indexes: ['createdAt'] },
  crashSignatures: { key: ['signature', 'day'], indexes: ['day'] },
  reportPreferences: { key: 'id', indexes: [] }, coachLifts: { key: 'key', indexes: ['exerciseId'] },
  coachChanges: { key: 'id', indexes: ['cardId', 'key', 'appliedAt'] },
  coachCards: { key: 'id', indexes: [] },
  efforts: { key: ['sessionId', 'exerciseId'], indexes: ['exerciseId', 'sessionId'] },
  candidateReviews: { key: 'id', indexes: [] },
};
const records: Record<string, object[]> = {
  profile: [{ id: 'me', defaultUnit: 'lb', createdAt: 1, intakeDoneAt: 1 }],
  gyms: [{ id: 'old-gym', name: 'Home', type: 'home', unit: 'lb', createdAt: 2, isActive: true, equipment: [], bars: { olympic: 45, womens: 35, ez_curl: null, trap: null, smith: null }, plateInventory: [], dumbbellRange: null, equipmentWeights: {}, stackStep: 5, plateColors: 'color' }],
  sessions: [{ id: 'old-session', gymId: 'old-gym', startedAt: 1700000000000, endedAt: 1700003600000, imported: false, exerciseIds: ['barbell-back-squat'] }],
  sets: [
    { id: 'old-set-1', sessionId: 'old-session', exerciseId: 'barbell-back-squat', order: 0, kind: 'work', uncertain: false, reps: 5, load: { kind: 'barbell', unit: 'lb', total: 225, barWeight: 45, perSide: [45, 45] } },
    { id: 'old-set-2', sessionId: 'old-session', exerciseId: 'barbell-back-squat', order: 1, kind: 'work', uncertain: false, reps: 6, load: { kind: 'barbell', unit: 'lb', total: 185, barWeight: 45, perSide: [45, 25] } },
  ],
  orderCounters: [{ sessionId: 'old-session', next: 2 }],
  exerciseSettings: [{ exerciseId: 'barbell-back-squat', gymId: 'old-gym', restSeconds: 120 }],
  efforts: [{ sessionId: 'old-session', exerciseId: 'barbell-back-squat', effort: 'good' }],
};

test('frozen v11 phone database opens in the current app with every row and load intact @matrix', async ({ page }) => {
  // A same-origin document that does not start the app or hold its database open.
  await page.goto('./manifest.webmanifest');
  await page.evaluate(({ stores, records }) => new Promise<void>((resolve, reject) => {
    const request = indexedDB.open('anygym', 110);
    request.onerror = () => reject(request.error);
    request.onupgradeneeded = () => {
      for (const [name, spec] of Object.entries(stores)) {
        const store = request.result.createObjectStore(name, { keyPath: spec.key });
        for (const key of spec.indexes) store.createIndex(Array.isArray(key) ? `[${key.join('+')}]` : key, key);
      }
    };
    request.onsuccess = () => {
      const db = request.result;
      const tx = db.transaction(Object.keys(records), 'readwrite');
      for (const [name, rows] of Object.entries(records)) for (const row of rows) tx.objectStore(name).add(row);
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onerror = () => { db.close(); reject(tx.error); };
      tx.onabort = () => { db.close(); reject(tx.error); };
    };
  }), { stores, records });

  await page.goto('./#/history');
  await expect(page.getByTestId('history-row')).toHaveCount(1);
  await expect(page.getByTestId('history-row')).toContainText('2 sets');
  for (const [table, expected] of Object.entries(records)) expect(await dbAll(page, table), table).toEqual(expected);
  expect(await dbAll(page, 'badges')).toEqual([]);
  const badge = { id: 'first-workout', earnedAt: 1700003600000, sessionId: 'old-session' };
  await page.evaluate((row) => new Promise<void>((resolve, reject) => {
    const open = indexedDB.open('anygym');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction('badges', 'readwrite');
      tx.objectStore('badges').add(row);
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onerror = () => { db.close(); reject(tx.error); };
    };
  }), badge);
  expect(await dbAll(page, 'badges')).toEqual([badge]);
});
