import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { execSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { encodePhotoHashes, PHOTO_FRAMES, PHOTO_URL_PATTERN } from './src/lib/photoVersion';
import { KEEP_RIGHT_KIND } from './src/lib/rightKind';
import { encodeSequences, parseDemoSequences } from './src/lib/demoSequence';
// @ts-expect-error plain .mjs script, no types
import { photoHashes } from './scripts/photo-hashes.mjs';
import type { Plugin } from 'vite';
import { eagerCssPlugin, firstDownload } from './scripts/eagerCss';

const BASE = '/anygym/';

/** PLAN 4.6c (2): one short hash per exercise photo file, shipped as one string (lib/photoVersion.ts). */
function photoHashTable(): string {
  return encodePhotoHashes(photoHashes(fileURLToPath(new URL('./public/ex/', import.meta.url)), PHOTO_FRAMES));
}

/**
 * PLAN D1: the 3 or 4 frame demo sequences, checked here so the checks stay out of the app: a file
 * of another format fails the build; a refused sequence is shipped as 0 (no demo) and named here.
 */
function demoSequenceTable(): string {
  const read = (path: string) => JSON.parse(readFileSync(fileURLToPath(new URL(path, import.meta.url)), 'utf8'));
  const ids = new Set<string>((read('./data/catalog.json') as { exercises: { id: string }[] }).exercises.map((e) => e.id));
  const entries = parseDemoSequences(read('./data/demo-sequences.json'), ids);
  for (const e of entries.values()) if (!e.ok) console.warn(`Demo sequence refused (no demo shown): ${e.reason}`);
  return encodeSequences(entries);
}

/** The git short sha of this build (SPEC 24: reports name the exact build); 'dev' without git. */
function shortSha(): string {
  try {
    const sha = execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
    return /^[0-9a-f]{4,12}$/.test(sha) ? sha : 'dev';
  } catch {
    return 'dev';
  }
}


/** The one place the run map's tile host lives is src/lib/run/mapSource.ts; the CSP reads it from there. */
function tileOrigin(): string {
  const src = readFileSync(new URL('./src/lib/run/mapSource.ts', import.meta.url), 'utf8');
  const m = /TILE_ORIGIN\s*=\s*'(https:\/\/[^']+)'/.exec(src);
  if (!m) throw new Error('TILE_ORIGIN not found in src/lib/run/mapSource.ts');
  return new URL(m[1]!).origin;
}

/** The one place the Worker host lives is src/lib/reporting/config.ts; the CSP reads it from there. */
function workerOrigin(): string {
  const src = readFileSync(new URL('./src/lib/reporting/config.ts', import.meta.url), 'utf8');
  const m = /DEFAULT_API_BASE\s*=\s*'(https:\/\/[^']+)'/.exec(src);
  if (!m) throw new Error('DEFAULT_API_BASE not found in src/lib/reporting/config.ts');
  return new URL(m[1]!).origin;
}

/**
 * Content Security Policy (PLAN 2.2f), written into index.html at build time as a meta tag (GitHub
 * Pages cannot send headers). No inline script, no eval. The one inline <style> (black first paint)
 * is allowed by its sha256, computed here so it can never drift from the file; style attributes
 * (view transitions, motion) are allowed through style-src-attr only. A build can point at
 * another Worker with VITE_ANYGYM_API; that origin is added too.
 * frame-ancestors is not honoured in a meta tag (browsers ignore it and log an error), so it is not
 * listed; clickjacking protection would need a response header, which Pages does not offer.
 */
