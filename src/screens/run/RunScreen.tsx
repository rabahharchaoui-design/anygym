import { useCallback, useEffect, useState } from 'react';
import { runEngine, useRunEngine } from '../../hooks/useRunEngine';
import { warmVoicePack } from '../../hooks/voiceWarm';
import { useLiveReading } from '../../hooks/useLiveReading';
import { distanceWithUnit, holdNote, liveNote, type LiveRun as LiveRunState } from '../../lib/run';
import { formatElapsed } from '../../lib/timer';
import { useReducedMotionLive } from '../../ui/useReducedMotionLive';
import { LiveRun } from './LiveRun';
import { RunStart } from './RunStart';
import { RunSummary } from './RunSummary';

/**
 * The Run tab (SPEC 12). One of three things shows: the start screen, the live run over
 * everything, or the summary of the run that just ended. The run itself lives in the engine
 * (hooks/runEngine), so it goes on when this screen is hidden or another tab shows; a run that was
 * going when the app closed comes straight back here, paused.
 */
export function RunScreen() {
  const engine = useRunEngine();
  const reduceMotion = useReducedMotionLive();
  // The live run fills the screen unless it was hidden with the arrow at its top.
  const [shown, setShown] = useState(true);
  const open = useCallback(() => setShown(true), []);
  const { live, finished } = engine;
  // The voice coach's clips are saved for offline in the background, the first time this tab opens.
  useEffect(() => warmVoicePack(), []);

  if (finished) return <RunSummary finished={finished} reduceMotion={reduceMotion} onDone={runEngine.closeFinished} onDiscard={() => void runEngine.discardFinished()} discardFailed={engine.discardFailed} />;
  if (live && shown) return <LiveRun live={live} wake={engine.wake} saveFailed={engine.saveFailed} ending={engine.ending} autosaveFailed={engine.autosaveFailed} reduceMotion={reduceMotion} onHide={() => setShown(false)} />;
  if (live) return <HiddenRun live={live} onOpen={open} reduceMotion={reduceMotion} />;
  return <RunStart going={null} onOpen={open} reduceMotion={reduceMotion} readFailed={engine.readFailed} checking={!engine.ready} />;
}

/**
 * The start screen over a run left going behind it. PLAN R6 (8): its card reads the run with the live
 * screen's own face tick (useLiveReading), so through a GPS outage it counts and holds exactly as the
 * live screen does, and "Back to the run" never jumps; when it holds, the card says so. The tick stops when the card goes.
 */
function HiddenRun({ live, onOpen, reduceMotion }: { live: LiveRunState; onOpen: () => void; reduceMotion: boolean }) {
  const reading = useLiveReading(live);
  const going = { readout: `${reading.timeOnly ? '' : `${distanceWithUnit(reading.distanceM, live.unit)} · `}${formatElapsed(reading.movingSec)}`, paused: reading.status === 'paused', note: holdNote(liveNote(live, reading.status, Date.now())) };
  return <RunStart going={going} onOpen={onOpen} reduceMotion={reduceMotion} />;
}
