// Since M17 the LAST TIME column is gone: one line above the sets ("Last time (Fri): 185 lb × 10, 9, 8", data-testid
// set-last) lists last time's work sets, and for the current row it is a button that copies the same set
// ("Last time 185 × 10. Copy into set 1"). A warm up row has no last time, so there it is plain text.
import type { Locator } from '@playwright/test';

/** The current row's last time as the old column showed it: "185 × 10", or "–" when the row has none (a warm up). */
export async function lastTimeNow(view: Locator): Promise<string> {
  const line = view.getByTestId('set-last');
  const label = await line.getAttribute('aria-label');
  return label?.match(/^Last time (.+)\. Copy into set/)?.[1] ?? '–';
}

/** How many rows still to do are warm ups. */
export const warmUpRows = (view: Locator) => view.getByTestId('set-todo').getByRole('button', { name: /^Warm up set/ }).count();
