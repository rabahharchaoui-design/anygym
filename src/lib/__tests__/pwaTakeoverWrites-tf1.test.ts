// TF1 follow-up (Codex bug hunt Dec 23 23:36, item 3): after a new version took over, Try again on a
// screen that could not open reloads the page, also under a workout. A set or an edit still being
// written at that moment may exist only in memory (an Edit set's values before its journal entry is
// stored), so the reload waits for the workout's writes in flight (the app's one log queue) to land,
// for a short while. One still running at the bound, or one that failed: no reload, the screen asks
// again in place (the same message with Try again comes back), and the next Try again checks again.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Activity } from '../pwaUpdate';

const workout: Activity = { workout: true, run: false };
const run: Activity = { workout: false, run: true };

let retry: typeof import('../loadRetry');
let queue: typeof import('../logQueue');
beforeEach(async () => {
  vi.resetModules();
  retry = await import('../loadRetry');
  queue = await import('../logQueue');
});
afterEach(() => vi.useRealTimers());

function held<T>() {
  let release!: (v: T) => void;
  let fail!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    release = res;
    fail = rej;
  });
  return { promise, release, fail };
}

const flush = async () => {
  for (let i = 0; i < 10; i++) await Promise.resolve();
};

describe('retryLoad waits for writes in flight before a takeover reload', () => {
  it('does not reload while a write is pending, and reloads once it landed', async () => {
    const write = held<boolean>();
    const reload = vi.fn();
    const inPlace = vi.fn();
    const done = retry.retryLoad(false, async () => workout, reload, inPlace, true, () => write.promise);
    await flush();
    expect(reload).not.toHaveBeenCalled();
    write.release(true);
    expect(await done).toBe('reload');
    expect(reload).toHaveBeenCalledOnce();
    expect(inPlace).not.toHaveBeenCalled();
  });

  it('a write that failed or did not land in time: no reload, asks again in place', async () => {
    const reload = vi.fn();
    const inPlace = vi.fn();
    expect(await retry.retryLoad(false, async () => workout, reload, inPlace, true, async () => false)).toBe('in-place');
    expect(reload).not.toHaveBeenCalled();
    expect(inPlace).toHaveBeenCalledOnce();
  });

  it('a waiting check that throws counts as not landed', async () => {
    const reload = vi.fn();
    const inPlace = vi.fn();
    const broken = () => Promise.reject(new Error('unreadable'));
    expect(await retry.retryLoad(true, async () => workout, reload, inPlace, true, broken)).toBe('in-place');
    expect(reload).not.toHaveBeenCalled();
  });

  it('a run never reloads, and its writes are not even waited for', async () => {
    const landed = vi.fn(async () => true);
    const reload = vi.fn();
    expect(await retry.retryLoad(false, async () => run, reload, vi.fn(), true, landed)).toBe('in-place');
    expect(reload).not.toHaveBeenCalled();
    expect(landed).not.toHaveBeenCalled();
  });
});

describe('with the app log queue (Edit set held before its journal write)', () => {
  it('holds the reload until the edit landed; at the bound with it still running, asks again in place', async () => {
    vi.useFakeTimers();
    const q = queue.createLogQueue();
    const edit = held<void>();
    void q.mutate('s1', () => edit.promise);
    const reload = vi.fn();
    const inPlace = vi.fn();

    const first = retry.retryLoad(false, async () => workout, reload, inPlace, true, () => q.allLanded(3000));
    await flush();
    expect(reload).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(3000);
    expect(await first).toBe('in-place');
    expect(reload).not.toHaveBeenCalled();
    expect(inPlace).toHaveBeenCalledOnce();

    // The next Try again checks again: the edit lands meanwhile, so it reloads.
    const second = retry.retryLoad(false, async () => workout, reload, inPlace, true, () => q.allLanded(3000));
    await flush();
    expect(reload).not.toHaveBeenCalled();
    edit.release();
    expect(await second).toBe('reload');
    expect(reload).toHaveBeenCalledOnce();
  });

  it('a Log set that failed while waited for: no reload (its row stays submitted for Try again)', async () => {
    const q = queue.createLogQueue();
    const log = held<boolean>();
    void q.claim('s1:squat', 'row-1', () => log.promise);
    const reload = vi.fn();
    const inPlace = vi.fn();
    const done = retry.retryLoad(false, async () => workout, reload, inPlace, true, () => q.allLanded(3000));
    await flush();
    log.release(false);
    expect(await done).toBe('in-place');
    expect(reload).not.toHaveBeenCalled();
  });
});

describe('logQueue.allLanded', () => {
  it('nothing in flight: true at once', async () => {
    expect(await queue.createLogQueue().allLanded(3000)).toBe(true);
  });

  it('waits for every workout and every kind of write, including ones queued meanwhile', async () => {
    const q = queue.createLogQueue();
    const a = held<boolean>();
    const b = held<void>();
    const c = held<boolean>();
    void q.submit('s1:squat', 'x', () => a.promise);
    void q.mutate('s2', () => b.promise);
    let out: boolean | null = null;
    void q.allLanded(3000).then((v) => (out = v));
    await flush();
    void q.claim('s1:bench', 'y', () => c.promise); // checked while waiting: waited for too
    a.release(true);
    b.release();
    await flush();
    expect(out).toBeNull();
    c.release(true);
    await flush();
    expect(out).toBe(true);
  });

  it('false when a write failed or threw', async () => {
    const q = queue.createLogQueue();
    const write = held<void>();
    const waited = q.allLanded(3000);
    void q.mutate('s1', () => write.promise)?.catch(() => undefined);
    expect(await waited).toBe(true); // started after: not part of that wait
    const again = q.allLanded(3000);
    write.fail(new Error('journal refused'));
    expect(await again).toBe(false);
    const sub = q.submit('s1:squat', 'z', async () => false);
    expect(await q.allLanded(3000)).toBe(false);
    await sub;
  });

  it('false at the bound while one still runs, and leaves no timer behind once settled', async () => {
    vi.useFakeTimers();
    const q = queue.createLogQueue();
    void q.mutate('s1', () => new Promise<void>(() => {}));
    const waited = q.allLanded(500);
    await vi.advanceTimersByTimeAsync(500);
    expect(await waited).toBe(false);
    const q2 = queue.createLogQueue();
    expect(await q2.allLanded(500)).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
  });
});
