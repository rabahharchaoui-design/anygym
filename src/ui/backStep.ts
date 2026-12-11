import { useEffect, useRef } from 'react';

// PLAN Q4 (open bug, Dec 11): a pushed screen with steps of its own (Quick's deck goes back to its
// target rows, the swipe builder's deck to its minutes) says what its Back does here, and the shell's
// edge swipe back runs that instead of leaving the screen, so both Back controls go back the same one
// step and nothing picked is lost. One screen at a time: the newest registration wins.

let current: (() => void) | null = null;

/** While mounted with a function, the edge swipe back runs it (the screen's own Back) instead of leaving the screen. */
export function useBackStep(step: (() => void) | null) {
  const latest = useRef(step);
  latest.current = step;
  const on = !!step;
  useEffect(() => {
    if (!on) return;
    const mine = () => latest.current?.();
    current = mine;
    return () => {
      if (current === mine) current = null;
    };
  }, [on]);
}

/** Whether a screen has a step of its own to go back to. */
export const hasBackStep = () => current !== null;

/** Runs the screen's own Back step; false when there is none (the shell then leaves the screen). */
export function runBackStep(): boolean {
  if (!current) return false;
  current();
  return true;
}
