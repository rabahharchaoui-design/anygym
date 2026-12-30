import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { rememberTold, wasTold } from '../../hooks/runFlags';
import { runEngine } from '../../hooks/useRunEngine';
import { unlockVoice } from '../../hooks/voicePlayer';
import { LoadError } from '../../components/LoadError';
import { observeSizeNextFrame } from '../../ui/observeSize';
import { coverInset, sameInset, type MapInset } from '../../lib/mapInset';
import { MusicLinks } from '../../components/MusicLinks';
import { LiveNote } from './LiveNote';
import { LocationCard } from './LocationCard';
import { useGeo } from '../../hooks/useGeo';
import { useNow } from '../../hooks/useNow';
import { useRunSetup } from '../../hooks/useRunSetup';
import { useTapGuard } from '../../hooks/useTapGuard';
import { DEFAULT_RUN_SETUP, RUN_TYPES, goalLine, gpsStatus, gpsWords, hereDot, platformOf, type LiveNoteWords, type RunType } from '../../lib/run';
import { tick } from '../../ui/haptics';
import { IconButton } from '../../ui/IconButton';
import { Button } from '../../ui/Button';
import { ChevronDown, RecentreIcon, TuneIcon } from '../../ui/icons';
import { Divider } from '../../ui/Divider';
import { WordToggle } from '../../ui/WordToggle';
import { Countdown } from './Countdown';
import { GoalSheet, type GoalKind } from './GoalSheet';
import { GpsChip, GpsSheet } from './GpsChip';
import { MapCredit, MapOfflineChip, RunMap } from './RunMap';
import { PocketSheet, RunSettingsSheet } from './RunSheets';
import styles from './Run.module.css';

type Phase = 'setup' | 'countdown';

type Props = {
  /** A run is going on behind this screen (hidden, not ended): its numbers in one line and why its clock holds, or null. */
  going: { readout: string; paused: boolean; note: LiveNoteWords } | null;
  /** Back to the live run. */
  onOpen: () => void;
  reduceMotion: boolean;
  /** RUNread: the phone could not say whether a run was left going; Try again before Start. */
  readFailed?: boolean;
  /** TF1-run review: still asking whether a run was left unfinished: Start waits (never a countdown that starts nothing). */
  checking?: boolean;
};

/**
 * Run With Me, the start screen (SPEC 12.1, PLAN 4.2). The map is the hero: full bleed from under
 * the status bar down to the run types, with the title and the status chips floating on it. The
 * controls sit under it on the app background. One primary action: Start. It works with no setup
 * (a free run) and whatever the GPS says. After the countdown the run starts (hooks/runEngine) and
 * the live run screen takes over. While a run goes on hidden, the controls give way to one card:
 * "Run in progress" and the way back.
 */
