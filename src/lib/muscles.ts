// Muscle map data (SPEC 4.5): turns a catalog exercise's muscle lists into the body regions to
// light up and the text line shown under the drawing. Pure: no I/O, so the app, the report script
// and the tests share one definition. Only `import type` from bodyArt so Node can run the
// report script straight from TypeScript.
import type { Region } from './bodyArt';
import { cap } from './words';

/** What "shoulders" means for one exercise (data/muscle-overrides.json). */
export type ShoulderPart = 'front' | 'rear' | 'side' | 'rotator cuff' | 'leave out';

export interface MuscleOverride {
  shoulders?: ShoulderPart;
  /** Replaces the text for one source muscle, e.g. { chest: 'upper chest' } on an incline. */
  labels?: Record<string, string>;
  /** Replace the source's whole list when the move's own steps show it is wrong. The catalog keeps the source's words. */
  primary?: string[];
  secondary?: string[];
  why: string;
}

export interface MuscleOverrides {
  exercises: Record<string, MuscleOverride>;
}

export interface CatalogMuscles {
  id: string;
  primaryMuscles: string[];
  secondaryMuscles: string[];
}

export interface MuscleTarget {
  /** The source muscle name, kept for audits. */
  muscle: string;
  label: string;
  regions: Region[];
}

export type Shade = 'primary' | 'secondary';

export interface MuscleMapData {
  primary: MuscleTarget[];
  secondary: MuscleTarget[];
  /** Each lit region once; primary wins when both lists land on the same region. */
  shading: Partial<Record<Region, Shade>>;
  /** "Upper chest, front delts · Triceps": primary, then secondary after a dot. */
  text: string;
}

/** The fixed SPEC 4.5 table. Shoulders are absent on purpose: they are decided per exercise. */
export const MUSCLE_REGIONS: Record<string, Region[]> = {
  abdominals: ['abs'],
  obliques: ['obliques'],
  // SPEC 4.5 says abductors→abductors, but the upstream polygon with that name sits on the inner
  // thigh (the PLAN 2.2 drawing filed it under adductor). The hip abductors are the side glutes,
  // so lighting the glute shape is the honest choice (SPEC 0: no wrong muscles).
  abductors: ['gluteal'],
  adductors: ['adductor'],
  biceps: ['biceps'],
  calves: ['calves'],
  chest: ['chest'],
  forearms: ['forearm'],
  glutes: ['gluteal'],
  hamstrings: ['hamstring'],
  lats: ['upper-back'],
  'middle back': ['upper-back'],
  'lower back': ['lower-back'],
  neck: ['neck'],
  quadriceps: ['quadriceps'],
  traps: ['trapezius'],
  triceps: ['triceps'],
};

/** Plain words for the text line (SPEC 13.1). */
export const MUSCLE_LABELS: Record<string, string> = {
  abdominals: 'abs',
  obliques: 'obliques',
  abductors: 'outer hips',
  adductors: 'inner thighs',
  biceps: 'biceps',
  calves: 'calves',
  chest: 'chest',
  forearms: 'forearms',
  glutes: 'glutes',
  hamstrings: 'hamstrings',
  lats: 'lats',
  'middle back': 'mid back',
  'lower back': 'lower back',
  neck: 'neck',
  quadriceps: 'quads',
  traps: 'traps',
  triceps: 'triceps',
};

/** Shoulder parts: the region drawn and the words shown. The drawing has no side delt shape. */
export const SHOULDER_PARTS: Record<Exclude<ShoulderPart, 'leave out'>, { label: string; regions: Region[] }> = {
  front: { label: 'front delts', regions: ['front-deltoids'] },
  rear: { label: 'rear delts', regions: ['back-deltoids'] },
  side: { label: 'side delts', regions: ['front-deltoids'] },
  'rotator cuff': { label: 'rotator cuff', regions: [] },
};

function target(muscle: string, override: MuscleOverride | undefined): MuscleTarget | null {
  if (muscle === 'shoulders') {
    const part = override?.shoulders;
    if (!part || part === 'leave out') return null; // never guess front or rear
    const s = SHOULDER_PARTS[part];
    return { muscle, label: s.label, regions: [...s.regions] };
  }
  const regions = MUSCLE_REGIONS[muscle];
  if (!regions) return null; // unknown muscle: say nothing rather than guess
  return { muscle, label: override?.labels?.[muscle] ?? MUSCLE_LABELS[muscle] ?? muscle, regions: [...regions] };
}


