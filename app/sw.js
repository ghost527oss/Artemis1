'use strict';
// Artemis1 service worker. Makes the app work offline and installable.
// Network first (fresh when online), cache fallback (works offline). Same-origin only; no analytics.
// To ship an update: change CACHE_VERSION. The page then offers "Update and reload".
var CACHE_VERSION = 'v5';
var CACHE = 'artemis1-' + CACHE_VERSION;
// Every path is relative to this file, so the app works under a sub-path such as /Artemis1/.
var PRECACHE = [
  './',
  './index.html',
  './style.css',
  './themes.css',
  './manifest.webmanifest',
  './favicon.ico',
  './js/app.js',
  './js/books.js',
  './js/charts.js',
  './js/data.js',
  './js/gate.js',
  './js/logic.js',
  './js/notes.js',
  './js/outline.js',
  './js/pace.js',
  './js/plan.js',
  './js/projects.js',
  './js/pwa.js',
  './js/qparse.js',
  './js/schedule.js',
  './js/store.js',
  './js/toc.js',
  './icons/icon.svg',
  './icons/icon-maskable.svg',
  './icons/icon-16.png',
  './icons/icon-32.png',
  './icons/icon-48.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './screenshots/wide.jpg',
  './screenshots/narrow.jpg'
];

self.addEventListener('install', function (ev) {
  // No skipWaiting here: a new version waits until the page asks for it (the Update button).
  ev.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(PRECACHE); }));
});

self.addEventListener('activate', function (ev) {
  ev.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf('artemis1-') === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('message', function (ev) {
  if (ev.data && ev.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', function (ev) {
  var req = ev.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  ev.respondWith(
    fetch(req, { cache: 'no-cache' }).then(function (res) {
      if (res && res.ok && res.type === 'basic') {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { return c.put(req, copy); }).catch(function () {});
      }
      return res;
    }).catch(function () {
      // Offline: ignore the query string (the app uses ?today= in tests); pages fall back to the app shell.
      return caches.match(req, { ignoreSearch: true }).then(function (hit) {
        if (hit) return hit;
        if (req.mode === 'navigate') return caches.match('./index.html', { ignoreSearch: true });
        return Response.error();
      });
    })
  );
});
