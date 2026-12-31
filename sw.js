/* sw.js — hanya menyimpan berkas tampilan. Data dari backend tidak pernah disimpan di sini. */
var V = 'mds-1.11.2', ASET = ['./', 'index.html', 'css/style.css?v=1.11.2', 'js/tema.js?v=1.11.2', 'js/ikon.js?v=1.11.2', 'js/inti.js?v=1.11.2', 'js/ekspor.js?v=1.11.2', 'js/komponen.js?v=1.11.2', 'js/halaman.js?v=1.11.2', 'js/reposisi.js?v=1.11.2', 'js/alumni.js?v=1.11.2', 'js/biodata.js?v=1.11.2', 'js/kelola.js?v=1.11.2', 'js/unit.js?v=1.11.2', 'js/impor.js?v=1.11.2', 'js/ajar.js?v=1.11.2', 'js/cara.js?v=1.11.2', 'js/app.js?v=1.11.2', 'manifest.json', 'ikon/ikon.svg'];
self.addEventListener('install', function (e) { e.waitUntil(caches.open(V).then(function (c) { return c.addAll(ASET); }).then(function () { return self.skipWaiting(); })); });
self.addEventListener('activate', function (e) { e.waitUntil(caches.keys().then(function (k) { return Promise.all(k.filter(function (x) { return x !== V && x.indexOf('mds-') === 0; }).map(function (x) { return caches.delete(x); })); }).then(function () { return self.clients.claim(); })); });
self.addEventListener('fetch', function (e) {
  var r = e.request, u = new URL(r.url); if (r.method !== 'GET' || u.origin !== location.origin) return;
  var simpan = function (x) { if (x.ok) { var s = x.clone(); caches.open(V).then(function (c) { c.put(r, s); }); } return x; };
  if (r.mode === 'navigate' || /config\.js$/.test(u.pathname)) e.respondWith(fetch(r).then(simpan).catch(function () { return caches.match(r).then(function (x) { return x || caches.match('index.html'); }); }));
  else e.respondWith(caches.match(r).then(function (x) { var j = fetch(r).then(simpan); if (x) { j.catch(function () { }); return x; } return j; }));
});
