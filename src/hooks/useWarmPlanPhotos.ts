// PLAN 3.6k (audit A4): once the first load has settled and a plan exists, the current plan's photos
// are saved for offline in the background (lib/photoWarm.ts); again whenever the plan, its build or
// an "Always use this" pick changes. Skipped offline and when the phone asks to save data. Nothing
// is shown: a photo that fails is tried again on the next launch.
// Open bug TF1: then the photos of the active gym's other moves (hooks/gymPhotoWarm.ts, its own file).
import { useEffect } from 'react';
import { db } from '../db/schema';
import { getPlanState } from '../db/planState';
import { assetUrl, demoFor } from '../data/exerciseInfo';
import { planById } from '../data/plans';
import { alwaysPicksFor, planExerciseIds, planPhotoPaths } from '../lib/planPhotos';
import { browserWarmDeps, warmPhotos, type WarmDeps } from '../lib/photoWarm';
import { warmAcrossPageHide } from './warmAcrossPageHide';
import { wantsLessData } from '../ui/icon3d/icons';
import { pageLeaving } from '../ui/pageLeaving';
import { useLive } from './useLive';
import { usePlanRegistry } from './usePlanRegistry';

async function planPhotoUrls(): Promise<string> {
  const state = await getPlanState();
  const plan = planById(state?.planId);
  if (!state || !plan) return '';
  const picks = alwaysPicksFor(plan.id, await db.exerciseSettings.toArray());
  return planPhotoPaths(planExerciseIds(plan, picks), demoFor, 'webp').map(assetUrl).join('\n');
}

const loaded = () =>
  new Promise<void>((done) => {
    if (document.readyState === 'complete') done();
    else window.addEventListener('load', () => done(), { once: true });
  });

/** The phone asks to save data (Low Data Mode): nothing is saved ahead. */
export const lessData = () => wantsLessData(navigator as never, (q) => typeof matchMedia === 'function' && matchMedia(q).matches);

/**
 * Saves these photos now, in the background. A page going away stops the fetches cleanly (WebKit
 * logs an error for a fetch cut by a page going away); coming back (pageshow) goes on with the rest
 * (PLAN 4.4b 16). `settled`: called after each go that was not cut by the page going away. Returns the stop for good.
 */
export function startPlanPhotoWarm(urls: string, deps: WarmDeps, win: Parameters<typeof warmAcrossPageHide>[1] = window, settled: () => void = () => undefined): () => void {
  return warmAcrossPageHide((signal) => loaded().then((): Promise<{ stopped: boolean }> | { stopped: boolean } => (signal.aborted || !deps.online() ? { stopped: true } : warmPhotos(urls ? urls.split('\n') : [], deps, signal))).finally(() => signal.aborted || settled()), win);
}

export function useWarmPlanPhotos(): void {
  const registry = usePlanRegistry().state;
  // The list as one string, so a re-render with the same photos never starts again (undefined: not read yet; '': no plan).
  const { data, error } = useLive(planPhotoUrls, [registry]);
  const urls = data ?? (error ? '' : undefined);
  useEffect(() => {
    const deps = browserWarmDeps();
    if (urls === undefined || !deps || lessData()) return;
    let live = true;
    let stopGym: (() => void) | null = null;
    let asked = false;
    // The next go (back online, the page back) asks again when the file could not be fetched.
    const gymNext = async () => {
      if (asked) return;
      asked = true;
      try {
        await deps.idle();
        if (!live || !deps.online() || pageLeaving()) return void (asked = false);
        const { startGymPhotoWarm } = await import('./gymPhotoWarm');
        if (live) stopGym = startGymPhotoWarm(urls ? urls.split('\n') : []);
      } catch {
        asked = false;
      }
    };
    const stop = startPlanPhotoWarm(urls, deps, window, () => void gymNext());
    return () => {
      live = false;
      stop();
      stopGym?.();
    };
  }, [urls]);
}
