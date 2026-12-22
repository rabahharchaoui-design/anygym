#!/usr/bin/env node
// PLAN FIT2: turns the fit audit's lines (reports/fit/audit-<label>.jsonl, written by
// tests/fit-audit-fit2.spec.ts) into the markdown tables of reports/fit-audit.md.
//   node scripts/fit-audit-table.mjs before          one table of the BEFORE numbers
//   node scripts/fit-audit-table.mjs before after    before and after side by side
import { existsSync, readFileSync } from 'node:fs';

const PHONES = ['iPhone SE', 'iPhone 15', 'iPhone 17 Pro Max'];
const [a = 'before', b] = process.argv.slice(2);

/** The last line of each screen and phone wins (a rerun replaces a run cut short). */
function load(label) {
  const file = `reports/fit/audit-${label}.jsonl`;
  if (!existsSync(file)) return new Map();
  const rows = new Map();
  for (const line of readFileSync(file, 'utf8').split('\n').filter(Boolean)) {
    const r = JSON.parse(line);
    // A fixed frame's backdrop past the edge is not scroll (the helper caps it since; older lines are capped here).
    for (const m of [r.read, r.largest]) if (m) m.content = Math.min(m.content, m.scrollHeight);
    rows.set(`${r.screen}|${r.phone}`, r);
  }
  return rows;
}

const fits = (r) => r.content <= r.clientHeight + 1 && (!r.primary || r.primary.shown) && r.under.length === 0;

/** One phone's cell: content / visible height, what scrolls, and the primary and bar flags. */
function cell(row) {
  if (!row) return 'not run';
  if (!row.read) return 'not measured';
  const r = row.read;
  const over = r.content - r.clientHeight;
  let s = `${r.content} / ${r.clientHeight}${over > 1 ? ` (+${over})` : ''}`;
  if (r.primary && !r.primary.shown) s += ' P';
  if (r.under.length) s += ' U';
  if (r.first?.some((f) => !f.shown)) s += ' F';
  if (row.largest && row.largest.under.length) s += ' L';
  return s;
}

const verdict = (rows) => {
  const read = rows.filter((r) => r?.read);
  if (!read.length) return 'not measured';
  return read.every((r) => fits(r.read)) ? 'fits' : 'no';
};

const A = load(a);
const B = b ? load(b) : null;
const screens = [];
// The newer reading's kind wins (a screen reclassified since, PLAN FIT2b).
for (const r of [...(B ? B.values() : []), ...A.values()]) if (!screens.some((s) => s.screen === r.screen)) screens.push({ screen: r.screen, kind: r.kind, why: r.why });

const out = [];
for (const kind of ['MUST FIT', 'MAY SCROLL']) {
  const list = screens.filter((s) => s.kind === kind);
  if (!list.length) continue;
  out.push(`#### ${kind} (${list.length})`, '');
  if (B) {
    out.push(`| Screen | ${PHONES.map((p) => `${p} ${a}`).join(' | ')} | ${PHONES.map((p) => `${p} ${b}`).join(' | ')} | ${a} | ${b} |`);
    out.push(`| --- |${' --- |'.repeat(PHONES.length * 2 + 2)}`);
  } else {
    out.push(`| Screen | Why | ${PHONES.join(' | ')} | Fits? |`);
    out.push(`| --- | --- |${' --- |'.repeat(PHONES.length + 1)}`);
  }
  for (const s of list) {
    const ra = PHONES.map((p) => A.get(`${s.screen}|${p}`));
    if (B) {
      const rb = PHONES.map((p) => B.get(`${s.screen}|${p}`));
      const v = (rows) => (kind === 'MUST FIT' ? verdict(rows) : '(may scroll)');
      out.push(`| ${s.screen} | ${ra.map(cell).join(' | ')} | ${rb.map(cell).join(' | ')} | ${v(ra)} | ${v(rb)} |`);
    } else out.push(`| ${s.screen} | ${s.why} | ${ra.map(cell).join(' | ')} | ${kind === 'MUST FIT' ? verdict(ra) : '(may scroll)'} |`);
  }
  out.push('');
}
// The details of every flag.
const notes = [];
for (const [label, rows] of B ? [[a, A], [b, B]] : [[a, A]]) {
  for (const r of rows.values()) {
    if (!r.read) {
      notes.push(`- ${label}, ${r.phone}, ${r.screen}: not measured (${r.note})`);
      continue;
    }
    for (const f of r.read.first ?? []) if (!f.shown) notes.push(`- ${label}, ${r.phone}, ${r.screen}: F, ${f.label} not on the first screen (ends ${f.bottom}, room to ${f.limit})`);
    if (r.kind !== 'MUST FIT') continue;
    const p = r.read.primary;
    if (p && !p.shown) notes.push(`- ${label}, ${r.phone}, ${r.screen}: P, the primary ${p.label} ${p.why}`);
    if (r.read.under.length) notes.push(`- ${label}, ${r.phone}, ${r.screen}: U, under a bar: ${r.read.under.join('; ')}`);
    if (r.largest?.under.length) notes.push(`- ${label}, ${r.phone}, ${r.screen}: L, at the largest text under a bar: ${r.largest.under.join('; ')}`);
  }
}
if (notes.length) out.push('Flags:', '', ...notes, '');
console.log(out.join('\n'));
