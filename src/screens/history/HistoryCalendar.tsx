// The History calendar (PLAN 7.1, SPEC 8.5 "calendar dots"): a Monday first month above the list, a
// dot on each day a counted workout was started (lib/streak countsAsWorkout) and a small ring on each
// day a measured run was started (lib/run measurableRuns). Arrows or a sideways swipe change month
// (at once with Reduce Motion); a marked day scrolls the list to its first row. No day streaks.
import { useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import type { FinishedWorkout } from '../../db/history';
import type { Run } from '../../db/types';
import { calendarMonth, compareMonths, dayMarks, daySentence, monthOf, shiftMonth, WEEKDAY_LETTERS, WEEKDAY_NAMES, type CalendarDay } from '../../lib/calendarMonth';
import { countsAsWorkout } from '../../lib/streak';
import { measurableRuns } from '../../lib/run/records';
import { ChevronLeft, ChevronRight } from '../../ui/icons';
import { INSTANT, SHEET_SPRING } from '../../ui/motion';
import { useReducedMotionLive } from '../../ui/useReducedMotionLive';
import styles from './HistoryCalendar.module.css';

/** How far a finger must travel sideways (and more than up or down) to change month. */
const SWIPE_PX = 48;

type Props = { workouts: readonly FinishedWorkout[]; runs: readonly Run[]; now: number };

/** Scrolls the History list to the first row of `key` (rows carry data-day). */
function scrollToDay(key: string, reduce: boolean): void {
  document.querySelector<HTMLElement>(`[data-day="${key}"]`)?.scrollIntoView({ block: 'start', behavior: reduce ? 'auto' : 'smooth' });
}

export function HistoryCalendar({ workouts, runs, now }: Props) {
  const reduce = useReducedMotionLive();
  const marks = useMemo(() => {
    const counted = workouts.filter((w) => countsAsWorkout({ id: w.session.id, startedAt: w.session.startedAt, ...(w.session.endedAt !== undefined ? { endedAt: w.session.endedAt } : {}), imported: w.session.imported, workSets: w.sets, liftedLb: 0 }));
    return dayMarks(
      counted.map((w) => w.session.startedAt),
      measurableRuns(runs).map((r) => r.startedAt),
    );
  }, [workouts, runs]);
  const latest = monthOf(now);
  const starts = [...workouts.filter((w) => !w.session.imported).map((w) => w.session.startedAt), ...runs.map((r) => r.startedAt)];
  const earliest = starts.length ? monthOf(Math.min(...starts)) : latest;
  const [shown, setShown] = useState(latest);
  const [dir, setDir] = useState(0);
  const month = calendarMonth(shown, marks, now);
  const canBack = compareMonths(shown, earliest) > 0;
  const canNext = compareMonths(shown, latest) < 0;
  const move = (n: number) => {
    if ((n < 0 && !canBack) || (n > 0 && !canNext)) return;
    setDir(n);
    setShown((m) => shiftMonth(m, n));
  };
  const start = useRef<{ x: number; y: number } | null>(null);

  const cell = (d: CalendarDay) => {
    if (!d.inMonth) return <span key={d.key} className={styles.cell} aria-hidden="true" />;
    const marked = d.workout || d.run;
    const inner = (
      <>
        <span className={`${styles.num} num`}>{d.day}</span>
        <span className={styles.marks} aria-hidden="true">
          {d.workout && (
            <svg className={styles.dot} viewBox="0 0 6 6" data-testid="cal-workout">
              <circle cx="3" cy="3" r="3" />
            </svg>
          )}
          {d.run && (
            <svg className={styles.ring} viewBox="0 0 6 6" data-testid="cal-run">
              <circle cx="3" cy="3" r="2.25" />
            </svg>
          )}
        </span>
      </>
    );
    return marked ? (
      <button key={d.key} type="button" className={`${styles.cell} ${styles.day} pressable`} data-today={d.today || undefined} data-key={d.key} aria-label={daySentence(d)} onClick={() => scrollToDay(d.key, reduce)}>
        {inner}
      </button>
    ) : (
      <span key={d.key} className={`${styles.cell} ${styles.day}`} data-today={d.today || undefined} data-key={d.key}>
        {inner}
      </span>
    );
  };

  return (
    <section className={styles.calendar} aria-label="Calendar" data-testid="history-calendar">
      <div className={styles.head}>
        <h2 className={styles.title} aria-live="polite" data-testid="cal-title">
          {month.title}
        </h2>
        <button type="button" className={`${styles.arrow} pressable`} aria-label="Previous month" disabled={!canBack} onClick={() => move(-1)} data-testid="cal-prev">
          <ChevronLeft width={22} height={22} strokeWidth={2.4} aria-hidden="true" />
        </button>
        <button type="button" className={`${styles.arrow} pressable`} aria-label="Next month" disabled={!canNext} onClick={() => move(1)} data-testid="cal-next">
          <ChevronRight width={22} height={22} strokeWidth={2.4} aria-hidden="true" />
        </button>
      </div>
      <div className={styles.week} aria-hidden="true">
        {WEEKDAY_LETTERS.map((l, i) => (
          <abbr key={WEEKDAY_NAMES[i]} title={WEEKDAY_NAMES[i]} className={styles.weekday}>
            {l}
          </abbr>
        ))}
      </div>
      <div
        className={styles.swipe}
        onPointerDown={(e) => (start.current = { x: e.clientX, y: e.clientY })}
        onPointerUp={(e) => {
          const s = start.current;
          start.current = null;
          if (!s) return;
          const dx = e.clientX - s.x;
          if (Math.abs(dx) >= SWIPE_PX && Math.abs(dx) > Math.abs(e.clientY - s.y)) move(dx < 0 ? 1 : -1);
        }}
        onPointerCancel={() => (start.current = null)}
      >
        <motion.div
          key={`${shown.year}-${shown.month}`}
          className={styles.grid}
          initial={reduce || dir === 0 ? false : { opacity: 0, x: dir * 24 }}
          animate={{ opacity: 1, x: 0 }}
          transition={reduce ? INSTANT : SHEET_SPRING}
          data-testid="cal-grid"
        >
          {month.weeks.flat().map(cell)}
        </motion.div>
      </div>
    </section>
  );
}
