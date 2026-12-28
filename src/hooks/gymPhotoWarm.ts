// Open bug TF1 (first offline demo; SPEC 0 rule 4): after the plan's photos (useWarmPlanPhotos), the
// photos of every move Quick, Replace, the gear swap and search can offer at the active gym are saved
// for offline, quietly: a few at a time in idle time, first frames first (lib/gymPhotos.ts). Never on
// mobile data or Save Data where the browser tells, never during a run or a workout's first seconds,
// never while the page is hidden or the phone is short of room. Another gym: its set. Its own small
// file, loaded after the app has settled. The decks' extra moves (their use in a deck approved by the
// owner, Dec 20) load their photos only while a deck is open, by that rule (PLAN DECK1,
// tests/verify-3.5e.spec.ts); saving them ahead too is an open question for the owner.
// Sizes: data/__tests__/gymPhotoSizes.test.ts.
import { onApprovedChange } from '../data/candidateGate';
import { assetUrl, demoFor } from '../data/exerciseInfo';
import { SWAP_DATA } from '../data/patterns';
import { getActiveGym } from '../db/bootstrap';
import { framesFirst, gymExerciseIds } from '../lib/gymPhotos';
import { liveRunInMemory } from '../lib/liveRunProbe';
import { LIVE_START, subscribeLive, type LiveState } from '../lib/liveState';
import { browserWarmDeps, PHOTO_CACHE, picturesFreed, warmPhotos, type WarmResult } from '../lib/photoWarm';
import { isRightKind } from '../lib/rightKind';
import { warmRounds } from '../lib/warmRounds';
import { transitionRunning } from '../ui/nav';
import { pageLeaving } from '../ui/pageLeaving';
import { lessData } from './useWarmPlanPhotos';

/** A move approved on this phone (PLAN 3.5e) keeps its photos (exc/) in their own cache (vite.config.ts). */
const APPROVED_CACHE = 'candidate-photos';
/** A workout just opened has the phone to itself this long. */
export const WORKOUT_FIRST_MS = 20_000;
const LOOK_AGAIN_MS = 2_000;
/** Less room than this left for the app: nothing extra is saved. */
const ROOM_BYTES = 50_000_000;
/** The app's own files come first on a first visit: wait for them at most this long. */
const APP_FIRST_MS = 15_000;

const NO_ROOM: WarmResult = { saved: 0, kept: 0, failed: 0, stopped: true, full: true };

const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

type Link = EventTarget & { type?: string };
const link = () => (navigator as Navigator & { connection?: Link }).connection;
/** The browser says this is mobile data (Safari never tells). */
const onMobileData = () => ['cellular', 'wimax', 'bluetooth'].includes(link()?.type ?? '');

/** `busy`: a run, a screen sliding, or a workout under 20 s from when it was first seen here. Kept per workout: nobody may ask between two of them. */
export function busyNow(clock: () => number = Date.now): () => boolean {
  let workout: { id: string; since: number } | null = null;
  return () => {
    const { hash } = window.location;
    const id = /^#\/workout(?:\/([^/?]*)|$|\?)/.exec(hash);
    if (!id) workout = null;
    else if (workout?.id !== (id[1] ?? '')) workout = { id: id[1] ?? '', since: clock() };
    return liveRunInMemory() || /^#\/run(\/|$|\?)/.test(hash) || transitionRunning() || (workout !== null && clock() - workout.since < WORKOUT_FIRST_MS);
  };
}

/** The app cleared its pictures for the person's own data in this visit, or little room is left. */
async function shortOfRoom(): Promise<boolean> {
  if (picturesFreed() > 0) return true;
  try {
    const { quota, usage } = await navigator.storage.estimate();
    return quota !== undefined && usage !== undefined && quota - usage < ROOM_BYTES;
  } catch {
    return false; // The browser does not tell: a refused save still ends it.
  }
}

/** The app's own files are saved: the service worker has taken the page (clientsClaim, vite.config.ts), or it took too long. */
async function appSaved(signal: AbortSignal): Promise<void> {
  const end = Date.now() + APP_FIRST_MS;
  while (navigator.serviceWorker && !navigator.serviceWorker.controller && !signal.aborted && Date.now() < end) await wait(500);
}

/** The photos this gym needs, as one string (so the same list never starts again). */
async function gymPhotoUrls(): Promise<string> {
  const gym = await getActiveGym();
  return gym ? framesFirst(gymExerciseIds(SWAP_DATA, gym), demoFor).map(assetUrl).join('\n') : '';
}

/** Which of these photos the cache does not hold: one look at its list, not one lookup each. */
async function missingFrom(cacheName: string, urls: readonly string[]): Promise<string[]> {
  const kept = new Set((await (await caches.open(cacheName)).keys()).map((r) => r.url));
  return urls.filter((u) => !kept.has(new URL(u, window.location.href).href));
}

/** Kept photos looked at at a time, in idle time. */
const LOOK_BATCH = 25;
/** The kept photos seen to be photos in this visit, by cache: not looked at again. */
const seenRight = new Map<string, Set<string>>();

