// Honesty fix (Dec 26): the source files hinges, side bends, overhead holds and twists under
// "abdominals". A candidate says "Abs" for sure only when its own name or steps describe an abs movement
// (the trunk or the legs curl or lift, a rollout, a plank, or the steps work the abs by name); any other
// abs primary is held until a person sets it.
import { describe, expect, it } from 'vitest';
import candidateFile from '../../../../data/catalog-candidates.json';
import cueFile from '../../../../data/candidate-cues.json';
import precheckFile from '../../../../data/candidate-precheck.json';
import { parsePrecheck } from '../fastReview';
import { candidateVerdicts } from '../usable';
import type { CandidateFile, CandidateRecord } from '../types';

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
const KEPT = ['3_4_Sit-Up', 'Alternate_Heel_Touchers', 'Barbell_Ab_Rollout_-_On_Knees', 'Bent-Knee_Hip_Raise', 'Butt-Ups', 'Cable_Reverse_Crunch', 'Cocoons', 'Cross-Body_Crunch', 'Crunch_-_Hands_Overhead', 'Elbow_to_Knee', 'Flat_Bench_Lying_Leg_Raise', 'Frog_Sit-Ups', 'Janda_Sit-Up', 'Leg_Pull-In', 'Seated_Flat_Bench_Leg_Pull-In', 'Seated_Leg_Tucks', 'Tuck_Crunch'];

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
  it('no cue is left for a move that was held', () => {
    for (const id of MOVED) expect((cueFile as { exercises: Record<string, unknown> }).exercises[id], id).toBeUndefined();
  });
});