function cspPlugin(): Plugin {
  const tag = /<meta http-equiv="Content-Security-Policy" content="__CSP__"\s*\/?>/;
  return {
    name: 'anygym-csp',
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        // Dev server: Vite and React refresh inject inline scripts, so no policy there.
        if (!ctx.bundle) return html.replace(tag, '');
        const hashes = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => `'sha256-${createHash('sha256').update(m[1]!).digest('base64')}'`);
        const connect = new Set(["'self'", workerOrigin()]);
        const extra = process.env.VITE_ANYGYM_API;
        if (extra) connect.add(new URL(extra).origin);
        // PLAN 4.2, the Run map: MapLibre fetches the tile list, the vector tiles and the label glyphs
        // from one host, all through fetch, so that host is in connect-src and nowhere else (the map
        // style ships in the app and has no sprite, so img-src stays as it is). MapLibre's worker is a
        // file of our own origin (setWorkerUrl), so worker-src stays 'self': no blob: worker.
        connect.add(tileOrigin());
        const csp = [
          "default-src 'self'",
          "script-src 'self'",
          `style-src 'self' ${hashes.join(' ')}`.trim(),
          // Style attributes only (no <style> elements, no script): WebKit's view transition capture
          // (the shared element move into an exercise) writes inline styles that style-src alone refuses.
          "style-src-attr 'unsafe-inline'",
          "img-src 'self' data: blob:",
          "media-src 'self' blob:",
          `connect-src ${[...connect].join(' ')}`,
          "font-src 'self'",
          "worker-src 'self'",
          "manifest-src 'self'",
          "object-src 'none'",
          "base-uri 'self'",
          "form-action 'self'",
        ].join('; ');
        return html.replace(tag, `<meta http-equiv="Content-Security-Policy" content="${csp}" />`);
      },
    },
  };
}

/**
 * PLAN 3.5t: the one Inter file is asked for with the page (not after the CSS is read), so the
 * first screen is drawn in Inter. Same origin, so font-src 'self' covers it.
 */
function fontPreloadPlugin(): Plugin {
  return {
    name: 'anygym-font-preload',
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        const font = Object.keys(ctx.bundle ?? {}).find((name) => /inter-latin-wght-normal.*\.woff2$/.test(name));
        if (!font) return html;
        return html.replace('</head>', `  <link rel="preload" href="${BASE}${font}" as="font" type="font/woff2" crossorigin />\n  </head>`);
      },
    },
  };
}

