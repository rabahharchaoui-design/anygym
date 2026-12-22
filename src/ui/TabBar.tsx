import { Link, useLocation } from 'react-router-dom';
import { motion } from 'motion/react';
import { tick } from './haptics';
import { SPRING } from './motion';
import { useNav } from './nav';
import { scrollTabToTop } from './ScrollSpot';
import { ICON_STROKE } from './icons';
import { activeTab, TABS } from './tabs';
import { useReducedMotionLive } from './useReducedMotionLive';
import styles from './TabBar.module.css';

/**
 * The tab bar (SPEC 23.1, Monolith style sheet; PLAN M19b): docked to the bottom edge, solid graphite
 * with a hairline on top, one line icon over each word, drawn from the TABS list. The active tab is
 * white and bold with a 20 x 3 px ice blue bar above it that slides between tabs (shared layout
 * animation) and lands on a small spring; the rest are titanium. The nav owns the one bottom inset
 * (PLAN 1.10b). Hidden on pushed screens.
 */
export function TabBar({ hidden = false }: { hidden?: boolean }) {
  const { pathname } = useLocation();
  const go = useNav();
  // Read live (PLAN M19b): Reduce Motion switched on while the app is open stops the slide at once.
  const reduce = useReducedMotionLive();
  // PLAN 3.5w: the bar is never inside a page snapshot. A tab switch moves only the screen's
  // content (nav.ts), and the bar (still data-pill for the specs) slides live between tabs on the
  // shared spring (layoutId).
  // Reduced motion: it simply jumps.
  // Pushed screens hide it like iOS: it slides away, and takes no taps or focus while gone.
  return (
    <nav className={styles.bar} aria-label="Main" data-hidden={hidden || undefined} aria-hidden={hidden || undefined} {...(hidden ? { inert: '' } : {})}>
      <div className={styles.capsule} data-tour="tabs">
        {TABS.map(({ to, label, id, icon: Icon }) => {
          const active = activeTab(pathname) === to;
          return (
            <Link
              key={to}
              to={to}
              className={styles.tab}
              data-active={active || undefined}
              aria-current={active ? 'page' : undefined}
              data-testid={`tab-${id}`}
              // Its own press (0.94, TabBar.module.css). The shared press's dim (base.css) would turn the
              // pressed tab into its own layer over the glass bar mid switch: dropped frames of the pill.
              data-no-press
              onClick={(e) => {
                e.preventDefault();
                // PLAN POL1: the same tab tapped again is a fresh visit: back to the top (iOS).
                if (pathname === to) return scrollTabToTop(to);
                tick();
                go(to, { kind: 'tab' });
              }}
            >
              {active && (
                <motion.span
                  layoutId="tab-pill"
                  className={styles.pill}
                  data-pill
                  data-reduce={reduce || undefined}
                  transition={reduce ? { duration: 0 } : SPRING}
                />
              )}
              <Icon className={styles.icon} strokeWidth={ICON_STROKE} aria-hidden="true" focusable="false" />
              <span className={styles.label}>{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
