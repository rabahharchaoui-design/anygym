// Grok PWA audit Dec 19 (MAJOR): once the drawings failed to load, a retry must never put the state
// back to 'wait' (FreshMuscles removes the whole card while waiting): it stays 'failed' until the
// file is here, and asks one at a time.
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('../FreshBody', () => {
  throw new Error('no signal');
});

afterEach(() => {
  vi.resetModules();
});

describe('freshBodyLoad after a failure', () => {
  it('stays failed through a retry, never back to wait', async () => {
    const load = await import('../freshBodyLoad');
    await load.loadFreshBody();
    expect(load.freshBodyState()).toBe('failed');
    const seen: string[] = [];
    load.subscribeFreshBody(() => seen.push(String(load.freshBodyState())));
    const retry = load.loadFreshBody();
    expect(load.freshBodyState()).toBe('failed');
    await retry;
    load.retryFreshBody?.();
    expect(load.freshBodyState()).toBe('failed');
    expect(seen).not.toContain('wait');
  });

  it('one ask at a time', async () => {
    const load = await import('../freshBodyLoad');
    await load.loadFreshBody();
    const a = load.loadFreshBody();
    const b = load.loadFreshBody();
    expect(a).toBe(b);
    await a;
  });
});
