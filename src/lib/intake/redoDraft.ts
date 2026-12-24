// TF1-intake: a redo's kept draft says which Settings step opened it (PLAN 3.6f: "Schedule" opens
// weekdays alone, "Focus areas" focus alone, "Redo the questions" the whole funnel), so one visit never
// resumes another's draft: Schedule never picks up a whole redo left on its reveal and saves its answers.
// TF1 decision 13: it also says which gym it was started at and what that gym had then (place, kit,
// rack, weight unit), so a draft never brings back another gym, nor this gym as it was before an edit.
import { parseDraft, type FunnelState, type IntakeAnswers, type ScreenId } from './funnel';

/** Where a redo started: the answers read from the active gym, and that gym. */
export type DraftStart = { answers: IntakeAnswers; gymId?: string };

const GYM_KEYS = ['place', 'equipmentFor', 'equipment', 'dumbbellRange'] as const;

/** What the gym had when the redo started, as one stable string (the order of the kit never counts). */
export function kitStamp(start: IntakeAnswers): string {
  const r = start.dumbbellRange;
  return JSON.stringify([start.place ?? null, [...(start.equipment ?? [])].sort(), r ? [r.min, r.max, r.step] : null, start.units?.weight ?? null]);
}

/** The draft text, with the step that opened it (none for a whole redo or the first intake) and the gym it started at, as it was. */
export const draftText = (state: FunnelState, only: ScreenId | undefined, start?: DraftStart): string =>
  JSON.stringify({ ...state, ...(only ? { only } : {}), ...(start?.gymId ? { gymId: start.gymId, gymKit: kitStamp(start.answers) } : {}) });

function field(text: string, key: 'only' | 'gymId' | 'gymKit'): unknown {
  try {
    return (JSON.parse(text) as Record<string, unknown> | null)?.[key];
  } catch {
    return undefined;
  }
}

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
 * step or its reveal. With the redo's start (decision 13): a whole redo left at the gym active now, while
 * that gym still has what it had when the draft was kept, keeps its own gym answers (the person may have
 * changed them in the redo). Any other draft (another gym, the gym edited since, an older draft that does
 * not say, a Schedule or Focus areas visit) takes the active gym's answers and keeps the rest.
 */
export function draftFor(text: string | null, only: ScreenId | undefined, start?: DraftStart): FunnelState | null {
  const draft = parseDraft(text);
  if (!draft || !text || field(text, 'only') !== only) return null;
  if (only && draft.step !== only && draft.step !== 'reveal') return null;
  if (!start) return draft;
  const sameGym = !only && start.gymId !== undefined && field(text, 'gymId') === start.gymId && field(text, 'gymKit') === kitStamp(start.answers);
  return sameGym ? draft : { ...draft, answers: withGymOf(draft.answers, start.answers) };
}
