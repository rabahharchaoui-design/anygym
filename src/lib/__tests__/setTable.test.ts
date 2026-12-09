import { glossaryEntry } from '../../data/glossary';
import { describe, expect, it } from 'vitest';
import type { Draft } from '../drafts';
import { barbellLoad, bodyweightLoad, dumbbellLoad, stackLoad, timedLoad } from '../load';
import { progress } from '../progression';
import {
  SET_TYPES,
  draftFp,
  blockedReason,
  lastTimeCell,
  lastTimeNote,
  loggedLastTime,
  SET_TYPE_CHIP,
  SET_TYPE_INFO,
  SET_TYPE_WORDS,
  pendingRows,
  rowDraft,
  setNumbers,
  countModeOf,
  legacyRowKey,
  markSubmitted,
  reconcileRows,
  rowKey,
  shiftAfterLog,
  slotChanges,
  slotsOf,
  storedType,
  typeOfSet,
  weightCell,
  weightHeader,
  type BuildInput,
} from '../setTable';

const bar = (perSide: number[]) => barbellLoad(45, perSide, 'none', 'lb')!;
const b185 = bar([45, 25]);
const setup = { base: 45, plates: [45, 35, 25, 10, 5, 2.5], collars: 'none' as const, dumbbellRange: null, stackStep: 5 };

const input = (over: Partial<BuildInput> = {}): BuildInput => ({
  count: 4,
  logged: [],
  progression: undefined,
  draftOf: () => null,
  rebuild: (picked) => picked,
  carry: (prev) => prev ?? null,
  certain: null,
  defaultReps: 8,
  defaultType: 'normal',
  ...over,
});

describe('set types', () => {
  it('the sheet lists Normal, Warm up, Drop set, All out, each with one plain line and an ⓘ entry', () => {
    expect(SET_TYPES).toEqual(['normal', 'warmup', 'drop', 'failure']);
    expect(SET_TYPES.map((t) => SET_TYPE_WORDS[t])).toEqual(['Normal', 'Warm up', 'Drop set', 'All out']);
    for (const t of SET_TYPES) {
      expect(SET_TYPE_INFO[t].line.length).toBeGreaterThan(10);
      expect(SET_TYPE_INFO[t].line.length).toBeLessThanOrEqual(60);
      expect(glossaryEntry(SET_TYPE_INFO[t].glossary), t).toBeDefined();
    }
  });
  it('rows show a word chip, never a bare letter (normal shows none)', () => {
    expect(SET_TYPE_CHIP).toEqual({ normal: '', warmup: 'Warm up', drop: 'Drop set', failure: 'All out' });
    for (const t of SET_TYPES) expect(SET_TYPE_CHIP[t]).not.toMatch(/^[A-Z]$/);
  });
  it('store as kind plus a failure flag, and read back', () => {
    for (const t of SET_TYPES) {
      const s = storedType(t);
      expect(typeOfSet(s)).toBe(t);
    }
    expect(storedType('failure')).toEqual({ kind: 'work', failure: true });
    expect(storedType('warmup')).toEqual({ kind: 'warmup', failure: false });
    expect(typeOfSet({ kind: 'work' })).toBe('normal');
  });
  it('row keys are per set number', () => {
    expect(rowKey('squat', 2)).toBe('squat@2');
    expect(legacyRowKey('squat', 2)).toBe('squat#2');
  });
});

