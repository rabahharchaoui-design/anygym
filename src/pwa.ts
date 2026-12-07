// Service worker registration (PLAN checkpoint rule): a new version applies at once only when no
// workout or run is active. Otherwise it waits and Today shows "Update ready".
import { registerSW } from 'virtual:pwa-register';
import { getActiveRun } from './db/runs';
import { getActiveSession } from './db/workouts';
import { liveRunInMemory } from './lib/liveRunProbe';
import { applyWhenIdle, takeoverReloader, type Activity, type IdleWatch } from './lib/pwaUpdate';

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

/** R10 (3): the moments worth reading the activity again: every 15 s, coming back to the app, a screen change (Finish, the run's end). */
const WATCH_MS = 15_000;
const watchIdle: IdleWatch = (tick) => {
  const timer = window.setInterval(tick, WATCH_MS);
  document.addEventListener('visibilitychange', tick);
  window.addEventListener('hashchange', tick);
  return () => {
    window.clearInterval(timer);
    document.removeEventListener('visibilitychange', tick);
    window.removeEventListener('hashchange', tick);
  };
};

export function registerAppUpdates(): void {
  if (!('serviceWorker' in navigator)) return;
  // The plugin would reload unconditionally once the new version controls the page: the activity is
  // checked again right there, so a workout started meanwhile is never reloaded. R10 (3): the page
  // then reloads once, as soon as nothing is active (after Finish or the run), never under one.
  const onTakeover = takeoverReloader(appActivity, () => window.location.reload(), watchIdle);
  const updateSW = registerSW({
    immediate: true,
    onNeedReload() {
      void onTakeover();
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
