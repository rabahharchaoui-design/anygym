// TF1-intake: a redo's kept draft says which Settings step opened it (PLAN 3.6f: "Schedule" opens
// weekdays alone, "Focus areas" focus alone, "Redo the questions" the whole funnel), so one visit never
// resumes another's draft: Schedule never picks up a whole redo left on its reveal and saves its answers.
import { parseDraft, serializeDraft, type FunnelState, type ScreenId } from './funnel';

/** The draft text, with the step that opened it (none for a whole redo or the first intake). */
export const draftText = (state: FunnelState, only: ScreenId | undefined): string => (only ? JSON.stringify({ ...state, only }) : serializeDraft(state));

function openedBy(text: string): unknown {
  try {
    return (JSON.parse(text) as { only?: unknown } | null)?.only;
  } catch {
    return undefined;
  }
}

/** The kept draft when it belongs to this visit: opened by the same step, and for one step only on that step or its reveal. */
export function draftFor(text: string | null, only: ScreenId | undefined): FunnelState | null {
  const draft = parseDraft(text);
  if (!draft || !text || openedBy(text) !== only) return null;
  return !only || draft.step === only || draft.step === 'reveal' ? draft : null;
}
