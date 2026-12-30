import { useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { titleVars } from './titleFit';
import { titleFitClass, useTitleFit } from './useTitleFit';
import styles from './TopBar.module.css';

type Props = {
  title: string;
  /** Left of the bar: the BackButton on pushed screens. */
  leading?: ReactNode;
  trailing?: ReactNode;
  /** Plain tap on the large title (no visual affordance); used for the hidden diagnostics gesture. */
  onTitleTap?: () => void;
  /** Under the large title, still in the header block (e.g. the plan's meta line). */
  children?: ReactNode;
  /**
   * The large title stays in the bar and never shrinks (gate P12, Today): one look whether or not
   * the page scrolled (a toast scrolls Today's cards clear of it). The bar's fill still fades in.
   */
  pinned?: boolean;
  /** PLAN M14: the Monolith screen title (96 px at 430, weight 900) for a tab root drawn as its board. */
  giant?: boolean;
  /** PLAN YOU1: over the large title, in the header block (the You tab's photo circle). Not on pinned bars. */
  above?: ReactNode;
  /** PLAN YOU1: the giant title is one word that must stay on one line (a name): it shrinks, never wraps. */
  oneLine?: boolean;
};

/**
 * iOS large title bar (SPEC 23.1). The bar sits at the very top with exactly the top safe inset
 * (PLAN 1.10b). Over the first 30 px of scroll one progress value drives everything, so nothing
 * is ever sliced: the large title fades out completely, the bar's glass fades in, and the small
 * centered title appears once the large one is gone (on short pages too). The
 * large title wraps (never clipped at 130% text, PLAN 1.7g); the compact one is a decorative copy.
 */
/** Scroll distance over which the large title hands over to the compact one. */
export const COLLAPSE_PX = 30;
/** PLAN M19e: how much the large title shrinks over that distance (to 90%). */
const TITLE_SHRINK = 0.1;

export function TopBar({ title, leading, trailing, onTitleTap, children, pinned = false, giant = false, above, oneLine = false }: Props) {
  const barRef = useRef<HTMLElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  // A name keeps its one line; any other giant title over 28 characters takes at most two.
  const fitted = giant && !oneLine ? title : '';
  useTitleFit(titleRef, fitted);

  // PLAN POL1: before paint, so a screen shown again where it was scrolled (ui/ScrollSpot) draws its
  // collapsed bar in the first frame, never the large title over scrolled content.
  useLayoutEffect(() => {
    const bar = barRef.current;
    const big = titleRef.current;
    const scroller = bar?.closest<HTMLElement>('[data-scroller]');
    if (!bar || !big || !scroller) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      // One progress value over the first 30 px of scroll (also on short pages): the large title
      // fades out completely, the bar's glass fades in, and only then the compact title appears, so
      // the bar and its back button never sit over a visible large title.
      const p = Math.min(1, Math.max(0, scroller.scrollTop / COLLAPSE_PX));
      const passed = p >= 1;
      const scrolled = p > 0;
      bar.style.setProperty('--collapse', p.toFixed(3));
      if (!pinned) {
        big.style.opacity = p > 0 ? (1 - p).toFixed(3) : '';
        // PLAN M19e: the large title shrinks toward the bar as it hands over (transform only, scroll linked).
        big.style.transform = p > 0 ? `scale(${(1 - TITLE_SHRINK * p).toFixed(3)})` : '';
      }
      if (bar.dataset.compact !== String(passed)) bar.dataset.compact = String(passed);
      if (bar.dataset.scrolled !== String(scrolled)) bar.dataset.scrolled = String(scrolled);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    // PLAN 5.1: a pinned bar stays over the page, so anything scrolled into view (VoiceOver focus,
    // a scroll to a control) lands under it, never behind it.
    if (pinned) scroller.style.scrollPaddingTop = `${bar.offsetHeight}px`;
    scroller.addEventListener('scroll', onScroll, { passive: true });
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(onScroll) : null;
    ro?.observe(scroller);
    return () => {
      if (pinned) scroller.style.scrollPaddingTop = '';
      scroller.removeEventListener('scroll', onScroll);
      ro?.disconnect();
      if (frame) cancelAnimationFrame(frame);
    };
  }, [pinned]);

  const large = (
    <h1 ref={titleRef} className={`${styles.large}${titleFitClass(fitted)}`} onClick={onTitleTap} data-giant={giant || undefined} data-one-line={oneLine || undefined} style={giant ? (titleVars(title) as CSSProperties) : undefined}>
      {title}
    </h1>
  );
  if (pinned)
    return (
      <>
        <header ref={barRef} className={styles.bar} data-compact="false" data-scrolled="false" data-pinned="">
          <div className={styles.row}>
            <div className={styles.pinnedTitle}>{large}</div>
            <div className={styles.trailing}>{trailing}</div>
          </div>
        </header>
        {children && <div className={styles.head}>{children}</div>}
      </>
    );

  return (
    <>
      <header ref={barRef} className={styles.bar} data-compact="false" data-scrolled="false">
        <div className={styles.row}>
          <div className={styles.leading}>{leading}</div>
          <span className={styles.compact} aria-hidden="true">
            {title}
          </span>
          <div className={styles.trailing}>{trailing}</div>
        </div>
      </header>
      <div className={styles.head} data-topbar-head="">
        {above}
        {large}
        {children}
      </div>
    </>
  );
}
