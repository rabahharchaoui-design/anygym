// A hotel or airport Wi-Fi answers every request with a 200 sign-in page. A file is only kept for
// offline when the answer is the kind its address names: sound for .m4a, script for .js, else a
// picture. One rule for the background saves (lib/photoWarm.ts) and the service worker's caches
// (vite.config.ts), which also never use a wrong file kept before the rule: it is fetched again.

type Answer = { request: { url: string }; response?: Response; cachedResponse?: Response | null };

/** The answer when it is a whole file of the right kind, else null. Copied into sw.js as source text: it may use nothing outside itself. */
const rightKind = async ({ request, response, cachedResponse }: Answer): Promise<Response | null> => {
  const answer = response ?? cachedResponse;
  const kind = /\.m4a(\?|$)/.test(request.url) ? /^audio\// : /\.js(\?|$)/.test(request.url) ? /javascript/ : /^image\//;
  return answer && answer.status === 200 && kind.test(answer.headers.get('content-type') ?? '') ? answer : null;
};

/** The service worker plugin (workbox): what may be kept, and what already kept may be used. */
export const KEEP_RIGHT_KIND = { cacheWillUpdate: rightKind, cachedResponseWillBeUsed: rightKind };

/** The same rule for a save made by the app itself. */
export const isRightKind = async (url: string, response: Response): Promise<boolean> => (await rightKind({ request: { url }, response })) !== null;
