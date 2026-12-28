import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import type { SetKind, WorkoutSet } from '../../db/types';
import { addExtraSet } from '../../lib/extraSets';
import { lastTimeCell, lastTimeNote, loggedLastTime, type PendingRow } from '../../lib/setTable';
import { logQueue } from '../../lib/logQueue';
import { warmAudio } from '../../lib/tone';
import { Button } from '../../ui/Button';
import { SetTable } from './SetTable';
import { SetTypeSheet } from './SetTypeSheet';
import { ExerciseHead } from './ExerciseHead';
import { WeightHero } from './WeightHero';
import { LogSetButton } from './LogSetButton';
import { UnsavedNotice } from './UnsavedNotice';
import { HowToSlot } from './HowToSlot';
import type { Rest } from '../../lib/rest';
import { WeightSheet, type WeightPick } from './WeightSheet';
import type { Workout } from './useWorkout';
import { useExerciseRows } from './useExerciseRows';
import { useExerciseText } from './useExerciseText';
import { useLogRow } from './useLogRow';
import { useRowEditors } from './useRowEditors';
import { useRowTypes } from './useRowTypes';
import styles from './ExerciseView.module.css';
import frame from './Workout.module.css';

type Props = {
  w: Workout;
  sessionId: string;
  exerciseId: string;
  /** After a set landed (with its stored kind and its ✓'s tap time): rest and what comes next (the screen decides). */
  onLogged: (exerciseId: string, kind: SetKind, tappedAt?: number) => void;
  onEditSet: (set: WorkoutSet) => void;
  onAskLoadType: () => void;
  onMenu: () => void;
  onSwipeNext: () => void;
  /** 3.5b round 4 (M7, M8): open another exercise (a Quick group's next member). */
  onOpen?: (exerciseId: string) => void;
  onNotice: (text: string, retry?: () => void) => void;
  /** PLAN 2.2d: a logged set removed from its row (swipe or Remove set): deleted with Undo, its row goes. */
  onRemoveSet: (set: WorkoutSet) => void;
  /** A short message with Undo (a row still to do was removed). */
  onUndoable: (text: string, undo: () => void) => void;
  /** "Exercise 1 of 6" (board 02), when the exercise is in the list. */
  position?: { n: number; of: number } | null;
  /** PLAN M19e: the last set of this exercise just landed (the ice underline sweeps across its name). */
  justDone?: boolean;
  /** The running rest, for the clock at the top right (board 02). */
  rest?: Rest | null;
  /** Only a picture of it under an edge swipe (WorkoutUnder): a hold that reaches its target logs nothing here. */
  still?: boolean;
};

/**
 * The exercise view (SPEC 20.2, 21.1; Monolith board 02, PLAN M17): "Exercise 1 of 6" and the rest
 * clock, the name large, the loaded bar and ONE giant weight, "Last time" in one small line, the sets
 * as short plain lines already filled with today's targets, and "Log set" over the ice blue line.
 * Logging a set is one tap (Log set, or a line's ✓). The demo is one tap away (the name).
 */
