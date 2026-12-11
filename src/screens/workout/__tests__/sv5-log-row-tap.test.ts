// PLAN SV5 (B, review): the wiring the late-landing rule depends on. When a row's write lands,
// useLogRow hands onLogged the tap time its submitted draft holds (Draft.sent.at, sent.ts tapStamp),
// for a ✓ and for Try again (which keeps the original tap). React's effects and the write are stubbed.
import { beforeEach, expect, it, vi } from 'vitest';
import type { Draft } from '../../../lib/drafts';

const h = vi.hoisted(() => ({ submitted: [] as Draft[], rows: [] as Array<Draft | null>, fail: false }));

vi.mock('react', async (orig) => ({ ...(await orig<typeof import('react')>()), useEffect: () => undefined, useLayoutEffect: () => undefined }));
vi.mock('../../../hooks/useTapGuard', () => ({ useTapGuard: (fn: unknown) => fn }));
vi.mock('../../../ui/afterPaint', () => ({ idleAfterPaint: async () => undefined }));
vi.mock('../../../ui/haptics', () => ({ tick: () => undefined }));
vi.mock('../../../lib/tone', () => ({ unlockAudio: () => undefined }));
vi.mock('../../../lib/drafts', async (orig) => ({ ...(await orig<typeof import('../../../lib/drafts')>()), writeDrafts: () => true, saveDraft: () => true }));
vi.mock('../../../lib/logQueue', () => ({ logQueue: { release: () => undefined, stale: () => false, closed: () => false, claimed: () => false, claim: (_k: string, _id: string, run: () => Promise<boolean>) => run() } }));
vi.mock('../rowLog', () => ({
  rowsOf: () => h.rows,
  submitRow: async (_s: string, _e: string, draft: Draft, deps: { onLanded?: () => void }) => {
    h.submitted.push(draft);
    if (h.fail) return false;
    deps.onLanded?.();
    return true;
  },
}));

const { useLogRow } = await import('../useLogRow');
const load = { kind: 'single' as const, unit: 'lb' as const, total: 53 };

function setUp() {
  const onLogged = vi.fn();
  const notices: Array<() => void> = [];
  const row = { index: 0, load, plates: [], reps: 10, type: 'normal' as const };
  const rx = {
    w: { committed: new Map() }, sessionId: 's', exerciseId: 'squat', gym: { id: 'g' }, kind: 'single', timed: false, key: 's:squat',
    setFresh: () => undefined, draftAt: (i: number) => h.rows[i] ?? null, slotOf: (r: { index: number }) => r.index, rows: [row],
    current: row, watch: undefined, running: false, liveSeconds: 0, writeRow: () => undefined, refresh: () => undefined,
  };
  return { onLogged, row, notices, hook: useLogRow({ rx: rx as never, onLogged, onNotice: (_t: string, retry?: () => void) => void (retry && notices.push(retry)) }) };
}

beforeEach(() => {
  h.submitted = [];
  h.rows = [];
  h.fail = false;
});

it('a ✓ that lands calls onLogged with its tap time (sent.at)', async () => {
  const { onLogged, row, hook } = setUp();
  await hook.log(row as never);
  const at = h.submitted[0]!.sent!.at!;
  expect(typeof at).toBe('number');
  expect(onLogged).toHaveBeenCalledWith('squat', 'work', at);
});

it('Try again of a failed ✓ lands with the original tap time, not a new one', async () => {
  const { onLogged, row, notices, hook } = setUp();
  h.fail = true;
  await hook.log(row as never);
  const first = h.submitted[0]!;
  expect(onLogged).not.toHaveBeenCalled();
  h.fail = false;
  h.rows = [first]; // the row keeps its submitted mark (and its sent snapshot) after the failure
  notices[0]!();
  await vi.waitFor(() => expect(onLogged).toHaveBeenCalledWith('squat', 'work', first.sent!.at));
});
