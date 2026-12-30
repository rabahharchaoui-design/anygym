// Exercise photos offline (gate s2 finding 1). The demo photos are not precached (PLAN 2.3: 13 MB
// would make the first visit slow), so offline a photo the phone never kept cannot load, and an
// <img> that fails logs an error in WebKit. So offline, a photo is only ever drawn from the cache:
// each frame is looked up first, and a frame the cache does not hold is simply not drawn.
import { onPageReturn, pageLeaving } from '../ui/pageLeaving';
import { isRightKind } from './rightKind';

/** One picture: its candidate URLs, preferred first (WebP, then its JPG twin). */
export type Frame = readonly string[];


type Match = (url: string) => Promise<unknown>;

// PLAN FL1 part 3 (orchestrator, Dec 9): once the page is going away (a reload, a navigation, the
// app to the background), no new cache lookup starts. WebKit reports a lookup still running on the
// stopped page as an error ("Context is stopped"), even though it is awaited and caught.
// Grok PWA audit Dec 21: the page can come back in the same visit (the phone unlocked). So a lookup
// skipped, failed or answered empty while the page was away is no answer at all (null below), never
// "not kept": the caller keeps checking and asks again when the page is back (lookUpFrames). The one
// page-leaving source is src/ui/pageLeaving.ts (pagehide; pageshow or visible again ends it).
const SKIPPED = Symbol('page away');
/** Kept files that did not draw in this visit (photoBroken): not used again until the answers are forgotten. */
const broken = new Set<string>();
const defaultMatch: Match = async (url) => {
  if (pageLeaving()) return SKIPPED;
  if (typeof caches === 'undefined' || broken.has(url)) return undefined;
  const hit = await caches.match(url);
  // A Wi-Fi sign-in page an older build kept is no photo (rightKind.ts): as good as not kept.
  return hit && (await isRightKind(url, hit)) ? hit : undefined;
};

/** The cache lookup used by default (exported for the tests). */
export const matchCached = (url: string) => defaultMatch(url);

/**
 * For each frame, the first candidate the cache holds, or null. Never throws, never fetches.
 * The whole answer is null when the page was away while it was asked: no answer, ask again later.
 */
export async function cachedFrames(frames: readonly Frame[], match: Match = defaultMatch): Promise<(string | null)[] | null> {
  let away = false;
  const urls = await Promise.all(
    frames.map(async (cands) => {
      for (const url of cands) {
        try {
          const hit = await match(url);
          if (hit === SKIPPED) away = true;
          else if (hit) return url;
        } catch {
          // Storage unreadable: treat as not kept (unless the page was away, below).
        }
        if (pageLeaving()) away = true;
      }
      return null;
    }),
  );
  return away ? null : urls;
}

/**
 * Asks the cache for these frames and hands over the answer (remembered under `key` when given). A
 * lookup the page being away cut short is not an answer: it is asked again once the page is back,
 * and only then (a normal visit makes no extra lookups). Returns a cancel.
 */
export function lookUpFrames(frames: readonly Frame[], key: string | null, done: (urls: (string | null)[]) => void, match: Match = defaultMatch): () => void {
  let live = true;
  let off = () => {};
  const ask = () => {
    const asked = forgets;
    void cachedFrames(frames, match).then((urls) => {
      if (!live) return;
      // The answers were forgotten meanwhile (the free-room step deleted the files): this one is old too.
      if (asked !== forgets) return ask();
      if (urls === null) {
        off = onPageReturn(() => {
          off();
          ask();
        });
        return;
      }
      if (key !== null) rememberFrames(key, urls);
      done(urls);
    });
  };
  ask();
  return () => {
    live = false;
    off();
  };
}

/** Lookups already answered this run, so a view opened again offline draws at once (no flash). */
const answered = new Map<string, (string | null)[]>();
/** How often the answers were forgotten: a lookup under way across it is asked again. */
let forgets = 0;
export const framesKey = (frames: readonly Frame[]) => frames.map((f) => f.join('|')).join('||');
export const knownFrames = (key: string) => answered.get(key);
export const rememberFrames = (key: string, urls: (string | null)[]) => void answered.set(key, urls);
const dropAnswers = () => {
  forgets++;
  answered.clear();
};
/** Back online: photos shown from now on get kept, so earlier offline answers may be stale. */
export const forgetFrames = () => {
  broken.clear();
  dropAnswers();
};
/** This kept file did not draw (deleted since, or not a picture inside): every later lookup passes it by. */
export const photoBroken = (url: string) => {
  broken.add(url);
  dropAnswers();
};
// One listener for the whole app: the signal may come back while no demo is on the screen. It is added
// before any view's own, so a view asking on the same event already finds the old answers gone.
if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') window.addEventListener('online', forgetFrames);
