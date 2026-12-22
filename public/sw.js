// The build stamps VERSION and ASSETS (scripts/stamp-sw.mjs). Every build gets
// its own cache, so an update never mixes old and new files.
const CACHE = `sparkle-games-${/* VERSION */ 'dev'}`;

// The voice model and its runtime (about 150 MB) live in their own cache, filled the first time
// a game speaks and kept across app updates: their folders are versioned, so a URL's bytes never
// change. Clips the voice made live in the second cache, managed by the page.
const VOICE_CACHE = 'sparkle-voice-v1';
const CLIP_CACHE = 'sparkle-voice-clips-v1';
const KEEP = [VOICE_CACHE, CLIP_CACHE];

// Needed to open the hub and every game offline. If any of these fail to
// download, the install fails and the previous version keeps working.
const REQUIRED = [
  '/',
  '/index.html',
  '/fonts/grandstander-800.woff2',
  '/fonts/andika-400.woff2',
  '/fonts/andika-700.woff2',
  /* ASSETS */
];

// Nice to have. A missing icon should not block the rest.
const OPTIONAL = [
  '/manifest.webmanifest',
  '/favicon.svg',
  '/apple-touch-icon.png',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/icon-maskable-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      await cache.addAll(REQUIRED.map((url) => new Request(url, { cache: 'reload' })));
      await Promise.all(
        OPTIONAL.map(async (url) => {
          try {
            const response = await fetch(url, { cache: 'reload' });
            if (response.ok) await cache.put(url, response);
          } catch {
            // Icons are optional offline.
          }
        }),
      );
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((key) => key !== CACHE && !KEEP.includes(key)).map((key) => caches.delete(key)));
      await self.clients.claim();
    })(),
  );
});

// The voice worker reads the same cache itself; the header tells it the file is already saved.
function marked(response, from) {
  const headers = new Headers(response.headers);
  headers.set('x-sparkle-voice', from);
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

// A server that adds "Vary: Origin" (Vite does) would otherwise hide a saved file from a module
// import, which sends an Origin header. These files are the same for every requester.
const MATCH = { ignoreVary: true };

async function voiceFile(event, request) {
  const cache = await caches.open(VOICE_CACHE);
  const hit = await cache.match(request, MATCH);
  if (hit) return marked(hit, 'cache');
  const response = await fetch(request);
  const type = response.headers.get('content-type') || '';
  if (response.status !== 200 || type.includes('text/html')) return response;
  // A script served as anything but JavaScript (a Git LFS pointer, say) would fail every import
  // from the cache for good; the voice worker checks the other files' sizes itself.
  if (/\.m?js$/.test(new URL(request.url).pathname) && !/javascript|ecmascript/i.test(type)) return response;
  event.waitUntil(cache.put(request, response.clone()).catch(() => {}));
  return marked(response, 'network');
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (url.pathname.startsWith('/voice/')) {
    event.respondWith(voiceFile(event, request));
    return;
  }
  // Made-up keys for the clip cache; never on the network.
  if (url.pathname.startsWith('/voice-clips/')) return;

  if (request.mode === 'navigate') {
    // Fresh page when online. Offline, the page this version installed with,
    // so it always matches the cached game files. Nothing a navigation
    // returns (a 404, an error page) is ever saved as the offline page.
    event.respondWith(
      (async () => {
        try {
          return await fetch(request);
        } catch {
          const cache = await caches.open(CACHE);
          return (await cache.match('/index.html')) || (await cache.match('/')) || Response.error();
        }
      })(),
    );
    return;
  }

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      const cached = await cache.match(request, MATCH);
      if (cached) return cached;
      const response = await fetch(request);
      if (response.ok) await cache.put(request, response.clone());
      return response;
    })(),
  );
});
