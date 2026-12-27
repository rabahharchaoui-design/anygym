// Honesty fix (Dec 26): the source files hinges, side bends, overhead holds and twists under
// "abdominals". A candidate says "Abs" for sure only when its own name or steps describe an abs movement
// (the trunk or the legs curl or lift, a rollout, a plank, or the steps work the abs by name); any other
// abs primary is held until a person sets it. A crunch to one side or with a twist also needs its steps
// to name the abs: SPEC 4.5 keeps abs and obliques apart, and the source has one word for both.
import { describe, expect, it } from 'vitest';
import candidateFile from '../../../../data/catalog-candidates.json';
import catalogFile from '../../../../data/catalog.json';
import cueFile from '../../../../data/candidate-cues.json';
import precheckFile from '../../../../data/candidate-precheck.json';
import { parsePrecheck } from '../fastReview';
import { absEvidence } from '../absRule';
import { steadyOnly } from '../rules';
import { candidateVerdicts, type CatalogMove } from '../usable';
import type { CandidateFile, CandidateRecord, SourceExercise } from '../types';

const FILE = candidateFile as unknown as CandidateFile;
const by = new Map(FILE.candidates.map((c) => [c.id, c]));
const careful = new Map(parsePrecheck(precheckFile).checkCarefully.map((id) => [id, '']));
const judge = (list: readonly CandidateRecord[]) => candidateVerdicts({ candidates: list, careful, hasPhotos: () => true, catalog: [] });
const verdicts = new Map(judge(FILE.candidates).map((v) => [v.id, v]));
const why = (c: CandidateRecord) => {
  const v = judge([c])[0]!;
  return v.usable ? '' : v.reasons.join();
};
const REASON = /abs not shown by its own name or steps/;
const MOVED = ['Kettlebell_Windmill', 'Kettlebell_Figure_8', 'Kettlebell_Pass_Between_The_Legs', 'Pallof_Press_With_Rotation'];
const SIDED_REASON = /abs or obliques not sure/;
const SIDED = ['Alternate_Heel_Touchers', 'Elbow_to_Knee'];
const KEPT = ['3_4_Sit-Up', 'Barbell_Ab_Rollout_-_On_Knees', 'Bent-Knee_Hip_Raise', 'Butt-Ups', 'Cable_Reverse_Crunch', 'Cocoons', 'Cross-Body_Crunch', 'Crunch_-_Hands_Overhead', 'Flat_Bench_Lying_Leg_Raise', 'Frog_Sit-Ups', 'Janda_Sit-Up', 'Leg_Pull-In', 'Seated_Flat_Bench_Leg_Pull-In', 'Seated_Leg_Tucks', 'Tuck_Crunch'];

describe('"Abs" needs an abs movement in the candidate\'s own name or steps', () => {
  it('holds the windmill, the figure 8, the pass between the legs and the standing twist', () => {
    for (const id of MOVED) expect(why(by.get(id)!), id).toMatch(REASON);
  });
  it('side bends and a side jackknife have no abs evidence either', () => {
    for (const id of ['Barbell_Side_Bend', 'Dumbbell_Side_Bend', 'Side_Jackknife']) expect(why(by.get(id)!), id).toMatch(REASON);
  });
  it('keeps every crunch, sit up, leg raise, tuck and rollout usable', () => {
    for (const id of KEPT) expect(verdicts.get(id)?.usable, id).toBe(true);
    const usableAbs = FILE.candidates.filter((c) => c.primaryMuscles.includes('abdominals') && verdicts.get(c.id)?.usable).map((c) => c.id);
    expect(usableAbs.sort()).toEqual([...KEPT].sort());
  });
  it('a tip to keep the abs tight is not evidence; a plank is; another primary muscle is not asked', () => {
    const windmill = by.get('Kettlebell_Windmill')!;
    expect(why({ ...windmill, instructions: ['Bend at the hip to one side.', 'Keep your abs tight at all times.'] })).toMatch(REASON);
    expect(why({ ...windmill, name: 'Kettlebell Plank' })).not.toMatch(REASON);
    expect(why({ ...windmill, primaryMuscles: ['hamstrings'] })).not.toMatch(REASON);
  });
  it('a crunch to one side or with a twist that never names the abs is held: abs or obliques is not sure', () => {
    for (const id of SIDED) {
      const v = verdicts.get(id)!;
      expect(v.usable ? [] : v.reasons, id).toEqual([expect.stringMatching(SIDED_REASON)]);
    }
  });
  it('Cross-Body Crunch twists too, but its steps say to contract the abs: it still says Abs', () => {
    const c = by.get('Cross-Body_Crunch')!;
    expect(c.muscleText).toBe('Abs');
    expect(c.regions).toEqual({ primary: ['abs'], secondary: [] });
    expect((cueFile as { exercises: Record<string, { goodFor?: string }> }).exercises[c.id]?.goodFor).toBe('Builds the abs.');
    expect(why({ ...c, instructions: c.instructions.map((l) => l.replace('contract the abs', 'move slowly')) })).toMatch(SIDED_REASON);
  });
  it('a pelvis tilt is not a twist, and obliques listed as primary are not asked', () => {
    expect(why(by.get('Cocoons')!)).toBe('');
    expect(why({ ...by.get('Elbow_to_Knee')!, primaryMuscles: ['obliques', 'abdominals'] })).not.toMatch(SIDED_REASON);
  });
  it('no cue is left for a move that was held', () => {
    for (const id of [...MOVED, ...SIDED]) expect((cueFile as { exercises: Record<string, unknown> }).exercises[id], id).toBeUndefined();
  });
});