describe('pendingRows', () => {
  it('first time: no weight is invented, reps from the plan, plan sets as rows', () => {
    const p = progress({ exerciseId: 'sq', loadKind: 'barbell', unit: 'lb', gym: setup, repRange: [8, 12], history: [] });
    const rows = pendingRows(input({ progression: p }));
    expect(rows).toHaveLength(4);
    for (const r of rows) {
      expect(r.load).toBeNull();
      expect(r.reps).toBe(8);
      expect(r.edited).toBe(false);
    }
    expect(rows.map((r) => r.index)).toEqual([0, 1, 2, 3]);
  });

  it('with history: every row prefilled from the engine target, with last time per set', () => {
    const history = [{ date: 1, gymId: 'g', unit: 'lb' as const, sets: [12, 12, 10].map((reps) => ({ kind: 'work' as const, reps, load: b185 })) }];
    const p = progress({ exerciseId: 'sq', loadKind: 'barbell', unit: 'lb', gym: setup, repRange: [8, 12], history });
    const rows = pendingRows(input({ progression: p }));
    expect(rows.map((r) => r.load?.total)).toEqual([185, 185, 185, 185]);
    expect(rows.map((r) => r.reps)).toEqual([12, 12, 11, 11]);
    expect(rows[0]!.lastTime).toEqual({ reps: 12, load: b185 });
    expect(rows[3]!.lastTime).toBeUndefined();
  });

  it('logged sets come first; the rest carry this workout weight when there is no target', () => {
    const rows = pendingRows(input({ logged: [{ reps: 9, load: b185 }] }));
    expect(rows.map((r) => r.index)).toEqual([1, 2, 3]);
    expect(rows[0]!.load).toEqual(b185);
    expect(rows[0]!.reps).toBe(9);
  });

  it('a draft wins and is rebuilt through the callback (plates kept while the bar is unknown)', () => {
    const draft: Draft = { id: 'x', load: null, plates: [10, 5], reps: 11, type: 'drop' };
    const rows = pendingRows(input({ draftOf: (i) => (i === 1 ? draft : null), rebuild: () => null }));
    expect(rows[1]).toMatchObject({ load: null, plates: [10, 5], reps: 11, type: 'drop', edited: true });
  });

  it('bodyweight and holds start from a certain load; holds use the plan seconds', () => {
    const bw = pendingRows(input({ certain: bodyweightLoad('lb') }));
    expect(bw[0]!.load).toEqual({ kind: 'bodyweight', unit: 'lb', total: 0 });
    const hold = pendingRows(input({ certain: timedLoad('lb'), defaultReps: undefined, planSeconds: 45, count: 1 }));
    expect(hold[0]).toMatchObject({ seconds: 45, load: { kind: 'timed' } });
    expect(hold[0]!.reps).toBeUndefined();
  });

  it('no rows when every planned set is logged', () => {
    expect(pendingRows(input({ count: 1, logged: [{ reps: 8, load: b185 }] }))).toEqual([]);
  });

  it('warm up block rows default to W', () => {
    expect(pendingRows(input({ defaultType: 'warmup' }))[0]!.type).toBe('warmup');
  });
});

describe('shiftAfterLog', () => {
  const rows = pendingRows(input({ draftOf: (i) => ({ id: 'd', load: bar([45 - i * 10]), reps: 10 + i }) }));
  it('in order: nothing moves', () => {
    expect(shiftAfterLog(rows, 0, 0)).toEqual([]);
  });
  it('checking a later row first moves the rows between down one place', () => {
    const moves = shiftAfterLog(rows, 0, 2);
    expect(moves.map((m) => [m.index, m.row.reps])).toEqual([
      [1, 10],
      [2, 11],
    ]);
  });
});

describe('blockedReason', () => {
  const row = { load: b185, reps: 8 };
  it('ready rows can log', () => {
    expect(blockedReason('barbell', row)).toBeNull();
  });
  it('no weight: honest reasons', () => {
    expect(blockedReason('barbell', { load: null, reps: 8 }, 0, true)).toBe('Set the bar weight first');
    expect(blockedReason('barbell', { load: null, reps: 8 })).toBe('Pick a weight');
    expect(blockedReason('plate_machine', { load: null, reps: 8 }, 0, true)).toBe('Set the starting weight first');
    expect(blockedReason('dumbbell_each', { load: null, reps: 8 })).toBe('Pick a weight');
  });
  it('holds need a time: a running timer or a planned hold', () => {
    expect(blockedReason('timed', { load: timedLoad('lb') })).toBe('Start the timer');
    expect(blockedReason('timed', { load: timedLoad('lb') }, 3)).toBeNull();
    expect(blockedReason('timed', { load: timedLoad('lb'), seconds: 45 })).toBeNull();
  });
  it('zero reps cannot log', () => {
    expect(blockedReason('barbell', { load: b185, reps: 0 })).toBe('Pick the reps');
  });
});

