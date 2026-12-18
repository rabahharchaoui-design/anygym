// A Monolith line chart (PLAN 7.1): a white line on graphite, one ice mark on the highest point, the
// axis saying the real lowest and highest values (or none, for a trend only chart) and the first and last dates. No gradient, no fill,
// no library. The plot is ONE touch surface (a slider): a touch, or a finger dragged along it, picks the
// point nearest in x (lib/chartScale nearestPoint), so a dot never sits inside a later point's target.
// The pick reads its date and value in the line above the chart (fixed height, so nothing moves).
// Left and right arrows move one point. Each point keeps a label for assistive tech, in a plain list.
// The geometry is lib/chartScale; the words come from the caller.
import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { CHART_BOX, chartGeometry, nearestPoint, type ChartInput } from '../lib/chartScale';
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

const KEY_STEP: Record<string, (i: number, last: number) => number> = {
  ArrowLeft: (i) => i - 1,
  ArrowDown: (i) => i - 1,
  ArrowRight: (i) => i + 1,
  ArrowUp: (i) => i + 1,
  Home: () => 0,
  End: (_, last) => last,
};

export function LineChart({ title, points, minText, maxText, testId }: Props) {
  const g = chartGeometry(points);
  const last = points.length - 1;
  const [picked, setPicked] = useState(last);
  const at = Math.min(picked, last);
  const shown = points[at];
  const reading = (p: LinePoint) => `${p.dateText}: ${p.valueText}`;
  // The drawing's own box: where the dots are on screen, whatever has or has not been styled yet.
  const drawing = useRef<SVGSVGElement>(null);
  const dragging = useRef(false);
  const { width, height } = CHART_BOX;

  const pickAt = (clientX: number) => {
    const r = drawing.current?.getBoundingClientRect();
    if (!r || r.width === 0) return;
    const i = nearestPoint(g.points, ((clientX - r.left) / r.width) * width);
    if (i >= 0) setPicked(i);
  };
  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    dragging.current = true;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    pickAt(e.clientX);
  };
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (dragging.current) pickAt(e.clientX);
  };
  const onEnd = () => {
    dragging.current = false;
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = KEY_STEP[e.key];
    if (!step || last < 0) return;
    e.preventDefault();
    setPicked(Math.max(0, Math.min(last, step(at, last))));
  };

  return (
    <figure className={styles.chart} data-testid={testId}>
      <figcaption className={styles.head}>
        <span className={styles.title}>{title}</span>
        <span className={`${styles.read} num`} aria-hidden="true" data-testid="chart-read">
          {shown ? `${shown.dateText} · ${shown.valueText}` : ''}
        </span>
      </figcaption>
      <div className={styles.plotRow}>
        {/* The touch is taken by the whole plot (the slider over it and the drawing under it), so a tap on a
            visible dot always picks, even in the moment before the screen's styles apply (Dec 18: WebKit
            under load drew a just opened screen unstyled for up to 200 ms, the dots showing beside the slider). */}
        <div className={styles.plot} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onEnd} onPointerCancel={onEnd} onLostPointerCapture={onEnd}>
          <svg ref={drawing} className={styles.svg} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" aria-hidden="true">
            <line className={styles.grid} x1={0} x2={width} y1={CHART_BOX.pad} y2={CHART_BOX.pad} vectorEffect="non-scaling-stroke" />
            <line className={styles.grid} x1={0} x2={width} y1={height - CHART_BOX.pad} y2={height - CHART_BOX.pad} vectorEffect="non-scaling-stroke" />
            <path className={styles.line} d={g.path} vectorEffect="non-scaling-stroke" />
            {g.points.map((p, i) => (
              // A zero length line with round caps: a dot that stays round when the box stretches.
              <line key={points[i]!.id} className={styles.dot} data-testid="chart-dot" data-peak={i === g.peak || undefined} data-picked={i === at || undefined} x1={p.x} x2={p.x} y1={p.y} y2={p.y} vectorEffect="non-scaling-stroke" />
            ))}
          </svg>
          {/* Every point's words for VoiceOver, placed on its dot (never a tap target: the surface below takes every touch). */}
          <ol className={styles.points} aria-label={`${title}, every workout`}>
            {g.points.map((p, i) => (
              <li key={points[i]!.id} className={styles.point} style={{ left: `${p.left}%`, top: `${p.top}%` }} aria-current={i === at || undefined} data-testid="chart-point">
                <span className={styles.hidden}>{reading(points[i]!)}</span>
              </li>
            ))}
          </ol>
          <div
            className={styles.surface}
            role="slider"
            tabIndex={0}
            aria-label={title}
            aria-orientation="horizontal"
            aria-valuemin={1}
            aria-valuemax={Math.max(1, points.length)}
            aria-valuenow={at + 1}
            aria-valuetext={shown ? reading(shown) : ''}
            data-testid="chart-scrub"
            onKeyDown={onKey}
          />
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
