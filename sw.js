/* Jim offline copy. The page itself is always fetched fresh when online, so phones get each update on the next launch;
   the libraries are kept on the phone and only replaced when they change. */
const APP = 'jim-app-4e040f8fe6ea', LIB = 'jim-lib-8fb7aea2f3e7';
const CORE_APP = ["./", "./index.html", "./manifest.webmanifest", "./icons/apple-touch-icon.png", "./icons/icon-192.png"], CORE_LIB = ["./vendor/pdf.min.js", "./vendor/pdf.worker.min.js", "./vendor/pdf-lib.min.js", "./vendor/fflate.min.js", "./vendor/fonts/inter-latin.woff2", "./vendor/fonts/inter-latin-ext.woff2", "./vendor/cmaps.json", "./vendor/fonts.json", "./vendor/wasm.json", "./vendor/jbig2_nowasm_fallback.js", "./vendor/openjpeg_nowasm_fallback.js"];

self.addEventListener('install', e => {
  e.waitUntil(Promise.all([
    caches.open(APP).then(c => c.addAll(CORE_APP.map(u => new Request(u, {cache: 'reload'})))),
    caches.open(LIB).then(async c => { for (const u of CORE_LIB) if (!(await c.match(u))) await c.add(new Request(u, {cache: 'reload'})); })
  ]).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('jim-') && k !== APP && k !== LIB).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  const isPage = req.mode === 'navigate' || /\/(index\.html)?$/.test(url.pathname);
  if (isPage) { // newest page when online, the saved one when offline
    e.respondWith(fetch(req, {cache: 'no-store'}).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(APP).then(c => c.put('./index.html', copy)); }
      return res;
    }).catch(() => caches.match('./index.html', {cacheName: APP}).then(r => r || caches.match('./'))));
    return;
  }
  const store = url.pathname.includes('/vendor/') ? LIB : APP;
  e.respondWith(caches.open(store).then(c => c.match(req, {ignoreSearch: true}).then(hit => hit || fetch(req).then(res => {
    if (res.ok) c.put(req, res.clone());
    return res;
  }))));
});
