// Exercise sheet lookups (SPEC 4.4) over the committed catalog, plan map and cue file.
import { decodePhotoHashes, photoVersionOf, versionedAsset } from '../lib/photoVersion';
import catalog from '../../data/catalog.json';
import catalogDemos from '../../data/catalog-demos.json';
import howToMatchFile from '../../data/howto-matches.json';
import demoHidden from './demoHidden.json';
import { catalogInfo, eligibleDemos, exerciseInfo, type CatalogImages, type ExerciseInfo } from '../lib/exerciseInfo';
import { cueEntry } from './cues';
import type { MatchKind } from '../lib/catalog';
import { EXERCISE_MAP, musclesForCatalog, musclesForPlan } from './muscles';
import { isKnownCandidate, knownCandidate, onApprovedChange } from './candidateGate';
import { applyHiddenList, type HiddenList } from '../lib/demoReview';
import { decodeSequences, demoWithSequence } from '../lib/demoSequence';

const CATALOG = new Map((catalog as { exercises: CatalogImages[] }).exercises.map((e) => [e.id, e]));
const PLAN = new Map(EXERCISE_MAP.map((e) => [e.planId, e]));
export const CATALOG_SHA = (catalog as { source: { sha: string } }).source.sha;

/**
 * The one photo eligibility lookup (SPEC 4.3, audit 2.5): a catalog id may show its photos only when
 * a plan entry maps to it as exact or variant. The map already holds the audit's verdicts (the three
 * downgraded entries are match none), so a rejected or unaudited id is "none". PLAN 3.5a round 2:
 * plus catalog only swap candidates whose photos were checked by hand (data/catalog-demos.json).
 * PLAN 3.5e: plus a candidate move G approved on this phone (src/data/candidateGate.ts), or (DECK1) one
 * every automatic check agrees on that the decks offer: its own pair from public/exc/<id>/, never another.
 * PLAN D0: then G's hand review of the catalog demos has the last word: only the ids he hid ship
 * (src/data/demoHidden.json, written by scripts/demo-review.ts from data/reviews/). A list made for
 * another catalog sha is refused: then no catalog demo is shown at all (no bad data) and the reason
 * is logged; the unit tests fail on it long before it ships.
 */
const AUDITED = eligibleDemos(EXERCISE_MAP, (catalogDemos as { exercises: { catalogId: string }[] }).exercises, new Set(CATALOG.keys()));
function reviewed(): Map<string, Exclude<MatchKind, 'none'>> | null {
  try {
    return applyHiddenList(AUDITED, demoHidden as HiddenList, CATALOG_SHA, CATALOG.keys());
  } catch (e) {
    console.error(e);
    return null;
  }
}
const REVIEWED = reviewed();
/** False when the shipped hidden list was refused (made for another catalog). */
export const DEMO_REVIEW_OK = REVIEWED !== null;
const ELIGIBLE: ReadonlyMap<string, MatchKind> = REVIEWED ?? new Map<string, MatchKind>();
export function photoEligibility(catalogId: string | null | undefined): MatchKind {
  if (!catalogId) return 'none';
  return ELIGIBLE.get(catalogId) ?? (isKnownCandidate(catalogId) ? 'exact' : 'none');
}

/** A catalog exercise, or a candidate G approved on this phone (PLAN 3.5e), or one the decks offer (DECK1): its own photos only. */
const catalogOf = (id: string): CatalogImages | undefined => CATALOG.get(id) ?? knownCandidate(id);
const inCatalog = (id: string): boolean => CATALOG.has(id) || isKnownCandidate(id);

declare const __DEMO_SEQUENCES__: string | undefined;
/**
 * PLAN D1: the declared 3 or 4 frame sequences, checked at build time (vite.config.ts runs
 * lib/demoSequence.ts parseDemoSequences on data/demo-sequences.json): id to frame count, 0 for a
 * refused one, which then shows no demo. None in unit tests.
 */
const SEQUENCES = decodeSequences(typeof __DEMO_SEQUENCES__ === 'string' ? __DEMO_SEQUENCES__ : '');
/** A frame file the build hashed exists (no table, as in unit tests: none is known). */
const frameExists = (path: string) => photoTable()?.has(path) ?? false;
/** A catalog id's sure pair, or its declared sequence in place of it (lib/demoSequence.ts). */
const withSequence = (info: ExerciseInfo, catalogId: string | null | undefined): ExerciseInfo => {
  if (!info.demo || !catalogId || !SEQUENCES.has(catalogId)) return info;
  return { ...info, demo: demoWithSequence(catalogId, info.demo, SEQUENCES.get(catalogId), frameExists) };
};

