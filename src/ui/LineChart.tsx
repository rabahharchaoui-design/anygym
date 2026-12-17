// A Monolith line chart (PLAN 7.1): a white line on graphite, one ice mark on the highest point, the
// axis saying the real lowest and highest values (or none, for a trend only chart) and the first and last dates. No gradient, no fill,
// no library. Every point is a 44 pt tap target; a tap reads its value and date in the line above the
// chart (fixed height, so nothing moves). The geometry is lib/chartScale; the words come from the caller.
import { useState } from 'react';
import { CHART_BOX, chartGeometry, type ChartInput } from '../lib/chartScale';
import styles from './LineChart.module.css';

export type LinePoint = ChartInput & { id: string; /** "205 lb" */ valueText: string; /** "Dec 3" */ dateText: string };

type Props = {
  title: string;
  points: readonly LinePoint[];
  /** The axis words for the lowest and highest values ("185 lb", "225 lb"). Left out: a trend only chart, no value axis. */
  minText?: string;
  maxText?: string;
  testId?: string;
};

export function LineChart({ title, points, minText, maxText, testId }: Props) {
  const g = chartGeometry(points);
  const last = points.length - 1;
  const [picked, setPicked] = useState(last);
  const shown = points[Math.min(picked, last)];
  const { width, height } = CHART_BOX;
  return (
    <figure className={styles.chart} data-testid={testId}>
      <figcaption className={styles.head}>
        <span className={styles.title}>{title}</span>
        <span className={`${styles.read} num`} aria-live="polite" data-testid="chart-read">
          {shown ? `${shown.dateText} · ${shown.valueText}` : ''}
        </span>
      </figcaption>
      <div className={styles.plotRow}>
        <div className={styles.plot}>
          <svg className={styles.svg} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" aria-hidden="true">
            <line className={styles.grid} x1={0} x2={width} y1={CHART_BOX.pad} y2={CHART_BOX.pad} vectorEffect="non-scaling-stroke" />
            <line className={styles.grid} x1={0} x2={width} y1={height - CHART_BOX.pad} y2={height - CHART_BOX.pad} vectorEffect="non-scaling-stroke" />
            <path className={styles.line} d={g.path} vectorEffect="non-scaling-stroke" />
            {g.points.map((p, i) => (
              // A zero length line with round caps: a dot that stays round when the box stretches.
              <line key={points[i]!.id} className={styles.dot} data-peak={i === g.peak || undefined} data-picked={i === picked || undefined} x1={p.x} x2={p.x} y1={p.y} y2={p.y} vectorEffect="non-scaling-stroke" />
            ))}
          </svg>
          {g.points.map((p, i) => (
            <button
              key={points[i]!.id}
              type="button"
              className={styles.hit}
              style={{ left: `${p.left}%`, top: `${p.top}%` }}
              aria-label={`${points[i]!.dateText}: ${points[i]!.valueText}`}
              aria-pressed={i === picked}
              data-testid="chart-point"
              onClick={() => setPicked(i)}
            />
          ))}
        </div>
        {maxText !== undefined && minText !== undefined && (
          <div className={`${styles.axis} num`} aria-hidden="true">
            <span>{maxText}</span>
            <span>{minText}</span>
          </div>
        )}
      </div>
      <div className={`${styles.dates} num`} aria-hidden="true">
        <span>{points[0]?.dateText}</span>
        <span>{points[last]?.dateText}</span>
      </div>
    </figure>
  );
}
