import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { useUpNext, type UpNextIdea } from '../UpNext';
import type { Workout } from '../useWorkout';

const reads = vi.hoisted(() => ({ profile: {} as unknown, training: {} as unknown }));
vi.mock('../../../hooks/useLive', () => ({ useLive: () => reads.profile }));
vi.mock('../../../hooks/useTraining', () => ({ useTraining: () => reads.training }));

const ok = (data: unknown) => ({ ready: true, data, error: null, retry: vi.fn() });
const failed = () => ({ ready: true, data: undefined, error: new Error('injected read failure'), retry: vi.fn() });
const workout = {
  ready: true, isQuick: true, nextId: null,
  gym: { equipment: ['flat_bench'], dumbbellRange: null },
  session: { exerciseIds: ['Pushups'] },
  sets: [{ exerciseId: 'Pushups' }],
  nameOf: (id: string) => id,
} as unknown as Workout;

function suggestions(): UpNextIdea[] | null {
  let result: UpNextIdea[] | null = null;
  function Probe() { result = useUpNext(workout, 'current'); return null; }
  renderToStaticMarkup(createElement(Probe));
  return result;
}

// SPEC 0.1, 20.3 and 22; audit-audit-theme-empty-and-error-states-20261201b.md finding 1.
// Fixed in fix-bugs-1211b (UpNext.tsx: a read with an error gives no ideas; DayList says so with Try again).
it('does not offer Up next ideas when the profile read failed', () => {
  reads.profile = ok({ intake: { easyOn: ['knees'] } });
  reads.training = ok([]);
  const recovered = suggestions()!;
  expect(recovered.length).toBeGreaterThan(0);
  expect(recovered.some((idea) => idea.profile.pattern === 'lunge')).toBe(false);
  reads.profile = failed();
  expect(suggestions(), 'failed profile is not an empty preference list').toBeNull();
});

// SPEC 0.1, 20.3 and 22; audit-audit-theme-empty-and-error-states-20261201b.md finding 1.
// Fixed in fix-bugs-1211b (as above).
it('does not offer Up next ideas when the training-history read failed', () => {
  reads.profile = ok({ intake: { easyOn: ['knees'] } });
  reads.training = ok(['back']);
  expect(suggestions()!.length).toBeGreaterThan(0);
  reads.training = failed();
  expect(suggestions(), 'failed training history is not an empty history').toBeNull();
});