/**
 * The photos to fetch: the missing ones, then those kept as something else (a Wi-Fi sign-in page saved
 * before rightKind.ts was the rule). Only the kept answer's headers are looked at, never its body, and
 * each good one once a visit.
 */
export async function toFetch(cacheName: string, urls: readonly string[], idle: () => Promise<void>, signal: AbortSignal): Promise<string[]> {
  const missing = await missingFrom(cacheName, urls);
  const right = seenRight.get(cacheName) ?? new Set<string>();
  seenRight.set(cacheName, right);
  const gone = new Set(missing);
  const look = urls.filter((u) => !gone.has(u) && !right.has(u));
  const cache = await caches.open(cacheName);
  const wrong: string[] = [];
  for (let i = 0; i < look.length; i += LOOK_BATCH) {
    await idle();
    if (signal.aborted) break;
    await Promise.all(
      look.slice(i, i + LOOK_BATCH).map(async (u) => {
        const held = await cache.match(u);
        if (held && (await isRightKind(u, held))) right.add(u);
        else wrong.push(u);
      }),
    );
  }
  return [...missing, ...wrong];
}

/**
 * The address a photo is fetched from here: one the service worker's photo rules do not match, so it
 * stays out of it. A fetch cut by a lost signal then fails quietly here, not as an error in the worker,
 * and a full phone refuses this save only, without the worker emptying the plan's photos (purgeOnQuotaError).
 */
export const pastTheWorker = (url: string) => `${url}${url.includes('?') ? '&' : '?'}save`;

/** One quiet pass over the photos one cache still misses, then a look at whether they really are there. */
async function saveInto(cacheName: string, urls: readonly string[], busy: () => boolean, signal: AbortSignal): Promise<WarmResult> {
  const own = browserWarmDeps(cacheName)!;
  const idle = async () => {
    await own.idle();
    while (busy() && !signal.aborted) await wait(LOOK_AGAIN_MS);
  };
  const r = await warmPhotos(await toFetch(cacheName, urls, idle, signal), { ...own, fetch: (u, cut) => own.fetch(pastTheWorker(u), cut), idle, online: () => own.online() && !onMobileData() }, signal);
  if (r.stopped || r.failed || !r.saved || picturesFreed() > 0) return r;
  // The service worker empties its photo cache when the phone runs out (purgeOnQuotaError) and tells nobody.
  return (await missingFrom(cacheName, urls)).length ? { ...r, stopped: true, full: true } : r;
}

/** Starts saving `planUrls` still missing, then the active gym's photos. Returns the stop for good. */
export function startGymPhotoWarm(planUrls: readonly string[]): () => void {
  if (!browserWarmDeps()) return () => undefined;
  const busy = busyNow();
  let gymUrls: string | null = null;
  let live = true;
  let appKept = false;

  const round = async (signal: AbortSignal): Promise<WarmResult> => {
    if (!appKept) await appSaved(signal);
    appKept = true;
    if (await shortOfRoom()) return NO_ROOM;
    const urls = [...new Set([...planUrls, ...(gymUrls ? gymUrls.split('\n') : [])])];
    const approved = (u: string) => u.includes('/exc/');
    const sure = await saveInto(PHOTO_CACHE, urls.filter((u) => !approved(u)), busy, signal);
    if (sure.stopped) return sure;
    if (await shortOfRoom()) return NO_ROOM;
    const extra = await saveInto(APPROVED_CACHE, urls.filter(approved), busy, signal);
    return { ...extra, failed: sure.failed + extra.failed };
  };
  const usable = () => live && gymUrls !== null && document.visibilityState !== 'hidden' && !pageLeaving() && !lessData();
  const rounds = warmRounds({
    round,
    ready: usable,
    later: (fn, ms) => {
      const t = setTimeout(fn, ms);
      return () => clearTimeout(t);
    },
  });

  const apply = (urls: string) => {
    if (!live || urls === gymUrls) return;
    gymUrls = urls;
    rounds.renew();
  };
  const onVisible = () => (document.visibilityState === 'hidden' ? rounds.pause() : rounds.go());
  const onShow = () => rounds.go();
  const onOnline = () => rounds.go(true);
  let gym: LiveState<string> = LIVE_START;
  const offGym = subscribeLive(gymPhotoUrls, (next) => {
    gym = next(gym);
    if (gym.data !== undefined) apply(gym.data);
  });
  const offMoves = onApprovedChange(() => void gymPhotoUrls().then(apply, () => undefined));
  const listen: ReadonlyArray<readonly [EventTarget | undefined, string, () => void]> = [
    [document, 'visibilitychange', onVisible],
    [window, 'pagehide', rounds.pause],
    [window, 'beforeunload', rounds.pause],
    [window, 'pageshow', onShow],
    [window, 'online', onOnline],
    [link(), 'change', onShow],
  ];
  for (const [on, name, fn] of listen) on?.addEventListener?.(name, fn);
  return () => {
    live = false;
    for (const [on, name, fn] of listen) on?.removeEventListener?.(name, fn);
    offGym();
    offMoves();
    rounds.stop();
  };
}
