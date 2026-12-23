// Keeps the whole app on the device, so it opens and plays with no signal.
// The build (vite.config.ts) fills in VERSION and FILES and puts this at the
// top of the app's address.
//
// Each build is stored whole, under its own version, before it's used; the
// app then runs from that copy only, never a mix of two builds. A new build
// is fetched in the background and takes over the next time the app opens.
const VERSION = "__VERSION__";
const FILES = __FILES__;
const PREFIX = "allin-";
const CACHE = PREFIX + VERSION;

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: "reload" })))));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((n) => n.startsWith(PREFIX) && n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (e) => {
  const { request } = e;
  if (request.method !== "GET" || new URL(request.url).origin !== location.origin) return;
  const wanted = request.mode === "navigate" ? "./" : request;
  // (ignoreVary: script tags ask with other headers than the ones a file was
  // stored with, and would otherwise find nothing.)
  e.respondWith(caches.open(CACHE).then((c) => c.match(wanted, { ignoreSearch: true, ignoreVary: true })).then((hit) => hit ?? fetch(request)));
});
