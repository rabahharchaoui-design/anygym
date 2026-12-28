import { createContext, useContext, useEffect, useLayoutEffect, useState, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useDragControls, useIsPresent, type PanInfo } from 'motion/react';
import { FADE, ORIGIN, SHEET_SPRING } from './motion';
import { originIn } from './origin';
import { freshTrigger } from './triggerOrigin';
import { observeSizeNextFrame } from './observeSize';
import { focusables } from './sheetStack';
import { useSheetLayer } from './useSheetLayer';
import { CloseSheet, type CloseBy } from './closeSheet';
import styles from './Sheet.module.css';
import { useReducedMotionLive } from './useReducedMotionLive';

type Props = {
  open: boolean;
  /** `by`: closed by something other than a tap on it. Back has used up the sheet's history step by then, so it must close. */
  onClose: (by?: CloseBy) => void;
  /** Accessible name of the dialog. */
  label: string;
  children: ReactNode;
  /** Tall content: the body scrolls inside the sheet and only the grabber drags it down. */
  scroll?: boolean;
  /** Pulled down to close: instead of onClose (the weight sheet keeps changed plates, like Done). */
  onDragClose?: () => void;
  /** A pinned action bar (Done) under the scrolling body: content scrolls above it, never under it. Fill it with SheetFooter. */
  footer?: boolean;
  /** A pinned header (Back, PLAN 2.0k) above the scrolling body: it never scrolls away. */
  header?: ReactNode;
  /**
   * PLAN 3.6: at its tallest (large text on a short phone) the sheet stops low enough that the
   * grabber's hit area, which reaches above the sheet, stays clear of the status bar.
   */
  clearTop?: boolean;
  /** Always as tall as a sheet may be (a search picker): fewer results never shrink it while typing. */
  fill?: boolean;
};

const FooterSlot = createContext<HTMLElement | null>(null);

/**
 * The sheet's pinned action bar (2.0b). Its room (the bar plus the safe area) is reserved under
 * the body at every text size, so a plate tray or any other control never sits under Done.
 */
export function SheetFooter({ children }: { children: ReactNode }) {
  const slot = useContext(FooterSlot);
  return slot ? createPortal(children, slot) : null;
}

/**
 * Bottom sheet (SPEC 10): springs up; pull down, tap the scrim or tap the grabber ("Close") to
 * close. A real modal dialog: focus moves in on open and back out on close, Tab stays inside, the
 * app behind is inert, and Escape or the Back button closes only the top sheet.
 */
export function Sheet({ open, onClose, label, children, scroll = false, onDragClose, footer = false, header, clearTop = false, fill = false }: Props) {
  // Every open is a new frame: reopened while the last one is still sliding away, it starts fresh
  // (its content never keeps the cancelled state of the closing one).
  const opens = useRef(0);
  const wasOpen = useRef(false);
  if (open && !wasOpen.current) opens.current += 1;
  wasOpen.current = open;
  return createPortal(
    <AnimatePresence>
      {open && (
        <SheetFrame key={`sheet-${opens.current}`} onClose={onClose} onDragClose={onDragClose} label={label} scroll={scroll} footer={footer} header={header} clearTop={clearTop} fill={fill}>
          {children}
        </SheetFrame>
      )}
    </AnimatePresence>,
    document.body,
  );
}

/** Share of the sheet's height a pull must pass to close it, else it springs back. */
const DISMISS_FRACTION = 0.35;
/** A downward flick this fast (px/s) closes it from anywhere. */
const FLICK_VELOCITY = 800;
// Ends once it is off screen: the last pixels of the settle are past the edge anyway, so a closed
// sheet never lingers in the DOM.
const SHEET_CLOSE = { ...SHEET_SPRING, bounce: 0, restDelta: 12, restSpeed: 120 };
/** Pixels past the screen edge a closed sheet goes, so its upward shadow is gone too. */
const SHADOW_CLEARANCE = 64;

