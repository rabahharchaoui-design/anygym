// A run not finished yet in a backup (owner decision Dec 20, TF1 decision 12). Pure: no database.
// The run's row (with its recorded points) has always been in the file's runs table; a restore used
// to drop it. Now it comes back as the run in progress, so Resume works as after an app restart.
// Its saved live state (lib/run/snapshot.ts, the kv row beside it) travels in `runLive`, an optional
// field an older app ignores; without it (an older file) Resume replays the stored track instead.
import type { Run } from '../db/types';

/** The run in progress's saved state, as JSON text, with the id of the run it belongs to. */
export type BackupRunLive = { runId: string; snapshot: string };

/** The run in progress among `runs`: the newest one with no end (the same rule as db/runs getActiveRun). */
export function openRunOf<T extends Pick<Run, 'startedAt' | 'endedAt'>>(runs: readonly T[]): T | undefined {
  return runs.filter((r) => r.endedAt === undefined).sort((a, b) => b.startedAt - a.startedAt)[0];
}

/**
 * The runs a restore writes: every finished one, and the run in progress (only the newest open one;
 * an older run left open could never be resumed or seen, so it stays out, as before). Never changed:
 * an unfinished run is never marked finished.
 */
export function restorableRuns<T extends Pick<Run, 'startedAt' | 'endedAt'>>(runs: readonly T[]): T[] {
  const open = openRunOf(runs);
  return runs.filter((r) => r.endedAt !== undefined || r === open);
}

/** How many of `runs` are finished, as the field a restore's result and preview carry: absent when none. */
export function finishedRuns(runs: readonly Pick<Run, 'endedAt'>[]): { runs?: number } {
  const n = runs.filter((r) => r.endedAt !== undefined).length;
  return n ? { runs: n } : {};
}

/** The saved state to put in a backup: only when it belongs to the run in progress in the same file. */
export function runLiveFor(runs: readonly Pick<Run, 'id' | 'startedAt' | 'endedAt'>[], snapshot: string | null | undefined): BackupRunLive | undefined {
  const open = openRunOf(runs);
  return open && snapshot ? { runId: open.id, snapshot } : undefined;
}

/** A file's `runLive`: absent, or text for the run in progress in the same file. */
export function runLiveOk(v: unknown, runs: readonly Record<string, unknown>[]): boolean {
  if (v === undefined) return true;
  if (!v || typeof v !== 'object' || Array.isArray(v)) return false;
  const r = v as Record<string, unknown>;
  if (typeof r.runId !== 'string' || typeof r.snapshot !== 'string' || Object.keys(r).length !== 2) return false;
  return openRunOf(runs as unknown as Pick<Run, 'id' | 'startedAt' | 'endedAt'>[])?.id === r.runId;
}