export default defineConfig({
  base: BASE,
  // A source map would hand out the source: none ships (the secret scan fails the build on one).
  build: {
    sourcemap: false,
    // PLAN 7.3: every module the first screen needs goes in one file (scripts/eagerCss.ts firstDownload).
    // Left to itself the bundler cut the startup code into about 65 small shared files, and each
    // file is compressed on its own: one file is smaller to download (perf-budget.mjs measures it).
    rolldownOptions: { output: { codeSplitting: { groups: [{ name: firstDownload(fileURLToPath(new URL('./index.html', import.meta.url))) }] } } },
  },
  define: { __APP_SHA__: JSON.stringify(shortSha()), __PHOTO_HASHES__: JSON.stringify(photoHashTable()), __DEMO_SEQUENCES__: JSON.stringify(demoSequenceTable()) },
  plugins: [
    eagerCssPlugin(fileURLToPath(new URL('./src', import.meta.url))),
    react(),
    cspPlugin(),
    fontPreloadPlugin(),
    VitePWA({
      // 'prompt': a new version waits until no workout or run is active (src/pwa.ts).
      registerType: 'prompt',
      injectRegister: false, // registered in src/main.tsx via virtual:pwa-register
      includeAssets: ['icons/favicon-32.png', 'icons/favicon-48.png', 'icons/apple-touch-icon-180.png'],
      manifest: {
        name: 'AnyGym',
        short_name: 'AnyGym',
        description: 'Your training keeps working in any gym.',
        lang: 'en',
        display: 'standalone',
        orientation: 'portrait',
        // PLAN M8 (SPEC 1): the splash and the installed app's bar are pure black like the icon's ground.
        // The page's own background (--bg, and the theme-color meta in index.html) stays graphite.
        theme_color: '#000000',
        background_color: '#000000',
        start_url: BASE,
        scope: BASE,
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-512-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        sourcemap: false,
        // Precache the whole app shell so it works in a basement with no signal.
        // Exercise demos (PLAN 2.1, cloud run): the photos are NOT precached, so a first visit only
        // downloads the app shell and is offline ready in seconds. Each photo (WebP or its JPG twin)
        // is cached the first time it shows and then works offline.
        // PLAN 3.6i: the 20 small 3D icons on the intake and Quick workout are precached in both formats
        // (about 230 KB together; the phone asks for one of them), so they show in a gym with no signal.
        // Art that waits for its screen (icons3d/later/) is never precached.
        // PLAN 4.2: the MapLibre chunk and its worker are precached like the rest of the app (the Run
        // tab opens with no signal); map tiles are another host, match no rule here and are never cached.
        globPatterns: ['**/*.{js,css,html,woff2,png,svg,webmanifest}', 'icons3d/*.{avif,webp}'],
        // PLAN 3.5e: the candidate move list is only for the owner review and a phone with approvals:
        // never precached for everyone; kept once it loaded (below).
        // PLAN R4 (4): the badge (about 6 MB) and stamp pictures wait for their screens; M18c, M18d
        // and M19f cache their own art when those ship.
        // PLAN OG1: the link preview card is fetched by other people's phones and servers, never by
        // the app, so it stays out of the precache (it would add its size to every install).
        globIgnores: ['**/ex/**', '**/catalog-candidates-*.js', 'badges/**', 'stamps/**', 'og-card.png'],
        // PLAN 4.6c (6): the photo and voice caches may be emptied when the phone is out of room
        // (purgeOnQuotaError); they fill again as photos show and the Run tab saves the voice.
        // Every rule keeps and uses only files of the right kind (KEEP_RIGHT_KIND, src/lib/rightKind.ts): a
        // Wi-Fi sign-in page answers 200 too, and one kept as a clip or picture was never fetched again.
        runtimeCaching: [
          {
            // Badge pictures are kept when viewed, without increasing the first download. They
            // revalidate in the background: art replaced at the same path (M18d) reaches a phone that cached it.
            urlPattern: /\/badges\/badge-[^/]+\.png$/,
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'badge-art', expiration: { maxEntries: 40, purgeOnQuotaError: true }, plugins: [KEEP_RIGHT_KIND] },
          },
          {
            // City stamps, the same way: kept when viewed, and saved ahead while a workout is open (hooks/useWarmStampArt).
            urlPattern: /\/stamps\/stamp-[^/]+\.png$/,
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'stamp-art', expiration: { maxEntries: 20, purgeOnQuotaError: true }, plugins: [KEEP_RIGHT_KIND] },
          },
          {
            // A RegExp, never a closure: the matcher is copied into sw.js as source text, where BASE
            // does not exist (gate s2: `${BASE}` threw there, so no photo was ever kept or served).
            // PLAN 4.4b (12), 4.6c (2): each photo URL carries its own file's hash (lib/photoVersion.ts), so a
            // changed photo is a new entry and the others keep theirs.
            urlPattern: PHOTO_URL_PATTERN,
            handler: 'CacheFirst',
            options: { cacheName: 'exercise-photos', expiration: { maxEntries: 600, purgeOnQuotaError: true }, plugins: [KEEP_RIGHT_KIND] },
          },
          {
            urlPattern: /\/assets\/catalog-candidates-[^/]+\.js$/,
            handler: 'CacheFirst',
            options: { cacheName: 'candidate-list', expiration: { maxEntries: 2 }, plugins: [KEEP_RIGHT_KIND] },
          },
          {
            // PLAN 3.5e: candidate move photos (public/exc/), kept once seen (the review fetches each batch's).
            // PLAN R9 (3): an owner-tool route whose photos get replaced at the same path: served from
            // the cache (offline too) and refreshed behind it, so the new photo shows on the next view.
            urlPattern: /\/exc\/[^/]+\/[01]\.webp$/,
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'candidate-photos', expiration: { maxEntries: 700 }, plugins: [KEEP_RIGHT_KIND] },
          },
          {
            // PLAN 4.4: the run coach's voice clips (public/voice/, about 1.1 MB in 220 small files).
            // Not precached: the first save of the app stays as small as it was. The Run tab saves
            // them in the background (hooks/voiceWarm.ts, the same cache) and each is kept once played.
            urlPattern: /\/voice\/[^/]+\.m4a(?:\?.*)?$/,
            handler: 'CacheFirst',
            options: { cacheName: 'run-voice', expiration: { maxEntries: 400, purgeOnQuotaError: true }, plugins: [KEEP_RIGHT_KIND] },
          },
        ],
        // HashRouter: every route is index.html, so any navigation falls back to it.
        navigateFallback: `${BASE}index.html`,
        cleanupOutdatedCaches: true,
        // Gate 3.7: on a first visit the page takes the service worker as soon as it is ready, so a first
        // session that loses signal still opens screens it has not loaded yet. An update still waits
        // for its prompt (no skipWaiting here; src/pwa.ts decides when).
        clientsClaim: true,
      },
    }),
  ],
});
