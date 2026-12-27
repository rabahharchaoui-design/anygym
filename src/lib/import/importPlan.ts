// From a parsed history file plus the review answers to exactly what gets written (SPEC 9.3).
// Pure. Every Load is built by load.ts from the file's own numbers; a weight the file does not
// give is never made up: the set is kept as reps only and stays uncertain.
import { defaultBars } from '../../db/gyms';
import type { BarId, Load, SetKind, Unit } from '../../db/types';
import { barbellLoad, bodyweightLoad, dumbbellLoad, formatAmount, formatWeight, loadAt, plateMachineLoad, platesForSide, singleLoad, stackLoad, type Horns, type LoadSetup } from '../load';
import type { PlanExercise } from '../loadTypeRule';
import { autoTarget, pickedTarget, type ImportMapping, type ImportTarget, type MatchData } from './exerciseMatch';
import { knownSessions, type KnownImports, type KnownSet } from './importKnown';
import { NO_WEIGHT, type FileLoadType, type ImportedExercise, type ImportedSession, type ImportedSet, type ParsedImport } from './anygymImportV1';

export const SMITH_UNKNOWN = 'Smith bar weight not set for this gym';
export const START_UNKNOWN = 'Starting weight not set for this gym';
export const NOT_LOADABLE = 'This gym cannot make this weight';
export const ASK_LOAD = 'Pick how you load this';
export const NO_PLATES = 'No plates add up to this: check it';

/** What the active gym knows, in the gym's unit, for one exercise. */
export type LoadContext = {
  gymUnit: Unit;
  /** The gym's Olympic bar. */
  olympic: number | null;
  /** The gym's Smith bar (0 = count plates only), null until answered. */
  smith: number | null;
  /** This exercise's plate loaded machine starting weight (0 = plates only), null until answered. */
  machineStart: number | null;
  /** PLAN 3.6w: 1 when this machine loads on one horn (a file's "per side" then counts once). Absent: both sides. */
  machineHorns?: Horns;
  /** Unknown load types answered with a bar or plate machine: what this gym can load. */
  setupFor: (kind: Load['kind']) => LoadSetup;
};

/** The answers on the review screen. */
export type ReviewChoices = {
  /**
   * Exercise index → the user's answer to "which exercise is this": a plan exercise id, a catalog
   * exercise (catalogPick), keep-name (KEEP_NAME: its own name, not in the catalog) or 'skip'. Overrides the
   * app's own match (PLAN 3.2).
   */
  picks: Record<number, string>;
  /** Exercise index → how it is loaded (file load type unknown). */
  kinds: Record<number, Load['kind']>;
  /** Set key (setKey) → the user's fix. */
  edits: Record<string, SetEdit>;
  /** importSeq of the held workouts (PlannedSession.held) the person chose to import anyway. */
  anyway?: Record<number, boolean>;
};

/**
 * `ok`: looked at and saved as right. `load` (PLAN 2.0c): absent = the weight is unchanged (the
 * file's); a Load = the user's replacement; null = cleared on purpose (written as reps only and
 * still uncertain). A changed weight never falls back to the file's.
 */
export type SetEdit = { reps?: number; load?: Load | null; skip?: boolean; ok?: boolean };

/** The reason a set whose weight the user cleared stays highlighted (PLAN 2.0c). */
export const WEIGHT_CLEARED = 'Weight cleared: saved as reps only';

/**
 * A new answer to "How do you load this?" for one exercise: its weights are rebuilt from the file,
 * so every weight picked by hand and every "Looks right" on its sets is dropped (they were for the
 * old answer) and its sets need a look again. Reps and Skip stay.
 */