/**
 * The exercise's own word for a drawn shoulder shape that stands for more than one shoulder part
 * (the front delt shape is the side delts too, SHOULDER_PARTS): "front delts" after a bench press,
 * "side delts" after a lateral raise (PLAN 4.6a 5). Null for any other shape, or when the exercise
 * does not name that shape. The shared name is only right where no exercise is in view.
 */
export function ownShoulderLabel(region: Region, data: Pick<MuscleMapData, 'primary' | 'secondary'>): string | null {
  const parts = Object.values(SHOULDER_PARTS).filter((s) => s.regions.includes(region));
  if (parts.length < 2) return null;
  return [...data.primary, ...data.secondary].find((t) => t.muscle === 'shoulders' && t.regions.includes(region))?.label ?? null;
}

/**
 * PLAN 4.6c (3): each of the exercise's own words for a drawn shape that stands for more than one
 * muscle (shoulders, glutes and outer hips, lats and mid back). Sorted, so the same muscles always
 * read the same way. Empty when the shape stands for one muscle, or this exercise does not name it.
 * Pass only the targets that count: recovery passes primary and leaves secondary out.
 */
export function ownRegionLabels(region: Region, data: Pick<MuscleMapData, 'primary' | 'secondary'>): string[] {
  const shoulder = ownShoulderLabel(region, data);
  if (shoulder) return [shoulder];
  if (Object.values(MUSCLE_REGIONS).filter((rs) => rs.includes(region)).length < 2) return [];
  return [...new Set([...data.primary, ...data.secondary].filter((t) => t.muscle !== 'shoulders' && t.regions.includes(region)).map((t) => t.label))].sort();
}

/** Those words as one line ("glutes and outer hips"), or null when ownRegionLabels is empty. */
export function ownRegionLabel(region: Region, data: Pick<MuscleMapData, 'primary' | 'secondary'>): string | null {
  const labels = ownRegionLabels(region, data);
  return labels.length ? labels.join(' and ') : null;
}

/**
 * PLAN H1 (3): the exercise's own words for a tapped shape, from the side it works it on: its
 * primary muscles there, else its secondary ones (as the tap line reads). The tap line, the
 * exercises sheet's title and its list all use this, so the three agree ("outer hips" after a hip
 * abduction, never "Glutes"; "upper chest" after an incline press, never "Chest", PLAN H2). Null when
 * the shape stands for one muscle in its plain words: its own name serves.
 */
export function tappedRegionLabel(region: Region, data: Pick<MuscleMapData, 'primary' | 'secondary'>): string | null {
  const on = (list: readonly MuscleTarget[]) => list.filter((t) => t.regions.includes(region));
  const main = on(data.primary);
  const side = main.length ? main : on(data.secondary);
  const own = ownRegionLabel(region, main.length ? { primary: main, secondary: [] } : { primary: [], secondary: side });
  if (own) return own;
  // PLAN H2: a part of the shape's one muscle ("upper chest" on an incline) is named as the exercise
  // names it; the shape's plain muscle keeps its own name.
  const parts = [...new Set(side.filter((t) => t.label !== (MUSCLE_LABELS[t.muscle] ?? t.muscle)).map((t) => t.label))].sort();
  return parts.length ? parts.join(' and ') : null;
}

/** The text line under the drawing. */
export function muscleText(primary: MuscleTarget[], secondary: MuscleTarget[]): string {
  const group = (list: MuscleTarget[]) => cap(list.map((t) => t.label).join(', '));
  return [primary, secondary].filter((l) => l.length > 0).map(group).join(' · ');
}

/**
 * Resolves one catalog exercise. Returns null (the honest empty state) when there is no exercise,
 * or when no primary muscle can be named for sure.
 */
