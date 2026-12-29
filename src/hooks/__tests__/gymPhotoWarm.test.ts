import { afterEach, describe, expect, it, vi } from 'vitest';
import { setLiveRunProbe } from '../../lib/liveRunProbe';
import { PHOTO_URL_PATTERN } from '../../lib/photoVersion';
import { pastTheWorker } from '../../lib/photoWarm';
import { busyNow, toFetch, WORKOUT_FIRST_MS } from '../gymPhotoWarm';

afterEach(() => {
  vi.unstubAllGlobals();
  setLiveRunProbe(null);
});

describe('busyNow: when the gym photos wait', () => {
  it('waits out a workout\'s first seconds, each time one is opened, and the whole of a run', () => {
    const location = { hash: '#/' };
    vi.stubGlobal('window', { location });
    let now = 0;
    const busy = busyNow(() => now);
    expect(busy()).toBe(false);
    location.hash = '#/workout/1';
    expect(busy()).toBe(true);
    now = WORKOUT_FIRST_MS;
    expect(busy()).toBe(false);
    location.hash = '#/quick';
    expect(busy()).toBe(false);
    location.hash = '#/workout/2';
    expect(busy()).toBe(true);
    location.hash = '#/run';
    expect(busy()).toBe(true);
    location.hash = '#/history';
    expect(busy()).toBe(false);
    setLiveRunProbe(() => true);
    expect(busy()).toBe(true);
  });
});

it('busyNow: a later workout has its own first seconds, though nobody asked in between', () => {
  const location = { hash: '#/workout/1' };
  vi.stubGlobal('window', { location });
  let now = 0;
  const busy = busyNow(() => now);
  expect(busy()).toBe(true);
  now = 600_000; // a retry ten minutes later lands in the next workout
  location.hash = '#/workout/2';
  expect(busy()).toBe(true);
  now += WORKOUT_FIRST_MS - 1;
  location.hash = '#/workout/2/exercise/squat'; // the same workout, one screen in
  expect(busy()).toBe(true);
  now += 1;
  expect(busy()).toBe(false);
});

it('its fetches stay out of the service worker\'s photo rule', () => {
  for (const url of ['/anygym/ex/Barbell_Squat/0.webp?v=abc1234', '/anygym/ex/Barbell_Squat/0.webp']) {
    expect(PHOTO_URL_PATTERN.test(url)).toBe(true);
    expect(PHOTO_URL_PATTERN.test(pastTheWorker(url))).toBe(false);
  }
});

describe('toFetch: what a cache still needs', () => {
  const page = () => new Response('<html>Sign in</html>', { headers: { 'content-type': 'text/html' } });
  const photo = () => new Response('p', { headers: { 'content-type': 'image/webp' } });
  const phone = (held: Record<string, Response>) => {
    const looks: string[] = [];
    vi.stubGlobal('window', { location: { href: 'https://app.test/' } });
    const cache = {
      keys: async () => Object.keys(held).map((u) => ({ url: new URL(u, 'https://app.test/').href })),
      match: async (u: string) => (looks.push(u), held[u]),
    };
    vi.stubGlobal('caches', { open: async () => cache });
    return looks;
  };
  const run = (name: string, urls: string[], signal = new AbortController().signal) => toFetch(name, urls, async () => undefined, signal);

  it('a Wi-Fi sign-in page kept as a photo counts as missing, after the ones that are really missing; no body is read', async () => {
    const held = { '/exc/a/0.webp': photo(), '/exc/b/0.webp': page() };
    phone(held);
    expect(await run('one', ['/exc/a/0.webp', '/exc/b/0.webp', '/exc/c/0.webp'])).toEqual(['/exc/c/0.webp', '/exc/b/0.webp']);
    expect(Object.values(held).map((r) => r.bodyUsed)).toEqual([false, false]);
  });

  it('a photo found right is not looked at again in this visit; a wrong one is', async () => {
    const looks = phone({ '/exc/a/0.webp': photo(), '/exc/b/0.webp': page() });
    await run('two', ['/exc/a/0.webp', '/exc/b/0.webp']);
    expect(await run('two', ['/exc/a/0.webp', '/exc/b/0.webp'])).toEqual(['/exc/b/0.webp']);
    expect(looks).toEqual(['/exc/a/0.webp', '/exc/b/0.webp', '/exc/b/0.webp']);
  });

  it('cut short: looks no further', async () => {
    const looks = phone({ '/exc/a/0.webp': page() });
    const cut = new AbortController();
    cut.abort();
    await run('three', ['/exc/a/0.webp'], cut.signal);
    expect(looks).toEqual([]);
  });
});
