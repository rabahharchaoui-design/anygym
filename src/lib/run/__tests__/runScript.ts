// A run fed step by step, with everything the voice was handed on the way: positions, the engine's 5 s
// beat, location refused, the end. For tests of runs whose clock and track do not start together.
import { DEFAULT_RUN_SETUP, type RunSetup } from '../goal';
import { finishRun, liveMovingSec, liveStep, runCues, startLive, type LiveAction, type LiveRun, type VoiceEvent } from '..';

const T0 = 1_700_000_000_000;
export const ms = (sec: number) => T0 + sec * 1000;
const at = (sec: number, m: number, accuracy = 5) => ({ lat: 48 + m / 111_194.93, lng: 2, t: ms(sec), accuracy });

/** A run with what the voice said on the way. */
export function script(setup: RunSetup = DEFAULT_RUN_SETUP) {
  const cues: VoiceEvent[] = [];
  let run: LiveRun = startLive({ id: 't', now: T0, setup, unit: 'km', autoPause: true });
  const step = (action: LiveAction) => {
    const next = liveStep(run, action);
    cues.push(...runCues(run, next));
    run = next;
  };
  return {
    cues,
    get run() {
      return run;
    },
    set run(r: LiveRun) {
      run = r;
    },
    step,
    deny: (sec: number) => step({ type: 'gps', trouble: 'denied', now: ms(sec) }),
    /** The engine's 5 s beat. */
    beats: (from: number, to: number) => {
      for (let s = from; s <= to; s += 5) step({ type: 'tick', now: ms(s) });
    },
    fix: (sec: number, m: number, accuracy?: number) => step({ type: 'fix', point: at(sec, m, accuracy), now: ms(sec) }),
    /** North at 3 m/s (5:33 a km), one position a second. */
    go: (from: number, to: number, m0 = 0) => {
      for (let s = from; s <= to; s++) step({ type: 'fix', point: at(s, m0 + 3 * (s - from)), now: ms(s) });
    },
    clock: (sec: number) => liveMovingSec(run.tracker, ms(sec)),
    end: (sec: number) => finishRun(liveStep(run, { type: 'pause', now: ms(sec) }), ms(sec)),
  };
}
