import { describe, expect, it } from 'vitest';
import { calendarMonth, compareMonths, dayMarks, daySentence, monthOf, shiftMonth } from '../calendarMonth';
import { chartGeometry, CHART_BOX } from '../chartScale';

const at = (y: number, m: number, d: number, h = 12, min = 0) => new Date(y, m, d, h, min).getTime();
const none = { workouts: new Set<string>(), runs: new Set<string>() };

describe('calendarMonth (PLAN 7.1, Monday first, phone clock)', () => {
  it('starts on Monday: December 2026 begins on a Tuesday, so Monday Nov 30 leads', () => {
    const m = calendarMonth({ year: 2026, month: 11 }, none, at(2026, 11, 17));
    expect(m.title).toBe('December 2026');
    expect(m.weeks[0]![0]).toMatchObject({ key: '2026-11-30', day: 30, inMonth: false });
    expect(m.weeks[0]![1]).toMatchObject({ key: '2026-12-01', day: 1, inMonth: true });
    expect(m.weeks.flat().find((d) => d.today)?.key).toBe('2026-12-17');
  });
  it('always six weeks of seven; a month starting on Monday has no leading days', () => {
    const m = calendarMonth({ year: 2027, month: 1 }, none, 0); // Feb 1 2027 is a Monday
    expect(m.weeks).toHaveLength(6);
    expect(m.weeks.every((w) => w.length === 7)).toBe(true);
    expect(m.weeks[0]![0]).toMatchObject({ key: '2027-02-01', inMonth: true });
    expect(m.weeks[4]![0]).toMatchObject({ key: '2027-03-01', inMonth: false });
  });
  it('month edges: the last day of a month and the year change', () => {
    const m = calendarMonth({ year: 2026, month: 11 }, none, 0);
    const days = m.weeks.flat();
    expect(days.filter((d) => d.inMonth).map((d) => d.day)).toEqual(Array.from({ length: 31 }, (_, i) => i + 1));
    expect(days.find((d) => d.key === '2027-01-01')?.inMonth).toBe(false);
    expect(shiftMonth({ year: 2026, month: 11 }, 1)).toEqual({ year: 2027, month: 0 });
    expect(shiftMonth({ year: 2027, month: 0 }, -1)).toEqual({ year: 2026, month: 11 });
    expect(compareMonths({ year: 2026, month: 11 }, { year: 2027, month: 0 })).toBe(-1);
    expect(monthOf(at(2026, 11, 31, 23, 59))).toEqual({ year: 2026, month: 11 });
  });
  it('a workout started at 11:58 PM belongs to that day, even when it ends after midnight', () => {
    const marks = dayMarks([at(2026, 11, 15, 23, 58)], [at(2026, 11, 16, 0, 5)]);
    const days = calendarMonth({ year: 2026, month: 11 }, marks, 0).weeks.flat();
    expect(days.find((d) => d.key === '2026-12-15')).toMatchObject({ workout: true, run: false });
    expect(days.find((d) => d.key === '2026-12-16')).toMatchObject({ workout: false, run: true });
  });
  it('says the day in words', () => {
    const marks = dayMarks([at(2026, 11, 15)], [at(2026, 11, 15)]);
    const d = calendarMonth({ year: 2026, month: 11 }, marks, 0).weeks.flat().find((x) => x.key === '2026-12-15')!;
    expect(daySentence(d)).toBe('Tuesday, December 15: a workout and a run');
  });
});

describe('chartGeometry', () => {
  it('lowest value at the bottom, highest at the top, x by time', () => {
    const g = chartGeometry([
      { at: 0, value: 100 },
      { at: 10, value: 150 },
      { at: 40, value: 120 },
    ]);
    const { width, height, pad } = CHART_BOX;
    expect(g.points.map((p) => p.x)).toEqual([pad, pad + (width - 2 * pad) / 4, width - pad]);
    expect(g.points[0]!.y).toBe(height - pad);
    expect(g.points[1]!.y).toBe(pad);
    expect([g.min, g.max, g.peak]).toEqual([100, 150, 1]);
    expect(g.path.startsWith(`M${pad} ${height - pad}`)).toBe(true);
  });
  it('a flat line sits in the middle; the first of equal highs is the peak', () => {
    const g = chartGeometry([
      { at: 0, value: 5 },
      { at: 1, value: 5 },
    ]);
    expect(g.points.every((p) => p.y === CHART_BOX.height / 2)).toBe(true);
    expect(g.peak).toBe(0);
  });
  it('nothing in, nothing drawn', () => {
    expect(chartGeometry([]).points).toEqual([]);
  });
});