export function RunStart({ going, onOpen, reduceMotion, readFailed = false, checking = false }: Props) {
  const { state, change, failed: setupFailed, retry: retrySetup } = useRunSetup();
  const setup = state?.setup ?? DEFAULT_RUN_SETUP;
  const unit = state?.unit ?? 'km';
  // While a run goes on the engine listens to the phone; this screen does not start a second watch.
  const geo = useGeo(!going);
  const now = useNow(5000);

  const status = gpsStatus(geo, now);
  const words = gpsWords(status, geo.fix, unit, platformOf(navigator.userAgent));
  const [gpsOpen, setGpsOpen] = useState(false);
  const [goalKind, setGoalKind] = useState<GoalKind | null>(null);
  const [offline, setOffline] = useState(false);
  const [moved, setMoved] = useState(false);
  const [recentre, setRecentre] = useState(0);
  const [phase, setPhase] = useState<Phase>('setup');
  const [pocket, setPocket] = useState(false);
  const [settings, setSettings] = useState(false);

  // The room the title and the controls take, so the map centres the dot in what is left.
  const topRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  // The map's open room between them: when it grows or shrinks (the location card goes once GPS is on,
  // PLAN M19d) the controls move without changing size, so the room itself is watched too.
  const stageRef = useRef<HTMLDivElement>(null);
  const [inset, setInset] = useState<MapInset>({ top: 0, bottom: 0 });
  useLayoutEffect(() => {
    const measure = () => {
      // lib/mapInset: never below 0 (the title scrolled above the screen with very large text covers nothing).
      const next = coverInset(topRef.current?.lastElementChild?.getBoundingClientRect().bottom, panelRef.current?.getBoundingClientRect().top, window.innerHeight);
      setInset((i) => (sameInset(i, next) ? i : next));
    };
    measure();
    // Measured on the next frame, never inside the observer's callback (ui/observeSize: no loop warning).
    const stops = [topRef.current, stageRef.current, panelRef.current].filter((el): el is HTMLDivElement => !!el).map((el) => observeSizeNextFrame(el, measure));
    return () => stops.forEach((stop) => stop());
  }, []);

  const pickType = (type: RunType) => {
    change({ type });
    if (type !== 'free') setGoalKind(type);
  };
  // The countdown is up: GPS starts now, so the first position is there at GO (PLAN 4.4a).
  const toCountdown = () => {
    runEngine.warmGps();
    setPhase('countdown');
  };
  const start = useTapGuard(() => {
    if (phase !== 'setup') return;
    // The tap's tick, and the countdown's first one when it opens straight away (PLAN 4.4c).
    tick();
    // A phone lets sound start only from a tap: this is the tap the voice coach's first words hang on.
    unlockVoice();
    setGoalKind(null);
    setGpsOpen(false);
    // SPEC 12.2: said once, before the first run. "Got it" goes on to the countdown.
    if (!wasTold('pocket')) setPocket(true);
    else toCountdown();
  });
  const afterPocket = () => {
    // The countdown's first tick: inside this tap, the only place iPhone plays it (PLAN 4.4c).
    tick();
    rememberTold('pocket');
    setPocket(false);
    toCountdown();
  };
  // Leaving the tab mid countdown: the early GPS stops too (after GO the run owns it).
  useEffect(() => () => runEngine.coolGps(), []);
  const toSetup = useCallback(() => {
    runEngine.coolGps();
    setPhase('setup');
  }, []);
  // The countdown is over: the run exists from this moment (hooks/runEngine), and the live screen opens.
  const toStarted = useCallback(() => {
    runEngine.start(setup, unit);
    onOpen();
  }, [setup, unit, onOpen]);

  const goal = goalLine(setup);
  const typeLabel = RUN_TYPES.find((t) => t.value === setup.type)!.label;
  const here = hereDot(geo.fix, status);
  // While the countdown covers it the map sleeps: hidden, and the dot does not move (no WebGL drawing under the count).
  const mapHere = useRef(here);
  if (phase === 'setup') mapHere.current = here;
  // PLAN M19d: location off: a small card says so, not a map of the whole world (it sleeps meanwhile).
  const locationOff = !going && words.tone === 'off';
  return (
    <section className={styles.screen} data-testid="run-screen" data-phase={phase} data-going={going ? true : undefined}>
      <RunMap asleep={phase === 'countdown' || locationOff} here={mapHere.current} recentre={recentre} reduceMotion={reduceMotion} inset={inset} onOffline={setOffline} onMoved={setMoved} />
      <div className={styles.float} data-testid="run-float">
      <div className={styles.top} ref={topRef}>
        <div className={styles.titleRow}>
          {/* PLAN M19d (docs/ux-polish-m19.md, over SPEC 19): no gym label on Run, a run has no gym. */}
          <h1 className={styles.title}>Run With Me</h1>
        </div>
        <div className={styles.chips}>
          {/* While a run goes on the engine has the GPS; this chip would only describe the idle start screen. */}
          {!going && <GpsChip status={status} words={words} onPress={() => setGpsOpen(true)} quiet={locationOff} />}
          {offline && <MapOfflineChip />}
          {!going && (
            <span className={styles.settingsSlot}>
              <IconButton plain label="Run settings" onPress={() => setSettings(true)} testId="run-settings">
                <TuneIcon aria-hidden="true" />
              </IconButton>
            </span>
          )}
        </div>
      </div>
      <div className={styles.stage} ref={stageRef} data-off={locationOff || undefined}>
        {/* Location off: no map is drawn, so the card stands where its credit was. */}
        {locationOff ? <LocationCard status={status} words={words} onTurnOn={() => setGpsOpen(true)} /> : <MapCredit />}
        {here && moved && (
          <IconButton plain label="Back to where I am" onPress={() => setRecentre((n) => n + 1)} testId="run-recentre">
            <RecentreIcon aria-hidden="true" />
          </IconButton>
        )}
      </div>
      <div className={styles.panel} ref={panelRef}>
        {going ? (
          <div className={styles.going} data-testid="run-going">
            <p className={styles.goingTitle}>{going.paused ? 'Run paused' : 'Run in progress'}</p>
            <div className={styles.goingNumbers}>
              <LiveNote note={going.note} testId="run-going-note" fold />
              <p className={`${styles.goingLine} num`} data-testid="run-going-readout">
                {going.readout}
              </p>
            </div>
            <Button size="lg" onClick={onOpen} data-testid="run-going-open">
              Back to the run
            </Button>
          </div>
        ) : (
          <>
            {/* PLAN M12: the four modes as words, the chosen one underlined in ice. */}
            <div className={styles.types} role="group" aria-label="Run type" data-testid="run-types">
              {RUN_TYPES.map((t) => (
                <WordToggle key={t.value} picked={setup.type === t.value} onPress={() => pickType(t.value)} testId={`run-type-${t.value}`}>
                  {t.label}
                </WordToggle>
              ))}
            </div>
            <Divider />
            <div className={styles.row}>
              {setup.type === 'free' ? (
                <p className={styles.goal} data-testid="run-goal">
                  <span className={styles.goalKicker}>{typeLabel}</span>
                  <span className={styles.goalLabel}>{goal.label}</span>
                  <span className={styles.goalDetail}>{goal.detail}</span>
                </p>
              ) : (
                <button type="button" className={`${styles.goal} pressable`} data-testid="run-goal" aria-label={`${typeLabel}: ${goal.label}. Change`} onClick={() => setGoalKind(setup.type as GoalKind)}>
                  <span className={styles.goalKicker}>{typeLabel}</span>
                  <span className={`${styles.goalLabel} num`}>
                    {goal.label}
                    <ChevronDown width={22} height={22} strokeWidth={2.6} aria-hidden="true" />
                  </span>
                  {goal.detail && <span className={styles.goalDetail}>{goal.detail}</span>}
                </button>
              )}
              <span className={styles.music}>
                <MusicLinks />
              </span>
            </div>
            {/* One error at a time, the unfinished run's first; Start waits for both reads (TF1). */}
            {readFailed ? (
              <LoadError text="Could not check for a run you did not finish. Try again before you start a new one." onRetry={() => void runEngine.restore()} />
            ) : setupFailed ? (
              <LoadError text="Could not load your run settings. Try again before you start." onRetry={retrySetup} />
            ) : (
              <Button size="lg" className={styles.start} data-testid="run-start" data-commit onClick={start} disabled={checking || !state} aria-busy={checking || !state}>
                Start
              </Button>
            )}
          </>
        )}
      </div>
      </div>
      <GoalSheet kind={goalKind} setup={setup} unit={unit} onChange={change} onClose={() => setGoalKind(null)} />
      <GpsSheet open={gpsOpen} status={status} words={words} onClose={() => setGpsOpen(false)} onAsk={geo.ask} />
      {phase === 'countdown' && <Countdown reduceMotion={reduceMotion} onDone={toStarted} onCancel={toSetup} />}
      <PocketSheet open={pocket} onGo={afterPocket} onClose={() => setPocket(false)} />
      <RunSettingsSheet open={settings} autoPause={setup.autoPause} onAutoPause={(on) => change({ autoPause: on })} voice={setup.voice} onVoice={(voice) => change({ voice })} unit={unit} onClose={() => setSettings(false)} />
    </section>
  );
}
