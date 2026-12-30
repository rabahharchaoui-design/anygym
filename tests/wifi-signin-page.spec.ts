// A hotel Wi-Fi's sign-in page answers 200 for every address. With the real service worker: such an
// answer is never kept as a voice clip, a badge picture or a photo (src/lib/rightKind.ts), and one kept
// before the rule is fetched again instead of used. The test server answers an address it does not
// have with the app's own web page, 200: the same thing a sign-in page looks like.
import { readdirSync } from 'node:fs';
import { expect, test } from './fixtures';
import { offlineReady } from './helpers/offline';

test.use({ serviceWorkers: 'allow' });
test.skip(() => test.info().project.name !== 'iPhone 15', 'one WebKit phone: the service worker, not layout');

const first = (dir: string, end: string) => readdirSync(`public/${dir}`).find((f) => f.endsWith(end))!;
const RULES = [
  { cache: 'run-voice', missing: 'voice/not-there.m4a', file: `voice/${first('voice', '.m4a')}?v=spec`, kind: /^audio\// },
  { cache: 'badge-art', missing: 'badges/badge-not-there.png', file: `badges/${first('badges', '.png')}`, kind: /^image\// },
  { cache: 'stamp-art', missing: 'stamps/stamp-not-there.png', file: `stamps/${first('stamps', '.png')}`, kind: /^image\// },
  { cache: 'exercise-photos', missing: 'ex/Not_There/0.webp', file: 'ex/Barbell_Squat/0.webp?v=spec', kind: /^image\// },
];

for (const { cache, missing, file, kind } of RULES) {
  test(`${cache}: a web page is never kept, and one kept earlier is fetched again`, async ({ page }) => {
    await page.goto('./');
    await offlineReady(page);
    const ask = (path: string) => page.evaluate(async (p) => { const r = await fetch(`/anygym/${p}`); return { status: r.status, type: r.headers.get('content-type') ?? '' }; }, path);
    const kept = (path: string) => page.evaluate(async ([c, p]) => (await (await caches.open(c!)).match(`/anygym/${p}`))?.headers.get('content-type') ?? null, [cache, path]);

    expect(await ask(missing)).toMatchObject({ status: 200, type: expect.stringContaining('text/html') });
    // A right file asked for after it is kept: by then the wrong one would have been too.
    await page.evaluate(async ([c, p]) => {
      await (await caches.open(c!)).put(`/anygym/${p}`, new Response('<html>Sign in</html>', { headers: { 'Content-Type': 'text/html' } }));
    }, [cache, file]);
    expect((await ask(file)).type).toMatch(kind);
    await expect.poll(() => kept(file)).toMatch(kind);
    expect(await kept(missing)).toBeNull();
  });
}
