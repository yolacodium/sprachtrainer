/* Service-Worker: speichert die App und alle Lerninhalte auf dem Gerät, damit sie offline funktioniert.
   Die Versionsnummer setzt werkzeuge/web_bauen.py automatisch neu. */
const VERSION = "6a7d412a95";
const CACHE = "sprachtrainer-" + VERSION;
// Lerninhalte für die deutsche und die englische Oberfläche (setzt web_bauen.py)
const DATEN = ["daten/en.json", "daten/en/de.json", "daten/en/es.json", "daten/en/fr.json", "daten/en/it.json", "daten/en/ja.json", "daten/en/ko.json", "daten/en/nl.json", "daten/en/pt.json", "daten/en/ru.json", "daten/en/sprachen.json", "daten/en/sv.json", "daten/en/zh.json", "daten/es.json", "daten/fr.json", "daten/it.json", "daten/ja.json", "daten/ko.json", "daten/nl.json", "daten/pt.json", "daten/ru.json", "daten/sprachen.json", "daten/sv.json", "daten/zh.json"];
const DATEIEN = [
  "./", "index.html", "style.css", "app.js", "manifest.webmanifest",
  "icons/apple-touch-icon.png", "icons/icon-192.png", "icons/icon-512.png", "icons/icon-maskable-512.png",
].concat(DATEN);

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
