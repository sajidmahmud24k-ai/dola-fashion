/* Dola Fashion v7 service worker — offline shell */
var CACHE = 'dola7-v2';
var CORE = ['./', 'index.html', 'style.css', 'assets/fonts.css', 'assets/css-views.css',
  'assets/js/data.js', 'assets/js/core.js', 'assets/js/anim.js', 'assets/js/home.js',
  'assets/js/views.js', 'assets/js/footer.js', 'assets/js/app.js', 'offline.html',
  'assets/img/hero-curtain-poster.jpg', 'assets/img/hero-showroom-poster.jpg',
  'assets/img/logo-dark.png', 'assets/img/logo-gold.png'];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(CORE); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  var isRange = e.request.headers && e.request.headers.get('range');
  var isMedia = /\.(mp4|webm)$/i.test(new URL(e.request.url).pathname);
  e.respondWith(
    fetch(e.request).then(function (res) {
      /* cache only complete, successful responses; never media ranges */
      if (res && res.ok && res.status === 200 && !isRange && !isMedia) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { return c.put(e.request, copy); }).catch(function () {});
      }
      return res;
    }).catch(function () {
      return caches.match(e.request).then(function (hit) {
        if (hit) return hit;
        /* offline navigation: serve the app shell so the router can render */
        if (e.request.mode === 'navigate') {
          return caches.match('index.html').then(function (shell) { return shell || caches.match('offline.html'); });
        }
        return caches.match('offline.html');
      });
    })
  );
});
