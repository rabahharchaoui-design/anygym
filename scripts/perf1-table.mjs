// PLAN PERF1: turns the walk's raw files (reports/perf1/raw/<label>-<engine>.json, written by
// tests/helpers/perf1Walk.ts) into a markdown table: per step, the first visit and the median of the
// later visits, iPhone 15 WebKit and Chromium at 4x CPU side by side.
// Usage: node scripts/perf1-table.mjs before            (one label)
//        node scripts/perf1-table.mjs before after      (before and after next to each other)
import { existsSync, readFileSync } from 'node:fs';

const labels = process.argv.slice(2);
if (!labels.length) throw new Error('usage: node scripts/perf1-table.mjs <label> [label]');
const ENGINES = ['webkit', 'chromium-4x'];
const read = (label, engine) => {
  const f = `reports/perf1/raw/${label}-${engine}.json`;
  return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : [];
};
const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
const ms = (n) => (n === undefined ? '' : n < 0 ? 'never' : String(Math.round(n)));

/** One cell: content ms / skeleton+blank ms / longest frame ms (/ transition ms when there was one). */
function cell(rows) {
  if (!rows.length) return '';
  const pick = (k) => median(rows.map((r) => r.r[k]));
  const hidden = median(rows.map((r) => r.r.skeletonMs + r.r.blankMs));
  const vt = pick('transitionMs');
  return `${ms(pick('contentMs'))} / ${ms(hidden)} / ${ms(pick('longestFrameMs'))}${vt ? ` / ${ms(vt)}` : ''}`;
}

const data = Object.fromEntries(labels.map((l) => [l, Object.fromEntries(ENGINES.map((e) => [e, read(l, e)]))]));
const steps = [...new Set(labels.flatMap((l) => ENGINES.flatMap((e) => data[l][e].map((r) => r.step))))];
const cols = labels.flatMap((l) => ENGINES.map((e) => [l, e]));
const lines = [
  `| Step | Visit | ${cols.map(([l, e]) => `${l}, ${e === 'webkit' ? 'iPhone 15 WebKit' : 'Chromium 4x CPU'}`).join(' | ')} |`,
  `|---|---|${cols.map(() => '---').join('|')}|`,
];
for (const step of steps) {
  for (const visit of ['first', 'later']) {
    const cells = cols.map(([l, e]) => cell(data[l][e].filter((r) => r.step === step && r.visit === visit)));
    if (cells.every((c) => !c)) continue;
    lines.push(`| ${step} | ${visit} | ${cells.join(' | ')} |`);
  }
}
const mounts = cols.map(([l, e]) => `${l} ${e}: ${data[l][e].reduce((s, r) => s + r.r.mounts, 0)} screen mounts in ${data[l][e].length} changes`);
console.log(`Each cell: tap to real content / skeleton or blank on screen / longest frame gap / view transition (ms; medians of the later visits).\n\n${lines.join('\n')}\n\n${mounts.join('; ')}.`);
