import { describe, expect, it } from 'vitest';
import { CHART_BOX, chartGeometry, nearestPoint } from '../chartScale';

const xs = (...x: number[]) => x.map((v) => ({ x: v }));

describe('nearestPoint', () => {
  it('picks the point nearest in x', () => {
    expect(nearestPoint(xs(10, 50, 90), 12)).toBe(0);
    expect(nearestPoint(xs(10, 50, 90), 60)).toBe(1);
    expect(nearestPoint(xs(10, 50, 90), 89)).toBe(2);
  });

  it('a touch exactly half way picks the earlier point', () => {
    expect(nearestPoint(xs(10, 50), 30)).toBe(0);
    expect(nearestPoint(xs(10, 50, 90), 70)).toBe(1);
  });

  it('past either end picks the end point', () => {
    expect(nearestPoint(xs(10, 50, 90), -40)).toBe(0);
    expect(nearestPoint(xs(10, 50, 90), 400)).toBe(2);
  });

  it('one point: always that point; none: -1', () => {
    expect(nearestPoint(xs(150), 0)).toBe(0);
    expect(nearestPoint(xs(150), 300)).toBe(0);
    expect(nearestPoint([], 10)).toBe(-1);
  });

  it('clustered points 3 apart: each dot centre picks its own point, never a later one', () => {
    const pts = xs(100, 103, 106, 109);
    pts.forEach((p, i) => expect(nearestPoint(pts, p.x)).toBe(i));
    expect(nearestPoint(pts, 101.4)).toBe(0);
    expect(nearestPoint(pts, 101.6)).toBe(1);
  });

  it('works on the chart geometry: every drawn point selects itself', () => {
    const day = 86_400_000;
    const g = chartGeometry([0, 1, 2, 30, 31, 32].map((d, i) => ({ at: d * day, value: 100 + i })));
    g.points.forEach((p, i) => expect(nearestPoint(g.points, p.x)).toBe(i));
    expect(nearestPoint(g.points, CHART_BOX.width)).toBe(5);
  });
});
