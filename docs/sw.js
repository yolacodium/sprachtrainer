/* Service-Worker: speichert die App und alle Lerninhalte auf dem Gerät, damit sie offline funktioniert.
   Die Versionsnummer setzt werkzeuge/web_bauen.py automatisch neu. */
const VERSION = "f2db2ae93c";
const CACHE = "sprachtrainer-" + VERSION;
const SPRACHEN = ["ru", "en", "es", "fr", "it", "pt", "nl", "sv", "zh", "ja", "ko"];
const DATEIEN = [
  "./", "index.html", "style.css", "app.js", "manifest.webmanifest",
  "icons/apple-touch-icon.png", "icons/icon-192.png", "icons/icon-512.png", "icons/icon-maskable-512.png",
  "daten/sprachen.json",
].concat(SPRACHEN.map((c) => "daten/" + c + ".json"));

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(DATEIEN)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((namen) => Promise.all(namen.filter((n) => n.startsWith("sprachtrainer-") && n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

// Erst aus dem Speicher (schnell und offline), sonst aus dem Netz
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then((treffer) => treffer || fetch(e.request).then((antwort) => {
      if (antwort.ok && new URL(e.request.url).origin === self.location.origin) {
        const kopie = antwort.clone();
        caches.open(CACHE).then((c) => c.put(e.request, kopie));
      }
      return antwort;
    }))
  );
});
