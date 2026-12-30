// Audit, Dec 30: location comes back on during a run, and the first position is too rough to use. It is
// dropped, but it did arrive: the line must not go on saying that location is off.
import { describe, expect, it } from 'vitest';
import { liveNote, readLive, rewatchDue } from '..';
import { ms, script } from './runScript';

const ROUGH = 80;
const words = (s: ReturnType<typeof script>, sec: number) => liveNote(s.run, readLive(s.run).status, ms(sec))?.text;

describe('location off, then a position too rough to use', () => {
  const timed = () => {
    const s = script();
    s.deny(0);
    s.beats(5, 60);
    return s;
  };

  it('the line says Looking for GPS, and nothing else of the run changes', () => {
    const s = timed();
    expect(words(s, 60)).toBe('Location is off · only your time is kept');
    const before = s.run;
    s.fix(61, 0, ROUGH);
    expect(words(s, 61)).toBe('Looking for GPS');
    expect({ ...s.run, gps: 'denied' }).toEqual(before);
    expect(s.clock(70), 'the clock goes on by itself').toBe(70);
    expect(s.end(70)).toMatchObject({ movingSec: 70, distanceM: 0, points: [], timeOnly: true });
  });

  it('refused again after it: the line says off again', () => {
    const s = timed();
    s.fix(61, 0, ROUGH);
    s.deny(65);
    expect(words(s, 66)).toBe('Location is off · only your time is kept');
    expect(s.clock(70)).toBe(70);
  });

  it('refused in the middle of a measured run: after a rough position it is GPS lost, not off', () => {
    const s = script();
    s.go(0, 60);
    s.deny(61);
    expect(words(s, 90)).toBe('Location is off for AnyGym');
    const { tracker, points } = s.run;
    s.fix(90, 180, ROUGH);
    expect(words(s, 90)).toBe('GPS lost · time on hold');
    expect(s.run.tracker).toEqual(tracker);
    expect(s.run.points).toBe(points);
    expect(rewatchDue(s.run, ms(120), ms(90)), 'and the watch is started again while it is lost').toBe(true);
  });

  it('with location on a dropped position still changes nothing at all', () => {
    const s = script();
    s.go(0, 60);
    const before = s.run;
    s.fix(61, 183, ROUGH);
    expect(s.run).toBe(before);
  });
});
