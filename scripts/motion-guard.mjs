#!/usr/bin/env node
// PLAN M19e: one motion system. Every duration and curve lives in src/ui/motion.ts and its CSS mirror
// src/styles/tokens.css (pinned equal by src/ui/__tests__/motion-m19e.test.ts). Anywhere else a
// transition or animation names its time and curve through a token (var(--dur-*), var(--ease-*)) or a
// motion.ts value (DUR, EASE, EASE_CSS, PUSH, FADE...). `0ms` (instant) and `linear` (no curve) are fine.
// Run: node scripts/motion-guard.mjs   (exit 1 with one line per hard-coded value)
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/** The only homes of motion numbers. */
export const HOMES = ['src/ui/motion.ts', 'src/styles/tokens.css'];

/** Real exceptions, each with its reason. Keep this short. */
export const ALLOW = {
  'src/screens/run/Countdown.module.css': 'the run countdown is protected: its 1 s beat is the countdown clock itself (tests/verify-4.4a.spec.ts)',
  'src/components/exercise/FormDemo.module.css': 'the form demo frame loops follow the demo pictures (3, 4.5 and 6 s cycles), not UI motion',
  'src/ui/AppMarkLoader.module.css': 'the app mark draws on its own one-off timeline (waits 400 ms, then draws), not a transition',
  'src/ui/celebrate/fx/fx.module.css': 'a 26 s ambient drift behind a celebration, no UI motion',
  'src/components/LandscapeGuard.module.css': 'the turn-your-phone hint rocks twice over 1.6 s, a one-off illustration',
  'src/components/deck/swipeTuning.ts': 'drag release physics tuned to the finger (Quick deck, PLAN Q2), not a timed transition',
};

const isSource = (p) => /\.(css|ts|tsx)$/.test(p) && !/__tests__|\.test\.|\.d\.ts$/.test(p);

export function listFiles(root, dir = 'src') {
  const out = [];
  for (const e of readdirSync(join(root, dir), { withFileTypes: true })) {
    const p = `${dir}/${e.name}`;
    if (e.isDirectory()) out.push(...listFiles(root, p));
    else if (isSource(p)) out.push(p);
  }
  return out;
}

const stripComments = (src) => src.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' ')).replace(/(^|[^:'"`])\/\/.*$/gm, '$1');

const TIME = /(?<![\w.-])(\d*\.?\d+)(ms|s)\b/g;
const CSS_EASE_WORD = /(?<![\w-])(ease|ease-in|ease-out|ease-in-out)(?![\w-])/;

/** Hard-coded motion in one CSS file: [line, text] pairs. Checks transition*, animation* and custom properties. */
export function checkCss(src) {
  const hits = [];
  let prop = null;
  stripComments(src)
    .split('\n')
    .forEach((line, i) => {
      // A line may hold several declarations (`.a { animation: x 1s; }`): look at each piece.
      let hit = false;
      for (const piece of line.split(/(?<=[{;}])/)) {
        const decl = /^\s*(?:[^{]*\{\s*)?(--[\w-]+|[a-z-]+)\s*:(?!:)\s*(?![^;]*\{)/.exec(piece);
        if (decl) prop = decl[1];
        if (prop !== null && (/^(transition|animation)(-[a-z-]+)?$/.test(prop) || prop.startsWith('--'))) {
          const value = piece.replace(/var\(--[\w-]+\)/g, '').replace(/^[^:]*:/, decl ? '' : '$&');
          const times = [...value.matchAll(TIME)].filter((m) => Number(m[1]) !== 0);
          const word = !prop.startsWith('--') && CSS_EASE_WORD.test(value);
          if (times.length || /cubic-bezier\(|linear\(/.test(value) || word) hit = true;
        }
        if (/[;{}]/.test(piece)) prop = null;
      }
      if (hit) hits.push([i + 1, line.trim()]);
    });
  return hits;
}

const TS_RULES = [
  /['"`][^'"`\n]*?(?<![\w.-])(?!0ms)\d*\.?\d+ms\b/, // "160ms" in a string or template
  /cubic-bezier\(/,
  // a number literal duration or delay (seconds or ms), also behind a ternary; `/ 1000` converts a token
  (line) => /\b(duration|delay):[^,}]*?(?<![\w.$])(?!0(?![.\d]))\d+(\.\d+)?\b/.test(line.replace(/[*/]\s*1000\b/g, '')),
  /\bvisualDuration:|\bstiffness:|\bdamping:/,
  /['"](ease-in|ease-out|ease-in-out|easeOut|easeIn|easeInOut)['"]/,
  /\bease:\s*\[(?!\.\.\.EASE)/,
  /\buseReducedMotion\b(?!Live)/, // reduced motion is read live, through src/ui/useReducedMotionLive.ts only
];

/** Hard-coded motion in one TS or TSX file. */
export function checkTs(src) {
  const hits = [];
  stripComments(src)
    .split('\n')
    .forEach((line, i) => {
      if (TS_RULES.some((r) => (typeof r === 'function' ? r(line) : r.test(line)))) hits.push([i + 1, line.trim()]);
    });
  return hits;
}

export function scan(root) {
  const failures = [];
  for (const f of listFiles(root)) {
    if (HOMES.includes(f) || f in ALLOW) continue;
    const src = readFileSync(join(root, f), 'utf8');
    for (const [line, text] of f.endsWith('.css') ? checkCss(src) : checkTs(src)) failures.push(`${f}:${line}: ${text.slice(0, 140)}`);
  }
  return failures;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const root = process.cwd();
  const failures = scan(root);
  for (const f of failures) console.log(f);
  console.log(failures.length ? `motion guard: ${failures.length} hard-coded durations or curves (use src/ui/motion.ts or a token in tokens.css)` : 'motion guard: every duration and curve is a token');
  process.exit(failures.length ? 1 : 0);
}