export function ExerciseView({ w, sessionId, exerciseId, onLogged, onEditSet, onAskLoadType, onMenu, onSwipeNext, onNotice, onRemoveSet, onUndoable, position = null, rest = null, justDone = false, still = false }: Props) {
  const rx = useExerciseRows(w, sessionId, exerciseId);
  const { gym, name, entry, swappedFor, groupNext, kind, bar, progression, logged, timed, slots, slotOf, rows, current, sending, fresh, running, liveSeconds, blockedOf, testSet, idOf } = rx;
  // The rest tone's audio context, made while idle so the first ✓ stays light (PLAN 2.2d).
  useEffect(() => (still ? undefined : warmAudio()), [still]);

  const { log, toggleWatch } = useLogRow({ rx, onLogged, onNotice, still });
  const ed = useRowEditors({ rx, onNotice });
  const { picking, setPicking, editing, setEditing, nudge, editRow, latest, toggleEditor, applyWeight, copyLast, onBlocked } = ed;
  const { typing, setTyping, pickType, claimRow, removeRow, latestRemove, removeLogged, removeFromSheet } = useRowTypes({ rx, ed, onNotice, onRemoveSet, onUndoable });
  const { lastTime, showGuide, beat, why, yourNumber, allDone, note, info, status, pickRow, rowName, targetText, statusText, statusShown } = useExerciseText(rx, picking);

  // Swipe left: straight to the next exercise (SPEC 20.2). Back from the left edge is the
  // interactive EdgeSwipe the workout screen puts over this view (SPEC 23.1).
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const onPointerDown = (e: ReactPointerEvent) => {
    swipe.current = { x: e.clientX, y: e.clientY };
  };
  const onPointerUp = (e: ReactPointerEvent) => {
    const s = swipe.current;
    swipe.current = null;
    if (!s || picking || editing) return;
    const dx = e.clientX - s.x;
    const dy = Math.abs(e.clientY - s.y);
    if (dy > 40) return;
    if (dx < -80) onSwipeNext();
  };

  const canLog = !!kind && !!progression && !!current && !groupNext;

  return (
    <main className={frame.exMain} data-testid={`exercise-${exerciseId}`} aria-label={name} onPointerDown={onPointerDown} onPointerUp={onPointerUp}>
      <ExerciseHead exerciseId={exerciseId} justDone={justDone ? `${sessionId}:${exerciseId}` : null} name={name} info={info} note={note} targetText={targetText} entry={entry} position={position} rest={rest} onMenu={onMenu} />
      {!canLog && <UnsavedNotice at="exercise" />}

      {kind && kind !== 'timed' && progression && current && (
        <WeightHero kind={kind} unit={gym.unit} row={current} label={rowName(current)} colorMode={gym.plateColors} onPick={(r) => setPicking({ id: idOf(r), row: r })} />
      )}

      {kind && progression && lastTime && (
        <div className={styles.guides}>
          {(beat || why) && (
          <p className={`${styles.guide} ${styles.guideNext} num`} data-testid="set-next">
            {beat}
            {beat && why ? <span className={styles.guideWhen}> · {why}</span> : why}
          </p>
          )}
          {/* Last time in one line, with its day (SPEC 6): every set, exact. A tap copies the same set
              last time into the next row (what the old LAST TIME column did, PLAN M17). */}
          {current?.lastTime ? (
            <button type="button" className={`${styles.guide} ${styles.guideButton} num pressable`} data-testid="set-last" onClick={() => copyLast(current)} aria-label={`Last time ${lastTimeCell(current.lastTime, gym.unit)}. Copy into set ${current.index + 1}`}>
              {lastTimeNote(lastTime.date, lastTime.sets, Date.now())}
            </button>
          ) : (
            <p className={`${styles.guide} num`} data-testid="set-last">
              {lastTimeNote(lastTime.date, lastTime.sets, Date.now())}
            </p>
          )}
        </div>
      )}

      {!kind ? (
        <div className={styles.askBox}>
          <p className={styles.hint}>Tell AnyGym how this one is loaded, once.</p>
          <Button variant="secondary" onClick={onAskLoadType}>
            How do you load this?
          </Button>
        </div>
      ) : !progression ? (
        <div className={styles.tableSkeleton} aria-hidden="true" />
      ) : (
        <div className={styles.tableArea} data-testid="table-area">
          <SetTable
            kind={kind}
            unit={gym.unit}
            logged={logged}
            lastTimeOf={(i) => loggedLastTime(w.lastSetsOf(exerciseId), logged.map((s) => s.kind), i)}
            rows={rows}
            blockedOf={blockedOf}
            liveSeconds={liveSeconds}
            fresh={fresh}
            sending={sending}
            editing={editRow?.index ?? null}
            editingKey={editing ?? undefined}
            onCheck={(r) => void log(r)}
            onWeight={(r) => setPicking({ id: idOf(r), row: r })}
            onAmount={toggleEditor}
            // Bound to the editor's draft id (PLAN 2.0e). A typed hold replaces the row's stopwatch
            // with a stopped one of that length (PLAN 1.7h).
            onAmountChange={((id) => (_r: PendingRow, v: number) => id && latest.current(id, v))(editing)}
            onAmountDone={() => setEditing(null)}
            onType={(r) => !logQueue.closed(sessionId) && setTyping({ rowId: idOf(r) })}
            onLoggedType={(s) => !logQueue.closed(sessionId) && setTyping({ setId: s.id })}
            onLastTime={copyLast}
            onEdit={onEditSet}
            hold={timed && current ? { running, onToggle: toggleWatch } : undefined}
            checkHint={!timed && !!current && !status && logged.length === 0}
            repsCue={!!current && !slots[slotOf(current)]?.repsEdited}
            onBlocked={onBlocked}
            nudge={nudge}
            hideSwipeHint={allDone}
            tipInDock
            onRemove={removeRow}
            onClaim={claimRow}
            onRemoveId={(id) => latestRemove.current(id)}
            onRemoveLogged={removeLogged}
            removable={!logQueue.closed(sessionId)}
            keyOf={(r) => slots[slotOf(r)]?.id ?? `i${r.index}`}
            recordOf={w.recordOf}
            waiting={!!groupNext}
            underRows={
              <>

                {/* First time: one quiet line under the rows, never a guessed weight (SPEC 6 rule 5).
                    Under the rows, so it never moves a ✓ (PLAN 2.0e). */}
                {/* Hints never stack (gate P5): the amber reason under the table wins. */}
                {showGuide && !statusShown && progression && (
                  <p className={`${styles.firstTime} num`} data-testid="set-guide">
                    {progression.next.reason}
                  </p>
                )}
                {yourNumber && !statusShown && (
                  <p className={`${styles.firstTime} num`} data-testid="coach-number">
                    {yourNumber}
                  </p>
                )}
                {/* 3.5d (10): the next member's button is in the bottom action bar (WorkoutScreen), not down here. */}
                {/* PLAN 3.5g: the Easy / Good / Hard question is asked on the day list row only (SPEC 15:
                    one optional tap after the last set), never here where the automatic return yanks it away. */}
              </>
            }
            footer={
              swappedFor !== undefined ? (
                // Closed at what was logged: the slot's other sets, and any added one, are the new lift's.
                <p className={styles.hint} data-testid="swapped-for">
                  Swapped for {w.nameOf(swappedFor)}
                </p>
              ) : (
                <button
                  type="button"
                  className={`${styles.addSet} pressable`}
                  data-testid="add-set"
                  onClick={() => {
                    addExtraSet(sessionId, exerciseId);
                    w.bump();
                  }}
                >
                  + Add set
                </button>
              )
            }
          />
          <p className={statusShown ? styles.status : frame.srOnly} data-testid="set-status" role="status">
            {statusText}
          </p>
        </div>
      )}

      {kind && kind !== 'timed' && (
        <WeightSheet
          open={picking !== null}
          onClose={() => setPicking(null)}
          title={pickRow ? rowName(pickRow) : ''}
          untilPicked={picking?.why && pickRow?.load === null ? picking.why : undefined}
          sub={!pickRow ? '' : pickRow.type === 'warmup' ? 'Just this warm up' : testSet(pickRow) ? 'Just this test set: pick something light' : rows.some((r) => r.index > pickRow.index && r.type !== 'warmup') ? 'This set and the ones below' : 'This set'}
          loadType={kind}
          gym={gym}
          exerciseId={exerciseId}
          exerciseName={name}
          bar={bar}
          start={picking ? startPick(picking.row, gym.unit) : { load: null, plates: [], unit: gym.unit }}
          onDone={(p) => picking && applyWeight(picking.id, p)}
          onNotice={onNotice}
        />
      )}

      <SetTypeSheet
        open={typing !== null}
        onClose={() => setTyping(null)}
        title={typing ? `Set ${typing.n}` : ''}
        value={typing?.type ?? 'normal'}
        onPick={pickType}
        onRemove={removeFromSheet}
      />

      {/* Board 02: "Log set" is the anchor of the screen, pinned at the bottom above the rest bar and
          the safe area; the set lines scroll under it. It logs the current line, as its square does. */}
      {canLog && <LogSetButton row={current} blocked={blockedOf(current) !== null} onLog={(r) => void log(r)} onBlocked={onBlocked} submitted={slots[slotOf(current)]?.submitted !== undefined} swipeTip={logged.length > 0 && !nudge && !allDone} />}

      {/* PLAN HT1: the How to section, after the whole logger (Log set included) and past the first
          screen: the logger is laid out exactly as without it. */}
      <HowToSlot name={name} info={info} exerciseId={exerciseId} />

    </main>
  );
}

/** What the picker starts from: the row's weight, or its plates while the base weight is unknown. */
function startPick(row: PendingRow, unit: WeightPick['unit']): WeightPick {
  // A kept pick (other unit, a plate turned off) is never handed to today's picker as if it were today's.
  if (row.kept) return { load: null, plates: [], unit };
  // A row's shown weight is rebuilt on today's gym, so it is in today's unit (PLAN 2.0c).
  return { load: row.load, plates: row.plates, unit: row.load?.unit ?? unit };
}