describe('cell words', () => {
  it('weight cell', () => {
    expect(weightCell('barbell', b185, [45, 25], 'lb')).toBe('185');
    expect(weightCell('dumbbell_each', dumbbellLoad(30, 'lb'), [], 'lb')).toBe('30');
    expect(weightCell('stack', stackLoad(15, 'lb', 2.5), [], 'lb')).toBe('17.5');
    expect(weightCell('bodyweight', bodyweightLoad('lb'), [], 'lb')).toBe('Just you');
    expect(weightCell('bodyweight', bodyweightLoad('lb', 25), [], 'lb')).toBe('+25');
    expect(weightCell('barbell', null, [10, 5], 'lb')).toBe('30 + bar');
    expect(weightCell('plate_machine', null, [45], 'lb')).toBe('90 + start');
    expect(weightCell('barbell', null, [], 'lb')).toBe('');
  });
  it('last time cell', () => {
    expect(lastTimeCell({ reps: 12, load: b185 })).toBe('185 × 12');
    expect(lastTimeCell({ reps: 10, load: dumbbellLoad(30, 'lb') })).toBe('30 × 10');
    expect(lastTimeCell({ reps: 12, load: bodyweightLoad('lb') })).toBe('12 reps');
    expect(lastTimeCell({ reps: 8, load: bodyweightLoad('kg', 10) })).toBe('+10 × 8');
    expect(lastTimeCell({ seconds: 45, load: timedLoad('lb') })).toBe('45 s');
    expect(lastTimeCell(undefined)).toBe('');
  });
  it('weight header', () => {
    expect(weightHeader('barbell', 'kg')).toBe('kg');
    expect(weightHeader('dumbbell_each', 'lb')).toBe('lb each');
    expect(weightHeader('bodyweight', 'lb')).toBe('+ lb');
  });
});


describe('PLAN 1.7c round 2', () => {
  it('a planned hold beats last time; LAST TIME uses the last workout as done, warm ups included', () => {
    const hold = progress({ exerciseId: 'p', loadKind: 'timed', unit: 'lb', gym: setup, repRange: null, history: [{ date: 1, gymId: 'g', unit: 'lb', sets: [{ kind: 'work', seconds: 30, load: timedLoad('lb') }] }] });
    const rows = pendingRows(input({ progression: hold, certain: timedLoad('lb'), planSeconds: 60, defaultReps: undefined, count: 2 }));
    expect(rows.map((r) => r.seconds)).toEqual([60, 60]);
    const last = [
      { kind: 'warmup' as const, reps: 10, load: bar([25]) },
      { kind: 'work' as const, reps: 8, load: b185 },
    ];
    const withLast = pendingRows(input({ lastSets: last }));
    // 3.5d: matched by work set number: the first working row is last time's first working set.
    expect(withLast[0]!.lastTime).toEqual(last[1]);
    expect(withLast[1]!.lastTime).toBeUndefined();
    expect(pendingRows(input({ lastSets: null }))[0]!.lastTime).toBeUndefined();
  });
  it('LAST TIME tags warm ups and drops and names another unit', () => {
    expect(lastTimeCell({ kind: 'warmup', reps: 10, load: bar([25]) }, 'lb')).toBe('Warm up 95 × 10');
    expect(lastTimeCell({ kind: 'drop', reps: 12, load: b185 }, 'lb')).toBe('Drop 185 × 12');
    expect(lastTimeCell({ kind: 'work', reps: 12, load: b185 }, 'kg')).toBe('185 lb × 12');
    expect(lastTimeCell({ kind: 'work', reps: 8, load: bodyweightLoad('lb', 25) }, 'kg')).toBe('+25 lb × 8');
    expect(lastTimeCell({ kind: 'work', reps: 8, load: bodyweightLoad('lb') }, 'kg')).toBe('8 reps');
  });
  it('reconcileRows: the submitted version is used up, newer edits are kept', () => {
    let n = 0;
    const id = () => `n${++n}`;
    // In order, not edited during the write: used up, the next row moves up.
    const x: Draft = { id: 'x', load: b185, reps: 6, rev: 1 };
    // PLAN SV2: the receipt says what was saved (its fingerprint); a revision alone proves nothing.
    const a: Draft = { id: 'a', load: b185, reps: 8, rev: 2, submitted: 2 };
    const saved = Object.assign(new Map([['a', 2]]), { fps: new Map([['a', draftFp(a)!]]) });
    expect(reconcileRows([a, x], saved, id)).toEqual([x]);
    // In order, edited during the write (rev 3): the edit stays on that row as the next set, under
    // the submitted id's durable successor (PLAN 1.7j), never a fresh random id.
    expect(reconcileRows([{ id: 'a', load: b185, reps: 9, rev: 3, submitted: 2 }], new Map([['a', 2]]), id)).toEqual([{ id: 'a~1', load: b185, reps: 9, rev: 3 }]);
    // Nothing committed: unchanged.
    expect(reconcileRows([x], new Map([['other', 1]]), id)).toBeNull();
  });
});

