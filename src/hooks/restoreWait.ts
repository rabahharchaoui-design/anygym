// TF1-run review: a read for an unfinished run that has not answered after RESTORE_WAIT_MS is taken
// as failed (RUNread): Start shows "Could not check..." with Try again instead of waiting for ever.
// Split out of runEngine.ts (size limit); behavior unchanged.

export const RESTORE_WAIT_MS = 4000;

/** Calls `onHung` once when `read` has not settled after RESTORE_WAIT_MS; never after it settled. */
export function whenHung(read: Promise<unknown>, onHung: () => void): void {
  const timer = setTimeout(onHung, RESTORE_WAIT_MS);
  void read.finally(() => clearTimeout(timer)).catch(() => undefined);
}
