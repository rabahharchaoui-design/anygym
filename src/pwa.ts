// Service worker registration (PLAN checkpoint rule): a new version applies at once only when no
// workout or run is active. Otherwise it waits and Today shows "Update ready".
import { registerSW } from 'virtual:pwa-register';
import { getActiveRun } from './db/runs';
import { getActiveSession } from './db/workouts';
import { liveRunInMemory } from './lib/liveRunProbe';
import { applyWhenIdle, reloadWhenIdle, type Activity } from './lib/pwaUpdate';

export async function appActivity(): Promise<Activity> {
  try {
    // PLAN R9 (2): the slow run scan first, then the workout, then memory, each after the await before
    // it: a workout that began while the scan ran is seen (a start still writing is waited for, as
    // the read queues behind its write), and nothing is awaited after the last read.
    const run = await getActiveRun();
    const session = await getActiveSession();
    // A run in memory counts even when no row was saved yet (PLAN 4.6c 1): a reload would lose it.
    // So does the countdown before GO (PLAN R6 3): read after the storage, right before deciding.
    return { workout: !!session, run: !!run || liveRunInMemory() };
  } catch {
    // Storage unreadable: be safe and wait for a tap.
    return { workout: true, run: false };
  }
}

export function registerAppUpdates(): void {
  if (!('serviceWorker' in navigator)) return;
  const updateSW = registerSW({
    immediate: true,
    // The plugin would reload unconditionally once the new version controls the page: the
    // activity is checked again right there, so a workout started meanwhile is never reloaded.
    onNeedReload() {
      void reloadWhenIdle(appActivity, () => window.location.reload());
    },
    // PLAN R6 (3): applying removes the old files, so it never happens under a workout or run (the
    // countdown included); activity is read again right before (lib/pwaUpdate applyWhenIdle).
    onNeedRefresh() {
      void applyWhenIdle(appActivity, () => void updateSW(true));
    },
    onRegisteredSW(_url, registration) {
      // Home Screen apps stay open for days: look for a new version whenever the app comes back.
      if (!registration) return;
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') registration.update().catch(() => {});
      });
    },
  });
}
