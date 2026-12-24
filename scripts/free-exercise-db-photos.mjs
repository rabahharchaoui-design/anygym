// PLAN D1: the record of which demo pictures in public/ex/ came from free-exercise-db. Lists the git
// blob id (first 12 hex characters) of every file the catalog build (PLAN 2.1, commit faade3c1)
// wrote there. A file whose bytes no longer match is a replacement and needs a credit in
// src/data/demoCredits.json (src/lib/__tests__/demoCredits-d1.test.ts checks it). Run once per
// catalog import: node scripts/free-exercise-db-photos.mjs   (--check: exit 1 when out of date)
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const root = new URL('../', import.meta.url).pathname;
const IMPORT = 'faade3c1';
const OUT = 'data/free-exercise-db-photos.json';
const source = JSON.parse(readFileSync(root + 'data/catalog-source.json', 'utf8'));
const tree = execFileSync('git', ['ls-tree', '-r', IMPORT, '--', 'public/ex/'], { cwd: root, encoding: 'utf8' });
const files = {};
for (const line of tree.trim().split('\n')) {
  const [meta, path] = line.split('\t');
  files[path.slice('public/ex/'.length)] = meta.split(' ')[2].slice(0, 12);
}
const text = `${JSON.stringify({ format: 'anygym-photo-source-v1', repo: source.repo, sha: source.sha, license: source.license, importCommit: IMPORT, files }, null, 1)}\n`;
if (process.argv.includes('--check')) {
  const same = readFileSync(root + OUT, 'utf8') === text;
  console.log(same ? 'free-exercise-db photos: up to date' : 'free-exercise-db photos: out of date');
  process.exit(same ? 0 : 1);
}
writeFileSync(root + OUT, text);
console.log(`free-exercise-db photos: ${OUT} written, ${Object.keys(files).length} files`);