describe('3.5d: LAST TIME by work set number', () => {
  const last = [
    { kind: 'warmup' as const, reps: 10, load: bar([25]) },
    { kind: 'work' as const, reps: 8, load: b185 },
    { kind: 'work' as const, reps: 7, load: b185 },
  ];
  it('warm up rows show nothing and never push the work rows off their own set', () => {
    const warm = (n: number): Draft => ({ id: `w${n}`, load: bar([25]), reps: 10, rev: 1, type: 'warmup', auto: true });
    const rows = pendingRows(input({ lastSets: last, count: 4, draftOf: (i) => (i < 2 ? warm(i) : null) }));
    expect(rows.map((r) => r.type)).toEqual(['warmup', 'warmup', 'normal', 'normal']);
    expect(rows[0]!.lastTime).toBeUndefined();
    expect(rows[1]!.lastTime).toBeUndefined();
    expect(rows[2]!.lastTime).toEqual(last[1]);
    expect(rows[3]!.lastTime).toEqual(last[2]);
  });
  it('after logging warm ups, set 1 and set 2 keep their own last time', () => {
    const kinds = ['warmup' as const, 'warmup' as const, 'work' as const];
    expect(loggedLastTime(last, kinds, 0)).toBeUndefined();
    expect(loggedLastTime(last, kinds, 1)).toBeUndefined();
    expect(loggedLastTime(last, kinds, 2)).toEqual(last[1]);
    const rows = pendingRows(input({ lastSets: last, count: 4, logged: [{ reps: 10 }, { reps: 10 }, { reps: 8 }].map((s, i) => ({ ...s, kind: i < 2 ? 'warmup' : 'work' })) as never, workLogged: 1 }));
    expect(rows[0]!.lastTime).toEqual(last[2]);
  });
});

