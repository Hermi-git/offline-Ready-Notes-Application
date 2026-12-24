// Service worker: keeps a copy of the app's own files so the app opens offline.
// Notes are not stored here. They live in IndexedDB (see js/db.js).

// Change this number whenever a file in APP_FILES changes. Browsers keep using
// the old copies until they see a different sw.js.
const VERSION = 3;

const CACHE_PREFIX = 'offline-notes-app-';
const CACHE_NAME = `${CACHE_PREFIX}v${VERSION}`;

// Every file the app needs to start. New files must be added here too.
const APP_FILES = [
  './',
  'index.html',
  'css/styles.css',
  'js/app.js',
  'js/connection.js',
  'js/db.js',
  'js/offline.js',
  'manifest.webmanifest',
  'icons/icon.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'icons/apple-touch-icon.png',
];

// Install: download every file. If one fails, the install fails and the
// browser tries again later, so there is never a half-complete copy.
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      // 'reload' skips the browser's normal cache, which may hold old files.
      cache.addAll(APP_FILES.map((file) => new Request(file, { cache: 'reload' }))),
    ),
  );
});

// Activate: this version is now in charge, so older copies can go.
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((names) =>
      Promise.all(
        names
          .filter((name) => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME)
          .map((name) => caches.delete(name)),
      ),
    ),
  );
});

// A new version waits until the page says the user is ready for it.
self.addEventListener('message', (event) => {
  if (event.data?.type === 'ACTIVATE_UPDATE') self.skipWaiting();
});

// Fetch: answer from the saved copy first, and use the network for anything else.
async function respond(request) {
  const cache = await caches.open(CACHE_NAME);
  const saved = await cache.match(request, { ignoreSearch: true });
  if (saved) return saved;

  try {
    return await fetch(request);
  } catch (error) {
    // Offline and not saved: go to the app rather than a browser error page.
    if (request.mode === 'navigate') return Response.redirect('./');
    throw error;
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const isOwnFile = new URL(request.url).origin === self.location.origin;
  if (request.method === 'GET' && isOwnFile) event.respondWith(respond(request));
});
