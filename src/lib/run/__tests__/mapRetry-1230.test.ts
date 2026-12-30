// Review Dec 30: the run map asks for what failed again by itself (no `online` event comes when only
// the internet behind the Wi-Fi was down), a few times with growing gaps, never while hidden, and a
// burst of `online` events is one request.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MAP_TRIES, mapRetry } from '../mapRetry';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

const HOUR = 3_600_000;

/** A map whose every request fails after `answerMs` (null: no answer comes), and when each was sent, in s. */
function map(answerMs: number | null = 0) {
  const phone = { online: true, hidden: false };
  const at: number[] = [];
  const start = Date.now();
  const retry = mapRetry(
    () => {
      at.push((Date.now() - start) / 1000);
      if (answerMs === 0) retry.failed();
      else if (answerMs !== null) setTimeout(() => retry.failed(), answerMs);
    },
    { online: () => phone.online, hidden: () => phone.hidden },
  );
  const signal = (on: boolean) => {
    phone.online = on;
    if (on) retry.now();
    else retry.lost();
  };
  return { retry, at, phone, signal };
}

describe('the run map asks again', () => {
  it('waits 20 s, then twice as long each time, and stops after its tries', () => {
    const { retry, at } = map();
    retry.failed();
    vi.advanceTimersByTime(5 * HOUR);
    expect(at).toEqual([20, 60, 140, 300, 620, 1260, 2540]);
    expect(at).toHaveLength(MAP_TRIES);
  });

  it('many failures at once are one try', () => {
    const { retry, at } = map(null);
    for (let i = 0; i < 10; i++) retry.failed();
    vi.advanceTimersByTime(HOUR);
    expect(at).toEqual([20]);
  });

  it('a map that works again asks no more, and a later failure starts over', () => {
    const { retry, at } = map(null);
    retry.failed();
    retry.worked();
    vi.advanceTimersByTime(HOUR);
    retry.now();
    expect(at).toEqual([]);
    retry.failed();
    vi.advanceTimersByTime(20_000);
    expect(at).toEqual([3620]);
  });

  it('a map that is gone never asks', () => {
    const { retry, at } = map();
    retry.failed();
    retry.stop();
    vi.advanceTimersByTime(HOUR);
    expect(at).toEqual([]);
  });
});

describe('hidden', () => {
  it('asks nothing while hidden, then once when it shows again, the count kept', () => {
    const { retry, at, phone } = map();
    retry.failed();
    vi.advanceTimersByTime(60_000); // 2 tries used
    phone.hidden = true;
    vi.advanceTimersByTime(HOUR);
    retry.now();
    expect(at).toEqual([20, 60]);
    phone.hidden = false;
    retry.shown();
    retry.shown();
    expect(at).toEqual([20, 60, 3660]);
    vi.advanceTimersByTime(5 * HOUR);
    // The next gap is the fourth one (160 s), and there are still 7 in all.
    expect(at.slice(0, 4)).toEqual([20, 60, 3660, 3820]);
    expect(at).toHaveLength(MAP_TRIES);
  });

  it('showing again with nothing due asks nothing', () => {
    const { retry, at } = map();
    retry.failed();
    retry.shown();
    expect(at).toEqual([]);
  });
});

describe('the signal', () => {
  it('offline asks nothing; back online asks at once and the tries start over', () => {
    const { retry, at, signal } = map();
    retry.failed();
    vi.advanceTimersByTime(5 * HOUR);
    expect(at).toHaveLength(7);
    signal(false);
    vi.advanceTimersByTime(HOUR);
    expect(at).toHaveLength(7);
    signal(true);
    expect(at).toHaveLength(8);
    vi.advanceTimersByTime(5 * HOUR);
    expect(at).toHaveLength(14);
  });

  it('five online events are one request, whether it is still on its way or just failed, and restart nothing', () => {
    for (const answer of [null, 0]) {
      const { retry, at, signal } = map(answer);
      retry.failed();
      signal(false);
      signal(true);
      for (let i = 0; i < 4; i++) retry.now();
      expect(at).toHaveLength(1);
    }
    const { retry, at } = map();
    retry.failed();
    // Never offline: each one may ask, but all of them together stay under the one cap.
    for (let i = 0; i < 30; i++) {
      vi.advanceTimersByTime(10_000);
      retry.now();
    }
    vi.advanceTimersByTime(5 * HOUR);
    expect(at).toHaveLength(MAP_TRIES);
  });

  it('a real change right after a failed try is not lost: the next try comes in 20 s, not in minutes', () => {
    const { retry, at, signal } = map();
    retry.failed();
    vi.advanceTimersByTime(1_260_000);
    expect(at).toHaveLength(6);
    signal(false);
    signal(true);
    expect(at).toHaveLength(6);
    vi.advanceTimersByTime(20_000);
    expect(at).toHaveLength(7);
  });
});
