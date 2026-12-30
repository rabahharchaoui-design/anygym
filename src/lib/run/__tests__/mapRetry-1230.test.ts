// Review Dec 30: the run map asks for its tile list again by itself when it failed while the phone
// says it is online (no `online` event ever comes), a few times with growing gaps.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MAP_TRIES, mapRetry } from '../mapRetry';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

const HOUR = 3_600_000;

describe('the run map asks again', () => {
  it('waits 20 s, then twice as long each time, and stops after its tries', () => {
    const at: number[] = [];
    const start = Date.now();
    const retry = mapRetry(() => {
      at.push((Date.now() - start) / 1000);
      retry.failed();
    }, () => true);
    retry.failed();
    vi.advanceTimersByTime(5 * HOUR);
    expect(at).toEqual([20, 60, 140, 300, 620, 1260, 2540]);
    expect(at).toHaveLength(MAP_TRIES);
  });

  it('many failures at once are one try', () => {
    const ask = vi.fn();
    const retry = mapRetry(ask, () => true);
    for (let i = 0; i < 10; i++) retry.failed();
    vi.advanceTimersByTime(HOUR);
    expect(ask).toHaveBeenCalledTimes(1);
  });

  it('a map that works again asks no more, and a later failure starts over', () => {
    const ask = vi.fn();
    const retry = mapRetry(ask, () => true);
    retry.failed();
    retry.worked();
    vi.advanceTimersByTime(HOUR);
    expect(ask).not.toHaveBeenCalled();
    retry.failed();
    vi.advanceTimersByTime(20_000);
    expect(ask).toHaveBeenCalledTimes(1);
  });

  it('a phone that says it is offline is not asked for anything; the signal back asks at once', () => {
    let online = false;
    const ask = vi.fn();
    const retry = mapRetry(ask, () => online);
    retry.failed();
    vi.advanceTimersByTime(HOUR);
    expect(ask).not.toHaveBeenCalled();
    online = true;
    retry.now();
    expect(ask).toHaveBeenCalledTimes(1);
  });

  it('a map that is gone never asks', () => {
    const ask = vi.fn();
    const retry = mapRetry(ask, () => true);
    retry.failed();
    retry.stop();
    vi.advanceTimersByTime(HOUR);
    expect(ask).not.toHaveBeenCalled();
  });
});