export function chooseKind(choices: ReviewChoices, parsed: Pick<ParsedImport, 'sessions'>, exerciseIndex: number, kind: Load['kind']): ReviewChoices {
  if (choices.kinds[exerciseIndex] === kind) return choices;
  const edits = { ...choices.edits };
  for (const s of parsed.sessions) {
    if (s.exerciseIndex !== exerciseIndex) continue;
    s.sets.forEach((_, i) => {
      const key = setKey(s, i);
      const e = edits[key];
      if (!e) return;
      const { load: _load, ok: _ok, ...rest } = e;
      if (Object.keys(rest).length === 0) delete edits[key];
      else edits[key] = rest;
    });
  }
  return { ...choices, kinds: { ...choices.kinds, [exerciseIndex]: kind }, edits };
}

export const emptyChoices = (): ReviewChoices => ({ picks: {}, kinds: {}, edits: {} });

export const SKIP = 'skip';

export const setKey = (session: Pick<ImportedSession, 'importSeq'>, index: number): string => `${session.importSeq}.${index}`;

export type PlannedSet = {
  key: string;
  source: ImportedSet;
  kind: SetKind;
  reps: number;
  load?: Load;
  uncertain: boolean;
  reason?: string;
  note?: string;
  skipped: boolean;
  edited: boolean;
};

/**
 * held: it might be a workout imported before, and the phone cannot tell (importKnown.ts): never called
 * imported, and written only when the person says so (ReviewChoices.anyway).
 */
export type PlannedSession = { source: ImportedSession; already: boolean; held?: true; sets: PlannedSet[] };

export type PlannedExercise = {
  ex: ImportedExercise;
  /** The exercise it is written as (matched or picked): a plan exercise, a catalog one or its own name. */
  target?: ImportTarget;
  /** The app's own match by name, picked or not (what "Back to the app's match" restores). */
  auto?: ImportTarget;
  /** Written as the app matched it by itself (no pick). */
  matched: boolean;
  /** The user picked or kept the exercise. */
  picked: boolean;
  skipped: boolean;
  needsPick: boolean;
  needsKind: boolean;
  /** How its sets are loaded, once known. */
  kind?: Load['kind'];
  /** A base weight this gym has not answered yet, for the "Set it" button. */
  missingBase?: 'smith' | 'plate_machine';
  sessions: PlannedSession[];
};

export type WriteSet = { kind: SetKind; reps: number; load?: Load; uncertain: boolean; note?: string };
export type WriteSession = { hash: string; exerciseId: string; note?: string; sets: WriteSet[]; map?: ImportMapping };
/** Answers the import may fill in when the exercise has none yet (never overrides one). */
export type SettingFill = { exerciseId: string; loadType?: Load['kind']; barId?: BarId };

export type ImportPlan = {
  exercises: PlannedExercise[];
  /** New sessions to write, in file order. */
  sessions: WriteSession[];
  fills: SettingFill[];
  /** Sets that will be written. */
  sets: number;
  /** Exercises still waiting for an answer (pick a name, or how it is loaded). */
  open: PlannedExercise[];
  /** Sessions already imported before (same content): left out. */
  already: number;
  /** Sessions held back: maybe imported before (PlannedSession.held). */
  held: number;
};

/** The app's load kind for a file load type; undefined for unknown (asked). */
export function kindOf(t: FileLoadType): Load['kind'] | undefined {
  switch (t) {
    case 'dumbbell_each':
      return 'dumbbell_each';
    case 'single_weight':
    case 'held_weight':
    case 'fixed_bar_total':
      return 'single';
    case 'stack':
      return 'stack';
    case 'barbell_per_side':
    case 'smith_per_side':
      return 'barbell';
    case 'plate_machine_per_side':
      return 'plate_machine';
    case 'bodyweight':
      return 'bodyweight';
    case 'unknown':
      return undefined;
  }
}


