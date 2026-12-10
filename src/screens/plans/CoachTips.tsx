import { useId, useLayoutEffect, useRef, useState, type MouseEvent } from 'react';
import { useSameSpotTap } from '../../hooks/useSameSpotTap';
import { AnimatePresence, motion } from 'motion/react';
import { FADE, SHEET_SPRING } from '../../ui/motion';
import type { Tip, TipId } from '../../lib/coachTips';
import { CheckIcon, ChevronDown } from '../../ui/icons';
import styles from './CoachTips.module.css';
import { useReducedMotionLive } from '../../ui/useReducedMotionLive';

type Props = {
  tips: readonly Tip[];
  applied: readonly TipId[];
  onApply: (id: TipId) => void;
  onUndo: (id: TipId) => void;
  onApplyAll: () => void;
  onHide: () => void;
};

/**
 * "Coach tips (N)" on a plan (SPEC 22): one quiet row, collapsed by default. Open, each tip says what
 * is off and why in one line each, with its own Apply; Apply all and "Hide tips for this plan" below.
 * Never inside a workout. Applying is undoable from the tip itself and from the toast.
 */
/** How long the tapped tip is held under the finger while the plan above it settles. */
const HOLD_MS = 400;

export function CoachTips({ tips, applied, onApply, onUndo, onApplyAll, onHide }: Props) {
  const [open, setOpen] = useState(false);
  const panel = useId();
  const reduce = useReducedMotionLive();
  // PLAN M17 round 7: a double tap on Apply never reaches what slides under the finger (another tip's
  // Apply, or the Undo that replaces it): one same spot guard for every action in the list.
  const repeat = useSameSpotTap();
  // Applying changes the plan above the list (the tuned copy line, the days' words): the tapped control
  // stays exactly where it was, the page's scroll takes up the difference in the same frame.
  const anchor = useRef<{ el: HTMLElement; top: number } | null>(null);
  const act = (e: MouseEvent<HTMLButtonElement>, run: () => void) => {
    if (repeat(e)) return;
    const el = e.currentTarget.closest<HTMLElement>('[data-testid^="tip-"], [data-coach-footer]') ?? e.currentTarget;
    anchor.current = { el, top: el.getBoundingClientRect().top };
    run();
  };
  useLayoutEffect(() => {
    const a = anchor.current;
    anchor.current = null;
    if (!a || !a.el.isConnected) return;
    // The nearest parent that scrolls (the plan page), else the document.
    let scroller: HTMLElement | null = a.el.parentElement;
    while (scroller && !(/(auto|scroll)/.test(getComputedStyle(scroller).overflowY) && scroller.scrollHeight > scroller.clientHeight)) scroller = scroller.parentElement;
    const page = scroller ?? (document.scrollingElement as HTMLElement);
    // The plan above settles over a few frames (the tuned copy line, the days' words, the browser's own
    // scroll anchoring): the tapped control is held where the finger is until it has, or a hand scrolls.
    const until = performance.now() + HOLD_MS;
    let frame = 0;
    const hold = () => {
      const moved = a.el.getBoundingClientRect().top - a.top;
      if (a.el.isConnected && Math.abs(moved) >= 1) page.scrollTop += moved;
      if (performance.now() < until) frame = requestAnimationFrame(hold);
    };
    const stop = () => cancelAnimationFrame(frame);
    hold();
    page.addEventListener('touchmove', stop, { passive: true, once: true });
    page.addEventListener('wheel', stop, { passive: true, once: true });
    return () => {
      stop();
      page.removeEventListener('touchmove', stop);
      page.removeEventListener('wheel', stop);
    };
  }, [applied]);
  if (!tips.length) return null;
  const left = tips.filter((t) => !applied.includes(t.id)).length;
  return (
    <section className={styles.coach} data-open={open || undefined} data-testid="coach-tips" aria-label="Coach tips">
      <button type="button" className={`${styles.toggle} pressable`} aria-expanded={open} aria-controls={panel} onClick={() => setOpen((o) => !o)} data-testid="coach-tips-toggle">
        <span className={styles.toggleText}>
          Coach tips <span className="num">({tips.length})</span>
        </span>
        {applied.length > 0 && <span className={`${styles.count} num`}>{applied.length} applied</span>}
        <ChevronDown className={styles.chevron} width={18} height={18} strokeWidth={2.4} aria-hidden="true" />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key="panel"
            className={styles.fold}
            id={panel}
            initial={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
            animate={reduce ? { opacity: 1 } : { height: 'auto', opacity: 1 }}
            exit={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
            transition={reduce ? FADE : SHEET_SPRING}
          >
            <ol className={styles.list}>
              {tips.map((t) => {
                const on = applied.includes(t.id);
                return (
                  <li key={t.id} className={styles.tip} data-applied={on || undefined} data-testid={`tip-${t.id}`}>
                    <p className={styles.title}>{t.title}</p>
                    <p className={styles.why}>{t.why}</p>
                    {t.detail && (
                      <ul className={styles.detail}>
                        {t.detail.map((d) => (
                          <li key={d}>{d}</li>
                        ))}
                      </ul>
                    )}
                    <div className={styles.actions}>
                      {on ? (
                        <>
                          <span className={styles.done}>
                            <CheckIcon width={16} height={16} strokeWidth={3} aria-hidden="true" />
                            Applied
                          </span>
                          <button type="button" className={`${styles.textButton} pressable`} onClick={(e) => act(e, () => onUndo(t.id))} aria-label={`Undo: ${t.title}`}>
                            Undo
                          </button>
                        </>
                      ) : (
                        <button type="button" className={`${styles.apply} pressable`} onClick={(e) => act(e, () => onApply(t.id))} aria-label={`Apply: ${t.title}`} data-commit>
                          Apply
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
            <div className={styles.footer} data-coach-footer>
              {left > 1 && (
                <button type="button" className={`${styles.apply} pressable`} onClick={(e) => act(e, onApplyAll)} data-testid="apply-all" data-commit>
                  Apply all <span className="num">({left})</span>
                </button>
              )}
              <button type="button" className={`${styles.textButton} pressable`} onClick={onHide}>
                Hide tips for this plan
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