describe('abs as a secondary muscle outside the core group', () => {
  const cues = (cueFile as { exercises: Record<string, { goodFor?: string }> }).exercises;
  it('See-Saw Press says front delts and triceps, no abs on the line or the map', () => {
    const c = by.get('See-Saw_Press_Alternating_Side_Press')!;
    expect(verdicts.get(c.id)?.usable).toBe(true);
    expect(c.muscleText).toBe('Front delts · Triceps');
    expect(c.regions).toEqual({ primary: ['front-deltoids'], secondary: ['triceps'] });
    expect(c.checks.muscles.how).toMatch(/abdominals left out/);
    expect(cues[c.id]?.goodFor).toBe('Builds the front delts.');
  });
  it('Front Squat Clean Grip says quads, glutes and hamstrings, no abs on the line or the map', () => {
    const c = by.get('Front_Squat_Clean_Grip')!;
    expect(verdicts.get(c.id)?.usable).toBe(true);
    expect(c.muscleText).toBe('Quads · Glutes, hamstrings');
    expect(c.regions).toEqual({ primary: ['quadriceps'], secondary: ['gluteal', 'hamstring'] });
    expect(cues[c.id]?.goodFor).toBe('Builds the quads.');
  });
  it('the held ones lose it too', () => {
    const said = { Alternating_Floor_Press: 'Chest · Front delts, triceps', Carioca_Quick_Step: 'Inner thighs · Outer hips, calves, glutes, hamstrings, quads', Middle_Back_Stretch: 'Mid back · Lats, lower back', Plie_Dumbbell_Squat: 'Quads · Calves, glutes, hamstrings' };
    for (const [id, text] of Object.entries(said)) {
      expect(verdicts.get(id)?.usable, id).toBe(false);
      expect(by.get(id)!.muscleText, id).toBe(text);
    }
  });
  it('no candidate lists abs as a secondary without an abs movement in its own words', () => {
    for (const c of FILE.candidates) if (c.pattern !== 'core' && c.secondaryMuscles.includes('abdominals')) expect(absEvidence(c), c.id).not.toBeNull();
  });
  it('the rule never touches a primary, a core move or a move whose steps work the abs', () => {
    const src: SourceExercise = { id: 'X', name: 'X', force: 'push', level: 'beginner', mechanic: 'compound', equipment: 'dumbbell', primaryMuscles: ['shoulders'], secondaryMuscles: ['abdominals', 'triceps'], instructions: ['Press overhead.'], category: 'strength', images: [] };
    expect(steadyOnly(src, 'vertical push')?.muscles).toEqual(['abdominals']);
    expect(steadyOnly({ ...src, instructions: ['Press, then squeeze your abs.'] }, 'vertical push')).toBeNull();
    expect(steadyOnly({ ...src, primaryMuscles: ['abdominals'], secondaryMuscles: ['triceps'] }, 'vertical push')).toBeNull();
    expect(steadyOnly(src, 'core')).toBeNull();
  });
});

it('the usable and held totals', () => {
  const all = candidateVerdicts({ candidates: FILE.candidates, careful, hasPhotos: () => true, catalog: (catalogFile as { exercises: CatalogMove[] }).exercises });
  expect([all.filter((v) => v.usable).length, all.filter((v) => !v.usable).length]).toEqual([77, 211]);
});