export function resolveMuscles(exercise: CatalogMuscles | null | undefined, overrides: MuscleOverrides): MuscleMapData | null {
  if (!exercise) return null;
  const override = overrides.exercises[exercise.id];
  const build = (list: string[], skip: Set<string>) => {
    const out: MuscleTarget[] = [];
    const labels = new Set<string>();
    for (const m of list) {
      if (skip.has(m)) continue;
      skip.add(m);
      const t = target(m, override);
      if (!t || labels.has(t.label)) continue;
      labels.add(t.label);
      out.push(t);
    }
    return out;
  };
  const seen = new Set<string>();
  const primary = build(override?.primary ?? exercise.primaryMuscles, seen);
  if (primary.length === 0) return null;
  const secondary = build(override?.secondary ?? exercise.secondaryMuscles, seen).filter((t) => !primary.some((p) => p.label === t.label));
  const shading: Partial<Record<Region, Shade>> = {};
  for (const t of secondary) for (const r of t.regions) shading[r] = 'secondary';
  for (const t of primary) for (const r of t.regions) shading[r] = 'primary';
  return { primary, secondary, shading, text: muscleText(primary, secondary) };
}

/** The plan side of SPEC 4.3: a plan exercise with match none gets no muscle map either. */
export function resolvePlanMuscles(
  entry: { match: string; catalogId: string | null } | undefined,
  catalogById: Map<string, CatalogMuscles>,
  overrides: MuscleOverrides,
): MuscleMapData | null {
  if (!entry || entry.match === 'none' || !entry.catalogId) return null;
  return resolveMuscles(catalogById.get(entry.catalogId), overrides);
}

const usesShoulders = (e: CatalogMuscles) => [...e.primaryMuscles, ...e.secondaryMuscles].includes('shoulders');
const PARTS = new Set<string>(['front', 'rear', 'side', 'rotator cuff', 'leave out']);

/** Problems with the overrides file; an empty list means it is valid. */
export function validateMuscleOverrides(exercises: CatalogMuscles[], overrides: MuscleOverrides, regions: readonly string[]): string[] {
  const problems: string[] = [];
  const byId = new Map(exercises.map((e) => [e.id, e]));
  const known = new Set(regions);
  for (const [id, o] of Object.entries(overrides.exercises)) {
    const e = byId.get(id);
    if (!e) {
      problems.push(`${id}: not in the catalog`);
      continue;
    }
    if (!o.why || !o.why.trim()) problems.push(`${id}: missing why`);
    if (o.shoulders !== undefined && !PARTS.has(o.shoulders)) problems.push(`${id}: bad shoulders ${o.shoulders}`);
    if (o.shoulders !== undefined && !usesShoulders(e)) problems.push(`${id}: sets shoulders but the source does not list them`);
    for (const [m, label] of Object.entries(o.labels ?? {})) {
      if (![...e.primaryMuscles, ...e.secondaryMuscles].includes(m)) problems.push(`${id}: label for unlisted muscle ${m}`);
      if (!label.trim()) problems.push(`${id}: empty label for ${m}`);
    }
    if (o.primary && !o.primary.length) problems.push(`${id}: a corrected primary list needs a muscle`);
    for (const m of [...(o.primary ?? []), ...(o.secondary ?? [])]) if (m !== 'shoulders' && !MUSCLE_REGIONS[m]) problems.push(`${id}: unknown muscle ${m}`);
  }
  for (const e of exercises) {
    if (usesShoulders(e) && !overrides.exercises[e.id]?.shoulders) problems.push(`${e.id}: lists shoulders but has no override`);
    for (const m of [...e.primaryMuscles, ...e.secondaryMuscles]) {
      if (m !== 'shoulders' && !MUSCLE_REGIONS[m]) problems.push(`${e.id}: unknown muscle ${m}`);
    }
  }
  for (const [m, rs] of Object.entries(MUSCLE_REGIONS)) for (const r of rs) if (!known.has(r)) problems.push(`${m}: unknown region ${r}`);
  for (const [p, s] of Object.entries(SHOULDER_PARTS)) for (const r of s.regions) if (!known.has(r)) problems.push(`${p}: unknown region ${r}`);
  return problems;
}

