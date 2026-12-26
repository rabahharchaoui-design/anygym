// The screens that show a stored dumbbell or held weight themselves (coach rows, the Auto level up
// example, the import set sheet, the typed weight) show a legacy 3.125 lb one exactly.
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { ExactWeightInput } from '../../../components/load/ExactWeightInput';
import { makeGym } from '../../../db/gyms';
import type { ChangeRecord } from '../../../lib/coach';
import type { PlannedSet } from '../../../lib/import/importPlan';
import { LB, NOW, lift, nov, sess } from '../../../lib/__tests__/coach/fixtures';
import { barbellLoad, dumbbellLoad, singleLoad } from '../../../lib/load';
import { ChangeRow } from '../../today/CoachList';
import { LeveledUpSheet } from '../../today/LeveledUpSheet';
import { CoachSettings } from '../CoachSettings';
import { ImportSetSheet, restoreWords } from '../ImportSetSheet';

const example = lift({ setup: { ...LB, dumbbellRange: { min: 3.125, max: 50, step: 3.125 } }, sessions: [sess(nov(5), [12, 12, 12], dumbbellLoad(3.125, 'lb'))] });

vi.mock('../../../ui/Sheet', () => ({
  Sheet: ({ children }: { children: ReactNode }) => children,
  SheetFooter: ({ children }: { children: ReactNode }) => children,
}));
vi.mock('../../../hooks/useProfile', () => ({ useProfile: () => ({ ready: true, data: undefined }) }));
vi.mock('../../../hooks/useLive', () => ({ useLive: () => ({ ready: true, data: { lifts: [example], changes: [], now: NOW } }) }));

const text = (node: ReactNode) => renderToStaticMarkup(node).replace(/<[^>]*>/g, '');
const change: ChangeRecord = {
  id: 'c1', key: 'curl', cardId: 'x', weekKey: 'x', appliedAt: 1, exerciseId: 'curl', name: 'Curl',
  loadKind: 'dumbbell_each', unit: 'lb', from: 3.125, to: 9.375, reason: '', source: 'level_up',
};

describe('coach rows', () => {
  it('old and new weight', () => {
    expect(text(<ChangeRow c={change} />)).toContain('3.125 → 9.375 lb each');
    expect(text(<ChangeRow c={{ ...change, loadKind: 'barbell' }} />)).toContain('3.1 → 9.4 lb');
  });

  it('the weight an undone raise goes back to', () => {
    expect(text(<LeveledUpSheet open onClose={() => {}} changes={[{ ...change, undoneAt: 2 }]} />)).toContain('Back to 3.125 lb');
  });

  it('the Auto level up example', () => {
    expect(text(<CoachSettings />)).toContain('3.125 → 12.5 lb each');
  });
});

describe('import set sheet', () => {
  it("the file's weight kept in the other unit", () => {
    const load = dumbbellLoad(3.125, 'lb');
    const set: PlannedSet = {
      key: '1.0', source: { kind: 'work', reps: 10, unit: 'lb', loadType: 'dumbbell_each', weight: 3.125, uncertain: false },
      kind: 'work', reps: 10, load, uncertain: false, skipped: false, edited: false,
    };
    const gym = makeGym({ name: 'Test gym', type: 'full', unit: 'kg' }, 1);
    const html = renderToStaticMarkup(
      <ImportSetSheet set={set} index={0} exerciseId="curl" exerciseName="Curl" kind="dumbbell_each" gym={gym} onClose={() => {}} onSave={() => {}} onSkip={() => {}} />,
    );
    expect(html).toMatch(/data-testid="import-file-total">3\.125</);
  });

  it('the Restore button', () => {
    expect(restoreWords(dumbbellLoad(3.125, 'lb'))).toBe('Restore 3.125 lb');
    expect(restoreWords(singleLoad(3.125, 'lb'))).toBe('Restore 3.125 lb');
    expect(restoreWords(barbellLoad(45, [45], 'none', 'lb')!)).toBe('Restore 135 lb');
    expect(restoreWords(undefined)).toBe("Use the file's weight");
  });
});

describe('the typed weight', () => {
  it('opens on the stored held weight', () => {
    const html = renderToStaticMarkup(<ExactWeightInput unit="lb" exerciseName="Kettlebell Swing" value={singleLoad(3.125, 'lb')} onChange={() => {}} />);
    expect(html).toMatch(/data-testid="wheel-total">3\.125</);
  });
});
