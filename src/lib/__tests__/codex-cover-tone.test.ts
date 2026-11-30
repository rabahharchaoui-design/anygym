import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

beforeEach(() => { vi.resetModules(); vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('rest tone', () => {
  it('is silent if audio is unavailable or construction is blocked', async () => {
    vi.stubGlobal('AudioContext', undefined);
    vi.stubGlobal('webkitAudioContext', undefined);
    const tone = await import('../tone');
    expect(() => { tone.unlockAudio(); tone.playTone(); }).not.toThrow();
    vi.stubGlobal('AudioContext', class { constructor() { throw new Error('blocked'); } });
    expect(() => { tone.unlockAudio(); tone.playTone(); }).not.toThrow();
  });

  it('warms during idle, cancels an idle request, and reuses the context', async () => {
    const idle = vi.fn((_callback: () => void, _options: { timeout: number }) => 23);
    const cancel = vi.fn();
    const ctor = vi.fn(function () { return { state: 'running' }; });
    vi.stubGlobal('AudioContext', ctor);
    vi.stubGlobal('requestIdleCallback', idle);
    vi.stubGlobal('cancelIdleCallback', cancel);
    const { warmAudio, unlockAudio } = await import('../tone');
    const stop = warmAudio();
    expect(idle).toHaveBeenCalledWith(expect.any(Function), { timeout: 1500 });
    stop();
    expect(cancel).toHaveBeenCalledWith(23);
    idle.mock.calls[0]![0]();
    unlockAudio();
    warmAudio();
    expect(ctor).toHaveBeenCalledOnce();
    expect(idle).toHaveBeenCalledOnce();
  });

  it('cancels the timer fallback and quietly handles a rejected resume', async () => {
    const resume = vi.fn().mockRejectedValue(new Error('blocked'));
    const ctor = vi.fn(function () { return { state: 'suspended', resume }; });
    vi.stubGlobal('AudioContext', ctor);
    vi.stubGlobal('requestIdleCallback', undefined);
    const { warmAudio, unlockAudio, playTone } = await import('../tone');
    const stop = warmAudio();
    stop();
    vi.advanceTimersByTime(600);
    expect(ctor).not.toHaveBeenCalled();
    unlockAudio();
    await Promise.resolve();
    playTone();
    expect(resume).toHaveBeenCalledOnce();
    expect(ctor).toHaveBeenCalledOnce();
  });

  it('plays two sine notes with their own gain envelopes and stop times', async () => {
    const oscillators: any[] = [];
    const gains: any[] = [];
    const destination = {};
    vi.stubGlobal('AudioContext', class {
      state = 'running'; currentTime = 10; destination = destination;
      createOscillator() {
        const osc = { frequency: { value: 0 }, type: '', connect: vi.fn((gain) => gain), start: vi.fn(), stop: vi.fn() };
        oscillators.push(osc); return osc;
      }
      createGain() {
        const gain = { gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() }, connect: vi.fn() };
        gains.push(gain); return gain;
      }
    });
    const { playTone } = await import('../tone');
    playTone();
    expect(oscillators.map((o) => [o.type, o.frequency.value])).toEqual([['sine', 880], ['sine', 1175]]);
    for (const [i, start] of [10, 10.18].entries()) {
      expect(oscillators[i].start).toHaveBeenCalledWith(start);
      expect(oscillators[i].stop).toHaveBeenCalledWith(start + 0.34);
      expect(gains[i].gain.setValueAtTime).toHaveBeenCalledWith(0.0001, start);
      expect(gains[i].gain.exponentialRampToValueAtTime).toHaveBeenCalledWith(0.18, start + 0.02);
      expect(gains[i].gain.exponentialRampToValueAtTime).toHaveBeenCalledWith(0.0001, start + 0.32);
      expect(gains[i].connect).toHaveBeenCalledWith(destination);
    }
  });
});
