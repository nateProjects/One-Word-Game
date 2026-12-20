// Service worker: makes the app work offline.
//
// Strategy: network first, cache fallback. Online, you always get the latest
// files (and the cache is refreshed as you go); offline, or on a connection
// that stalls for 4s, the cached copy is used instead.
//
// engine.js and stories.js are imported so the cache name follows
// ENGINE_VERSION and every story in STORY_MANIFEST is cached up front. The
// browser re-checks imported scripts for changes, so bumping the engine
// version or adding a story installs a fresh cache automatically.

importScripts('rsvp-core.js', 'engine.js', 'stories.js');

const CACHE_PREFIX = 'one-word-';
const CACHE = CACHE_PREFIX + ENGINE_VERSION;
const NETWORK_TIMEOUT_MS = 4000;

const FONT_FILES = [
  'courier-prime-400-latin', 'courier-prime-400-latin-ext',
  'courier-prime-400-italic-latin', 'courier-prime-400-italic-latin-ext',
  'courier-prime-700-latin', 'courier-prime-700-latin-ext',
  'space-mono-400-latin', 'space-mono-400-latin-ext',
  'space-mono-400-italic-latin', 'space-mono-400-italic-latin-ext',
  'space-mono-700-latin', 'space-mono-700-latin-ext',
].map(name => `fonts/${name}.woff2`);

const PRECACHE = [
  'launcher.html',
  'index.html',
  'privacy.html',
  'edition.js',
  'style.css',
  'rsvp-core.js',
  'settings-store.js',
  'engine.js',
  'stories.js',
  'manifest.webmanifest',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'icons/apple-touch-icon.png',
  'icons/favicon-32.png',
  ...FONT_FILES,
  ...STORY_MANIFEST.map(story => `story-${story.id}.js`),
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys.filter(k => k.startsWith(CACHE_PREFIX) && k !== CACHE).map(k => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith(networkFirst(req));
});

async function networkFirst(req) {
  const cache = await caches.open(CACHE);
  // index.html?story=forest is served by the cached index.html
  const cached = await cache.match(req, { ignoreSearch: true });

  try {
    const res = await fetchWithTimeout(req, cached ? NETWORK_TIMEOUT_MS : 0);
    if (res.ok) cache.put(req, res.clone());
    return res;
  } catch {
    if (cached) return cached;
    if (req.mode === 'navigate') {
      const fallback = await cache.match('launcher.html');
      if (fallback) return fallback;
    }
    return Response.error();
  }
}

// Only time out when there's a cached copy to fall back on; otherwise wait
// for the network as long as the browser normally would.
function fetchWithTimeout(req, ms) {
  if (!ms) return fetch(req);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  return fetch(req, { signal: controller.signal }).finally(() => clearTimeout(timer));
}
