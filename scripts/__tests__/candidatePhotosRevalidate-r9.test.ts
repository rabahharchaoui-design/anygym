import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// PLAN R9 (3): a candidate photo replaced at the same path (public/exc/) shows its new version in the
// owner's Review: that route revalidates. The user's exercise photos stay cache first (each URL
// carries its file's hash, so a changed photo is a new entry anyway).

const config = readFileSync(new URL('../../vite.config.ts', import.meta.url), 'utf8');
const ruleOf = (cache: string) => new RegExp(`handler: '(\\w+)',\\s*options: \\{ cacheName: '${cache}'`).exec(config)?.[1];

describe('runtime cache handlers (PLAN R9 3)', () => {
  it('candidate photos revalidate in the background', () => {
    expect(ruleOf('candidate-photos')).toBe('StaleWhileRevalidate');
  });
  it.each(['exercise-photos', 'run-voice'])('%s stays cache first for offline use', (cache) => {
    expect(ruleOf(cache)).toBe('CacheFirst');
  });
});
