// PLAN 7.5: what the monkey (tests/helpers/monkey.ts) needs on the Run tab. Random taps alone rarely start
// a run and never hold End for a second, so now and then it makes one deliberate move: Start, Pause,
// Resume, hold to end, Discard. The phone's position goes north at 3 m/s all the while. The 3, 2, 1 before
// a run is waited out here, so the walker is never caught in it.
import { expect, type Page } from '../fixtures';
import { M_PER_DEG, PARK, SPEED } from './run';
import { watchTouches } from './touch';
import { touchSwipe } from './touchSwipe';
import { tapTakes } from '../workout-helpers';

/** The run's own full screens: dialogs to a screen reader, but not sheets (Escape and back do not close them). */
export const RUN_LAYERS = ['live-run', 'run-summary', 'run-countdown'] as const;

const at = (page: Page, id: string) => page.getByTestId(id);
const up = (page: Page, id: string) => at(page, id).isVisible();

/** The finger down on a hold button for longer than its one second. */
async function hold(page: Page, id: string) {
  const b = await at(page, id).boundingBox();
  if (b) await touchSwipe(page, { x: b.x + b.width / 2, y: b.y + b.height / 2, dx: 0, dy: 0, steps: 0, holdMs: 1250 });
}
/** Pocket mode went dark: the first tap only wakes the screen. */
async function wake(page: Page) {
  if (!(await up(page, 'live-run')) || (await at(page, 'live-run').getAttribute('data-dim')) === 'lit') return;
  await at(page, 'live-dim').tap({ force: true });
  await expect(at(page, 'live-run')).toHaveAttribute('data-dim', 'lit');
}
const countedDown = (page: Page) => expect(at(page, 'run-countdown'), 'the 3, 2, 1 ended on its own').toHaveCount(0, { timeout: 15_000 });

export type RunMoves = { starts: number; pauses: number; resumes: number; ends: number; discards: number };

export function runWalker(page: Page) {
  const t0 = Date.now();
  const moves: RunMoves = { starts: 0, pauses: 0, resumes: 0, ends: 0, discards: 0 };
  /**
   * Notes every finger down of the walk; asked once, before it begins. The walker's last random tap may
   * land on the button of the next move: the app then takes the move's tap for the second half of a
   * double tap, and tapTakes (which reads these times) taps again, once.
   */
  const noteTouches = () => watchTouches(page);
  const step = () => page.context().setGeolocation({ latitude: PARK.latitude + (SPEED * (Date.now() - t0)) / 1000 / M_PER_DEG, longitude: PARK.longitude, accuracy: 5 });

  /** Ends whatever run is up: out of the count, unlocked, held to its end, then thrown away or left. */
  async function leave() {
    await countedDown(page);
    if (await up(page, 'live-run')) {
      await wake(page);
      if (await up(page, 'live-unlock')) {
        await hold(page, 'live-unlock');
        await expect(at(page, 'live-end'), 'hold to unlock unlocked the run').toBeVisible();
      }
      await wake(page);
      await hold(page, 'live-end');
      await expect(at(page, 'live-run'), 'hold to end ended the run').toHaveCount(0);
      moves.ends++;
      // On Chromium the lift can press the summary's own button and close it at once: an open finding,
      // pinned in tests/run-end-hold-75.spec.ts. That click has landed before the walk goes on.
      const chromium = page.context().browser()?.browserType().name() === 'chromium';
      if (chromium && (await at(page, 'run-start').waitFor({ timeout: 1500 }).then(() => true, () => false))) return;
      await expect(at(page, 'run-summary'), 'the summary of the ended run').toBeVisible();
    }
    if (await up(page, 'run-summary')) {
      if (await up(page, 'summary-discard')) {
        await at(page, 'summary-discard').tap();
        moves.discards++;
      } else await at(page, 'summary-done').tap();
      await expect(at(page, 'run-summary'), 'the summary closed').toHaveCount(0);
    }
  }

  /** One deliberate move, picked by `roll` (0 to 1) from what the screen offers. */
  async function move(roll: number) {
    await step();
    await countedDown(page);
    if (await up(page, 'run-summary')) return leave();
    if (await up(page, 'live-run')) {
      if (roll > 0.8 || (await up(page, 'live-unlock'))) return leave();
      await wake(page);
      const paused = await up(page, 'live-resume');
      await tapTakes(page, at(page, paused ? 'live-resume' : 'live-pause'), () => at(page, paused ? 'live-pause' : 'live-resume').waitFor({ timeout: 3000 }));
      moves[paused ? 'resumes' : 'pauses']++;
      return;
    }
    // Hidden and still going: back to it, for the next move.
    if (await up(page, 'run-going-open')) return at(page, 'run-going-open').tap();
    const start = at(page, 'run-start');
    if (!(await start.isVisible()) || !(await start.isEnabled())) return;
    await tapTakes(page, start, () => at(page, 'run-countdown').or(at(page, 'live-run')).first().waitFor({ timeout: 3000 }));
    await countedDown(page);
    await expect(at(page, 'live-run'), 'the run began').toBeVisible();
    moves.starts++;
  }
  return { move, leave, step, moves, noteTouches };
}
