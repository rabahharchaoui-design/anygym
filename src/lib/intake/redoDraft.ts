// TF1-intake: a redo's kept draft says which Settings step opened it (PLAN 3.6f: "Schedule" opens
// weekdays alone, "Focus areas" focus alone, "Redo the questions" the whole funnel), so one visit never
// resumes another's draft: Schedule never picks up a whole redo left on its reveal and saves its answers.
// TF1 decision 13: it also says which gym it was started at, so a draft never brings back another gym.
import { parseDraft, type FunnelState, type IntakeAnswers, type ScreenId } from './funnel';

/** The draft text, with the step that opened it (none for a whole redo or the first intake) and the gym it started at. */
export const draftText = (state: FunnelState, only: ScreenId | undefined, gymId?: string): string =>
  JSON.stringify({ ...state, ...(only ? { only } : {}), ...(gymId ? { gymId } : {}) });

function field(text: string, key: 'only' | 'gymId'): unknown {
  try {
    return (JSON.parse(text) as Record<string, unknown> | null)?.[key];
  } catch {
    return undefined;
  }
}

const GYM_KEYS = ['place', 'equipmentFor', 'equipment', 'dumbbellRange'] as const;

/** The draft's answers with the gym answers (place, equipment, rack, weight unit) of the redo's start. */
function withGymOf(answers: IntakeAnswers, start: IntakeAnswers): IntakeAnswers {
  const next: IntakeAnswers = { ...answers };
  for (const key of GYM_KEYS) delete next[key];
  for (const key of GYM_KEYS) if (start[key] !== undefined) Object.assign(next, { [key]: start[key] });
  if (start.units) next.units = { ...(answers.units ?? start.units), weight: start.units.weight };
  return next;
}

/**
 * The kept draft when it belongs to this visit: opened by the same step, and for one step only on that
 * step or its reveal. With the redo's start (decision 13): a whole redo left at the gym active now keeps
 * its own gym answers (the person may have changed them); any other draft takes the active gym's.
 */
export function draftFor(text: string | null, only: ScreenId | undefined, start?: { answers: IntakeAnswers; gymId?: string }): FunnelState | null {
  const draft = parseDraft(text);
  if (!draft || !text || field(text, 'only') !== only) return null;
  if (only && draft.step !== only && draft.step !== 'reveal') return null;
  if (!start || (!only && start.gymId !== undefined && field(text, 'gymId') === start.gymId)) return draft;
  return { ...draft, answers: withGymOf(draft.answers, start.answers) };
}
