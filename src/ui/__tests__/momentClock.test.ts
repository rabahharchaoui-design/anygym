import { describe, expect, it } from 'vitest';
import { firstSeen, momentStyle } from '../momentClock';

describe('momentClock (PLAN M19e)', () => {
  it('a moment starts when its thing first appears, and a re-mount carries on from then', () => {
    expect(firstSeen('set-a', 1000)).toBe(1000);
    expect(firstSeen('set-a', 1500)).toBe(1000);
    expect(momentStyle('set-a', 1180)).toEqual({ '--moment': '180ms' });
  });
  it('a new thing starts at zero', () => {
    expect(momentStyle('set-b', 50)).toEqual({ '--moment': '0ms' });
  });
});
