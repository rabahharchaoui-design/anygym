import { afterEach, describe, expect, it, vi } from 'vitest';
import { setLiveRunProbe } from '../../lib/liveRunProbe';
import { busyNow, WORKOUT_FIRST_MS } from '../gymPhotoWarm';

afterEach(() => {
  vi.unstubAllGlobals();
  setLiveRunProbe(null);
});

describe('busyNow: when the gym photos wait', () => {
  it('waits out a workout\'s first seconds, each time one is opened, and the whole of a run', () => {
    const location = { hash: '#/' };
    vi.stubGlobal('window', { location });
    let now = 0;
    const busy = busyNow(() => now);
    expect(busy()).toBe(false);
    location.hash = '#/workout/1';
    expect(busy()).toBe(true);
    now = WORKOUT_FIRST_MS;
    expect(busy()).toBe(false);
    location.hash = '#/quick';
    expect(busy()).toBe(false);
    location.hash = '#/workout/2';
    expect(busy()).toBe(true);
    location.hash = '#/run';
    expect(busy()).toBe(true);
    location.hash = '#/history';
    expect(busy()).toBe(false);
    setLiveRunProbe(() => true);
    expect(busy()).toBe(true);
  });
});