/** A file set in plain words before it is a Load: "12 × 45 lb per side", "10 × 30 lb each", "12 reps". */
export function fileSetText(set: ImportedSet): string {
  // Weight first, like every other set (Session 2 gate B1, src/lib/setWords.ts).
  if (set.weight === undefined) return `${set.reps} reps`;
  const w = formatWeight(set.weight, set.unit, kindOf(set.loadType));
  if (set.loadType === 'dumbbell_each') return `${w} each × ${set.reps}`;
  if (set.loadType === 'barbell_per_side' || set.loadType === 'smith_per_side' || set.loadType === 'plate_machine_per_side') return `${w} per side × ${set.reps}`;
  return set.loadType === 'bodyweight' ? `+${w} × ${set.reps}` : `${w} × ${set.reps}`;
}

/** The file's reps on their own ("5 reps", "1 rep"): the import editor shows the weight as a picture. */
export function fileRepsText(set: ImportedSet): string {
  return `${set.reps} ${set.reps === 1 ? 'rep' : 'reps'}`;
}

/** The file's weight on its own, in plain words ("45 lb per side", "30 lb each"), or null for none. No × math. */
export function fileWeightText(set: ImportedSet): string | null {
  if (set.weight === undefined) return null;
  const w = formatWeight(set.weight, set.unit, kindOf(set.loadType));
  if (set.loadType === 'dumbbell_each') return `${w} each`;
  if (set.loadType.endsWith('_per_side')) return `${w} per side`;
  if (set.loadType === 'fixed_bar_total' || set.loadType === 'unknown') return `${w} total`;
  return set.loadType === 'bodyweight' ? `Bodyweight + ${w}` : w;
}

/** The file's whole line, plain words, no × math: "5 reps · 45 lb per side", or "5 reps" with no weight. */
export function fileLineText(set: ImportedSet): string {
  const w = fileWeightText(set);
  return w ? `${fileRepsText(set)} · ${w}` : fileRepsText(set);
}

export type BuiltLoad = { load?: Load; reason?: string; note?: string };

/**
 * One file set as a Load, from the file's numbers only (load.ts does the sums). No load when the
 * file gives no weight, or the weight needs a base this gym has not answered (the per side number
 * is kept in the note), or the load type is unknown and not answered.
 */
export function buildLoad(set: ImportedSet, chosen: Load['kind'] | undefined, ctx: LoadContext): BuiltLoad {
  const { unit, weight: w } = set;
  if (set.loadType === 'bodyweight' || (set.loadType === 'unknown' && chosen === 'bodyweight')) return { load: bodyweightLoad(unit, w ?? 0) };
  if (w === undefined) return { reason: NO_WEIGHT };
  const sameUnit = unit === ctx.gymUnit;
  const perSideNote = `${formatAmount(w)} ${unit} per side`;
  // Per side numbers become real plates (the diagram draws only real plates); none fit: reps only.
  const side = set.loadType.endsWith('_per_side') ? platesForSide(w, unit, set.plates) : null;
  if (set.loadType.endsWith('_per_side') && !side) return { reason: NO_PLATES, note: perSideNote };
  switch (set.loadType) {
    case 'dumbbell_each':
      return { load: dumbbellLoad(w, unit) };
    case 'single_weight':
    case 'held_weight':
    case 'fixed_bar_total':
      return { load: singleLoad(w, unit) };
    case 'stack':
      return { load: stackLoad(w, unit) };
    case 'barbell_per_side': {
      // The file's convention: an Olympic bar. This gym's when it is in the same unit, else the standard one.
      const bar = sameUnit && ctx.olympic !== null ? ctx.olympic : defaultBars(unit).olympic;
      const load = barbellLoad(bar, side!, 'none', unit, 'olympic');
      return load ? { load } : { reason: NO_WEIGHT };
    }
    case 'smith_per_side': {
      const load = sameUnit ? barbellLoad(ctx.smith, side!, 'none', unit, 'smith') : null;
      return load ? { load } : { reason: SMITH_UNKNOWN, note: perSideNote };
    }
    case 'plate_machine_per_side': {
      const load = sameUnit ? plateMachineLoad(ctx.machineStart, side!, unit, undefined, ctx.machineHorns) : null;
      return load ? { load } : { reason: START_UNKNOWN, note: perSideNote };
    }
    case 'unknown':
      switch (chosen) {
        case undefined:
        case 'timed':
          return { reason: ASK_LOAD };
        case 'dumbbell_each':
          return { load: dumbbellLoad(w, unit) };
        case 'single':
          return { load: singleLoad(w, unit) };
        case 'stack':
          return { load: stackLoad(w, unit) };
        case 'barbell':
        case 'plate_machine': {
          // The number is read as the total, like the picker shows it, only when this gym can make it
          // exactly. Otherwise the file's number is kept in the note and quoted in the reason.
          const load = sameUnit ? loadAt(chosen, w, ctx.setupFor(chosen)) : null;
          if (load) return { load };
          const as = chosen === 'barbell' ? 'plates on a bar' : 'plates on a machine';
          const number = `${formatAmount(w)} ${unit}`;
          return { reason: `${NOT_LOADABLE}: ${number} as ${as}`, note: `In your file: ${number} total, read as ${as}` };
        }
      }
  }
  return { reason: NO_WEIGHT };
}