describe('PLAN 1.7h: stable pending rows', () => {
  let n = 0;
  const id = () => `id${++n}`;
  const d = (i: string, reps: number, more: Partial<Draft> = {}): Draft => ({ id: i, load: b185, reps, rev: 1, ...more });

  it('Codex 1219 (3) case 1: a later submitted row edited during its write keeps the newer revision', () => {
    // Rows 7, 8, 19; row 3 (slot 2) checked first, then edited to 17 while the write runs.
    const slots = [d('a', 7), d('b', 8), d('c', 17, { rev: 2, submitted: 1 })];
    const out = reconcileRows(slots, new Map([['c', 1]]), id)!;
    expect(out.map((r) => r?.reps)).toEqual([7, 8, 17]);
    expect(out[2]!.id).not.toBe('c');
    expect(out[2]!.submitted).toBeUndefined();
  });

  it('Codex 1219 (3) case 2: the current submitted row edited while the next row has a draft: both kept', () => {
    const next = d('n', 12);
    const out = reconcileRows([d('s', 17, { rev: 3, submitted: 2 }), next], new Map([['s', 2]]), id)!;
    expect(out.map((r) => r?.reps)).toEqual([17, 12]);
    expect(out[1]).toBe(next); // moved down one set (the logged count grew), not overwritten
  });

  // PLAN SV2: a set without a submission (logged before 1.7h) is judged by what it holds (committedOf
  // hands that fingerprint, db/rowReceipts.ts); with no evidence at all its draft is kept, never dropped.
  it('a committed set without a submission uses up the draft whose payload it holds', () => {
    const draft = d('a', 5, { rev: 2, submitted: 2 });
    expect(reconcileRows([draft], Object.assign(new Map([['a', undefined]]), { fps: new Map([['a', draftFp(draft)!]]) }), id)).toEqual([]);
  });

  it('a committed set without a submission or any payload evidence keeps the draft as the next row', () => {
    const { submitted: _s, ...kept } = d('a', 5, { rev: 2, submitted: 2 });
    expect(reconcileRows([d('a', 5, { rev: 2, submitted: 2 })], new Map([['a', undefined]]), id)).toEqual([{ ...kept, id: 'a~1' }]);
  });

  it('markSubmitted stores the row values, version and mark; rows above keep what they show', () => {
    const rows = pendingRows(input({ count: 3, defaultReps: 8, certain: b185 }));
    const { slots, draft } = markSubmitted([null, null, d('c', 19, { rev: 4 })], rows, 2, { load: b185, reps: 19, type: 'normal' }, id);
    expect(draft).toMatchObject({ id: 'c', reps: 19, rev: 4, submitted: 4, load: b185 });
    expect(slots[0]).toMatchObject({ load: b185, reps: 8 });
    expect(slots[1]).toMatchObject({ load: b185, reps: 8 });
    expect(slots[0]!.id).not.toBe(slots[1]!.id);
    // A row with no draft yet gets one with a fresh id.
    const first = markSubmitted([], rows, 0, { load: b185, reps: 8, type: 'warmup' }, id);
    expect(first.draft).toMatchObject({ reps: 8, type: 'warmup', submitted: 0 });
    expect(first.slots).toHaveLength(1);
  });

  it('slots are pending rows only: the keys never depend on how many sets are logged', () => {
    const drafts = new Map<string, Draft>([
      [rowKey('squat', 0), d('a', 17)],
      [rowKey('squat', 2), d('c', 5)],
      [rowKey('bench', 0), d('z', 9)],
      ['squat#1', d('old', 1)],
    ]);
    expect(slotsOf(drafts, 'squat').map((x) => x?.id ?? null)).toEqual(['a', null, 'c']);
    const changes = slotChanges('squat', slotsOf(drafts, 'squat'), [d('c', 5)]);
    expect([...changes.keys()].sort()).toEqual(['squat@0', 'squat@2']);
    expect(changes.get('squat@2')).toBeNull();
  });

  it('countModeOf: from the saved set, never today\'s load type (Codex 1149 (2))', () => {
    expect(countModeOf({ reps: 10, load: b185 }, 'timed')).toBe('reps');
    expect(countModeOf({ seconds: 30, load: timedLoad('lb') }, 'barbell')).toBe('seconds');
    expect(countModeOf({ load: timedLoad('lb') }, 'barbell')).toBe('seconds');
    expect(countModeOf({}, 'timed')).toBe('seconds');
    expect(countModeOf({}, undefined)).toBe('reps');
  });
});

