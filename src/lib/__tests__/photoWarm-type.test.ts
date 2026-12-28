// A sign-in page of a Wi-Fi network answers 200 with a web page: never kept as an exercise photo.
import { readFileSync } from 'node:fs';
import { expect, it, vi } from 'vitest';
import { browserWarmDeps, warmIsDone, warmPhotos } from '../photoWarm';

const page = () => new Response('<html>Sign in</html>', { status: 200, headers: { 'Content-Type': 'text/html' } });
const photo = () => new Response('p', { status: 200, headers: { 'Content-Type': 'image/webp' } });

it('a 200 answer that is not a picture is a failure, fetched again the next time', async () => {
  const kept = new Map<string, Response>();
  vi.stubGlobal('caches', { open: async () => ({ match: async (u: string) => kept.get(u), put: async (u: string, r: Response) => void kept.set(u, r) }) });
  const answers = [page, () => new Response('no type', { status: 200, headers: { 'Content-Type': '' } }), photo];
  vi.stubGlobal('fetch', async () => answers.shift()!());
  try {
    const deps = { ...browserWarmDeps()!, idle: async () => undefined, online: () => true };
    for (let i = 0; i < 2; i++) {
      const r = await warmPhotos(['a.webp'], deps);
      expect(r).toMatchObject({ saved: 0, failed: 1 });
      expect(warmIsDone(r)).toBe(false);
      expect(kept.size).toBe(0);
    }
    expect(await warmPhotos(['a.webp'], deps)).toMatchObject({ saved: 1, failed: 0 });
  } finally {
    vi.unstubAllGlobals();
  }
});

it('the service worker keeps only pictures under its photo rule too', async () => {
  const config = readFileSync('vite.config.ts', 'utf8');
  const rule = config.slice(config.indexOf('urlPattern: PHOTO_URL_PATTERN'));
  const source = /cacheWillUpdate: (.*?) \}\]/.exec(rule.slice(0, rule.indexOf('},\n          {')))?.[1];
  expect(source).toBeTruthy();
  const keep = new Function(`return ${source}`)() as (x: { response: Response }) => Promise<Response | null>;
  expect(await keep({ response: page() })).toBeNull();
  expect(await keep({ response: new Response('', { status: 404, headers: { 'Content-Type': 'image/webp' } }) })).toBeNull();
  for (const type of ['image/webp', 'image/jpeg']) expect(await keep({ response: new Response('p', { headers: { 'Content-Type': type } }) })).not.toBeNull();
});