/** The SPEC 4.5 section of CATALOG_REPORT.md. */
export function muscleReportLines(exercises: CatalogMuscles[], overrides: MuscleOverrides): string[] {
  const rows = exercises.filter(usesShoulders).map((e) => {
    const o = overrides.exercises[e.id];
    const shown = !o?.shoulders ? 'NOT RESOLVED' : o.shoulders === 'leave out' ? 'left out' : `${SHOULDER_PARTS[o.shoulders].label} (${SHOULDER_PARTS[o.shoulders].regions.join(', ') || 'text only'})`;
    const where = e.primaryMuscles.includes('shoulders') ? 'primary' : 'secondary';
    return `| ${e.id} | ${where} | ${shown} | ${resolveMuscles(e, overrides)?.text ?? ''} | ${o?.why ?? ''} |`;
  });
  const corrected = exercises.filter((e) => overrides.exercises[e.id]?.primary || overrides.exercises[e.id]?.secondary);
  const relabeled = Object.entries(overrides.exercises).filter(([, o]) => o.labels);
  return [
    '## Muscle map (SPEC 4.5)',
    '',
    'The source only says "shoulders"; every exercise that lists them is resolved in data/muscle-overrides.json',
    '(checked by src/lib/__tests__/muscles.test.ts). Side delts light the front delt shape because the drawing has none;',
    'the text under the map says side delts. Hip abductors light the glute shape (the upstream "abductors" polygon sits',
    'on the inner thigh and is drawn as adductor). Plan exercises with match none show no muscle map.',
    '',
    '| Catalog id | Shoulders in source | Shown as | Text under the map | Why |',
    '|---|---|---|---|---|',
    ...rows,
    '',
    `Text overrides: ${relabeled.map(([id, o]) => `${id} (${Object.entries(o.labels ?? {}).map(([m, l]) => `${m} → ${l}`).join(', ')})`).join(', ') || 'none'}.`,
    '',
    'Muscle lists corrected against the move\'s own steps:',
    '',
    ...corrected.map((e) => `- ${e.id}: source ${e.primaryMuscles.join(', ')} · ${e.secondaryMuscles.join(', ')}; shown ${resolveMuscles(e, overrides)?.text ?? ''}. ${overrides.exercises[e.id]!.why}`),
    '',
  ];
}

/**
 * PLAN 3.5a: one map for a whole workout (the Quick workout concept cards): every region a sure
 * exercise lights, primary wherever any exercise works it hard. Exercises without sure muscles add
 * nothing (never a guess); none at all: null, and no map is drawn.
 */
export function mergeMuscleMaps(maps: readonly (MuscleMapData | null | undefined)[]): MuscleMapData | null {
  const sure = maps.filter((m): m is MuscleMapData => !!m && m.primary.length > 0);
  if (!sure.length) return null;
  const shading: MuscleMapData['shading'] = {};
  for (const m of sure)
    for (const [r, shade] of Object.entries(m.shading) as [Region, Shade][]) if (shade === 'primary' || shading[r] === undefined) shading[r] = shade;
  const seen = new Set<string>();
  const primary = sure.flatMap((m) => m.primary).filter((t) => (seen.has(t.label) ? false : (seen.add(t.label), true)));
  const secondary = sure.flatMap((m) => m.secondary).filter((t) => (seen.has(t.label) ? false : (seen.add(t.label), true)));
  return { primary, secondary, shading, text: muscleText(primary, []) };
}

/**
 * PLAN DECK1: an exercise's sure PRIMARY muscles as the decks compare them: a drawn region, except the
 * shoulders, where the part decides ("side delts" and "front delts" share a shape but not a job).
 * Secondaries never count (SPEC 20.3); no sure muscles: none.
 */
export function primaryKeys(data: Pick<MuscleMapData, 'primary'> | null | undefined): string[] {
  if (!data) return [];
  return [...new Set(data.primary.flatMap((t) => (t.muscle === 'shoulders' ? [t.label] : t.regions)))];
}

/**
 * Weekly minors 4: what a coverage drawing shows, in words, for VoiceOver (the drawing itself is
 * hidden): the muscles it lights, the primary ones first, then the secondary ones it lights more
 * faintly. Only from the confirmed map; null when nothing is drawn (no sure muscle, no words).
 */
export function coverageWords(data: MuscleMapData | null | undefined): string | null {
  if (!data || !data.primary.length || !Object.keys(data.shading).length) return null;
  const primary = muscleText(data.primary, []);
  const secondary = muscleText(data.secondary, []);
  return `Muscles covered. Primary: ${primary}.${secondary ? ` Secondary: ${secondary}.` : ''}`;
}