describe('lastTimeNote', () => {
  const now = new Date(2026, 9, 25, 18).getTime();
  const fri = new Date(2026, 9, 23, 18).getTime();
  const b185 = barbellLoad(45, [45, 25], 'none', 'lb')!;
  it('one line: when, then the sets in short words, exact numbers', () => {
    expect(lastTimeNote(fri, [10, 10, 10, 10].map((reps) => ({ reps, load: b185 })), now)).toBe('Last time (Fri): 4 sets × 10 at 185 lb');
    expect(lastTimeNote(fri, [12, 12, 10].map((reps) => ({ reps, load: b185 })), now)).toBe('Last time (Fri): 185 lb × 12, 12, 10');
    expect(lastTimeNote(now, [{ reps: 8, load: b185 }], now)).toBe('Last time (today): 185 lb × 8');
    expect(lastTimeNote(fri, [12, 12, 12].map((reps) => ({ reps, load: dumbbellLoad(30, 'lb') })), now)).toBe('Last time (Fri): 3 sets × 12 at 30 lb each');
  });
});

describe('a row turned into a warm up drops the working target (gate 2)', () => {
  const p = progress({ exerciseId: 'x', unit: 'lb', gym: setup, loadKind: 'barbell', repRange: [8, 12], history: [{ date: 1e12, gymId: 'g', unit: 'lb', sets: [10, 10].map((reps) => ({ kind: 'work' as const, reps, load: b185 })) }] });
  it('weight shows Pick and reps are empty until set by hand', () => {
    const rows = pendingRows(input({ count: 2, progression: p, draftOf: (i) => (i === 0 ? { id: 'w', load: b185, plates: [45, 25], reps: 11, type: 'warmup', noTarget: true } : null) }));
    expect(rows[0]).toMatchObject({ type: 'warmup', load: null, plates: [] });
    expect(rows[0]!.reps).toBeUndefined();
    expect(rows[1]!.load).toEqual(b185);
  });
  it('a weight or reps the user set by hand stay', () => {
    const own = pendingRows(input({ count: 1, progression: p, draftOf: () => ({ id: 'w', load: bar([25]), plates: [25], reps: 5, type: 'warmup', noTarget: true, own: { load: true, reps: true } }) }));
    expect(own[0]).toMatchObject({ load: bar([25]), reps: 5 });
  });
  it('an empty row that moves stays empty (never an empty bar)', () => {
    const d = rowDraft({ index: 1, load: null, plates: [], type: 'warmup', edited: true, reps: 6 }, 'n');
    expect(d).toMatchObject({ noTarget: true, own: { reps: true }, reps: 6 });
  });
});

describe('setNumbers (gate 3)', () => {
  it('warm ups read W; working sets are numbered 1 to n in order', () => {
    expect(setNumbers(['warmup', 'normal', 'drop', 'warmup', 'failure'])).toEqual(['W', '1', '2', 'W', '3']);
    expect(setNumbers([])).toEqual([]);
  });
});

describe('PLAN 3.5f round 3 (M11)', () => {
  it('a hold is never prefilled under the hold "Beat last time" names; a longer planned hold still wins', () => {
    const hold = progress({ exerciseId: 'p', loadKind: 'timed', unit: 'lb', gym: setup, repRange: null, history: [{ date: 1, gymId: 'g', unit: 'lb', sets: [{ kind: 'work', seconds: 60, load: timedLoad('lb') }] }] });
    expect(hold?.next.seconds).toBe(60);
    const rows = pendingRows(input({ progression: hold, certain: timedLoad('lb'), planSeconds: 45, defaultReps: undefined, count: 2 }));
    expect(rows.map((r) => r.seconds)).toEqual([60, 60]);
    const longer = pendingRows(input({ progression: hold, certain: timedLoad('lb'), planSeconds: 90, defaultReps: undefined, count: 1 }));
    expect(longer.map((r) => r.seconds)).toEqual([90]);
  });
});
