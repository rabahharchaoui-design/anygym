// Something inside a sheet that opens another screen closes the sheet first, so the sheet's own history
// entry is used up (ui/sheetHistory) and Back from that screen lands on the one under the sheet, once.
import { createContext, useContext } from 'react';

/** Why a sheet is asked to close when no tap on it did: Back, or its question was settled elsewhere. A guard against a double tap never holds it. */
export type CloseBy = 'back' | 'settled';

/** The sheet around this control closes. Outside a sheet it does nothing. */
export const CloseSheet = createContext<() => void>(() => undefined);

/** Closes the sheet around it, then runs `then` (the step back has begun by then; useNav waits for it). */
export function useLeaveSheet(): (then: () => void) => void {
  const close = useContext(CloseSheet);
  return (then) => {
    close();
    setTimeout(then, 0);
  };
}
