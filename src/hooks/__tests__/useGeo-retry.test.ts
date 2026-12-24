import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Grok run audit Dec 24 (reports/grok/audit-1224-0832-run.md): on the run start screen, indoors with
// location allowed, no position comes within the 20 s timeout and the chip says "No GPS signal". Try
// again must really try again: the old watch stops, the problem clears (the chip is back on "Finding
// GPS" at once) and a fresh watch starts. A position that comes later clears the problem by itself.

// A small hook harness (as in screens/quick/__tests__/codex-tfa-hide-retry-target): state lives in
// slots, each render reads it again. Effects do not run: the test calls `ask` as the taps do.
const h = vi.hoisted(() => ({ slots: [] as unknown[], cursor: 0 }));
vi.mock('react', () => ({
  useState(initial: unknown) {
    const i = h.cursor++;
    if (!(i in h.slots)) h.slots[i] = typeof initial === 'function' ? (initial as () => unknown)() : initial;
    return [h.slots[i], (value: unknown) => void (h.slots[i] = typeof value === 'function' ? (value as (v: unknown) => unknown)(h.slots[i]) : value)];
  },
  useRef(initial: unknown) {
    const i = h.cursor++;
    if (!(i in h.slots)) h.slots[i] = { current: initial };
    return h.slots[i];
  },
  useCallback: (fn: unknown) => fn,
  useEffect: () => {},
}));

import { useGeo } from '../useGeo';
import { gpsStatus } from '../../lib/run';

type Watch = { ok: PositionCallback; fail: PositionErrorCallback };
const phone = { watches: new Map<number, Watch>(), started: 0 };
const ERR = { PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 };

beforeEach(() => {
  h.slots = [];
  phone.watches = new Map();
  phone.started = 0;
  vi.stubGlobal('navigator', {
    geolocation: {
      watchPosition: (ok: PositionCallback, fail: PositionErrorCallback) => {
        phone.started++;
        phone.watches.set(phone.started, { ok, fail });
        return phone.started;
      },
      clearWatch: (id: number) => void phone.watches.delete(id),
    },
  });
});
afterEach(() => vi.unstubAllGlobals());

const render = () => {
  h.cursor = 0;
  return useGeo(false);
};
const status = () => gpsStatus(render(), Date.now());
const timeOut = (id: number) => phone.watches.get(id)!.fail({ ...ERR, code: ERR.TIMEOUT, message: 'timeout' } as GeolocationPositionError);
const fixOn = (id: number) =>
  phone.watches.get(id)!.ok({ coords: { latitude: 40.78, longitude: -73.97, accuracy: 8 }, timestamp: Date.now() } as GeolocationPosition);

describe('run start GPS: Try again after "No GPS signal"', () => {
  it('stops the old watch, clears the problem at once and starts a fresh watch', () => {
    render().ask();
    expect(status()).toBe('searching');
    timeOut(1);
    expect(status()).toBe('no-signal');

    render().ask(); // Try again
    expect(status(), 'the chip is back on Finding GPS at once').toBe('searching');
    expect(render().problem).toBeNull();
    expect(phone.started, 'a fresh watch started').toBe(2);
    expect([...phone.watches.keys()], 'the old watch was stopped').toEqual([2]);

    fixOn(2);
    expect(status()).toBe('good');
  });

  it('a position that comes later, without Try again, clears "No GPS signal" by itself', () => {
    render().ask();
    timeOut(1);
    expect(status()).toBe('no-signal');
    fixOn(1);
    expect(status()).toBe('good');
    expect(phone.started).toBe(1);
  });
});
