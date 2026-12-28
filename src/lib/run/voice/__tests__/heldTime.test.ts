// What the coach says on a run whose clock holds time from before its track (location off, then on), next
// to the same run without it and with a real GPS gap: the words of one cue are true together, and match the
// screen. Every km here is run at 5:33. A cue that says the clock's time says no pace once the clock holds
// time the pace leaves out: "One kilometer. Six minutes, three seconds. Pace five thirty three" is no sum.
import { describe, expect, it } from 'vitest';
import { script } from '../../__tests__/runScript';
import { DEFAULT_RUN_SETUP, type RunSetup } from '../../goal';
import { summaryOf } from '../../summary';
import { CLIP_IDS } from '../clips';
import { composeCue, cueText } from '../compose';
import { finishedCue } from '../events';

const setup = (patch: Partial<RunSetup>): RunSetup => ({ ...DEFAULT_RUN_SETUP, ...patch });
const TWO_KM = setup({ type: 'distance', distance: { value: 2, unit: 'km' } });
const TEN_MIN = setup({ type: 'time', timeMin: 10 });

type Script = ReturnType<typeof script>;
/** Everything said, in words, the end last; and the numbers on the finish screen. */
function told(plan: RunSetup, drive: (s: Script) => number) {
  const s = script(plan);
  const row = s.end(drive(s));
  const cues = [...s.cues, finishedCue(row, 'km')].map(composeCue);
  for (const c of cues.flat()) expect(CLIP_IDS.has(c.id), c.id).toBe(true);
  const { time, distance, pace } = summaryOf(row, 'km');
  return { words: cues.map(cueText), screen: [time, distance, pace] };
}
const plain = (s: Script) => (s.go(0, 700), 700);
const offFirst = (s: Script) => {
  s.deny(0);
  s.beats(5, 25);
  s.go(30, 730);
  return 730;
};
/** Off for 30 s, 300 m, a 40 s hole over 120 m, then on past 2 km. */
const offThenGap = (s: Script) => {
  s.deny(0);
  s.beats(5, 25);
  s.go(30, 130);
  s.go(170, 730, 420);
  return 730;
};

describe('no held time', () => {
  it('time and pace, as ever', () => {
    expect(told(TWO_KM, plain)).toMatchInlineSnapshot(`
      {
        "screen": [
          "11:40",
          "2.10",
          "5:33",
        ],
        "words": [
          "One kilometer. Five minutes, Thirty three seconds. Pace Five Thirty three",
          "Halfway. Five minutes, Thirty four seconds.",
          "Two kilometers. Eleven minutes, Six seconds. Pace Five Thirty three",
          "Goal reached. Eleven minutes, Seven seconds.",
          "Run finished. Two point One kilometers. Eleven minutes, Forty seconds. Pace Five Thirty three per kilometer.",
        ],
      }
    `);
    expect(told(TEN_MIN, plain)).toMatchInlineSnapshot(`
      {
        "screen": [
          "11:40",
          "2.10",
          "5:33",
        ],
        "words": [
          "Halfway. Zero point Nine kilometers.",
          "One kilometer. Five minutes, Thirty three seconds. Pace Five Thirty three",
          "Goal reached. One point Eight kilometers.",
          "Two kilometers. Eleven minutes, Six seconds. Pace Five Thirty three",
          "Run finished. Two point One kilometers. Eleven minutes, Forty seconds. Pace Five Thirty three per kilometer.",
        ],
      }
    `);
  });
});

describe('location off for the first 30 s, then on', () => {
  it('a distance goal', () => {
    expect(told(TWO_KM, offFirst)).toMatchInlineSnapshot(`
      {
        "screen": [
          "12:10",
          "2.10",
          "5:33",
        ],
        "words": [
          "One kilometer. Six minutes, Three seconds.",
          "Halfway. Six minutes, Four seconds.",
          "Two kilometers. Eleven minutes, Thirty six seconds.",
          "Goal reached. Eleven minutes, Thirty seven seconds.",
          "Run finished. Two point One kilometers. Twelve minutes, Ten seconds.",
        ],
      }
    `);
  });
  it('a time goal', () => {
    expect(told(TEN_MIN, offFirst)).toMatchInlineSnapshot(`
      {
        "screen": [
          "12:10",
          "2.10",
          "5:33",
        ],
        "words": [
          "Halfway. Zero point Eight kilometers.",
          "One kilometer. Six minutes, Three seconds.",
          "Goal reached. One point Seven kilometers.",
          "Two kilometers. Eleven minutes, Thirty six seconds.",
          "Run finished. Two point One kilometers. Twelve minutes, Ten seconds.",
        ],
      }
    `);
  });
  it('and a real GPS gap in km 1', () => {
    expect(told(TWO_KM, offThenGap)).toMatchInlineSnapshot(`
      {
        "screen": [
          "11:30",
          "2.10",
          "5:33",
        ],
        "words": [
          "One kilometer.",
          "Halfway. Five minutes, Twenty four seconds.",
          "Two kilometers. Ten minutes, Fifty six seconds.",
          "Goal reached. Ten minutes, Fifty seven seconds.",
          "Run finished. Two point One kilometers. Eleven minutes, Thirty seconds.",
        ],
      }
    `);
  });
  it('one km only: the audit case', () => {
    expect(told(DEFAULT_RUN_SETUP, (s) => (s.deny(0), s.beats(5, 25), s.go(30, 364), 364))).toMatchInlineSnapshot(`
      {
        "screen": [
          "6:04",
          "1.00",
          "5:33",
        ],
        "words": [
          "One kilometer. Six minutes, Three seconds.",
          "Run finished. One kilometer. Six minutes, Four seconds.",
        ],
      }
    `);
  });
  it('held time too short for the note on the finish screen changes nothing', () => {
    const { words } = told(DEFAULT_RUN_SETUP, (s) => (s.deny(29.7), s.go(30, 364), 364));
    expect(words.filter((w) => w.includes('Pace Five Thirty three'))).toHaveLength(2);
  });
});