export type PlanDeps = {
  planExercises: readonly PlanExercise[];
  /** The exercise map and catalog names (PLAN 3.2). Missing: plan names only, no catalog match. */
  map?: MatchData['map'];
  catalog?: MatchData['catalog'];
  contextFor: (exerciseId: string, name: string) => LoadContext;
  /** Hashes of sessions imported before, with their stored rows when read (db/importHistory importedHashes). */
  existing: KnownImports;
};

/** The review screen's model and the exact write, from the file and the answers so far. */
export function planImport(parsed: ParsedImport, choices: ReviewChoices, deps: PlanDeps): ImportPlan {
  const data: MatchData = { planExercises: deps.planExercises, map: deps.map ?? [], catalog: deps.catalog ?? [] };
  const exercises: PlannedExercise[] = [];
  const sessions: WriteSession[] = [];
  const fills: SettingFill[] = [];
  let sets = 0;
  let already = 0;
  // Which sessions were imported before, whatever hash format the stored row carries (lib/import/importKnown.ts).
  const targetOf = (ex: ImportedExercise): ImportTarget | undefined => {
    const pick = choices.picks[ex.index];
    return (pick === SKIP ? undefined : pickedTarget(pick, ex.name, data)) ?? autoTarget([ex.planExercise, ex.name], data);
  };
  const exOf = (s: ImportedSession) => parsed.exercises.find((e) => e.index === s.exerciseIndex);
  const { already: alreadyImported, held } = knownSessions(parsed.sessions, deps.existing, {
    skipped: (s) => choices.picks[s.exerciseIndex] === SKIP,
    anyway: (s) => !!choices.anyway?.[s.importSeq],
    targetId: (s) => {
      const ex = exOf(s);
      return ex ? targetOf(ex)?.id : undefined;
    },
    setsOf: (s) => {
      const ex = exOf(s);
      const target = ex ? targetOf(ex) : undefined;
      if (!ex || !target) return null;
      const ctx = deps.contextFor(target.id, target.name);
      return s.sets.map((set): KnownSet => {
        const load = buildLoad(set, choices.kinds[ex.index], ctx).load;
        return { kind: set.kind, reps: set.reps, ...(load ? { load } : {}) };
      });
    },
  });
  for (const ex of parsed.exercises) {
    const own = parsed.sessions.filter((s) => s.exerciseIndex === ex.index);
    const auto = autoTarget([ex.planExercise, ex.name], data);
    const pick = choices.picks[ex.index];
    const skipped = pick === SKIP;
    const chosen = skipped ? undefined : pickedTarget(pick, ex.name, data);
    const target = skipped ? undefined : (chosen ?? auto);
    const fresh = own.filter((s) => !alreadyImported.has(s) && !held.has(s));
    already += own.filter((s) => alreadyImported.has(s)).length;
    const kind = kindOf(ex.loadType) ?? choices.kinds[ex.index];
    const ctx = target ? deps.contextFor(target.id, target.name) : undefined;
    const planned: PlannedExercise = {
      ex,
      matched: !!auto && !chosen && !skipped,
      picked: !!chosen,
      skipped,
      needsPick: !target && !skipped && fresh.length > 0,
      needsKind: !skipped && kind === undefined && fresh.length > 0,
      sessions: [],
    };
    if (target) planned.target = target;
    if (auto) planned.auto = auto;
    if (kind) planned.kind = kind;
    if (ctx && ex.loadType === 'smith_per_side' && ctx.smith === null) planned.missingBase = 'smith';
    if (ctx && ex.loadType === 'plate_machine_per_side' && ctx.machineStart === null) planned.missingBase = 'plate_machine';

    for (const s of own) {
      const isAlready = alreadyImported.has(s);
      const isHeld = held.has(s);
      const ps: PlannedSession = { source: s, already: isAlready, ...(isHeld ? { held: true as const } : {}), sets: [] };
      s.sets.forEach((set, i) => {
        const key = setKey(s, i);
        const edit = choices.edits[key] ?? {};
        const built: BuiltLoad = ctx ? buildLoad(set, choices.kinds[ex.index], ctx) : {};
        // A weight the user changed is theirs, also when cleared: never the file's again (PLAN 2.0c).
        const loadEdited = 'load' in edit && edit.load !== undefined;
        const load = loadEdited ? (edit.load ?? undefined) : built.load;
        const fileReason = set.uncertain ? set.reason : built.reason;
        // Not matched to an exercise yet: only the file's own doubts show (nothing is built).
        const reason = !ctx
          ? set.reason
          : !load
            ? loadEdited
              ? WEIGHT_CLEARED
              : (built.reason ?? set.reason ?? NO_WEIGHT)
            : edit.ok || loadEdited
              ? undefined
              : fileReason;
        const p: PlannedSet = {
          key,
          source: set,
          kind: set.kind,
          reps: edit.reps ?? set.reps,
          uncertain: reason !== undefined,
          skipped: !!edit.skip,
          edited: edit.reps !== undefined || loadEdited || !!edit.ok,
        };
        if (load) p.load = load;
        if (reason) p.reason = reason;
        const note = [set.note, !loadEdited ? built.note : undefined].filter(Boolean).join(' · ');
        if (note) p.note = note;
        ps.sets.push(p);
      });
      planned.sessions.push(ps);
      if (isAlready || isHeld || skipped || !target || kind === undefined) continue;
      const write = ps.sets.filter((x) => !x.skipped).map((x): WriteSet => {
        const w: WriteSet = { kind: x.kind, reps: x.reps, uncertain: x.uncertain };
        if (x.load) w.load = x.load;
        if (x.note) w.note = x.note;
        return w;
      });
      if (write.length === 0) continue;
      const out: WriteSession = {
        hash: s.hash,
        exerciseId: target.id,
        sets: write,
        map: { fileName: ex.name, catalogId: target.catalogId, match: target.match, by: chosen ? 'you' : 'name' },
      };
      if (s.note) out.note = s.note;
      sessions.push(out);
      sets += write.length;
    }

    if (target && kind && sessions.some((w) => w.exerciseId === target.id)) {
      const fill: SettingFill = { exerciseId: target.id };
      if (target.loadType === 'unknown') fill.loadType = kind;
      if (ex.loadType === 'smith_per_side' && target.bar !== 'smith') fill.barId = 'smith';
      if (fill.loadType || fill.barId) fills.push(fill);
    }
    exercises.push(planned);
  }
  return { exercises, sessions, fills, sets, open: exercises.filter((e) => e.needsPick || e.needsKind), already, held: held.size };
}
