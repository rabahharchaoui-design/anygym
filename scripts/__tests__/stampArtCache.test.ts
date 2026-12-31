import { existsSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { STAMP_ART_CACHE } from '../../src/lib/photoWarm';
import { CITY_STAMP } from '../../src/lib/stampArt';

// The city stamp is saved ahead under the address the service worker's own stamp rule answers.
const config = readFileSync(new URL('../../vite.config.ts', import.meta.url), 'utf8');

it('the finish screen stamp exists and has a runtime cache, outside the precache', () => {
  expect(existsSync(new URL(`../../public/${CITY_STAMP}`, import.meta.url))).toBe(true);
  const rule = new RegExp(`urlPattern: /(.+)/,\\s*handler: '(\\w+)',\\s*options: \\{ cacheName: '${STAMP_ART_CACHE}'`).exec(config);
  expect(rule?.[2]).toBe('StaleWhileRevalidate');
  const pattern = new RegExp(rule![1]!);
  expect(pattern.test(`https://x.test/anygym/${CITY_STAMP}`)).toBe(true);
  expect(pattern.test('https://x.test/anygym/badges/badge-new-pr.png')).toBe(false);
  expect(config).toMatch(/globIgnores: \[[^\]]*'stamps\/\*\*'/);
});
