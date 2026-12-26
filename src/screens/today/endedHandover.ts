// "1 set did not save. It is not in this workout." waits here for Today (useArrivalToast), wherever the
// lifter is when it is known: the workout's screen may be gone by then. Kept until Today shows it, once.
let held: string | null = null;
const listeners = new Set<() => void>();

function set(text: string | null): void {
  held = text;
  for (const fn of [...listeners]) fn();
}

export const handEnded = (text: string): void => set(text);

/** What waits to be said, if anything (it stays held). */
export const heldEnded = (): string | null => held;

export function onEnded(fn: () => void): () => void {
  listeners.add(fn);
  return () => void listeners.delete(fn);
}

/** Takes it, once. */
export function takeEnded(): string | null {
  const text = held;
  if (text !== null) set(null);
  return text;
}
