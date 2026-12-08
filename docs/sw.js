/* Service-Worker: speichert die App und alle Lerninhalte auf dem Gerät, damit sie offline funktioniert.
   Die Versionsnummer setzt werkzeuge/web_bauen.py automatisch neu. */
const VERSION = "3060348b86";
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

// Tondateien (ton/…mp3) liegen in einem eigenen Speicher, der bei App-Updates erhalten bleibt.
// Ihr Name ist bei jedem neuen Text ein anderer, deshalb veralten sie nie.
const TON_CACHE = "ton-sprachtrainer";

// Audio-Elemente fragen Teilstücke an („Range“) – Safari spielt nur ab, wenn genau das zurückkommt
async function tonAntwort(anfrage) {
  const url = anfrage.url.split("?")[0];
  const cache = await caches.open(TON_CACHE);
  let antwort = await cache.match(url);
  if (!antwort) {
    antwort = await fetch(url);
    if (!antwort.ok) return antwort;
    await cache.put(url, antwort.clone());
  }
  const bereich = /^bytes=(\d*)-(\d*)$/.exec(anfrage.headers.get("range") || "");
  if (!bereich) return antwort;
  const daten = await antwort.arrayBuffer();
  const n = daten.byteLength;
  let von = bereich[1] ? Number(bereich[1]) : n - Number(bereich[2]);
  let bis = bereich[1] && bereich[2] ? Math.min(Number(bereich[2]), n - 1) : n - 1;
  von = Math.max(0, von);
  if (von >= n) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${n}` } });
  return new Response(daten.slice(von, bis + 1), {
    status: 206,
    headers: { "Content-Type": "audio/mpeg", "Content-Length": String(bis - von + 1), "Content-Range": `bytes ${von}-${bis}/${n}`, "Accept-Ranges": "bytes" },
  });
}

// Erst aus dem Speicher (schnell und offline), sonst aus dem Netz
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  if (url.origin === self.location.origin && /\/ton\/[^/]+\/[0-9a-f]+\.mp3$/.test(url.pathname)) {
    e.respondWith(tonAntwort(e.request));
    return;
  }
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
