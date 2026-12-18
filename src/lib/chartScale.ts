// A line chart's geometry (PLAN 7.1, the shared ui/LineChart). Pure: values over time into a fixed
// box, so the chart only draws. x is proportional to time (an honest gap between workouts), y runs
// from the lowest value at the bottom to the highest at the top; the axis says exactly those two.

/** The drawing box (an SVG viewBox); the chart stretches it to its width. */
export const CHART_BOX = { width: 300, height: 120, pad: 8 } as const;

export type ChartInput = { at: number; value: number };
export type ChartPoint = {
  /** In the box. */
  x: number;
  y: number;
  /** The same place as a percentage of the box, for the tap targets over it. */
  left: number;
  top: number;
};

export type ChartGeometry = {
  points: ChartPoint[];
  /** The SVG path through every point, in order. */
  path: string;
  min: number;
  max: number;
  /** The highest point (the first to reach it), for the one accent mark. */
  peak: number;
};

const round = (n: number): number => Math.round(n * 100) / 100;

/** Geometry of `input` (oldest first); every value is a real point, nothing smoothed or filled in. */
export function chartGeometry(input: readonly ChartInput[]): ChartGeometry {
  const { width, height, pad } = CHART_BOX;
  if (input.length === 0) return { points: [], path: '', min: 0, max: 0, peak: -1 };
  const values = input.map((p) => p.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const t0 = input[0]!.at;
  const t1 = input[input.length - 1]!.at;
  const spanT = t1 - t0;
  const spanV = max - min;
  const points = input.map((p, i): ChartPoint => {
    // One instant for every point (or one point): spread them evenly instead of piling them up.
    const fx = spanT > 0 ? (p.at - t0) / spanT : input.length > 1 ? i / (input.length - 1) : 0.5;
    // Every value the same: a flat line through the middle.
    const fy = spanV > 0 ? (p.value - min) / spanV : 0.5;
    const x = round(pad + fx * (width - 2 * pad));
    const y = round(height - pad - fy * (height - 2 * pad));
    return { x, y, left: round((x / width) * 100), top: round((y / height) * 100) };
  });
  const path = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x} ${p.y}`).join(' ');
  const peak = values.indexOf(max);
  return { points, path, min, max, peak };
}

/**
 * The point a touch at `x` (in the box) selects: the one nearest in x. A touch exactly half way
 * between two points picks the earlier one. -1 when there are no points. The chart has one touch
 * surface over the whole plot, so a dot can never sit inside a later point's target.
 */
export function nearestPoint(points: readonly Pick<ChartPoint, 'x'>[], x: number): number {
  let best = -1;
  let bestD = Infinity;
  points.forEach((p, i) => {
    const d = Math.abs(p.x - x);
    if (d < bestD) {
      best = i;
      bestD = d;
    }
  });
  return best;
}
