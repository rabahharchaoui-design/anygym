// PLAN TF1 (update takeover): two versions of the app on one origin, as on GitHub Pages after a
// deploy. Version A is the Playwright build as it is; version B is the same build with every hashed
// file under assets/ given a new name (what a real new build does to the chunks a change touches),
// so the old page's chunk names no longer exist once B is served. A tiny static server on its own
// port serves /anygym/ from A or B and can switch between them mid test.

import { cpSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { extname, join, resolve } from 'node:path';

const TEXT = new Set(['.js', '.css', '.html', '.webmanifest', '.json']);
const TYPES: Record<string, string> = {
  '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json',
  '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml',
  '.webp': 'image/webp', '.avif': 'image/avif', '.woff2': 'font/woff2', '.m4a': 'audio/mp4', '.jpg': 'image/jpeg',
};

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

export type Versions = { root: string; a: string; b: string; renamed: Map<string, string> };

/** Copies the build to A and B; in B every hashed asset gets a new name and every reference follows. */
export function makeVersions(dist = resolve(process.env.PW_DIST ?? 'dist')): Versions {
  const root = mkdtempSync(join(tmpdir(), 'anygym-two-versions-'));
  const a = join(root, 'a');
  const b = join(root, 'b');
  cpSync(dist, a, { recursive: true });
  cpSync(dist, b, { recursive: true });
  const renamed = new Map<string, string>();
  for (const f of readdirSync(join(b, 'assets'))) {
    const m = /^(.+-[\w-]{8})\.(js|css)$/.exec(f);
    if (!m) continue;
    const next = `${m[1]}v2.${m[2]}`;
    renamed.set(f, next);
    renameSync(join(b, 'assets', f), join(b, 'assets', next));
  }
  for (const file of walk(b)) {
    if (!TEXT.has(extname(file))) continue;
    let text = readFileSync(file, 'utf8');
    let changed = false;
    for (const [from, to] of renamed) {
      if (!text.includes(from)) continue;
      text = text.split(from).join(to);
      changed = true;
    }
    // sw.js: index.html changed (its script names), so its precache revision changes too.
    if (file.endsWith('sw.js')) {
      text = text.replace(/(url:"index\.html",revision:")[^"]+"/, '$1v2-tf1"');
      changed = true;
    }
    if (changed) writeFileSync(file, text);
  }
  return { root, a, b, renamed };
}

export type Switchable = { url: string; use: (dir: string) => void; close: () => Promise<void> };

/** Serves /anygym/ from `dir` on a free port; `use` switches the folder for every later request. */
export async function serveSwitchable(dir: string): Promise<Switchable> {
  let current = dir;
  const server: Server = createServer((req, res) => {
    const path = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname);
    if (!path.startsWith('/anygym/')) {
      res.writeHead(404).end();
      return;
    }
    let file = join(current, path.slice('/anygym/'.length));
    try {
      if (statSync(file).isDirectory()) file = join(file, 'index.html');
      const body = readFileSync(file);
      res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-cache' });
      res.end(body);
    } catch {
      res.writeHead(404, { 'content-type': 'text/plain' }).end('not found');
    }
  });
  await new Promise<void>((ok, fail) => server.once('error', fail).listen(0, 'localhost', () => ok()));
  const { port } = server.address() as AddressInfo;
  return {
    url: `http://localhost:${port}/anygym/`,
    use: (next) => void (current = next),
    close: () => new Promise<void>((ok) => {
      server.close(() => ok());
      server.closeAllConnections();
    }),
  };
}

export function removeVersions(v: Versions): void {
  rmSync(v.root, { recursive: true, force: true });
}