/** The sheet for a plan exercise (by plan id); notes are the plan's own lines for match none. */
export function infoForPlan(planId: string, notes: string[] = []): ExerciseInfo {
  const entry = PLAN.get(planId);
  const cat = entry?.catalogId ? CATALOG.get(entry.catalogId) : undefined;
  const cues = entry?.catalogId ? cueEntry(entry.catalogId) : undefined;
  const info = exerciseInfo(entry, cat, cues, musclesForPlan(planId), notes);
  return info.demo && photoEligibility(entry?.catalogId) === 'none' ? { ...info, demo: null } : withSequence(info, entry?.catalogId);
}

const DEMOS = new Map<string, ExerciseInfo['demo']>();
// An approval changes which photos are sure: worked out again from then on.
onApprovedChange(() => DEMOS.clear());
/**
 * Only the sure demo photos of a plan exercise, worked out once per exercise (round 3: the day list
 * asks for every row on each render, and the same object keeps the photo hooks stable).
 */
export function demoForPlan(planId: string): ExerciseInfo['demo'] {
  if (!DEMOS.has(planId)) DEMOS.set(planId, infoForPlan(planId).demo);
  return DEMOS.get(planId) ?? null;
}

/**
 * The sheet for any exercise id a workout can hold (PLAN 3.4): a plan exercise's, or a bare catalog
 * exercise's (a swap candidate), photos only when eligible either way. Its own notes when it has no cues.
 */
export function infoForExercise(id: string, notes: string[] = []): ExerciseInfo {
  if (PLAN.has(id) || !inCatalog(id)) return infoForPlan(id, notes);
  const info = infoForCatalog(id);
  return info.cues.length ? info : { ...info, cues: notes.map((n) => n.trim()).filter(Boolean) };
}

/** infoForExercise's sure photos, one object per exercise like demoForPlan. */
export function demoFor(id: string): ExerciseInfo['demo'] {
  if (PLAN.has(id) || !inCatalog(id)) return demoForPlan(id);
  if (!DEMOS.has(id)) DEMOS.set(id, infoForCatalog(id).demo);
  return DEMOS.get(id) ?? null;
}

/** Image paths are relative to the app base (/anygym/ on Pages). */
declare const __PHOTO_HASHES__: string | undefined;
/** PLAN 4.6c (2): each exercise photo's own hash, from the build (vite.config.ts); read on first use. */
let photoHashes: Map<string, string> | null | undefined;
const photoTable = () => (photoHashes ??= typeof __PHOTO_HASHES__ === 'string' ? decodePhotoHashes(__PHOTO_HASHES__) : null);

/** A public asset's URL; exercise photos carry their own version (lib/photoVersion.ts); 'dev' in unit tests. */
export const assetUrl = (path: string) => `${import.meta.env.BASE_URL}${versionedAsset(path, photoVersionOf(path, photoTable(), 'dev'))}`;

/** The public sheet for a bare catalog exercise (muscle lists): photos only when eligible. */
export function infoForCatalog(id: string): ExerciseInfo {
  return withSequence(catalogInfo(photoEligibility(id), catalogOf(id), cueEntry(id), musclesForCatalog(id)), id);
}

/** Owner preview (Review, SPEC 9.4 only): every catalog photo, including audit rejects, to inspect them. */
export function ownerPreviewForCatalog(id: string): ExerciseInfo {
  return withSequence(catalogInfo('exact', CATALOG.get(id), cueEntry(id), musclesForCatalog(id)), id);
}

/**
 * PLAN HT1: hand checked same movement, same implement matches for plan rows the map marks match none
 * (data/howto-matches.json). Used only for the How to section and its exercise info page; the rest of
 * the app (recovery, Quick, the coach) keeps the map's own verdict.
 */
export const HOW_TO_MATCHES: ReadonlyMap<string, { catalogId: string; reason: string }> = new Map(
  (howToMatchFile as { matches: { planId: string; catalogId: string; reason: string }[] }).matches
    .filter((m) => PLAN.get(m.planId)?.match === 'none' && CATALOG.has(m.catalogId))
    .map((m) => [m.planId, { catalogId: m.catalogId, reason: m.reason }]),
);

/** What the How to section and the exercise info page show: infoForExercise, or a hand checked match's catalog cues. */
export function howToInfo(id: string, notes: string[] = []): ExerciseInfo {
  const m = HOW_TO_MATCHES.get(id);
  return m ? infoForCatalog(m.catalogId) : infoForExercise(id, notes);
}
