import fs from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// G, Nov 30: where test screenshots and videos go.
// An ordinary run (builds, fix rounds, the full suite) writes them to the ignored
// test-results/shots/<run>/, so the tracked reports/ folders stop growing with every run.
// Deliberate item evidence is taken with SHOTS_EVIDENCE=1 and still lands in reports/shots,
// reports/monolith and reports/videos exactly as the spec says. Only the newest 3 runs stay
// under test-results/shots. Specs keep writing the reports/ paths they always used; this file
// moves the writes in one place, so new specs are covered without changes.

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const ROOT = join(REPO, 'test-results', 'shots');
const KEEP = 3;
const EVIDENCE_DIRS = /^reports[\\/](shots|monolith|videos)(?=[\\/]|$)/;

export const isEvidenceRun = () => process.env.SHOTS_EVIDENCE === '1';

const stamp = () => {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}-${process.pid}`;
};

/**
 * Called from playwright.config.ts. The runner loads the config first and its workers inherit
 * the env, so every worker of one run shares one SHOTS_RUN folder. Later loads (the workers) do nothing.
 */
export function startShotsRun(): void {
  if (process.env.SHOTS_RUN) return;
  process.env.SHOTS_RUN = stamp();
  // Playwright cleaned all of test-results before each run; it now cleans only test-results/pw,
  // so the network guard log is reset here to stay one run long.
  fs.rmSync(join(REPO, 'test-results', 'network-guard.log'), { force: true });
  if (isEvidenceRun() || process.argv.includes('--list')) return;
  let runs: string[] = [];
  try {
    runs = fs.readdirSync(ROOT, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort();
  } catch {
    return; // no shots yet
  }
  // This run will be the newest, so keep the KEEP - 1 newest before it.
  for (const old of runs.slice(0, Math.max(0, runs.length - (KEEP - 1)))) fs.rmSync(join(ROOT, old), { recursive: true, force: true });
}

/** Where a write to reports/shots|monolith|videos really goes in this run. Other paths are unchanged. */
export function evidencePath<T>(p: T): T {
  if (typeof p !== 'string' || isEvidenceRun()) return p;
  const rel = relative(REPO, resolve(p));
  if (!EVIDENCE_DIRS.test(rel)) return p;
  return join(ROOT, process.env.SHOTS_RUN ?? stamp(), rel.slice('reports/'.length)) as T;
}

type Fn = (...args: unknown[]) => unknown;
const exists = fs.existsSync;
const mkdir = fs.mkdirSync;

// Swaps argument `at` for its evidencePath. A write first makes the folder (reports/ folders exist
// in git, their copies here may not). A read only moves when this run wrote the file, so a spec can
// read back its own shot and tracked files in reports/ stay readable. A delete always aims at the copy.
type Kind = 'write' | 'read' | 'remove';
function wrap(obj: Record<string, unknown>, name: string, at: number, kind: Kind = 'write') {
  const original = obj[name] as Fn | undefined;
  if (typeof original !== 'function') return;
  obj[name] = function (this: unknown, ...args: unknown[]) {
    const moved = evidencePath(args[at]);
    if (moved !== args[at]) {
      if (kind === 'write') mkdir(dirname(moved as string), { recursive: true });
      if (kind !== 'read' || exists(moved as string)) args[at] = moved;
    }
    return original.apply(this, args);
  };
}

let done = false;
/** Once per process. Page and locator screenshots write through fs.promises, so they move too. */
export function redirectEvidenceWrites(): void {
  if (done || isEvidenceRun()) return;
  done = true;
  const sync = fs as unknown as Record<string, unknown>;
  const promises = fs.promises as unknown as Record<string, unknown>;
  for (const n of ['writeFileSync', 'appendFileSync', 'mkdirSync', 'createWriteStream', 'writeFile', 'appendFile', 'mkdir']) wrap(sync, n, 0);
  for (const n of ['copyFileSync', 'cpSync', 'renameSync', 'copyFile', 'cp', 'rename']) wrap(sync, n, 1);
  for (const n of ['existsSync', 'readFileSync', 'statSync', 'readdirSync']) wrap(sync, n, 0, 'read');
  for (const n of ['writeFile', 'appendFile', 'mkdir']) wrap(promises, n, 0);
  for (const n of ['copyFile', 'cp', 'rename']) wrap(promises, n, 1);
  for (const n of ['readFile', 'stat', 'readdir']) wrap(promises, n, 0, 'read');
  // A spec that clears its shot folder clears this run's copy, never the tracked one.
  for (const n of ['rmSync', 'unlinkSync', 'rm', 'unlink']) wrap(sync, n, 0, 'remove');
  for (const n of ['rm', 'unlink']) wrap(promises, n, 0, 'remove');
  syncBuiltinESMExports(); // named imports (import { writeFileSync } from 'node:fs') see the wrapped versions
}

// Installs on import: tests/fixtures.ts (every spec) and playwright.config.ts both import this file.
redirectEvidenceWrites();
