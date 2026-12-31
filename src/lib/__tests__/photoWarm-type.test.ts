// A sign-in page of a Wi-Fi network answers 200 with a web page: never kept as a photo, a badge picture
// or a voice clip, and one kept before this rule is not used but fetched again (lib/rightKind.ts).
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BADGE_ART_CACHE, browserWarmDeps, PHOTO_CACHE, STAMP_ART_CACHE, warmIsDone, warmPhotos } from '../photoWarm';
import { KEEP_RIGHT_KIND } from '../rightKind';

const typed = (type: string, status = 200) => new Response('x', { status, headers: { 'Content-Type': type } });
const page = () => typed('text/html; charset=utf-8');

afterEach(() => vi.unstubAllGlobals());

/** The phone's own cache, and a network that gives these answers in turn. */
function phone(answers: Array<() => Response>, kept = new Map<string, Response>()) {
  vi.stubGlobal('caches', { open: async () => ({ match: async (u: string) => kept.get(u), put: async (u: string, r: Response) => void kept.set(u, r) }) });
  vi.stubGlobal('fetch', async () => answers.shift()!());
  return kept;
}
const depsFor = (cache: string) => ({ ...browserWarmDeps(cache)!, idle: async () => undefined, online: () => true });

const SAVES: Array<[string, string, string]> = [
  [PHOTO_CACHE, 'a.webp?v=1', 'image/webp'],
  [BADGE_ART_CACHE, 'badges/badge-a.png', 'image/png'],
  [STAMP_ART_CACHE, 'stamps/stamp-a.png', 'image/png'],
  ['run-voice', 'voice/n9.m4a?v=1', 'audio/mp4'],
];

describe.each(SAVES)('the background save into %s', (cache, url, right) => {
  it('a 200 answer of another kind is a failure, fetched again the next time', async () => {
    const kept = phone([page, () => typed(''), () => typed(right)]);
    for (let i = 0; i < 2; i++) {
      const r = await warmPhotos([url], depsFor(cache));
      expect(r).toMatchObject({ saved: 0, failed: 1 });
      expect(warmIsDone(r)).toBe(false);
      expect(kept.size).toBe(0);
    }
    expect(await warmPhotos([url], depsFor(cache))).toMatchObject({ saved: 1, failed: 0 });
  });

  it('a sign-in page kept earlier is replaced; a right file is left alone', async () => {
    const kept = phone([() => typed(right)], new Map([[url, page()]]));
    expect(await warmPhotos([url], depsFor(cache))).toMatchObject({ saved: 1, kept: 0 });
    expect(kept.get(url)!.headers.get('content-type')).toBe(right);
    expect(await warmPhotos([url], depsFor(cache))).toMatchObject({ saved: 0, kept: 1 });
  });
});

describe('the service worker rules', () => {
  const config = readFileSync('vite.config.ts', 'utf8');
  const caches = [...config.matchAll(/options: \{ cacheName: '([^']+)'([^\n]*)/g)].map((m) => ({ name: m[1]!, rest: m[2]! }));
  const at = (path: string) => ({ url: `https://x.test/anygym/${path}` });
  // As in sw.js: the functions are copied there as source text, with nothing around them.
  const asText = <K extends keyof typeof KEEP_RIGHT_KIND>(k: K) => new Function(`return ${KEEP_RIGHT_KIND[k].toString()}`)() as (typeof KEEP_RIGHT_KIND)[K];
  const FILES: Array<[string, string]> = [
    ['ex/Barbell_Squat/0.webp?v=1', 'image/webp'],
    ['ex/Barbell_Squat/0.jpg', 'image/jpeg'],
    ['exc/a/0.webp', 'image/webp'],
    ['badges/badge-a.png', 'image/png'],
    ['stamps/stamp-a.png', 'image/png'],
    ['voice/n9.m4a?v=1', 'audio/mp4'],
    ['voice/n9.m4a', 'audio/x-m4a'],
    ['assets/catalog-candidates-abc.js', 'application/javascript; charset=utf-8'],
    ['assets/catalog-candidates-abc.js', 'text/javascript'],
  ];

  it('every runtime cache has the rule', () => {
    expect(caches.map((c) => c.name).sort()).toEqual(['badge-art', 'candidate-list', 'candidate-photos', 'exercise-photos', 'run-voice', 'stamp-art']);
    for (const c of caches) expect(c.rest, c.name).toContain('plugins: [KEEP_RIGHT_KIND]');
  });

  it.each(FILES)('%s is kept as %s, never as a web page or an error', async (path, type) => {
    const keep = asText('cacheWillUpdate');
    const request = at(path);
    const good = typed(type);
    expect(await keep({ request, response: good })).toBe(good);
    expect(await keep({ request, response: page() })).toBeNull();
    expect(await keep({ request, response: typed('') })).toBeNull();
    expect(await keep({ request, response: typed(type, 404) })).toBeNull();
  });

  it.each(FILES)('%s kept earlier as a web page is not used, so it is fetched again', async (path, type) => {
    const use = asText('cachedResponseWillBeUsed');
    const good = typed(type);
    expect(await use({ request: at(path), cachedResponse: good })).toBe(good);
    expect(await use({ request: at(path), cachedResponse: page() })).toBeNull();
    expect(await use({ request: at(path), cachedResponse: undefined })).toBeNull();
  });
});
