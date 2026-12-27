// Every choice the intake's Love and Never lists can save, against every move the app can suggest: a choice that
// stands for no move, or for fewer than its label promises, fails here (or is named below with the reason why no
// suggestion is that exercise).
import { beforeAll, describe, expect, it } from 'vitest';
import { setUsableCandidates } from '../../lib/__tests__/deckCandidatesFixture';
import { intakeDeck } from '../../lib/intake/exerciseDeck';
import { keysOf, loveKeysOf, neverRule } from '../../lib/neverList';
import { pickerName } from '../../lib/picker';
import { PATTERNS, requiresOf, workoutIdOf, type Candidate } from '../../lib/swap';
import { EQUIPMENT_IDS } from '../../db/types';
import catalog from '../../../data/catalog.json';
import { loadCandidateFile, ownerCandidates } from '../candidateGate';
import { exerciseNameOf } from '../importMatch';
import { DECK_SWAP_DATA, PATTERN_FILE, SWAP_DATA } from '../patterns';
import { PLAN_EXERCISES } from '../planExercises';

const FULL = { equipment: [...EQUIPMENT_IDS], dumbbellRange: { min: 5, max: 100, step: 5 } };
const ladder = () => PATTERNS.flatMap((p) => DECK_SWAP_DATA.patterns[p].candidates as Candidate[]);
const CHOICES = [...new Set([...PLAN_EXERCISES.map((e) => e.id), ...intakeDeck(FULL, { data: SWAP_DATA, usable: () => true }, 999)])];
const label = (id: string) => { const e = PLAN_EXERCISES.find((x) => x.id === id); return e ? pickerName(e) : exerciseNameOf(id)!; };

/** No ladder holds this exercise under any name: only a shipped plan has it, under this very id. */
const NEVER_SUGGESTED: Record<string, string> = {
  '28-method-squat': 'a 28 rep protocol', '30-second-interval-sprint': 'cardio', 'bird-dog': 'not in the source', 'cross-body-mountain-climber': 'not in the source',
  'band-internal-shoulder-rotation-0-degrees': 'a warm up', 'band-internal-shoulder-rotation-90-degrees': 'a warm up', 'curl-up-crunch': 'not surely a plain crunch, which has its own choice',
  'decline-bench-sit-up': 'not in the source', 'dumbbell-stationary-lunge': 'not in the source', 'dumbbell-walking-lunge': 'only with a barbell or no weight', 'dumbbell-shrug': 'no pattern',
  'dynamic-hip-flexor-stretch': 'a stretch', 'forearm-finger-roll': 'not in the source', 'front-and-lateral-plate-raise': 'not in the source', 'hip-abductor': 'no pattern', 'hip-adductor': 'no pattern',
  'incline-plate-press': 'not surely the same machine', 'knee-hug': 'a stretch', 'lying-straight-leg-raise': 'only on a bench', 'plate-russian-twist': 'the one here has no plate and its own choice',
  'single-leg-romanian-deadlift': 'not in the source', 'spider-plank': 'not in the source', 'static-pigeon-stretch': 'a stretch', 'static-proximal-hamstring-stretch': 'a stretch', 'static-quadricep-stretch': 'a stretch',
  'toe-touch': 'not surely one move', 'v-up': 'no pattern', 'wide-lunge': 'not in the source', 'wrist-twist': 'not in the source', 'dumbbell-front-raise': 'no pattern', 'smith-machine-upright-row': 'only one arm at a time, in the deck',
  'oblique-crunch': 'only once approved on this phone', 'sumo-squat': 'only once approved on this phone', 'upright-row': 'only once approved on this phone',
};

// ---- what a label promises: every move whose name is the label plus words the label leaves open.
const SAME: Record<string, string> = { flyes: 'fly', flye: 'fly', triceps: 'tricep', biceps: 'bicep', curls: 'curl', extensions: 'extension', raises: 'raise', squats: 'squat', crunches: 'crunch', lunges: 'lunge', delts: 'delt', narrow: 'close', laterals: 'lateral', rows: 'row', reverse: 'reverse' };
const GEAR = new Set(['dumbbell', 'cable', 'machine', 'barbell', 'chest', 'side', 'lat']);
const OPEN = new Set(['full', 'wide', 'neutral', 'grip', 'medium', 'seated', 'lying', 'standing', 'stance', 'close', 'single', 'one', 'leg', 'arm', 'rope', 'v', 'bar', 'attachment', 'front', 'alternate', 'bicep', 'floor', 'on', 'the', 'flat', 'bench', 'with', 'bands', 'smith']);
/** Words that only name the move together: a front squat is no squat of the other kind, a reverse grip no reverse move. */
const PHRASES: [RegExp, string][] = [[/front (barbell )?squat/, 'frontsquat'], [/back squat/, 'squat'], [/bicep curl/, 'curl'], [/(reverse|clean) grip/, 'grip'], [/hands overhead/, '']];
const words = (name: string) => PHRASES.reduce((n, [re, to]) => n.replace(re, to), name.toLowerCase().replace(/-(?=grip)/g, ' ')).split(/[^a-z]+/).filter(Boolean).map((w) => SAME[w] ?? w).filter((w) => !GEAR.has(w));
function promised(id: string): string[] {
  const said = words(label(id)), needs = requiresOf(DECK_SWAP_DATA, id), gear = needs?.[0];
  return ladder().filter((c) => {
    const w = words(exerciseNameOf(c.id)!);
    const here = !needs || (gear ? !!c.requires[0]?.some((g) => gear.includes(g)) : !c.requires[0]);
    return here && said.every((x) => w.includes(x)) && w.every((x) => said.includes(x) || OPEN.has(x));
  }).map(workoutIdOf);
}

