import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// PLAN M18c: badge art replaced at the same path (M18d) must reach a phone that cached it, so the
// badge-art route revalidates. It stays a runtime cache only: badges are not in the precache (PLAN R4).

const config = readFileSync(new URL('../../vite.config.ts', import.meta.url), 'utf8');
const rule = new RegExp(`handler: '(\\w+)',\\s*options: \\{ cacheName: 'badge-art', expiration: \\{ maxEntries: (\\d+), purgeOnQuotaError: (\\w+)`).exec(config);

describe('badge-art runtime cache (PLAN M18c)', () => {
  it('revalidates in the background', () => {
    expect(rule?.[1]).toBe('StaleWhileRevalidate');
  });
  it('keeps its 40 entry limit and may be emptied when the phone is out of room', () => {
    expect(rule?.[2]).toBe('40');
    expect(rule?.[3]).toBe('true');
  });
  it('matches badge pictures only', () => {
    const pattern = /\/badges\/badge-[^/]+\.png$/;
    expect(config).toContain('urlPattern: /\\/badges\\/badge-[^/]+\\.png$/');
    expect(pattern.test('/anygym/badges/badge-new-pr-locked.png')).toBe(true);
    expect(pattern.test('/anygym/icons3d/later/passport-paris.png')).toBe(false);
  });
});
