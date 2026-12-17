// The Charts part (PLAN 7.1): best weight, estimated strength and total lifted per workout, over
// time, in the current gym's unit; strength as a trend only (SPEC 6: no estimate number is shown).
// Fewer than 2 workouts: no chart, one plain line. A metric the sets
// cannot give (no weight, no set of 1 to 15 reps) says why instead of drawing a guess.
import type { LiftHistory, Metric } from '../../../lib/liftHistory';
import { LineChart } from '../../../ui/LineChart';
import { chartNote, METRIC_NONE, METRIC_TITLE, metricText, shortDate, STRENGTH_EXPLAINED, trendWords } from './liftWords';
import styles from '../History.module.css';
import own from './Lift.module.css';

const METRICS: readonly Metric[] = ['best', 'strength', 'lifted'];

export function LiftCharts({ h }: { h: LiftHistory }) {
  const notes = [
    ...(h.converted ? [`Shown in ${h.unit}: workouts in the other unit are converted.`] : []),
    ...(h.otherLifts ? ['Workouts on another bar or another gym\'s machine are left out of charts and records.'] : []),
  ];
  return (
    <section className={styles.group} aria-labelledby="lift-charts">
      <h2 id="lift-charts" className={styles.groupTitle}>
        Charts
      </h2>
      {h.charted < 2 ? (
        <p className={own.plain} data-testid="lift-charts-none">
          Log this lift twice to see a chart
        </p>
      ) : (
        <>
          {METRICS.map((m) => {
            const pts = h.series[m];
            if (pts.length < 2)
              return (
                <p key={m} className={own.plainRow} data-testid={`lift-chart-none-${m}`}>
                  <span className={own.label}>{METRIC_TITLE[m]}</span> {METRIC_NONE[m]}
                </p>
              );
            if (m === 'strength')
              return (
                <div key={m}>
                  {/* SPEC 6: a trend, no estimate number: no axis values, a tap reads the date and the real set. */}
                  <LineChart testId="lift-chart-strength" title={METRIC_TITLE[m]} points={pts.map((p) => ({ id: p.sessionId, at: p.at, value: p.value, valueText: p.set ?? '', dateText: shortDate(p.at) }))} />
                  {h.trend && (
                    <p className={own.trend} data-testid="lift-trend">
                      {trendWords(h.trend.dir, h.trend.since)}
                    </p>
                  )}
                  <p className={own.quiet}>{STRENGTH_EXPLAINED}</p>
                </div>
              );
            const values = pts.map((p) => p.value);
            // A dumbbell pair: Best weight is one dumbbell, Total lifted counts both (said under each chart).
            const note = chartNote(m, h.loadKind);
            return (
              <div key={m}>
                <LineChart
                  testId={`lift-chart-${m}`}
                  title={METRIC_TITLE[m]}
                  points={pts.map((p) => ({ id: p.sessionId, at: p.at, value: p.value, valueText: metricText(m, p.value, h.unit, h.loadKind), dateText: shortDate(p.at) }))}
                  minText={metricText(m, Math.min(...values), h.unit, h.loadKind)}
                  maxText={metricText(m, Math.max(...values), h.unit, h.loadKind)}
                />
                {note && (
                  <p className={own.quiet} data-testid={`lift-chart-note-${m}`}>
                    {note}
                  </p>
                )}
              </div>
            );
          })}
        </>
      )}
      {notes.map((n) => (
        <p key={n} className={own.quiet} data-testid="lift-chart-note">
          {n}
        </p>
      ))}
    </section>
  );
}