/** Longest the entrance can take before the content takes taps anyway (the spring settles in ~240 ms). */
const SETTLE_FALLBACK_MS = 600;

function SheetFrame({ onClose, onDragClose, label, children, scroll, footer, header, clearTop, fill }: Omit<Props, 'open'> & { scroll: boolean }) {
  const reduce = useReducedMotionLive();
  // PLAN POL2: the control that opened it (pressed just now): the sheet still rises from the bottom,
  // with a hint of growing out of that control's side (scale from its x), and closes back toward it.
  const [trigger] = useState(freshTrigger);
  const grow = !reduce && trigger !== null;
  const controls = useDragControls();
  // While it slides away, a closing sheet is no longer a dialog and takes no taps.
  const present = useIsPresent();
  const rootRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const dragged = useRef(false);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  // Until the entrance settles, the content takes no taps (the sheet itself swallows them, so an
  // early tap never lands on a row that is still moving, nor falls through to the scrim).
  const [settled, setSettled] = useState(false);
  // A sheet taller than the room under the top inset (the 320 x 568 floor: the Type it pad, the
  // Smith question over the plates) overflows its CSS height cap: then its body scrolls and the
  // grabber drags, like a `scroll` sheet. One that fits is left alone. Measured once before the
  // first paint (an overflow of 1 px or less is rounding).
  const [tall, setTall] = useState(false);
  const [slot, setSlot] = useState<HTMLDivElement | null>(null);
  const scrolling = scroll || tall;
  // `capped`: it overflows even at full height, so the cap must also keep the grabber's room (CSS data-capped).
  const [capped, setCapped] = useState(false);
  useLayoutEffect(() => {
    const sheet = dialogRef.current;
    if (!sheet) return;
    if (!scroll && sheet.scrollHeight > sheet.clientHeight + 1) setTall(true);
  }, [scroll]);
  // Content that grows later (large text, a loaded picture) can reach the cap after the first paint,
  // so this follows the sheet's size: at its cap (filling or overflowing it) the cap keeps the
  // grabber's room too.
  useLayoutEffect(() => {
    const sheet = dialogRef.current;
    if (!sheet) return;
    const check = () => {
      const cap = parseFloat(getComputedStyle(sheet).maxHeight);
      setCapped(Number.isFinite(cap) && sheet.offsetHeight >= cap - 1);
    };
    check();
    // Measured on the next frame, never in the observer's own callback (PLAN FL1: no resize loop).
    return observeSizeNextFrame(sheet, check);
  }, []);
  useLayoutEffect(() => {
    const d = dialogRef.current;
    if (!d || !trigger) return;
    const o = originIn(trigger, { left: d.offsetLeft, top: d.offsetTop, width: d.offsetWidth, height: d.offsetHeight });
    d.style.transformOrigin = `${o.x}px 100%`;
    d.dataset.originX = String(Math.round(o.x));
  }, [trigger]);
  useEffect(() => {
    const t = window.setTimeout(() => setSettled(true), SETTLE_FALLBACK_MS);
    return () => window.clearTimeout(t);
  }, []);

  // Register as the top sheet with its own Back entry, move focus to the dialog, give it back on close.
  useSheetLayer(present, rootRef, closeRef, () => dialogRef.current?.focus({ preventScroll: true }));

  // Tab and Shift+Tab cycle inside the sheet. Focus is moved by hand, so it never leaves the
  // sheet, whatever the browser counts as tabbable.
  const trapTab = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'Tab' || !dialogRef.current) return;
    e.preventDefault();
    const list = focusables(dialogRef.current);
    if (list.length === 0) return;
    const at = list.indexOf(document.activeElement as HTMLElement);
    const next = at < 0 ? (e.shiftKey ? list.length - 1 : 0) : (at + (e.shiftKey ? -1 : 1) + list.length) % list.length;
    list[next]!.focus();
  };

  // Pulled down past 35% of its height, or flicked down fast: it closes. Anything less springs back.
  const onDragEnd = (_: unknown, info: PanInfo) => {
    const h = dialogRef.current?.offsetHeight ?? 0;
    if (info.offset.y > h * DISMISS_FRACTION || (info.velocity.y > FLICK_VELOCITY && info.offset.y > 0)) (onDragClose ?? onClose)();
  };
  // Reduce Motion: the sheet never follows the finger, but the same pull still closes it (with the
  // fade). Motion's pan sees the gesture without moving anything: on the sheet, or only on the
  // grabber when the body scrolls (a pull inside a scrolling body is a scroll).
  const pull = { onPanStart: () => (dragged.current = true), onPanEnd: onDragEnd };

  return (
    <div className={styles.root} ref={rootRef} data-closing={!present || undefined} {...(present ? {} : { inert: '' })}>
      <motion.div className={styles.scrim} data-testid={present ? 'sheet-scrim' : undefined} onClick={() => onClose()} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={FADE} />
      <motion.div
        ref={dialogRef}
        role={present ? 'dialog' : undefined}
        aria-modal={present ? 'true' : undefined}
        aria-label={present ? label : undefined}
        tabIndex={-1}
        className={styles.sheet}
        data-scroll={scrolling}
        data-footer={footer || undefined}
        data-clear-top={clearTop || undefined}
        data-fill={fill || undefined}
        data-capped={capped || undefined}
        data-state={settled ? 'open' : 'opening'}
        onAnimationComplete={() => setSettled(true)}
        onKeyDown={trapTab}
        initial={reduce ? { opacity: 0 } : grow ? { y: '100%', scale: ORIGIN.sheetScale } : { y: '100%' }}
        animate={reduce ? { opacity: 1 } : grow ? { y: 0, scale: 1 } : { y: 0 }}
        // Closing uses the opening spring without its overshoot, and goes far enough that the shadow
        // above the sheet never lingers as a strip at the bottom edge.
        exit={reduce ? { opacity: 0 } : { y: (dialogRef.current?.offsetHeight ?? 800) + SHADOW_CLEARANCE, ...(grow ? { scale: ORIGIN.sheetScale } : {}), transition: SHEET_CLOSE }}
        transition={reduce ? FADE : SHEET_SPRING}
        drag={reduce ? false : 'y'}
        // Not while it rises: a finger down then (the second half of a double tap on the sheet it replaced)
        // stopped the entrance and left it part way up.
        dragListener={!scrolling && settled}
        dragControls={controls}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0, bottom: 1 }}
        dragTransition={{ bounceStiffness: 400, bounceDamping: 32 }}
        onDragStart={() => (dragged.current = true)}
        onDragEnd={onDragEnd}
        {...(reduce && !scrolling ? pull : {})}
      >
        {header && (
          <div className={styles.header} data-testid="sheet-header">
            {header}
          </div>
        )}
        {/* One wrapper either way, so switching to a scrolling body never remounts the content. */}
        <FooterSlot.Provider value={slot}>
          <CloseSheet.Provider value={onClose}>
            <div className={scrolling ? styles.scrollBody : styles.body}>{children}</div>
          </CloseSheet.Provider>
        </FooterSlot.Provider>
        {footer && <div ref={setSlot} className={styles.footer} />}
        {/* The grabber doubles as the labelled Close button: no extra chrome, no layout change. Last in
            the DOM (and the Tab order), drawn first (CSS order), its hit area reaching up over the scrim. */}
        <motion.button
          type="button"
          className={styles.grabberZone}
          {...(reduce && scrolling ? pull : {})}
          aria-label="Close"
          onPointerDown={(e) => {
            dragged.current = false;
            if (scrolling && !reduce) controls.start(e);
          }}
          onClick={() => {
            if (dragged.current) return;
            onClose();
          }}
        >
          <span className={styles.grabber} />
        </motion.button>
      </motion.div>
    </div>
  );
}