beforeAll(async () => { await setUsableCandidates(); });

describe('every choice on the never list', () => {
  it('there are choices to walk, and the deck cards are among them', () => {
    expect(CHOICES.length).toBeGreaterThan(PLAN_EXERCISES.length);
  });

  it('stands for a move the app can suggest, or is named here with why none is it', () => {
    const none = CHOICES.filter((id) => !ladder().some((c) => neverRule(SWAP_DATA, [id])(workoutIdOf(c))));
    expect(none.filter((id) => !NEVER_SUGGESTED[id])).toEqual([]);
  });

  it('found by its name, stands for every move that name promises (a card is the one exercise it shows)', () => {
    const short = PLAN_EXERCISES.map((e) => e.id).flatMap((id) => { const never = neverRule(SWAP_DATA, [id]); return promised(id).filter((x) => !never(x)).map((x) => `${label(id)} misses ${exerciseNameOf(x)}`); });
    expect(short).toEqual([]);
  });

  it('grip, stance, depth and handle are the same exercise when its name leaves them open', () => {
    for (const [a, b] of [['barbell-back-squat', 'Barbell_Full_Squat'], ['barbell-back-squat', 'Narrow_Stance_Squats'], ['barbell-back-squat', 'Wide_Stance_Barbell_Squat'], ['front-squat', 'Front_Squat_Clean_Grip'], ['dumbbell-bench-press', 'Dumbbell_Bench_Press_with_Neutral_Grip'], ['barbell-bent-over-row', 'Reverse_Grip_Bent-Over_Rows'], ['bent-over-barbell-row', 'Reverse_Grip_Bent-Over_Rows'], ['barbell-bicep-curl', 'Close-Grip_Standing_Barbell_Curl'], ['barbell-bicep-curl', 'Wide-Grip_Standing_Barbell_Curl'], ['crunch', 'Crunch_-_Hands_Overhead'], ['cable-tricep-pushdown', 'Reverse_Grip_Triceps_Pushdown'], ['cable-rope-tricep-extension', 'Triceps_Pushdown_-_Rope_Attachment']] as const) expect(neverRule(SWAP_DATA, [a])(b), `${a} / ${b}`).toBe(true);
  });

  it('the same exercise on a card and in the list stands for the same moves', () => {
    for (const [id, row] of Object.entries(PATTERN_FILE.planExercises)) if (row.is) expect(keysOf(SWAP_DATA, row.is).sort(), id).toEqual(keysOf(SWAP_DATA, id).sort());
  });

  it('is always itself, so a plan that has it by its own id is covered', () => {
    for (const id of CHOICES) expect(neverRule(SWAP_DATA, [id])(id), id).toBe(true);
  });

  it('what the data says is a real exercise', async () => {
    await loadCandidateFile();
    const known = new Set([...(catalog as { exercises: { id: string }[] }).exercises, ...ownerCandidates()].map((c) => c.id));
    for (const [id, row] of Object.entries(PATTERN_FILE.planExercises)) for (const x of [...(row.is ? [row.is] : []), ...(row.covers ?? [])]) expect(known.has(x), `${id}: ${x}`).toBe(true);
  });

  it('a choice covers its own words only: a neighbour keeps its place', () => {
    for (const [a, b] of [['bicep-curl', 'Hammer_Curls'], ['bicep-curl', 'barbell-bicep-curl'], ['chest-fly', 'machine-seated-chest-fly'], ['leg-curl', 'Natural_Glute_Ham_Raise'], ['deadlift', 'romanian-deadlift'], ['crunch', 'Reverse_Crunch'], ['rear-delt-fly', 'machine-seated-reverse-fly'], ['cable-rope-tricep-extension', 'cable-overhead-tricep-extension'], ['barbell-back-squat', 'front-squat'], ['barbell-back-squat', 'Barbell_Hack_Squat'], ['barbell-bicep-curl', 'Reverse_Barbell_Curl'], ['dumbbell-bench-press', 'Incline_Dumbbell_Press'], ['deadlift', 'Sumo_Deadlift'], ['machine-lying-leg-curl', 'Seated_Leg_Curl']] as const) expect(neverRule(SWAP_DATA, [a])(b), `${a} / ${b}`).toBe(false);
  });

  it('a loved choice is found the same way, and one a ladder holds is only itself', () => {
    expect(loveKeysOf(SWAP_DATA, 'bicep-curl')).toEqual(['Dumbbell_Bicep_Curl']);
    expect(loveKeysOf(SWAP_DATA, 'leg-curl')).toEqual(keysOf(SWAP_DATA, 'leg-curl'));
    expect(loveKeysOf(SWAP_DATA, 'leg-press')).toEqual(['Leg_Press']);
  });
});
