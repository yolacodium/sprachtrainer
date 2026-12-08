/* Sprachtrainer – Web-App für iPhone, iPad und jeden Browser.
   Gleiche Lernlogik und gleiche Karten-Kennungen wie das PC-Programm (app/lernen.py, app/inhalte.py),
   damit Lernstände zwischen den Geräten ausgetauscht werden können. */
"use strict";
(function () {
  // =====================================================================  Hilfen
  const $ = (s, r = document) => r.querySelector(s);

  function el(tag, attrs, ...kinder) {
    const e = document.createElement(tag);
    const spaeter = {};
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v === null || v === undefined || v === false) continue;
      if (k === "class") e.className = v;
      else if (k === "text") e.textContent = v;
      else if (k === "html") e.innerHTML = v;
      else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
      else if (k === "value" || k === "checked" || k === "selected") spaeter[k] = v;
      else e.setAttribute(k, v === true ? "" : v);
    }
    for (const kind of kinder.flat(3)) {
      if (kind === null || kind === undefined || kind === false) continue;
      e.append(kind.nodeType ? kind : document.createTextNode(String(kind)));
    }
    Object.assign(e, spaeter);
    return e;
  }

  function mischen(liste) {
    for (let i = liste.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [liste[i], liste[j]] = [liste[j], liste[i]];
    }
    return liste;
  }

  const zwei = (n) => String(n).padStart(2, "0");
  function heuteISO(d) {
    d = d || new Date();
    return `${d.getFullYear()}-${zwei(d.getMonth() + 1)}-${zwei(d.getDate())}`;
  }
  function plusTage(iso, n) {
    const [j, m, t] = iso.split("-").map(Number);
    return heuteISO(new Date(j, m - 1, t + n));
  }
  const warte = (ms) => new Promise((r) => setTimeout(r, ms));

  // Python rundet x.5 auf die gerade Zahl – genauso hier, damit beide Geräte gleich planen
  function pyRunden(x) {
    const unten = Math.floor(x);
    const rest = x - unten;
    if (Math.abs(rest - 0.5) < 1e-9) return unten % 2 === 0 ? unten : unten + 1;
    return Math.round(x);
  }

  let meldungTimer = 0;
  function meldung(text, ms) {
    const m = $("#meldung");
    m.textContent = text;
    m.classList.add("zeigen");
    clearTimeout(meldungTimer);
    meldungTimer = setTimeout(() => m.classList.remove("zeigen"), ms || 3800);
  }

  // =====================================================================  SHA-1 (für Kennungen eigener Wörter)
  function sha1hex(text) {
    const bytes = new TextEncoder().encode(text);
    const laenge = bytes.length;
    const bloecke = ((laenge + 8) >> 6) + 1;
    const w = new Uint32Array(bloecke * 16);
    for (let i = 0; i < laenge; i++) w[i >> 2] |= bytes[i] << (24 - (i % 4) * 8);
    w[laenge >> 2] |= 0x80 << (24 - (laenge % 4) * 8);
    w[bloecke * 16 - 1] = laenge * 8;
    let h0 = 0x67452301, h1 = 0xefcdab89, h2 = 0x98badcfe, h3 = 0x10325476, h4 = 0xc3d2e1f0;
    const x = new Uint32Array(80);
    for (let b = 0; b < bloecke; b++) {
      for (let i = 0; i < 16; i++) x[i] = w[b * 16 + i];
      for (let i = 16; i < 80; i++) {
        const v = x[i - 3] ^ x[i - 8] ^ x[i - 14] ^ x[i - 16];
        x[i] = (v << 1) | (v >>> 31);
      }
      let a = h0, bb = h1, c = h2, d = h3, e = h4;
      for (let i = 0; i < 80; i++) {
        let f, k;
        if (i < 20) { f = (bb & c) | (~bb & d); k = 0x5a827999; }
        else if (i < 40) { f = bb ^ c ^ d; k = 0x6ed9eba1; }
        else if (i < 60) { f = (bb & c) | (bb & d) | (c & d); k = 0x8f1bbcdc; }
        else { f = bb ^ c ^ d; k = 0xca62c1d6; }
        const t = (((a << 5) | (a >>> 27)) + f + e + k + x[i]) >>> 0;
        e = d; d = c; c = ((bb << 30) | (bb >>> 2)) >>> 0; bb = a; a = t;
      }
      h0 = (h0 + a) >>> 0; h1 = (h1 + bb) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0; h4 = (h4 + e) >>> 0;
    }
    return [h0, h1, h2, h3, h4].map((v) => v.toString(16).padStart(8, "0")).join("");
  }

  // =====================================================================  Text vergleichen (wie app/lernen.py)
  const BETONUNG = "́";
  const ohneBetonung = (t) => t.normalize("NFD").split(BETONUNG).join("").normalize("NFC");
  const kartenId = (art, text) => `${art}-${sha1hex(ohneBetonung(text).trim().toLowerCase()).slice(0, 10)}`;
  const ohneAkzente = (t) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").normalize("NFC");

  function grundform(t) {
    t = t.toLowerCase().normalize("NFD").replace(/([Ѐ-ӿ])́/g, "$1").normalize("NFC").replace(/ё/g, "е");
    t = t.replace(/['’`´]/g, "");
    t = t.replace(/[¿¡?!.,;:«»"“”„()\-–—…·。、，？！：；「」『』（）〜～・]/g, " ");
    return t.replace(/\s+/g, " ").trim();
  }
  const KYR = {
    "а": "a", "б": "b", "в": "v", "г": "g", "д": "d", "е": "e", "ё": "e", "ж": "zh", "з": "z", "и": "i", "й": "i",
    "к": "k", "л": "l", "м": "m", "н": "n", "о": "o", "п": "p", "р": "r", "с": "s", "т": "t", "у": "u", "ф": "f",
    "х": "h", "ц": "c", "ч": "ch", "ш": "sh", "щ": "sh", "ъ": "", "ы": "y", "ь": "", "э": "e", "ю": "yu", "я": "ya",
  };
  const UMSCHRIFT = [["schtsch", "sh"], ["shch", "sh"], ["tsch", "ch"], ["sch", "sh"], ["zh", "zh"], ["kh", "h"],
    ["tz", "c"], ["ts", "c"], ["ja", "ya"], ["ju", "yu"], ["jo", "e"], ["yo", "e"], ["je", "e"], ["w", "v"], ["j", "i"], ["'", ""]];
  const ASIEN = [["dsch", "J"], ["tsch", "ch"], ["sch", "sh"], ["j", "y"], ["J", "j"], ["eo", "o"], ["eu", "u"], ["ou", "oo"], ["ss", "s"]];
  const ersetze = (t, paare) => paare.reduce((s, [a, b]) => s.split(a).join(b), t);
  const kyrillisch = (t) => /[Ѐ-ӿ]/.test(t);
  function fremdeSchrift(t) {
    for (const c of t) if (/\p{L}/u.test(c) && !/\p{Script=Latin}/u.test(c)) return true;
    return false;
  }
  const lateinAusKyrillisch = (t) => Array.from(t).map((c) => (c in KYR ? KYR[c] : c)).join("");
  const umschriftAsien = (t) => ersetze(ohneAkzente(t).replace(/-/g, "").replace(/ /g, ""), ASIEN);

  // Ratcliff/Obershelp wie Pythons difflib.SequenceMatcher (ohne "junk")
  function passendeBloecke(a, b) {
    const bloecke = [];
    const stapel = [[0, a.length, 0, b.length]];
    while (stapel.length) {
      const [alo, ahi, blo, bhi] = stapel.pop();
      let bi = alo, bj = blo, groesse = 0;
      let vorher = new Map();
      for (let i = alo; i < ahi; i++) {
        const jetzt = new Map();
        for (let j = blo; j < bhi; j++) {
          if (a[i] === b[j]) {
            const k = (vorher.get(j - 1) || 0) + 1;
            jetzt.set(j, k);
            if (k > groesse) { bi = i - k + 1; bj = j - k + 1; groesse = k; }
          }
        }
        vorher = jetzt;
      }
      if (groesse) {
        bloecke.push([bi, bj, groesse]);
        if (alo < bi && blo < bj) stapel.push([alo, bi, blo, bj]);
        if (bi + groesse < ahi && bj + groesse < bhi) stapel.push([bi + groesse, ahi, bj + groesse, bhi]);
      }
    }
    bloecke.sort((x, y) => x[0] - y[0] || x[1] - y[1]);
    return bloecke;
  }
  function aehnlichkeit(a, b) {
    a = Array.from(a); b = Array.from(b);
    if (!a.length && !b.length) return 1;
    const m = passendeBloecke(a, b).reduce((s, x) => s + x[2], 0);
    return (2 * m) / (a.length + b.length);
  }

  function pruefen(eingabe, loesung, aussprache) {
    const a = grundform(eingabe), b = grundform(loesung);
    if (!a) return ["falsch", 0, "Keine Antwort eingegeben."];
    if (a === b) return ["richtig", 1, ""];
    const stufe = (x, hinweis) => [x >= 0.9 ? "richtig" : x >= 0.7 ? "fast" : "falsch", x, hinweis];
    if (kyrillisch(b) && !kyrillisch(a)) {
      const a2 = ersetze(ohneAkzente(a), UMSCHRIFT);
      const b2 = ersetze(lateinAusKyrillisch(b), UMSCHRIFT);
      let x = aehnlichkeit(a2, b2);
      if (aussprache) {
        const c2 = ersetze(ohneAkzente(grundform(aussprache.replace(/-/g, ""))), UMSCHRIFT).split("ss").join("s");
        x = Math.max(x, aehnlichkeit(a2.split("ss").join("s"), c2));
      }
      return stufe(x, "In Umschrift verglichen (nur ungefähr).");
    }
    if (fremdeSchrift(b) && !fremdeSchrift(a)) {
      if (!aussprache) return ["falsch", 0, "Bitte in der Schrift der Sprache antworten."];
      return stufe(aehnlichkeit(umschriftAsien(a), umschriftAsien(grundform(aussprache))),
        "In Umschrift verglichen (nur ungefähr, Töne zählen nicht).");
    }
    const a2 = ohneAkzente(a), b2 = ohneAkzente(b);
    if (a2 === b2) return ["richtig", 0.98, "Richtig, achte nur auf die Akzente."];
    const x = aehnlichkeit(a2, b2);
    if (x >= 0.85) return ["fast", x, "Fast! Vergleiche genau mit der Lösung."];
    return ["falsch", x, ""];
  }

  function unterschiedeHTML(eingabe, loesung) {
    const a = grundform(eingabe), b = Array.from(grundform(loesung));
    if (!a || fremdeSchrift(b.join("")) !== fremdeSchrift(a)) return "";
    const aa = Array.from(ohneAkzente(a)), bb = Array.from(ohneAkzente(b.join("")));
    if (bb.length !== b.length) return "";
    const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
    let html = "", j = 0;
    for (const [, bj, n] of passendeBloecke(aa, bb).concat([[aa.length, bb.length, 0]])) {
      if (j < bj) html += `<span class="abw">${esc(b.slice(j, bj).join(""))}</span>`;
      html += esc(b.slice(bj, bj + n).join(""));
      j = bj + n;
    }
    return html;
  }

  const vorgeschlageneNote = (e) => ({ richtig: 3, fast: 2 }[e] || 1);
  function abstandText(tage) {
    if (tage <= 0) return "gleich nochmal";
    if (tage === 1) return "morgen";
    if (tage < 30) return `in ${tage} Tagen`;
    const m = Math.round(tage / 30);
    return `in ${m} Monat${m > 1 ? "en" : ""}`;
  }

  // =====================================================================  Lernstand (wie Fortschritt in lernen.py)
  const SPEICHER = "sprachtrainer-fortschritt";
  const EIGENE = "sprachtrainer-eigene";
  const STANDARD = {
    sprache: "ru", tagesziel: 20, neue_pro_tag: 10, richtung: "gemischt", satz_richtung: "de-ziel",
    autoplay: true, aussprache_zeigen: true, uebersetzung_zeigen: true, tempo: 0.9, stimmen: {},
  };
  const SICHER_AB = 21;
  const NOTEN = { 1: "Nochmal", 2: "Schwer", 3: "Gut", 4: "Leicht" };

  const FS = {
    daten: null,
    laden() {
      try { this.daten = JSON.parse(localStorage.getItem(SPEICHER) || "null"); } catch (e) { this.daten = null; }
      if (!this.daten || typeof this.daten !== "object") this.daten = {};
      for (const k of ["einstellungen", "karten", "verlauf", "dialoge"]) if (!this.daten[k]) this.daten[k] = {};
      if (!this.daten.version) this.daten.version = 1;
    },
    speichern() {
      try { localStorage.setItem(SPEICHER, JSON.stringify(this.daten)); }
      catch (e) { meldung("Speichern hat nicht geklappt – ist der Speicher voll?"); }
    },
    get(n) { const v = this.daten.einstellungen[n]; return v === undefined ? STANDARD[n] : v; },
    set(n, v) { this.daten.einstellungen[n] = v; this.speichern(); },
    zustand(sp, id) { return (this.daten.karten[sp] || {})[id] || null; },
    istFaellig(sp, k, tag) { const z = this.zustand(sp, k.id); return !!z && z.faellig <= tag; },
    neueHeute(sp, tag, art) {
      let n = 0;
      for (const [id, z] of Object.entries(this.daten.karten[sp] || {})) if (z.erstmals === tag && id.startsWith(art + "-")) n++;
      return n;
    },
    naechsterAbstand(z, note) {
      let abstand = z ? z.intervall : 0, ease = z ? z.ease : 2.5;
      if (note === 1) { abstand = 0; ease = Math.max(1.3, ease - 0.2); }
      else if (note === 2) { abstand = abstand < 1 ? 1 : Math.max(abstand + 1, pyRunden(abstand * 1.2)); ease = Math.max(1.3, ease - 0.15); }
      else if (note === 3) { abstand = abstand === 0 ? 1 : abstand < 3 ? 3 : Math.max(abstand + 1, pyRunden(abstand * ease)); }
      else { abstand = abstand === 0 ? 4 : Math.max(abstand + 2, pyRunden(abstand * ease * 1.3)); ease += 0.15; }
      return [Math.min(abstand, 365), Math.round(ease * 100) / 100];
    },
    bewerten(sp, karte, note) {
      const tag = heuteISO();
      const karten = this.daten.karten[sp] || (this.daten.karten[sp] = {});
      let z = karten[karte.id];
      const [abstand, ease] = this.naechsterAbstand(z, note);
      if (!z) z = karten[karte.id] = { intervall: 0, ease: 2.5, wdh: 0, richtig: 0, falsch: 0, erstmals: tag };
      z.intervall = abstand; z.ease = ease; z.wdh += 1;
      z[note >= 2 ? "richtig" : "falsch"] += 1;
      z.zuletzt = tag; z.faellig = plusTage(tag, abstand);
      this.zaehle(sp, 1);
      return z;
    },
    zaehle(sp, n) {
      const t = heuteISO();
      const e = this.daten.verlauf[t] || (this.daten.verlauf[t] = {});
      e[sp] = (e[sp] || 0) + n;
      this.speichern();
    },
    amTag(tag, sp) {
      const e = this.daten.verlauf[tag] || {};
      return sp ? e[sp] || 0 : Object.values(e).reduce((s, n) => s + n, 0);
    },
    serie() {
      let tag = heuteISO();
      if (this.amTag(tag) === 0) tag = plusTage(tag, -1);
      let n = 0;
      while (this.amTag(tag) > 0) { n++; tag = plusTage(tag, -1); }
      return n;
    },
    statistik(sp, karten) {
      const tag = heuteISO();
      let gesehen = 0, sicher = 0, faellig = 0;
      for (const k of karten) {
        const z = this.zustand(sp, k.id);
        if (!z) continue;
        gesehen++;
        if (z.intervall >= SICHER_AB) sicher++;
        if (z.faellig <= tag) faellig++;
      }
      return { gesamt: karten.length, gesehen, sicher, faellig };
    },
    dialogGeuebt(sp, id, zeilen) {
      const d = this.daten.dialoge[sp] || (this.daten.dialoge[sp] = {});
      const e = d[id] || (d[id] = { geuebt: 0 });
      e.geuebt += 1; e.zuletzt = heuteISO();
      this.zaehle(sp, zeilen);
      return e.geuebt;
    },
    dialogAnzahl(sp, id) { return ((this.daten.dialoge[sp] || {})[id] || {}).geuebt || 0; },
    zusammenfuehren(andere) {
      let neu = 0, aktualisiert = 0;
      for (const [sp, karten] of Object.entries(andere.karten || {})) {
        const hier = this.daten.karten[sp] || (this.daten.karten[sp] = {});
        for (const [id, z] of Object.entries(karten)) {
          const alt = hier[id];
          if (!alt) { hier[id] = z; neu++; }
          else if ((z.zuletzt || "") > (alt.zuletzt || "") || ((z.zuletzt || "") === (alt.zuletzt || "") && (z.wdh || 0) > (alt.wdh || 0))) {
            hier[id] = z; aktualisiert++;
          }
        }
      }
      for (const [tag, jeSprache] of Object.entries(andere.verlauf || {})) {
        const e = this.daten.verlauf[tag] || (this.daten.verlauf[tag] = {});
        for (const [sp, n] of Object.entries(jeSprache)) e[sp] = Math.max(e[sp] || 0, n);
      }
      for (const [sp, dialoge] of Object.entries(andere.dialoge || {})) {
        const hier = this.daten.dialoge[sp] || (this.daten.dialoge[sp] = {});
        for (const [id, d] of Object.entries(dialoge)) if ((d.geuebt || 0) > ((hier[id] || {}).geuebt || 0)) hier[id] = d;
      }
      this.speichern();
      return { neu, aktualisiert };
    },
  };

  // Eine Lernrunde: erst fällige Karten, dann neue bis zum Tageslimit (wie Sitzung in lernen.py)
  class Sitzung {
    constructor(sp, karten, neueLimit) {
      this.sp = sp; this.alle = karten;
      const tag = heuteISO();
      const faellige = mischen(karten.filter((k) => FS.istFaellig(sp, k, tag)));
      faellige.sort((x, y) => (FS.zustand(sp, x.id).faellig < FS.zustand(sp, y.id).faellig ? -1 : FS.zustand(sp, x.id).faellig > FS.zustand(sp, y.id).faellig ? 1 : 0));
      const art = karten.length ? karten[0].art : "v";
      const frei = Math.max(0, neueLimit - FS.neueHeute(sp, tag, art));
      const unbekannt = karten.filter((k) => !FS.zustand(sp, k.id));
      const neue = unbekannt.filter((k) => k.eigen).concat(unbekannt.filter((k) => !k.eigen)).slice(0, frei);
      this.schlange = [];
      while (faellige.length || neue.length) {
        for (let i = 0; i < 2 && faellige.length; i++) this.schlange.push(faellige.shift());
        if (neue.length) this.schlange.push(neue.shift());
      }
    }
    mehrNeue(n) {
      const schon = new Set(this.schlange.map((k) => k.id));
      const neue = this.alle.filter((k) => !FS.zustand(this.sp, k.id) && !schon.has(k.id)).slice(0, n);
      this.schlange.push(...neue);
      return neue.length;
    }
    get aktuelle() { return this.schlange[0] || null; }
    bewertet(note) {
      const k = this.schlange.shift();
      FS.bewerten(this.sp, k, note);
      if (note === 1) this.schlange.splice(Math.min(this.schlange.length, 3), 0, k);
    }
    get rest() { return this.schlange.length; }
  }

  // =====================================================================  Lerninhalte
  const Inhalte = {
    index: [], cache: {},
    async indexLaden() { this.index = await (await fetch("daten/sprachen.json")).json(); },
    async laden(code) {
      if (!this.cache[code]) {
        const d = await (await fetch(`daten/${code}.json`)).json();
        d.basisVokabeln = d.vokabeln.map((k) => Object.assign(k, { art: "v" }));
        d.basisSaetze = d.saetze.map((k) => Object.assign(k, { art: "s" }));
        d.alphabet.forEach((z) => { z.art = "a"; });
        d.dialoge.forEach((dd) => { dd.zeilen = dd.zeilen.map(([wer, ziel, aus, de]) => ({ wer, ziel, aus, de })); });
        this.cache[code] = d;
      }
      const d = this.cache[code];
      this.eigeneEinmischen(d);
      return d;
    },
    eigeneAlle() { try { return JSON.parse(localStorage.getItem(EIGENE) || "{}") || {}; } catch (e) { return {}; } },
    eigeneSpeichern(alle) { localStorage.setItem(EIGENE, JSON.stringify(alle)); },
    eigeneEinmischen(d) {
      const ids = new Set(d.basisVokabeln.map((k) => k.id).concat(d.basisSaetze.map((k) => k.id)));
      const v = [], s = [];
      for (const w of this.eigeneAlle()[d.code] || []) {
        const art = w.art === "s" ? "s" : "v";
        const id = kartenId(art, w.ziel);
        if (ids.has(id)) continue;
        ids.add(id);
        const k = { id, art, de: w.de, ziel: w.ziel, aus: w.aus || "", kat: art === "s" ? "Sätze" : "Eigene Wörter", stufe: 1, eigen: true };
        (art === "s" ? s : v).push(k);
      }
      d.vokabeln = d.basisVokabeln.concat(v);
      d.saetze = d.basisSaetze.concat(s);
    },
  };

  // =====================================================================  Ton: Vorlesen und Aufnehmen
  const STILLE = "data:audio/wav;base64,UklGRkQDAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YSADAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA==";

  function geschaetzteDauer(text) {
    let s = 0;
    for (const c of text) s += /[぀-ヿ㐀-鿿가-힯]/.test(c) ? 0.22 : 0.07;
    return Math.max(1, s);
  }

  // iPhone/iPad (auch iPads, die sich als Mac ausgeben)
  const IOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

  // Safari 16.4+: „playback“ = Ton auch bei Lautlos-Schalter; zum Aufnehmen „play-and-record“
  function audioSitzung(art) {
    try { if (navigator.audioSession) navigator.audioSession.type = art; } catch (e) { /* älteres iOS */ }
  }

  const Ton = {
    generation: 0, stimmen: [],
    da: "speechSynthesis" in window,
    // Safari spricht erst, nachdem einmal *beim Tippen* gesprochen wurde. Vorher bleibt jede Ansage
    // hängen und blockiert alle späteren – deshalb wird vor dem ersten Tippen nichts automatisch vorgelesen.
    warm: false, echtLaeuft: false, aktuell: null, hinweisGezeigt: false,
    init() {
      if (!this.da) return;
      const lade = () => { this.stimmen = speechSynthesis.getVoices() || []; };
      lade();
      if (speechSynthesis.addEventListener) speechSynthesis.addEventListener("voiceschanged", lade);
      // Ton auch bei eingeschaltetem Lautlos-Schalter (Safari 16.4+)
      audioSitzung("playback");
      const aufwaermen = () => {
        if (this.warm) return;
        this.warm = true;
        try { speechSynthesis.speak(new SpeechSynthesisUtterance("")); } catch (e) { /* egal */ }
      };
      for (const art of ["touchend", "click", "keydown"]) document.addEventListener(art, aufwaermen, { capture: true, passive: true });
    },
    stimmenFuer(sprachcode) {
      if (!this.stimmen.length && this.da) this.stimmen = speechSynthesis.getVoices() || [];
      const basis = sprachcode.split("-")[0].toLowerCase();
      return this.stimmen.filter((v) => v.lang.replace("_", "-").toLowerCase().split("-")[0] === basis);
    },
    stimme(sprachcode) {
      const alle = this.stimmenFuer(sprachcode);
      const gewaehlt = (FS.get("stimmen") || {})[sprachcode];
      if (gewaehlt) { const v = alle.find((s) => s.name === gewaehlt); if (v) return v; }
      // iPhone/iPad: die Stimme nehmen, die in den iOS-Einstellungen für die Sprache eingestellt ist.
      // Selbst gewählte Stimmen bleiben dort manchmal stumm (z. B. nicht geladene „Erweitert“-Stimmen).
      if (IOS) return null;
      const genau = alle.filter((v) => v.lang.replace("_", "-").toLowerCase() === sprachcode.toLowerCase());
      const auswahl = genau.length ? genau : alle;
      return auswahl.find((v) => /premium|enhanced|erweitert|neural|natural/i.test(v.name)) || auswahl.find((v) => v.localService) || auswahl[0] || null;
    },
    sprich(text, langsam) {
      return new Promise((fertig) => {
        if (!this.da || !text) return fertig(false);
        const u = new SpeechSynthesisUtterance(ohneBetonung(text));
        u.lang = App.sp.sprachcode;
        const v = this.stimme(u.lang);
        if (v) u.voice = v;
        u.rate = langsam ? 0.55 : Number(FS.get("tempo")) || 0.9;
        let erledigt = false, gestartet = false;
        const ende = (ok) => {
          if (erledigt) return;
          erledigt = true; clearTimeout(t); clearTimeout(w);
          if (this.aktuell === u) { this.aktuell = null; this.echtLaeuft = false; }
          fertig(ok);
        };
        u.onstart = () => { gestartet = true; };
        u.onend = () => ende(true);
        u.onerror = (e) => { if (e && e.error && !/interrupted|canceled/.test(e.error)) this.keinTon(); ende(false); };
        const t = setTimeout(() => ende(true), 4000 + geschaetzteDauer(text) * 2500);
        // Startet die Stimme gar nicht, einmal sagen, woran es liegen kann
        const w = setTimeout(() => { if (!gestartet && !erledigt) this.keinTon(); }, 3500);
        this.aktuell = u; // Safari vergisst sonst manchmal die Ansage, bevor sie fertig ist
        this.echtLaeuft = true;
        if (speechSynthesis.paused) speechSynthesis.resume();
        speechSynthesis.speak(u);
      });
    },
    keinTon() {
      if (this.hinweisGezeigt) return;
      this.hinweisGezeigt = true;
      meldung(IOS
        ? "Kein Ton? Lautlos-Schalter am iPhone aus und lauter stellen. Hilft das nicht: iOS-Einstellungen → Bedienungshilfen → Gesprochene Inhalte → Stimmen → Sprache → eine Stimme laden."
        : "Kein Ton? Lautstärke prüfen. Für diese Sprache ist vielleicht keine Stimme installiert (Einstellungen → Stimme).", 10000);
    },
    // Lief gerade eine Ansage, nach dem Abbrechen kurz warten: Safari verschluckt sonst die nächste
    async anhalten() {
      const lief = this.echtLaeuft;
      this.stopp();
      const gen = this.generation;
      if (lief) await warte(150);
      return gen === this.generation;
    },
    sag(text, langsam) {
      if (!this.da) { this.stopp(); meldung("Dieser Browser kann nicht vorlesen."); return Promise.resolve(false); }
      if (!this.warm) { this.stopp(); return Promise.resolve(false); } // vor dem ersten Tippen nicht automatisch vorlesen
      // Nichts läuft: sofort sprechen, noch während des Tippens (das verlangt Safari)
      if (!this.echtLaeuft) { this.stopp(); return this.sprich(text, langsam); }
      return this.anhalten().then((weiter) => (weiter ? this.sprich(text, langsam) : false));
    },
    stopp() {
      this.generation++;
      if (this.da && this.echtLaeuft) { speechSynthesis.cancel(); this.echtLaeuft = false; this.aktuell = null; }
      Rekorder.wiedergabeStopp();
    },
    async ablauf(schritte, beiSchritt) {
      if (!(await this.anhalten())) return false;
      const gen = this.generation;
      for (let i = 0; i < schritte.length; i++) {
        if (gen !== this.generation) return false;
        if (beiSchritt) beiSchritt(i);
        const [art, a, b] = schritte[i];
        if (art === "sprich") await this.sprich(a, b);
        else if (art === "pause") await warte(a * 1000);
        else if (art === "warte_fuer") await warte(geschaetzteDauer(a) * 1500 + 1500);
        else if (art === "aufnahme") await Rekorder.abspielen();
      }
      return gen === this.generation;
    },
  };

  const Rekorder = {
    rec: null, strom: null, url: null, text: null, teile: [],
    verfuegbar() { return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder); },
    laeuft() { return !!this.rec && this.rec.state === "recording"; },
    audio() { return $("#aufnahme-audio"); },
    // iPhone: Abspielen ist nur nach einem Tippen erlaubt – deshalb beim Tippen einmal still "anspielen"
    entsperren() {
      const a = this.audio();
      if (!a.paused) return Promise.resolve();
      a.src = STILLE; a.muted = true;
      return a.play().then(() => { if (a.src === STILLE) a.pause(); }).catch(() => {}).then(() => { a.muted = false; });
    },
    async start(text) {
      Ton.stopp();
      audioSitzung("play-and-record");
      try { this.strom = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch (e) { audioSitzung("playback"); throw e; }
      const typ = ["audio/mp4", "audio/webm;codecs=opus", "audio/webm"].find((t) => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t));
      this.rec = new MediaRecorder(this.strom, typ ? { mimeType: typ } : undefined);
      this.teile = [];
      this.rec.ondataavailable = (e) => { if (e.data && e.data.size) this.teile.push(e.data); };
      this.rec.start();
      this.text = text;
    },
    stopp() {
      return new Promise((fertig) => {
        if (!this.laeuft()) return fertig(false);
        this.rec.onstop = () => {
          if (this.url) URL.revokeObjectURL(this.url);
          this.url = URL.createObjectURL(new Blob(this.teile, { type: this.rec.mimeType || "audio/mp4" }));
          if (this.strom) this.strom.getTracks().forEach((t) => t.stop());
          this.strom = null;
          audioSitzung("playback");
          fertig(true);
        };
        this.rec.stop();
      });
    },
    abbrechen() { if (this.laeuft()) this.stopp(); },
    hat(text) { return !!this.url && this.text === text; },
    abspielen() {
      return new Promise((fertig) => {
        const a = this.audio();
        if (!this.url) return fertig(false);
        a.src = this.url; a.muted = false; a.currentTime = 0;
        a.onended = () => fertig(true);
        a.onerror = () => fertig(false);
        a.play().catch(() => fertig(false));
      });
    },
    wiedergabeStopp() { const a = this.audio(); if (a && !a.paused && a.src !== STILLE) a.pause(); },
  };

  // Anhören, langsam, nachsprechen, vergleichen – unter jeder Karte
  function audioLeiste(text) {
    const reihe = el("div", { class: "knopfreihe" });
    if (!text) return reihe;
    const vergleich = el("button", { class: "knopf klein", disabled: !Rekorder.hat(text) }, "⇄ Vergleichen");
    const aufnahme = el("button", { class: "knopf klein", disabled: !Rekorder.verfuegbar() }, "🎙 Nachsprechen");
    aufnahme.onclick = async () => {
      const frei = Rekorder.entsperren();
      if (Rekorder.laeuft()) {
        await Rekorder.stopp();
        aufnahme.textContent = "🎙 Nachsprechen";
        aufnahme.classList.remove("aufnahme");
        vergleich.disabled = false;
        meldung("Das war deine Aufnahme. „Vergleichen“ spielt erst das Original, dann dich.");
        await frei;
        Rekorder.abspielen();
      } else {
        try {
          await Rekorder.start(text);
          aufnahme.textContent = "⏹ Stopp";
          aufnahme.classList.add("aufnahme");
          meldung("🎙 Aufnahme läuft – sprich nach und tippe dann auf Stopp.", 6000);
        } catch (e) {
          meldung("Kein Zugriff aufs Mikrofon. Bitte in den Einstellungen erlauben.", 6000);
        }
      }
    };
    vergleich.onclick = () => {
      Rekorder.entsperren();
      Ton.ablauf([["sprich", text, false], ["pause", 0.4], ["aufnahme"]]);
    };
    reihe.append(
      el("button", { class: "knopf klein", onclick: () => Ton.sag(text) }, "🔊 Anhören"),
      el("button", { class: "knopf klein", onclick: () => Ton.sag(text, true) }, "🐢 Langsam"),
      aufnahme, vergleich);
    return reihe;
  }

  function notenLeiste(zustand, vorschlag, beiNote) {
    return el("div", { class: "noten" }, [1, 2, 3, 4].map((n) => el("button", {
      class: `note n${n}${n === vorschlag ? " vorschlag" : ""}`, onclick: () => beiNote(n),
    }, NOTEN[n], el("small", { text: abstandText(FS.naechsterAbstand(zustand, n)[0]) }))));
  }

  function tageszielInfo() {
    const ziel = Number(FS.get("tagesziel")) || 20, n = FS.amTag(heuteISO()), serie = FS.serie();
    return el("span", { class: "rechts" }, `Heute ${n}/${ziel}`, serie ? `  🔥 ${serie}` : "");
  }

  // =====================================================================  App und Seiten
  const SEITEN = [
    ["karten", "🃏", "Karten"], ["saetze", "✍️", "Sätze"], ["hoeren", "👂", "Hören"], ["dialoge", "💬", "Dialoge"],
    ["alphabet", "🔤", "Alphabet", "breit"], ["grammatik", "📘", "Grammatik", "breit"], ["statistik", "📊", "Statistik", "breit"],
    ["eigene", "➕", "Eigene Wörter", "breit"], ["einstellungen", "⚙️", "Einstellungen", "breit"], ["mehr", "☰", "Mehr", "mehr"],
  ];
  const TITEL = {
    karten: "Karteikarten", saetze: "Sätze", hoeren: "Hören", dialoge: "Dialoge", alphabet: "Alphabet & Laute",
    grammatik: "Grammatik", statistik: "Statistik", eigene: "Eigene Wörter", einstellungen: "Einstellungen", mehr: "Mehr", hilfe: "Hilfe",
  };
  const UMSCHRIFT_TIPP = {
    ru: "kyrillisch oder in Umschrift, z. B. privet", zh: "chinesisch oder Pinyin ohne Töne, z. B. ni hao",
    ja: "japanisch oder in Umschrift, z. B. konnichiwa", ko: "koreanisch oder in Umschrift, z. B. annyeonghaseyo",
  };

  const App = {
    sp: null, seite: "karten",
    zustand: {},
    async start() {
      FS.laden();
      Ton.init();
      this.navAufbauen();
      $("#sprachknopf").onclick = () => this.sprachwahl();
      $("#wortknopf").onclick = () => this.wortBlatt();
      $("#blatt-hintergrund").onclick = () => this.blattZu();
      window.addEventListener("hashchange", () => this.zeige());
      document.addEventListener("keydown", (e) => this.taste(e));
      try {
        await Inhalte.indexLaden();
        let code = FS.get("sprache");
        if (!Inhalte.index.some((s) => s.code === code)) code = Inhalte.index[0].code;
        await this.spracheSetzen(code);
      } catch (e) {
        $("#inhalt").innerHTML = "";
        $("#inhalt").append(el("p", { class: "leer" }, "Die Lerninhalte konnten nicht geladen werden. Bitte einmal mit Internet öffnen."));
        return;
      }
      if ("serviceWorker" in navigator && location.protocol !== "file:") navigator.serviceWorker.register("sw.js").catch(() => {});
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    },
    navAufbauen() {
      $("#navi").append(...SEITEN.map(([name, symbol, text, art]) => el("a", {
        href: "#" + name, class: art || "", "data-seite": name,
      }, el("span", { class: "symbol", text: symbol }), el("span", { text }))));
    },
    async spracheSetzen(code) {
      Ton.stopp();
      Rekorder.abbrechen();
      this.sp = await Inhalte.laden(code);
      FS.set("sprache", code);
      this.zustand = {};
      $("#sprachknopf").textContent = `${this.sp.flagge} ${this.sp.code.toUpperCase()}`;
      this.zeige();
    },
    zeige() {
      const name = (location.hash || "#karten").slice(1);
      this.seite = SEITEN.some((s) => s[0] === name) || name === "hilfe" ? name : "karten";
      Ton.stopp();
      Rekorder.abbrechen();
      document.querySelectorAll("#navi a").forEach((a) => {
        const s = a.dataset.seite;
        const aktiv = s === this.seite || (s === "mehr" && ["alphabet", "grammatik", "statistik", "eigene", "einstellungen", "hilfe"].includes(this.seite));
        a.classList.toggle("aktiv", aktiv);
      });
      $("#seitentitel").textContent = TITEL[this.seite];
      this.neuZeichnen(true);
      window.scrollTo(0, 0);
    },
    neuZeichnen(neu) {
      if (!this.sp) return;
      const ziel = $("#inhalt");
      ziel.innerHTML = "";
      ziel.append(...[].concat(Seiten[this.seite](neu)).flat(5).filter((x) => x !== null && x !== undefined && x !== false));
    },
    taste(e) {
      if (e.target.closest && e.target.closest("input, textarea, select")) return;
      if (e.metaKey || e.ctrlKey || e.altKey || !$("#blatt").hidden) return;
      const f = Tasten[this.seite];
      if (f && f(e.key)) e.preventDefault();
    },

    // ---- Blätter (Fenster, die von unten kommen)
    blattAuf(...inhalt) {
      const b = $("#blatt");
      b.innerHTML = "";
      b.append(...inhalt);
      b.hidden = false;
      $("#blatt-hintergrund").hidden = false;
    },
    blattZu() { $("#blatt").hidden = true; $("#blatt-hintergrund").hidden = true; },
    sprachwahl() {
      this.blattAuf(el("h2", { text: "Sprache wählen" }), el("div", { class: "liste sprachliste" }, Inhalte.index.map((s) =>
        el("button", {
          class: "listeneintrag" + (this.sp && s.code === this.sp.code ? " aktiv" : ""),
          onclick: async () => { this.blattZu(); await this.spracheSetzen(s.code); },
        }, el("span", { text: `${s.flagge}  ${s.name}`, class: "titel" }),
        el("span", { class: "pfeil klein gedimmt", text: `${s.vokabeln} Wörter` })))));
    },
    wortBlatt() {
      const sp = this.sp;
      const art = el("select", {}, el("option", { value: "v" }, "Wort (Karteikarten)"), el("option", { value: "s" }, "Satz (Sätze-Training)"));
      const de = el("input", { type: "text", placeholder: "z. B. Katze", autocomplete: "off" });
      const ziel = el("input", { type: "text", placeholder: `auf ${sp.name}`, autocomplete: "off", autocapitalize: "off" });
      const aus = el("input", { type: "text", placeholder: "wie man es ausspricht (freiwillig)", autocomplete: "off", autocapitalize: "off" });
      const info = el("p", { class: "klein" });
      const speichern = () => {
        const t = { art: art.value, de: de.value.trim(), ziel: ziel.value.trim(), aus: aus.value.trim() };
        if (!t.de || !t.ziel) { info.textContent = "Bitte Deutsch und die Fremdsprache ausfüllen."; return; }
        const id = kartenId(t.art, t.ziel);
        if (sp.vokabeln.concat(sp.saetze).some((k) => k.id === id)) { info.textContent = `„${t.ziel}“ gibt es schon.`; return; }
        const alle = Inhalte.eigeneAlle();
        (alle[sp.code] = alle[sp.code] || []).push(t);
        Inhalte.eigeneSpeichern(alle);
        Inhalte.eigeneEinmischen(sp);
        this.zustand = {};
        info.textContent = `✓ „${t.ziel}“ gespeichert – kommt gleich dran. Du kannst direkt das nächste eingeben.`;
        de.value = ziel.value = aus.value = "";
        de.focus();
        this.neuZeichnen(true);
      };
      this.blattAuf(el("h2", { text: `Eigenes Wort für ${sp.flagge} ${sp.name}` }), el("div", { class: "formular" },
        el("label", {}, "Art", art), el("label", {}, "Deutsch", de), el("label", {}, sp.name, ziel), el("label", {}, "Aussprache", aus),
        el("p", { class: "klein gedimmt" }, "Tipp: Wörter in fremder Schrift kannst du aus einem Wörterbuch kopieren und hier einfügen."),
        info,
        el("div", { class: "knopfreihe voll" },
          el("button", { class: "knopf", onclick: () => Ton.sag(ziel.value.trim()) }, "🔊 Probehören"),
          el("button", { class: "knopf", onclick: () => this.blattZu() }, "Schließen"),
          el("button", { class: "knopf haupt", onclick: speichern }, "Speichern")),
        el("a", { href: "#eigene", class: "klein", onclick: () => this.blattZu() }, "Alle eigenen Wörter ansehen oder löschen →")));
      setTimeout(() => de.focus(), 50);
    },
  };

  function info(text) { return el("div", { class: "infozeile" }, el("span", { text }), tageszielInfo()); }

  function ueberschrift(sp) { return sp.name.endsWith("isch") ? `ins ${sp.name.slice(0, -4)}ische` : `ins ${sp.name}`; }

  // =====================================================================  Seiten
  const Seiten = {};
  const Tasten = {};

  // ---------- Karteikarten
  Seiten.karten = function (neu) {
    const sp = App.sp;
    const Z = App.zustand.karten || (App.zustand.karten = { thema: "", aufgedeckt: false });
    const karten = sp.vokabeln.filter((k) => !Z.thema || k.kat === Z.thema);
    if (!Z.sitzung) { Z.sitzung = new Sitzung(sp.code, karten, Number(FS.get("neue_pro_tag"))); Z.karte = undefined; }
    const s = Z.sitzung, k = s.aktuelle;
    if (Z.karte !== k) {
      Z.karte = k; Z.aufgedeckt = false;
      const zustand = k && FS.zustand(sp.code, k.id);
      let r = FS.get("richtung");
      if (!zustand) r = "ziel-de";
      else if (r === "gemischt") r = Math.random() < 0.5 ? "ziel-de" : "de-ziel";
      Z.richtung = r;
      Z.vorlesen = true;
    }
    const st = FS.statistik(sp.code, karten);
    const mehrereStufen = new Set(sp.vokabeln.map((x) => x.stufe)).size > 1;
    const kats = [];
    for (const x of sp.vokabeln) if (!kats.includes(x.kat)) kats.push(x.kat);
    const themaWahl = el("select", { onchange: (e) => { Z.thema = e.target.value; Z.sitzung = null; App.neuZeichnen(); } },
      el("option", { value: "" }, "Alle Themen"),
      kats.map((kat) => {
        const stufe = sp.vokabeln.find((x) => x.kat === kat).stufe;
        return el("option", { value: kat, selected: kat === Z.thema }, mehrereStufen && stufe > 1 ? `${kat} · Stufe ${stufe}` : kat);
      }));
    const kopf = el("div", { class: "infozeile" }, themaWahl, el("span", { text: `Noch ${s.rest} · ${st.gesehen}/${st.gesamt} begonnen · ${st.sicher} sicher` }), tageszielInfo());
    if (!k) {
      return [kopf, el("div", { class: "karte" }, el("div", { class: "frage", text: "Für heute geschafft! 🎉" }),
        el("div", { class: "hinweis", text: "Die nächsten Wiederholungen kommen, wenn sie fällig sind." })),
      el("div", { class: "knopfreihe" }, el("button", { class: "knopf haupt", onclick: () => {
        if (!s.mehrNeue(10)) meldung("Du hast schon alle Wörter hier angefangen. Eigene fügst du mit ＋ hinzu.");
        App.neuZeichnen();
      } }, "➕ 10 neue Karten"))];
    }
    const zustand = FS.zustand(sp.code, k.id);
    let kat = k.eigen ? "Eigenes Wort" : k.kat + (k.stufe > 1 ? ` · Stufe ${k.stufe}` : "");
    if (!zustand) kat = "Neu · " + kat;
    const zielSeite = Z.richtung === "ziel-de";
    const karte = el("div", { class: "karte" }, el("div", { class: "kategorie", text: kat }),
      el("div", { class: "hinweis", text: zielSeite ? "Was heißt das auf Deutsch?" : `Wie heißt das auf ${sp.name}?` }),
      el("div", { class: "frage", text: zielSeite ? k.ziel : k.de }));
    if (zielSeite && k.aus && (FS.get("aussprache_zeigen") || Z.aufgedeckt)) karte.append(el("div", { class: "aussprache", text: k.aus }));
    if (Z.aufgedeckt) {
      karte.append(el("div", { class: "trenner" }), el("div", { class: "antwort", text: zielSeite ? k.de : k.ziel }));
      if (!zielSeite && k.aus) karte.append(el("div", { class: "aussprache", text: k.aus }));
    }
    const hoerbar = zielSeite || Z.aufgedeckt;
    if (hoerbar && Z.vorlesen && FS.get("autoplay")) { Z.vorlesen = false; Ton.sag(k.ziel); }
    const unten = Z.aufgedeckt
      ? notenLeiste(zustand, null, (n) => { s.bewertet(n); App.neuZeichnen(); })
      : el("div", { class: "knopfreihe voll" }, el("button", { class: "knopf haupt", onclick: aufdecken }, "Aufdecken"));
    function aufdecken() { Z.aufgedeckt = true; if (!zielSeite) Z.vorlesen = true; App.neuZeichnen(); }
    return [kopf, karte, audioLeiste(hoerbar ? k.ziel : null), el("div", { class: "unten-fest" }, unten)];
  };
  Tasten.karten = (taste) => {
    const Z = App.zustand.karten;
    if (!Z || !Z.karte) return false;
    if (!Z.aufgedeckt && (taste === " " || taste === "Enter")) { Z.aufgedeckt = true; if (Z.richtung !== "ziel-de") Z.vorlesen = true; App.neuZeichnen(); return true; }
    if (Z.aufgedeckt && "1234".includes(taste) && taste.length === 1) { Z.sitzung.bewertet(Number(taste)); App.neuZeichnen(); return true; }
    return hoerTaste(taste, Z.richtung === "ziel-de" || Z.aufgedeckt ? Z.karte.ziel : null);
  };
  function hoerTaste(taste, text) {
    if (!text) return false;
    if (taste === "p" || taste === "P") { Ton.sag(text); return true; }
    if (taste === "l" || taste === "L") { Ton.sag(text, true); return true; }
    return false;
  }

  // ---------- Sätze
  Seiten.saetze = function () {
    const sp = App.sp;
    const Z = App.zustand.saetze || (App.zustand.saetze = {});
    if (!Z.sitzung) { Z.sitzung = new Sitzung(sp.code, sp.saetze, Math.max(3, Math.floor(Number(FS.get("neue_pro_tag")) / 2))); Z.karte = undefined; }
    const s = Z.sitzung, k = s.aktuelle;
    if (Z.karte !== k) { Z.karte = k; Z.ergebnis = null; Z.eingabe = ""; Z.vorlesen = true; }
    const richtung = FS.get("satz_richtung");
    const st = FS.statistik(sp.code, sp.saetze);
    const wahl = el("select", { onchange: (e) => { FS.set("satz_richtung", e.target.value); Z.ergebnis = null; Z.vorlesen = true; App.neuZeichnen(); } },
      el("option", { value: "de-ziel", selected: richtung === "de-ziel" }, `Deutsch → ${sp.name} (tippen)`),
      el("option", { value: "ziel-de", selected: richtung === "ziel-de" }, `${sp.name} → Deutsch (verstehen)`));
    const kopf = el("div", { class: "infozeile" }, wahl, el("span", { text: `Noch ${s.rest} · ${st.gesehen}/${st.gesamt} begonnen` }), tageszielInfo());
    if (!k) {
      return [kopf, el("div", { class: "karte" }, el("div", { class: "frage-satz", text: "Für heute alle Sätze geschafft! 🎉" })),
        el("div", { class: "knopfreihe" }, el("button", { class: "knopf haupt", onclick: () => {
          if (!s.mehrNeue(5)) meldung("Du hast schon alle Sätze angefangen.");
          App.neuZeichnen();
        } }, "➕ 5 neue Sätze"))];
    }
    const deZiel = richtung === "de-ziel";
    const karte = el("div", { class: "karte" },
      el("div", { class: "hinweis", text: deZiel ? `Übersetze ${ueberschrift(sp)}:` : "Was bedeutet dieser Satz?" }),
      el("div", { class: "frage-satz", text: deZiel ? k.de : k.ziel }));
    if (!deZiel && k.aus && (FS.get("aussprache_zeigen") || Z.ergebnis)) karte.append(el("div", { class: "aussprache", text: k.aus }));
    const feld = el("input", {
      type: "text", class: "eingabe", value: Z.eingabe || "", disabled: !!Z.ergebnis, autocomplete: "off", autocapitalize: "off", spellcheck: "false",
      placeholder: deZiel ? `Deine Übersetzung …${UMSCHRIFT_TIPP[sp.code] ? ` (${UMSCHRIFT_TIPP[sp.code]})` : ""}` : "Deine Übersetzung auf Deutsch …",
      onkeydown: (e) => { if (e.key === "Enter") { e.preventDefault(); pruefe(false); } },
    });
    karte.append(feld);
    function pruefe(weissNicht) {
      const eingabe = weissNicht ? "" : feld.value.trim();
      Z.eingabe = eingabe;
      const [loesung, aus] = deZiel ? [k.ziel, k.aus] : [k.de, ""];
      let [ergebnis, , hinweis] = pruefen(eingabe, loesung, aus);
      if (!eingabe) { ergebnis = "falsch"; hinweis = ""; }
      if (!deZiel && eingabe) hinweis = "Deutsche Übersetzungen können unterschiedlich klingen – bewerte dich ruhig selbst.";
      Z.ergebnis = { ergebnis, hinweis, loesung, aus, leer: !eingabe, markiert: eingabe && ergebnis !== "richtig" && deZiel ? unterschiedeHTML(eingabe, loesung) : "" };
      Z.vorschlag = vorgeschlageneNote(ergebnis);
      Z.vorlesen = true;
      feld.blur();
      App.neuZeichnen();
    }
    if (Z.ergebnis) {
      const e = Z.ergebnis;
      const texte = { richtig: "✓ Richtig!", fast: "≈ Fast richtig", falsch: e.leer ? "Die Lösung:" : "✗ Noch nicht ganz" };
      karte.append(el("div", { class: e.leer ? "fast" : e.ergebnis, text: texte[e.ergebnis] }), el("div", { class: "antwort-satz", text: e.loesung }));
      if (e.aus) karte.append(el("div", { class: "aussprache", text: e.aus }));
      if (e.markiert) karte.append(el("div", { class: "de-text", html: "Abweichungen: " + e.markiert }));
      if (e.hinweis) karte.append(el("div", { class: "gedimmt klein", text: e.hinweis }));
      if (Z.vorlesen && FS.get("autoplay")) { Z.vorlesen = false; Ton.sag(k.ziel); }
    } else if (!deZiel && Z.vorlesen && FS.get("autoplay")) { Z.vorlesen = false; Ton.sag(k.ziel); }
    const unten = Z.ergebnis
      ? el("div", {}, notenLeiste(FS.zustand(sp.code, k.id), Z.vorschlag, (n) => { s.bewertet(n); App.neuZeichnen(); }),
        el("p", { class: "klein gedimmt", style: "text-align:center", text: "Gelb umrandet = Vorschlag. Du kannst selbst wählen." }))
      : el("div", { class: "knopfreihe voll" }, el("button", { class: "knopf", onclick: () => pruefe(true) }, "Weiß ich nicht"),
        el("button", { class: "knopf haupt", onclick: () => pruefe(false) }, "Prüfen"));
    return [kopf, karte, audioLeiste(Z.ergebnis || !deZiel ? k.ziel : null), el("div", { class: "unten-fest" }, unten)];
  };
  Tasten.saetze = (taste) => {
    const Z = App.zustand.saetze;
    if (!Z || !Z.karte) return false;
    if (Z.ergebnis) {
      if (taste === "Enter" || taste === " ") { Z.sitzung.bewertet(Z.vorschlag); App.neuZeichnen(); return true; }
      if ("1234".includes(taste) && taste.length === 1) { Z.sitzung.bewertet(Number(taste)); App.neuZeichnen(); return true; }
      return hoerTaste(taste, Z.karte.ziel);
    }
    if (taste === "Enter") { const f = $(".eingabe"); if (f) f.focus(); return true; }
    return false;
  };

  // ---------- Hören
  Seiten.hoeren = function (neu) {
    const sp = App.sp;
    const Z = App.zustand.hoeren || (App.zustand.hoeren = { art: "v" });
    const quelle = Z.art === "v" ? sp.vokabeln : sp.saetze;
    const pool = quelle.map((k) => ({ id: "h-" + k.id, art: "h", de: k.de, ziel: k.ziel, aus: k.aus, kat: k.kat, eigen: k.eigen }));
    if (!Z.sitzung) { Z.sitzung = new Sitzung(sp.code, pool, Math.max(5, Number(FS.get("neue_pro_tag")))); Z.karte = undefined; }
    const s = Z.sitzung;
    const k = Z.gewaehlt !== null && Z.karte ? Z.karte : s.aktuelle; // nach dem Antworten die Lösung stehen lassen
    if (Z.karte !== k) {
      Z.karte = k; Z.gewaehlt = null;
      if (k) {
        const gleich = mischen(pool.filter((x) => x.kat === k.kat && x.de !== k.de).map((x) => x.de));
        const andere = mischen(pool.filter((x) => x.de !== k.de).map((x) => x.de));
        const wahl = [];
        for (const d of gleich.concat(andere)) { if (!wahl.includes(d)) wahl.push(d); if (wahl.length === 3) break; }
        wahl.push(k.de);
        Z.optionen = mischen(wahl);
        Z.vorlesen = true;
      }
    }
    const st = FS.statistik(sp.code, pool);
    const wahlArt = el("select", { onchange: (e) => { Z.art = e.target.value; Z.sitzung = null; App.neuZeichnen(); } },
      el("option", { value: "v", selected: Z.art === "v" }, "Wörter"), el("option", { value: "s", selected: Z.art === "s" }, "Sätze"));
    const kopf = el("div", { class: "infozeile" }, wahlArt, el("span", { text: `Noch ${s.rest} · ${st.gesehen}/${st.gesamt} gehört` }), tageszielInfo());
    if (!k) {
      return [kopf, el("div", { class: "karte" }, el("div", { class: "frage-satz", text: "Für heute alles gehört! 🎉" })),
        el("div", { class: "knopfreihe" }, el("button", { class: "knopf haupt", onclick: () => { s.mehrNeue(10); App.neuZeichnen(); } }, "➕ 10 neue dazu"))];
    }
    if (neu !== true && Z.vorlesen && Z.gewaehlt === null) { Z.vorlesen = false; Ton.sag(k.ziel); }
    const karte = el("div", { class: "karte" },
      el("div", { class: "hinweis", text: Ton.da ? "Hör gut zu – was bedeutet das?" : "Dieser Browser kann leider nicht vorlesen." }),
      el("button", { class: "riesig", "aria-label": "Nochmal anhören", onclick: () => Ton.sag(k.ziel) }, "🔊"),
      el("button", { class: "knopf klein", onclick: () => Ton.sag(k.ziel, true) }, "🐢 Langsam"));
    if (Z.gewaehlt !== null) {
      const richtig = Z.optionen[Z.gewaehlt] === k.de;
      karte.append(el("div", { class: richtig ? "richtig" : "falsch", text: (richtig ? "✓ Richtig!" : `✗ Gemeint war: ${k.de}`) + (Z.tage > 0 ? ` · kommt ${abstandText(Z.tage)} wieder` : " · kommt gleich nochmal") }),
        el("div", { class: "antwort-satz", text: k.ziel }), k.aus ? el("div", { class: "aussprache", text: k.aus }) : null);
    } else if (neu === true) {
      karte.append(el("div", { class: "gedimmt klein", text: "Tippe auf 🔊 zum Anhören." }));
    }
    const wahl = el("div", { class: "wahl" }, Z.optionen.map((d, i) => {
      let klasse = "";
      if (Z.gewaehlt !== null && d === k.de) klasse = "richtig-wahl";
      else if (Z.gewaehlt === i) klasse = "falsch-wahl";
      return el("button", { class: klasse, onclick: () => waehle(i) }, `${i + 1}  ${d}`);
    }));
    function waehle(i) {
      if (Z.gewaehlt !== null) return;
      const note = Z.optionen[i] === k.de ? 3 : 1;
      Z.tage = FS.naechsterAbstand(FS.zustand(sp.code, k.id), note)[0];
      Z.gewaehlt = i;
      s.bewertet(note);
      App.neuZeichnen();
    }
    const weiter = Z.gewaehlt !== null
      ? el("div", { class: "knopfreihe voll unten-fest" }, el("button", { class: "knopf haupt", onclick: () => { Z.karte = undefined; Z.gewaehlt = null; App.neuZeichnen(); } }, "Weiter"))
      : null;
    return [kopf, karte, wahl, weiter];
  };
  Tasten.hoeren = (taste) => {
    const Z = App.zustand.hoeren;
    if (!Z || !Z.karte) return false;
    if (Z.gewaehlt === null && "1234".includes(taste) && taste.length === 1) { $(`.wahl button:nth-child(${taste})`).click(); return true; }
    if (Z.gewaehlt !== null && (taste === "Enter" || taste === " ")) { Z.karte = undefined; Z.gewaehlt = null; App.neuZeichnen(); return true; }
    return hoerTaste(taste, Z.karte.ziel);
  };

  // ---------- Dialoge
  Seiten.dialoge = function () {
    const sp = App.sp;
    const Z = App.zustand.dialoge || (App.zustand.dialoge = { offen: null, rolle: "B", markiert: null, art: null, aufnahmeZeile: null });
    if (Z.offen === null) {
      return [el("p", { class: "hinweis", text: "So übst du: 1. ganz anhören · 2. jede Zeile mit 🎙 nachsprechen · 3. Rollenspiel – du sprichst eine Rolle." }),
        el("div", { class: "liste" }, sp.dialoge.map((d, i) => {
          const n = FS.dialogAnzahl(sp.code, d.id);
          return el("button", { class: "listeneintrag", onclick: () => { Z.offen = i; App.neuZeichnen(); } },
            el("div", {}, el("div", { class: "titel", text: d.titel + (d.stufe > 1 ? ` · Stufe ${d.stufe}` : "") }),
              el("div", { class: "klein gedimmt", text: `${d.zeilen.length} Zeilen · ${n ? n + "× geübt" : "noch nicht geübt"}` })),
            el("span", { class: "pfeil", text: "›" }));
        }))];
    }
    const d = sp.dialoge[Z.offen];
    const ausZeigen = FS.get("aussprache_zeigen"), deZeigen = FS.get("uebersetzung_zeigen");
    const zeilen = d.zeilen.map((z, i) => {
      const knoepfe = el("div", { class: "zeilenknoepfe" },
        el("button", { "aria-label": "Anhören", onclick: () => zeileHoeren(i) }, "🔊"),
        el("button", { "aria-label": "Langsam", onclick: () => zeileHoeren(i, true) }, "🐢"),
        el("button", { "aria-label": "Nachsprechen", class: Z.aufnahmeZeile === i ? "aufnahme" : "", disabled: !Rekorder.verfuegbar(), onclick: () => zeileAufnahme(i) },
          Z.aufnahmeZeile === i ? "⏹" : "🎙"));
      return el("div", { class: "dialogzeile" + (Z.markiert === i ? " " + Z.art : ""), "data-zeile": i },
        el("div", { class: `sprecher ${z.wer === "A" ? "A" : "B"}`, text: z.wer }),
        el("div", { class: "zeilentext" }, el("div", { class: "dialog-ziel", text: z.ziel }),
          ausZeigen && z.aus ? el("div", { class: "aussprache", text: z.aus }) : null,
          deZeigen && z.de ? el("div", { class: "de-text", text: z.de }) : null),
        knoepfe);
    });
    function markiere(i, art) {
      Z.markiert = i; Z.art = art;
      document.querySelectorAll(".dialogzeile").forEach((e) => {
        e.classList.remove("aktiv", "dran");
        if (Number(e.dataset.zeile) === i && art) { e.classList.add(art); e.scrollIntoView({ block: "nearest", behavior: "smooth" }); }
      });
    }
    function zeileHoeren(i, langsam) {
      markiere(i, "aktiv");
      Ton.sag(d.zeilen[i].ziel, langsam).then(() => markiere(null));
    }
    async function zeileAufnahme(i) {
      const frei = Rekorder.entsperren();
      if (Rekorder.laeuft()) {
        const vorher = Z.aufnahmeZeile;
        await Rekorder.stopp();
        Z.aufnahmeZeile = null;
        App.neuZeichnen();
        if (vorher !== null) {
          await frei;
          markiere(vorher, "aktiv");
          meldung("Erst das Original, dann du …");
          await Ton.ablauf([["sprich", d.zeilen[vorher].ziel, false], ["pause", 0.5], ["aufnahme"]]);
          markiere(null);
        }
        if (vorher === i) return;
      }
      try {
        await Rekorder.start(d.zeilen[i].ziel);
        Z.aufnahmeZeile = i;
        App.neuZeichnen();
        markiere(i, "dran");
        meldung("🎙 Aufnahme läuft – sprich die markierte Zeile und tippe auf ⏹.", 6000);
      } catch (e) { meldung("Kein Zugriff aufs Mikrofon. Bitte in den Einstellungen erlauben.", 6000); }
    }
    function ganz() {
      const schritte = [], marken = [];
      d.zeilen.forEach((z, i) => { schritte.push(["sprich", z.ziel, false], ["pause", 0.6]); marken.push(i, i); });
      Ton.ablauf(schritte, (n) => markiere(marken[n], "aktiv")).then(() => markiere(null));
    }
    function rollenspiel() {
      const schritte = [], marken = [];
      d.zeilen.forEach((z, i) => {
        if (z.wer === Z.rolle) {
          schritte.push(["warte_fuer", z.ziel], ["sprich", z.ziel, false]);
          marken.push([i, "dran", "🎤 Du bist dran – sprich die gelbe Zeile!"], [i, "aktiv", "So klingt es richtig:"]);
        } else { schritte.push(["sprich", z.ziel, false]); marken.push([i, "aktiv", "Hör zu …"]); }
        schritte.push(["pause", 0.5]); marken.push([i, null, null]);
      });
      Ton.ablauf(schritte, (n) => { const [i, art, text] = marken[n]; markiere(art ? i : null, art); if (text) meldung(text, 8000); })
        .then((ok) => {
          markiere(null);
          if (ok) { const n = FS.dialogGeuebt(sp.code, d.id, d.zeilen.length); meldung(`Rollenspiel geschafft! Dialog jetzt ${n}× geübt. 👏`); }
        });
    }
    const schalter = el("div", { class: "schalter" },
      el("label", {}, el("input", { type: "checkbox", checked: ausZeigen, onchange: (e) => { FS.set("aussprache_zeigen", e.target.checked); App.neuZeichnen(); } }), "Aussprache"),
      el("label", {}, el("input", { type: "checkbox", checked: deZeigen, onchange: (e) => { FS.set("uebersetzung_zeigen", e.target.checked); App.neuZeichnen(); } }), "Deutsch"));
    const rolle = el("select", { onchange: (e) => { Z.rolle = e.target.value; } },
      el("option", { value: "A", selected: Z.rolle === "A" }, "Ich spreche A"), el("option", { value: "B", selected: Z.rolle === "B" }, "Ich spreche B"));
    return [
      el("div", { class: "infozeile" }, el("button", { class: "knopf klein", onclick: () => { Ton.stopp(); Z.offen = null; App.neuZeichnen(); } }, "‹ Alle Dialoge"),
        el("b", { text: d.titel })),
      schalter,
      el("div", { class: "knopfreihe" },
        el("button", { class: "knopf haupt klein", onclick: ganz }, "▶ Ganz anhören"),
        rolle, el("button", { class: "knopf klein", onclick: rollenspiel }, "🎭 Rollenspiel"),
        el("button", { class: "knopf klein", onclick: () => { Ton.stopp(); markiere(null); } }, "⏹")),
      ...zeilen,
      el("div", { class: "knopfreihe voll" },
        el("button", { class: "knopf", onclick: () => { const n = FS.dialogGeuebt(sp.code, d.id, d.zeilen.length); meldung(`„${d.titel}“ ist jetzt ${n}× geübt.`); } }, "✓ Als geübt zählen")),
    ];
  };
  Tasten.dialoge = (taste) => { if (taste === "Escape") { Ton.stopp(); return true; } return false; };

  // ---------- Alphabet
  Seiten.alphabet = function () {
    const sp = App.sp;
    const Z = App.zustand.alphabet || (App.zustand.alphabet = { reiter: "ueben" });
    if (!sp.alphabet.length) return el("p", { class: "leer", text: "Für diese Sprache gibt es keine Alphabet-Übung." });
    const reiter = el("div", { class: "reiter" },
      el("button", { class: Z.reiter === "ueben" ? "aktiv" : "", onclick: () => { Z.reiter = "ueben"; App.neuZeichnen(); } }, "Üben"),
      el("button", { class: Z.reiter === "uebersicht" ? "aktiv" : "", onclick: () => { Z.reiter = "uebersicht"; App.neuZeichnen(); } }, "Übersicht"));
    if (Z.reiter === "uebersicht") {
      const gruppen = [];
      for (const z of sp.alphabet) if (!gruppen.includes(z.gruppe)) gruppen.push(z.gruppe);
      return [reiter, el("p", { class: "klein gedimmt", text: "Tippe auf ein Zeichen: du hörst das Beispielwort. Blauer Rand = geübt, grüner Rand = sicher." }),
        gruppen.map((g) => [g ? el("div", { class: "untertitel", text: g }) : null, el("div", { class: "raster" }, sp.alphabet.filter((z) => z.gruppe === g).map((z) => {
          const zu = FS.zustand(sp.code, z.id);
          const klasse = zu ? (zu.intervall >= SICHER_AB ? " sicher" : " begonnen") : "";
          return el("button", { class: "kachel-zeichen" + klasse, onclick: () => { meldung(`${z.zeichen} = ${z.laut} · ${z.beispiel} (${z.bedeutung})`, 6000); if (z.beispiel) Ton.sag(z.beispiel); } },
            el("b", { text: z.zeichen }), el("span", { text: z.laut }));
        }))])];
    }
    if (!Z.sitzung) { Z.sitzung = new Sitzung(sp.code, sp.alphabet, Math.max(5, Number(FS.get("neue_pro_tag")))); Z.zeichen = undefined; }
    const s = Z.sitzung, z = s.aktuelle;
    if (Z.zeichen !== z) { Z.zeichen = z; Z.aufgedeckt = false; }
    const st = FS.statistik(sp.code, sp.alphabet);
    const kopf = el("div", { class: "infozeile" }, el("span", { text: `Noch ${s.rest} · ${st.gesehen}/${st.gesamt} begonnen · ${st.sicher} sicher` }));
    if (!z) {
      return [reiter, kopf, el("div", { class: "karte" }, el("div", { class: "frage-satz", text: "Für heute alle Zeichen geübt! 🎉" })),
        el("div", { class: "knopfreihe" }, el("button", { class: "knopf haupt", onclick: () => { s.mehrNeue(10); App.neuZeichnen(); } }, "➕ 10 neue Zeichen"))];
    }
    const zu = FS.zustand(sp.code, z.id);
    const karte = el("div", { class: "karte" }, el("div", { class: "kategorie", text: (zu ? "" : "Neu · ") + z.gruppe }),
      el("div", { class: "hinweis", text: "Wie wird das ausgesprochen?" }), el("div", { class: "zeichen", text: z.zeichen }));
    if (Z.aufgedeckt) {
      karte.append(el("div", { class: "trenner" }), el("div", { class: "antwort", text: z.laut }),
        z.beispiel ? el("div", { class: "frage-satz", text: z.beispiel }) : null, z.bedeutung ? el("div", { class: "aussprache", text: z.bedeutung }) : null);
    }
    const unten = Z.aufgedeckt
      ? notenLeiste(zu, null, (n) => { s.bewertet(n); App.neuZeichnen(); })
      : el("div", { class: "knopfreihe voll" }, el("button", { class: "knopf haupt", onclick: () => aufdecken() }, "Aufdecken"));
    function aufdecken() { Z.aufgedeckt = true; if (z.beispiel && FS.get("autoplay")) Ton.sag(z.beispiel); App.neuZeichnen(); }
    Z.aufdecken = aufdecken;
    return [reiter, kopf, karte, audioLeiste(Z.aufgedeckt ? z.beispiel : null), el("div", { class: "unten-fest" }, unten)];
  };
  Tasten.alphabet = (taste) => {
    const Z = App.zustand.alphabet;
    if (!Z || Z.reiter !== "ueben" || !Z.zeichen) return false;
    if (!Z.aufgedeckt && (taste === " " || taste === "Enter")) { Z.aufdecken(); return true; }
    if (Z.aufgedeckt && "1234".includes(taste) && taste.length === 1) { Z.sitzung.bewertet(Number(taste)); App.neuZeichnen(); return true; }
    return hoerTaste(taste, Z.aufgedeckt ? Z.zeichen.beispiel : null);
  };

  // ---------- Grammatik
  function sprechtext(beispiel, fremd) {
    const teile = [];
    for (let stueck of beispiel.split(" · ")) {
      stueck = stueck.split(" = ")[0].replace(/\([^)]*\)/g, " ");
      if (fremd) stueck = stueck.replace(/[A-Za-zÀ-ɏ̀-ͯ'’-]+/g, " ");
      stueck = stueck.split("→").join(",").split(" – ").join(", ").replace(/\s+/g, " ").replace(/^[\s,]+|[\s,]+$/g, "");
      if (stueck) teile.push(stueck);
    }
    return teile.join(", ");
  }
  Seiten.grammatik = function () {
    const sp = App.sp;
    const fremd = fremdeSchrift(sp.vokabeln.slice(0, 5).map((k) => k.ziel).join(""));
    const teile = [el("h2", { class: "gram-titel", style: "font-size:22px;margin-top:4px", text: `${sp.flagge} ${sp.name} – Grammatik auf einen Blick` }),
      el("p", { class: "klein gedimmt", text: "Die wichtigsten Regeln für den Anfang. Bei Beispielen kannst du auf 🔊 tippen." })];
    for (const zeile of sp.grammatik) {
      if (zeile.startsWith("! ")) teile.push(el("div", { class: "gram-titel", text: zeile.slice(2) }));
      else if (zeile.startsWith("- ")) teile.push(el("div", { class: "gram-punkt", text: "•  " + zeile.slice(2) }));
      else if (zeile.startsWith("> ")) {
        const text = sprechtext(zeile.slice(2), fremd);
        teile.push(el("div", { class: "gram-beispiel" }, el("span", { text: zeile.slice(2) }),
          text ? el("button", { "aria-label": "Anhören", onclick: () => Ton.sag(text) }, "🔊") : null));
      } else teile.push(el("p", { class: "gram-text", text: zeile }));
    }
    return teile;
  };

  // ---------- Statistik
  Seiten.statistik = function () {
    const sp = App.sp, heute = heuteISO();
    const ziel = Number(FS.get("tagesziel")) || 20, n = FS.amTag(heute), serie = FS.serie();
    let begonnen = 0;
    for (const karten of Object.values(FS.daten.karten)) for (const id of Object.keys(karten)) if (/^[vs]-/.test(id)) begonnen++;
    const balken = (wert, gesamt, klasse) => el("div", { class: "balken " + (klasse || "") }, el("div", { style: `width:${gesamt ? Math.round((100 * wert) / gesamt) : 0}%` }));
    const kacheln = el("div", { class: "kacheln" },
      el("div", { class: "kachel" }, el("div", { class: "klein", text: "Lernserie" }), el("div", { class: "zahl orange", text: serie ? `${serie} 🔥` : "0" }),
        el("div", { class: "klein gedimmt", text: serie ? (serie === 1 ? "Tag am Stück" : "Tage am Stück") : "Lern heute, dann startet sie" })),
      el("div", { class: "kachel" }, el("div", { class: "klein", text: "Heute gelernt" }), el("div", { class: "zahl", text: `${n} / ${ziel}` }), balken(Math.min(n, ziel), ziel, "blau")),
      el("div", { class: "kachel" }, el("div", { class: "klein", text: "Wörter & Sätze begonnen" }), el("div", { class: "zahl gruen", text: String(begonnen) }),
        el("div", { class: "klein gedimmt", text: "in allen Sprachen" })));
    const tage = [];
    for (let i = 13; i >= 0; i--) tage.push(plusTage(heute, -i));
    const werte = tage.map((t) => FS.amTag(t));
    const max = Math.max(ziel, ...werte) * 1.15;
    const diagramm = el("div", { class: "diagramm kachel" }, tage.map((t, i) => el("div", { class: "tag" },
      werte[i] ? el("div", { class: "wert", text: String(werte[i]) }) : null,
      el("div", { class: "saeule" + (werte[i] >= ziel ? " ziel" : ""), style: `height:${(100 * werte[i]) / max}%` }),
      el("div", { text: t === heute ? "heute" : ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"][new Date(t + "T12:00").getDay()] }))),
    el("div", { class: "ziellinie", style: `bottom:calc(${(100 * ziel) / max}% * 0.78 + 26px)` }));
    const zeile = (name, wert, gesamt, text, klasse) => el("div", { class: "zeile" }, el("div", { class: "name", text: name }), balken(wert, gesamt, klasse), el("div", { class: "text", text }));
    const themen = [];
    const mehrereStufen = new Set(sp.vokabeln.map((x) => x.stufe)).size > 1;
    const kats = [];
    for (const x of sp.vokabeln) if (!kats.includes(x.kat)) kats.push(x.kat);
    for (const kat of kats) {
      const karten = sp.vokabeln.filter((x) => x.kat === kat);
      const st = FS.statistik(sp.code, karten);
      themen.push(zeile(mehrereStufen && karten[0].stufe > 1 ? `${kat} · Stufe ${karten[0].stufe}` : kat, st.gesehen, st.gesamt, `${st.gesehen}/${st.gesamt} begonnen · ${st.sicher} sicher`));
    }
    let st = FS.statistik(sp.code, sp.saetze);
    themen.push(zeile("Sätze", st.gesehen, st.gesamt, `${st.gesehen}/${st.gesamt} begonnen · ${st.sicher} sicher`, "blau"));
    const geuebt = sp.dialoge.filter((d) => FS.dialogAnzahl(sp.code, d.id)).length;
    themen.push(zeile("Dialoge", geuebt, sp.dialoge.length, `${geuebt}/${sp.dialoge.length} geübt`, "lila"));
    st = FS.statistik(sp.code, sp.vokabeln.concat(sp.saetze).map((k) => ({ id: "h-" + k.id })));
    themen.push(zeile("Hören", st.gesehen, st.gesamt, `${st.gesehen}/${st.gesamt} gehört · ${st.sicher} sicher`, "blau"));
    if (sp.alphabet.length) {
      st = FS.statistik(sp.code, sp.alphabet);
      themen.push(zeile("Alphabet & Laute", st.gesehen, st.gesamt, `${st.gesehen}/${st.gesamt} begonnen · ${st.sicher} sicher`, "lila"));
    }
    const alle = Inhalte.index.map((s) => {
      const karten = FS.daten.karten[s.code] || {};
      let b = 0, sicher = 0, faellig = 0;
      for (const [id, z] of Object.entries(karten)) {
        if (!/^[vs]-/.test(id)) continue;
        b++; if (z.intervall >= SICHER_AB) sicher++; if (z.faellig <= heute) faellig++;
      }
      const gesamt = s.vokabeln + s.saetze;
      return zeile(`${s.flagge} ${s.name}`, b, gesamt, `${b}/${gesamt} begonnen · ${sicher} sicher · ${faellig} heute fällig`);
    });
    return [kacheln, el("div", { class: "untertitel", text: "Letzte 14 Tage" }), diagramm,
      el("div", { class: "untertitel", text: `${sp.flagge} ${sp.name} – nach Themen` }), el("div", { class: "kachel" }, themen),
      el("div", { class: "untertitel", text: "Alle Sprachen" }), el("div", { class: "kachel" }, alle),
      el("p", { class: "klein gedimmt", text: "Dein Lernstand wird automatisch auf diesem Gerät gespeichert. Unter Einstellungen kannst du ihn sichern oder mit dem PC abgleichen." })];
  };

  // ---------- Eigene Wörter
  Seiten.eigene = function () {
    const sp = App.sp;
    const alle = Inhalte.eigeneAlle();
    const liste = alle[sp.code] || [];
    return [el("div", { class: "knopfreihe voll" }, el("button", { class: "knopf haupt", onclick: () => App.wortBlatt() }, `＋ Neues Wort für ${sp.name}`)),
      liste.length ? el("div", { class: "liste" }, liste.map((w, i) => el("div", { class: "listeneintrag" },
        el("div", { style: "flex:1;min-width:0" }, el("div", { class: "titel", text: w.ziel }), w.aus ? el("div", { class: "aussprache klein", text: w.aus }) : null,
          el("div", { class: "de-text", text: `${w.de}${w.art === "s" ? "  (Satz)" : ""}` })),
        el("button", { class: "knopf klein", "aria-label": "Anhören", onclick: () => Ton.sag(w.ziel) }, "🔊"),
        el("button", { class: "knopf klein", "aria-label": "Löschen", onclick: () => {
          if (!confirm(`„${w.ziel}“ löschen? Der Lernstand dazu bleibt erhalten.`)) return;
          liste.splice(i, 1);
          alle[sp.code] = liste;
          Inhalte.eigeneSpeichern(alle);
          Inhalte.eigeneEinmischen(sp);
          App.zustand = {};
          App.neuZeichnen();
        } }, "🗑"))))
        : el("p", { class: "leer", text: `Du hast für ${sp.name} noch keine eigenen Wörter. Tippe oben auf ＋.` })];
  };

  // ---------- Einstellungen, Sichern, Abgleich
  function lernstandSichern() {
    const daten = Object.assign({}, FS.daten, { eigene_woerter: Inhalte.eigeneAlle() });
    const name = `sprachtrainer-lernstand-${heuteISO()}.json`;
    const datei = new File([JSON.stringify(daten, null, 1)], name, { type: "application/json" });
    if (navigator.canShare && navigator.canShare({ files: [datei] })) {
      navigator.share({ files: [datei], title: "Sprachtrainer-Lernstand" }).catch(() => {});
      return;
    }
    const a = el("a", { href: URL.createObjectURL(datei), download: name });
    document.body.append(a);
    a.click();
    a.remove();
    meldung("Lernstand gespeichert: " + name);
  }
  function lernstandLaden(datei) {
    const leser = new FileReader();
    leser.onload = () => {
      let daten;
      try { daten = JSON.parse(leser.result); if (!daten || typeof daten !== "object" || !daten.karten) throw new Error(); }
      catch (e) { meldung("Das ist keine Sprachtrainer-Datei."); return; }
      const zahl = FS.zusammenfuehren(daten);
      let woerter = 0;
      const alle = Inhalte.eigeneAlle();
      for (const [code, liste] of Object.entries(daten.eigene_woerter || {})) {
        const hier = alle[code] || (alle[code] = []);
        const ids = new Set(hier.map((w) => kartenId(w.art === "s" ? "s" : "v", w.ziel)));
        for (const w of liste) {
          const id = kartenId(w.art === "s" ? "s" : "v", w.ziel || "");
          if (w.de && w.ziel && !ids.has(id)) { hier.push({ art: w.art === "s" ? "s" : "v", de: w.de, ziel: w.ziel, aus: w.aus || "" }); ids.add(id); woerter++; }
        }
      }
      Inhalte.eigeneSpeichern(alle);
      Inhalte.eigeneEinmischen(App.sp);
      App.zustand = {};
      meldung(`Übernommen: ${zahl.neu} neue und ${zahl.aktualisiert} neuere Karten${woerter ? `, ${woerter} eigene Wörter` : ""}.`, 6000);
      App.neuZeichnen();
    };
    leser.readAsText(datei);
  }

  Seiten.einstellungen = function () {
    const sp = App.sp;
    const zahl = (name, min, max) => el("input", { type: "number", min, max, inputmode: "numeric", value: FS.get(name),
      onchange: (e) => { const v = Math.max(min, Math.min(max, Number(e.target.value) || min)); FS.set(name, v); App.zustand = {}; } });
    const schalter = (name) => el("input", { type: "checkbox", checked: !!FS.get(name), onchange: (e) => FS.set(name, e.target.checked) });
    const auswahl = (name, optionen, nachher) => el("select", { onchange: (e) => { FS.set(name, isNaN(Number(e.target.value)) ? e.target.value : Number(e.target.value)); if (nachher) nachher(); } },
      optionen.map(([wert, text]) => el("option", { value: wert, selected: String(FS.get(name)) === String(wert) }, text)));
    const stimmen = Ton.stimmenFuer(sp.sprachcode);
    const gewaehlt = (FS.get("stimmen") || {})[sp.sprachcode] || "";
    const stimmwahl = el("select", { onchange: (e) => { const s = Object.assign({}, FS.get("stimmen")); s[sp.sprachcode] = e.target.value; FS.set("stimmen", s); } },
      el("option", { value: "" }, IOS ? "wie in den iOS-Einstellungen" : "automatisch (beste)"), stimmen.map((v) => el("option", { value: v.name, selected: v.name === gewaehlt }, `${v.name} (${v.lang})`)));
    const datei = el("input", { type: "file", accept: ".json,application/json", hidden: true, onchange: (e) => { if (e.target.files[0]) lernstandLaden(e.target.files[0]); e.target.value = ""; } });
    const zeile = (text, feld) => el("div", { class: "einstellung" }, el("span", { text }), feld);
    return [
      el("div", { class: "kachel" },
        zeile("Tagesziel (Karten pro Tag)", zahl("tagesziel", 5, 300)),
        zeile("Neue Wörter pro Tag", zahl("neue_pro_tag", 0, 100)),
        zeile("Abfragerichtung Karteikarten", auswahl("richtung", [["gemischt", "Gemischt"], ["de-ziel", "Deutsch → Fremdsprache"], ["ziel-de", "Fremdsprache → Deutsch"]], () => { App.zustand = {}; })),
        zeile("Automatisch vorlesen", schalter("autoplay")),
        zeile("Aussprache sofort zeigen", schalter("aussprache_zeigen")),
        zeile("Sprechtempo", auswahl("tempo", [[0.7, "langsam"], [0.9, "normal"], [1.05, "flott"]])),
        zeile(`Stimme für ${sp.name}`, stimmwahl),
        el("div", { class: "knopfreihe" }, el("button", { class: "knopf klein", onclick: () => Ton.sag(sp.vokabeln[0] ? sp.vokabeln[0].ziel : "") }, "🔊 Stimme testen"))),
      el("p", { class: "klein gedimmt", text: IOS
        ? `Kein Ton? Lautlos-Schalter seitlich am iPhone ausschalten und lauter stellen. Bessere Stimmen: iOS-Einstellungen → Bedienungshilfen → Gesprochene Inhalte → Stimmen → ${sp.name} → eine „Erweitert“- oder „Premium“-Stimme laden.`
        : stimmen.length
          ? "Tipp: Auf iPhone/iPad klingen die „Erweitert“- bzw. „Premium“-Stimmen viel natürlicher (iOS-Einstellungen → Bedienungshilfen → Gesprochene Inhalte → Stimmen)."
          : `Auf diesem Gerät ist keine Stimme für ${sp.name} installiert.` }),
      el("div", { class: "untertitel", text: "Lernstand sichern und mit dem PC abgleichen" }),
      el("div", { class: "kachel" },
        el("p", { class: "klein", text: "„Sichern“ erzeugt eine Datei mit deinem Lernstand und deinen eigenen Wörtern (z. B. per AirDrop oder in „Dateien“ ablegen). „Übernehmen“ liest eine Datei vom PC oder einem anderen Gerät ein – pro Karte gewinnt der neuere Stand, nichts geht verloren." }),
        el("div", { class: "knopfreihe voll" },
          el("button", { class: "knopf", onclick: lernstandSichern }, "💾 Sichern"),
          el("button", { class: "knopf", onclick: () => datei.click() }, "📥 Übernehmen")), datei),
    ];
  };

  // ---------- Mehr (auf dem iPhone) und Hilfe
  Seiten.mehr = function () {
    const punkt = (ziel, symbol, text, unter) => el("a", { class: "listeneintrag", href: "#" + ziel },
      el("span", { style: "font-size:24px", text: symbol }), el("div", {}, el("div", { class: "titel", text }), el("div", { class: "klein gedimmt", text: unter })), el("span", { class: "pfeil", text: "›" }));
    return el("div", { class: "liste" },
      punkt("alphabet", "🔤", "Alphabet & Laute", "Schrift und besondere Laute üben"),
      punkt("grammatik", "📘", "Grammatik", "Spickzettel mit Beispielen zum Anhören"),
      punkt("statistik", "📊", "Statistik", "Lernserie, Tagesziel, Fortschritt"),
      punkt("eigene", "➕", "Eigene Wörter", "Wörter und Sätze hinzufügen oder löschen"),
      punkt("einstellungen", "⚙️", "Einstellungen", "Tagesziel, Stimme, Lernstand sichern"),
      punkt("hilfe", "ℹ️", "Hilfe", "Aussprache lesen, App installieren"));
  };
  Seiten.hilfe = function () {
    const sp = App.sp;
    return [el("div", { class: "untertitel", text: `So liest du die blaue Aussprache-Zeile (${sp.name})` }),
      el("div", { class: "kachel legende" }, sp.legende.split(" · ").map((t) => el("div", { text: "• " + t }))),
      el("div", { class: "untertitel", text: "Als App auf den Home-Bildschirm" }),
      el("div", { class: "kachel" },
        el("p", { text: "iPhone/iPad: Diese Seite in Safari öffnen → unten (iPad: oben) auf das Teilen-Symbol □↑ tippen → „Zum Home-Bildschirm“ → „Hinzufügen“." }),
        el("p", { text: "Danach startet der Sprachtrainer wie eine App – auch ohne Internet. Dein Lernstand bleibt auf dem Gerät." })),
      el("div", { class: "untertitel", text: "Bedienung" }),
      el("div", { class: "kachel" },
        el("p", { text: "Karteikarten: Aufdecken, dann ehrlich bewerten. „Nochmal“ kommt gleich wieder, „Leicht“ erst in einigen Tagen." }),
        el("p", { text: "🎙 Nachsprechen nimmt dich auf, „Vergleichen“ spielt erst das Original und dann dich." }),
        el("p", { text: "Mit Tastatur (iPad): Leertaste = aufdecken, 1–4 = bewerten, P = anhören, L = langsam." }))];
  };

  // =====================================================================  Los geht's
  window.Sprachtrainer = { pruefen, kartenId, FS, aehnlichkeit, unterschiedeHTML, sprechtext, App };
  App.start();
})();
