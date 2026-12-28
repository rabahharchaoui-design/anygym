import { useEffect, useState } from 'react';

/** After a finger lifts with no click (a slide off, a hold), its tap is over this long later. */
const NO_CLICK_MS = 350;

/**
 * The room a tip takes in the page, kept until the tap that dismisses it is over (PLAN 7.5, full
 * matrix). A tip goes on the finger's down; giving its room back then moves a page that is scrolled to
 * its end, and Chromium looks the click up again where the finger lifts: the control under the finger
 * had moved away, so on Android the first tap on "+ Add set" was lost. True while the tip shows, then
 * until the click (or the cancel) of the tap that dismissed it. With no finger down it follows `active` at once.
 */
export function useRoomThroughTap(active: boolean): boolean {
  const [held, setHeld] = useState(false);
  const on = active || held;
  useEffect(() => {
    if (!on) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const over = () => {
      clearTimeout(timer);
      setHeld(false);
    };
    const down = () => {
      clearTimeout(timer);
      setHeld(true);
    };
    const up = () => {
      clearTimeout(timer);
      timer = setTimeout(over, NO_CLICK_MS);
    };
    // On the window, in capture: before the tip's own listener on the document, and even for a tap a
    // guard stops. By the click the browser has already chosen its target, so the page may move.
    const taps = [['pointerdown', down], ['pointerup', up], ['pointercancel', over], ['click', over]] as const;
    for (const [type, fn] of taps) window.addEventListener(type, fn, { capture: true, passive: true });
    return () => {
      clearTimeout(timer);
      for (const [type, fn] of taps) window.removeEventListener(type, fn, { capture: true });
    };
  }, [on]);
  return on;
}
