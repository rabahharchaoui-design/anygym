import { useEffect, useMemo, useState } from 'react';
import { assetUrl } from '../data/exerciseInfo';
import type { DemoImages } from '../lib/exerciseInfo';
import { framesKey, knownFrames, lookUpFrames, photoBroken, type Frame } from '../lib/photoCache';
import { replaceBrokenPhoto } from './replaceBrokenPhoto';

/**
 * How a set of photos can be drawn right now (gate s2 finding 1):
 * - net: online, draw them normally (the service worker keeps each one it serves);
 * - checking: offline, the cache is being asked (draw nothing yet);
 * - cache: offline, draw exactly these cached URLs (null: that frame is not kept, leave it out);
 * - none: offline and the first frame is not kept: show the honest no photo state instead.
 */
export type Photos = { kind: 'net' } | { kind: 'checking' } | { kind: 'cache'; urls: (string | null)[] } | { kind: 'none' };

const fromAnswer = (urls: (string | null)[]): Photos => (urls[0] ? { kind: 'cache', urls } : { kind: 'none' });

/**
 * PLAN R6 (5): demos whose photo failed to load while the phone says online (Wi-Fi with no internet).
 * They read as offline from then on (the kept copies, else the honest note) until the phone is back online.
 */
const unreachable = new Set<string>();
// Whether or not a demo is on the screen then (as lib/photoCache does for its own answers).
if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') window.addEventListener('online', () => unreachable.clear());
/** Told of each failed photo: the kept copy's URL, or none when it failed to load from the network. */
const failures = new Set<(keptUrl?: string) => void>();

/** A photo of this demo failed to load: draw it as offline would, never a broken picture. */
export function photoLoadFailed(demo: DemoImages): void {
  const key = framesKey(demoFrames(demo));
  if (unreachable.has(key)) return;
  unreachable.add(key);
  for (const f of failures) f();
}

/**
 * Open bug Dec 8: a kept photo did not load (the free-room step cleared the cache after it was looked
 * up): forget the remembered answers and ask the cache again, so the view falls back to what is really
 * kept (else the honest no photo state), never a broken picture. Only the views drawing this file ask
 * again, and the file itself is passed by for the visit: one bad photo never reloads the others.
 */
export function photoCacheLost(url: string): void {
  photoBroken(url);
  replaceBrokenPhoto(url);
  for (const f of failures) f(url);
}

function now(frames: readonly Frame[] | null, key: string): Photos {
  if (!frames || frames.length === 0) return { kind: 'none' };
  if ((typeof navigator === 'undefined' || navigator.onLine) && !unreachable.has(key)) return { kind: 'net' };
  const known = knownFrames(key);
  return known ? fromAnswer(known) : { kind: 'checking' };
}

/** The demo's frames (2 to 4, PLAN D1) in order, each WebP first, then the JPG twin. */
export const demoFrames = (demo: DemoImages): Frame[] => demo.webp.map((w, i) => [assetUrl(w), assetUrl(demo.jpg[i]!)]);

export function usePhotos(frames: readonly Frame[] | null): Photos {
  const key = frames ? framesKey(frames) : '';
  const [st, setSt] = useState(() => ({ key, p: now(frames, key) }));
  const photos = st.key === key ? st.p : now(frames, key);
  const kind = photos.kind;
  useEffect(() => {
    // Grok PWA audit Dec 21: a lookup cut short by the page being away is not "no photo": it stays
    // checking and is asked again when the page is back (lib/photoCache lookUpFrames).
    const stopLookUp = kind === 'checking' && frames ? lookUpFrames(frames, key, (urls) => setSt({ key, p: fromAnswer(urls) })) : () => {};
    // Back online: photos can load (and be kept) again (the old answers are already forgotten, above).
    const onOnline = () => setSt({ key, p: now(frames, key) });
    const drawsKept = (url?: string) => url !== undefined && !!frames?.some((f) => f.includes(url));
    const onFailed = (keptUrl?: string) => (kind === 'net' ? unreachable.has(key) : kind === 'cache' && drawsKept(keptUrl)) && setSt({ key, p: now(frames, key) });
    window.addEventListener('online', onOnline);
    failures.add(onFailed);
    return () => {
      stopLookUp();
      window.removeEventListener('online', onOnline);
      failures.delete(onFailed);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, kind]);
  return photos;
}

/** usePhotos for one exercise demo (null: no demo). */
export function useDemoPhotos(demo: DemoImages | null | undefined): Photos {
  const frames = useMemo(() => (demo ? demoFrames(demo) : null), [demo]);
  return usePhotos(frames);
}
