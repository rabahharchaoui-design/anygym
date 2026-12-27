// The app's own Undo window, so a test that waits it out follows the app if the time changes.
import { UNDO_MS } from '../../src/lib/undoQueue';

/** A page clock run this far has closed every Undo. */
export const PAST_UNDO_MS = UNDO_MS + 1000;
