// Open bug TF1 (first offline demo): the gym's photos are saved in rounds that try again by themselves.
import { describe, expect, it } from 'vitest';
import type { WarmResult } from '../photoWarm';
import { RETRY_MS, warmRounds } from '../warmRounds';

const OK: WarmResult = { saved: 1, kept: 0, failed: 0, stopped: false };
const tick = () => new Promise((r) => setTimeout(r, 0));

function rig() {
  const rounds: Array<{ signal: AbortSignal; end: (r: WarmResult) => void; fail: () => void }> = [];
  const timers: Array<{ fn: () => void; ms: number; off: boolean }> = [];
  const page = { ready: true };
  const r = warmRounds({
    round: (signal) => new Promise((end, fail) => rounds.push({ signal, end, fail: () => fail(new Error('x')) })),
    ready: () => page.ready,
    later: (fn, ms) => {
      const t = { fn, ms, off: false };
      timers.push(t);
      return () => void (t.off = true);
    },
  });
  const settle = async (res: WarmResult) => (rounds.at(-1)!.end(res), tick());
  const waiting = () => timers.filter((t) => !t.off);
  return { r, rounds, timers, page, settle, waiting };
}

describe('warmRounds', () => {
  it('one whole round is the last one', async () => {
    const { r, rounds, settle } = rig();
    r.go();
    r.go();
    expect(rounds).toHaveLength(1);
    await settle(OK);
    r.go();
    r.go(true);
    expect(rounds).toHaveLength(1);
  });

  it('failed files go again later, waiting longer each time; back online goes at once', async () => {
    const { r, rounds, timers, settle } = rig();
    r.go();
    for (const [i, ms] of [...RETRY_MS, RETRY_MS.at(-1)!].entries()) {
      await settle({ ...OK, failed: 1 });
      expect(timers[i]!.ms).toBe(ms);
      r.go(); // the page is back: the wait stands
      expect(rounds).toHaveLength(i + 1);
      timers[i]!.fn();
      expect(rounds).toHaveLength(i + 2);
    }
    await settle({ ...OK, failed: 1 });
    r.go(true);
    expect(timers.at(-1)!.off).toBe(true);
    await settle({ ...OK, failed: 1 });
    expect(timers.at(-1)!.ms).toBe(RETRY_MS[0]);
  });

  it('a round that throws goes again too', async () => {
    const { r, rounds, waiting } = rig();
    r.go();
    rounds[0]!.fail();
    await tick();
    expect(waiting()).toHaveLength(1);
  });

  it('paused (hidden) it stops, and goes on with the page; a retry due while hidden waits for the page', async () => {
    const { r, rounds, page, timers, settle } = rig();
    r.go();
    page.ready = false;
    r.pause();
    expect(rounds[0]!.signal.aborted).toBe(true);
    rounds[0]!.end({ ...OK, stopped: true });
    await tick();
    r.go();
    expect(rounds).toHaveLength(1);
    page.ready = true;
    r.go();
    expect(rounds).toHaveLength(2);
    await settle({ ...OK, failed: 2 });
    page.ready = false;
    timers[0]!.fn();
    expect(rounds).toHaveLength(2);
    page.ready = true;
    r.go();
    expect(rounds).toHaveLength(3);
  });

  it('another gym starts over, also after a whole round and while hidden', async () => {
    const { r, rounds, page, settle } = rig();
    r.go();
    await settle(OK);
    page.ready = false;
    r.renew();
    expect(rounds).toHaveLength(1);
    page.ready = true;
    r.go();
    expect(rounds).toHaveLength(2);
    r.renew();
    expect(rounds[1]!.signal.aborted).toBe(true);
    expect(rounds).toHaveLength(3);
    rounds[1]!.end(OK); // the old round's end says nothing about the new one
    await tick();
    r.go();
    expect(rounds).toHaveLength(3);
  });

  it('no room ends it for the visit; stop ends it for good', async () => {
    const a = rig();
    a.r.go();
    await a.settle({ ...OK, stopped: true, full: true });
    a.r.go(true);
    a.r.renew();
    expect(a.rounds).toHaveLength(1);
    const b = rig();
    b.r.go();
    await b.settle({ ...OK, failed: 1 });
    b.r.stop();
    expect(b.waiting()).toHaveLength(0);
    b.r.go(true);
    expect(b.rounds).toHaveLength(1);
  });
});
