import 'fake-indexeddb/auto';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Gym } from '../types';

// PLAN PERF1: the active gym through db/warmLive.ts (real Dexie, the app's own database): a screen drawn
// again starts with the kept gym; switching gyms drops the kept read in the switch's own write, so no
// screen ever starts with the gym that was active before.

const h = vi.hoisted(() => ({ states: [] as unknown[], index: 0, effect: undefined as undefined | (() => () => void) }));
vi.mock('react', () => ({
  useState: (initial?: unknown) => {
    const i = h.index++;
    if (!(i in h.states)) h.states[i] = typeof initial === 'function' ? (initial as () => unknown)() : initial;
    return [h.states[i], (value: unknown) => {
      h.states[i] = typeof value === 'function' ? (value as (old: unknown) => unknown)(h.states[i]) : value;
    }];
  },
  useEffect: (effect: () => () => void) => { h.effect = effect; },
}));
import { db } from '../schema';
import { startDb } from '../bootstrap';
import { makeGym } from '../gyms';
import { useActiveGym } from '../useActiveGym';
import { dropWarmLive, warmStart } from '../warmLive';

/** One mounted screen holding the hook (its own state slots). */
function mount() {
  h.states = []; h.index = 0; h.effect = undefined;
  const render = () => { h.index = 0; return useActiveGym(); };
  const first = render();
  const cleanup = h.effect!();
  return { first, render, cleanup };
}
const turns = () => new Promise<void>((r) => { let n = 8; const go = () => (n-- ? setTimeout(go, 0) : r()); go(); });
const until = async (pred: () => boolean) => { for (let i = 0; i < 100 && !pred(); i++) await turns(); expect(pred()).toBe(true); };

beforeEach(() => {
  vi.stubGlobal('document', { visibilityState: 'visible', addEventListener: () => {}, removeEventListener: () => {} });
});
afterEach(async () => {
  dropWarmLive();
  vi.unstubAllGlobals();
  await db.delete();
  await db.open();
});

it('a kept active gym is drawn again at once, and dropped the moment the gym changes', async () => {
  const home = await startDb();
  const hotel = makeGym({ name: 'Hotel', type: 'hotel', unit: 'lb' });
  await db.gyms.put(hotel);

  const a = mount();
  expect(a.first).toBeUndefined();
  await until(() => (a.render() as Gym | undefined)?.id === home.id);
  a.cleanup();
  await turns();
  expect(warmStart<Gym>('gym.active')?.data?.id).toBe(home.id);

  // Drawn again: the kept gym is there in the first render.
  const b = mount();
  expect((b.first as Gym | undefined)?.id).toBe(home.id);
  b.cleanup();
  await turns();

  // The switch: never served as it was, not even straight after the write.
  await db.transaction('rw', db.gyms, async () => {
    await db.gyms.update(home.id, { isActive: false });
    await db.gyms.update(hotel.id, { isActive: true });
  });
  expect(warmStart('gym.active')).toBeNull();
  await turns();
  const c = mount();
  expect(c.first).toBeUndefined();
  await until(() => (c.render() as Gym | undefined)?.id === hotel.id);
  c.cleanup();
});
