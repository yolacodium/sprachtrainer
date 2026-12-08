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

  // =====================================================================  Sprache der Oberfläche
  // Die Texte stehen im Code auf Deutsch. EN enthält die englische Fassung; {0}, {1} … sind Platzhalter.
  let UI = "de";
  const EN = {
    // Antworten prüfen
    "Keine Antwort eingegeben.": "No answer entered.",
    "In Umschrift verglichen (nur ungefähr).": "Compared in Latin letters (only roughly).",
    "Bitte in der Schrift der Sprache antworten.": "Please answer in the language's own script.",
    "In Umschrift verglichen (nur ungefähr, Töne zählen nicht).": "Compared in Latin letters (only roughly, tones don't count).",
    "Richtig, achte nur auf die Akzente.": "Correct – just mind the accents.",
    "Fast! Vergleiche genau mit der Lösung.": "Almost! Compare carefully with the answer.",
    "gleich nochmal": "again soon", "morgen": "tomorrow", "in {0} Tagen": "in {0} days",
    "in 1 Monat": "in 1 month", "in {0} Monaten": "in {0} months",
    "Nochmal": "Again", "Schwer": "Hard", "Gut": "Good", "Leicht": "Easy",
    "Speichern hat nicht geklappt – ist der Speicher voll?": "Saving failed – is the storage full?",
    // Ton
    "Kein Ton? Lautlos-Schalter am iPhone aus und lauter stellen. Hilft das nicht: iOS-Einstellungen → Bedienungshilfen → Gesprochene Inhalte → Stimmen → Sprache → eine Stimme laden.":
      "No sound? Turn off the silent switch on your iPhone and turn the volume up. If that doesn't help: iOS Settings → Accessibility → Spoken Content → Voices → language → download a voice.",
    "Kein Ton? Lautstärke prüfen. Für diese Sprache ist vielleicht keine Stimme installiert (Einstellungen → Stimme).":
      "No sound? Check the volume. There may be no voice installed for this language (Settings → Voice).",
    "Dieser Browser kann nicht vorlesen.": "This browser can't read text aloud.",
    "⇄ Vergleichen": "⇄ Compare", "🎙 Nachsprechen": "🎙 Repeat", "⏹ Stopp": "⏹ Stop",
    "Das war deine Aufnahme. „Vergleichen“ spielt erst das Original, dann dich.": "That was your recording. “Compare” plays the original first, then you.",
    "🎙 Aufnahme läuft – sprich nach und tippe dann auf Stopp.": "🎙 Recording – repeat it, then tap Stop.",
    "Kein Zugriff aufs Mikrofon. Bitte in den Einstellungen erlauben.": "No access to the microphone. Please allow it in Settings.",
    "🔊 Anhören": "🔊 Listen", "🐢 Langsam": "🐢 Slow", "Heute {0}/{1}": "Today {0}/{1}",
    // Bereiche
    "Karten": "Cards", "Sätze": "Sentences", "Hören": "Listening", "Dialoge": "Dialogues", "Alphabet": "Alphabet",
    "Grammatik": "Grammar", "Statistik": "Progress", "Eigene Wörter": "My words", "Einstellungen": "Settings", "Mehr": "More",
    "Karteikarten": "Flashcards", "Alphabet & Laute": "Alphabet & sounds", "Hilfe": "Help",
    "kyrillisch oder in Umschrift, z. B. privet": "Cyrillic or Latin letters, e.g. privet",
    "chinesisch oder Pinyin ohne Töne, z. B. ni hao": "Chinese characters or pinyin without tones, e.g. ni hao",
    "japanisch oder in Umschrift, z. B. konnichiwa": "Japanese or romaji, e.g. konnichiwa",
    "koreanisch oder in Umschrift, z. B. annyeonghaseyo": "Korean or romanized, e.g. annyeonghaseyo",
    // Rahmen, Sprachwahl, eigenes Wort
    "Die Lerninhalte konnten nicht geladen werden. Bitte einmal mit Internet öffnen.": "The lessons couldn't be loaded. Please open the app once while online.",
    "Sprache wählen": "Choose a language", "Eigenes Wort hinzufügen": "Add your own word", "Bereiche": "Sections",
    "{0} Wörter": "{0} words",
    "Wort (Karteikarten)": "Word (flashcards)", "Satz (Sätze-Training)": "Sentence (sentence training)",
    "z. B. Katze": "e.g. cat", "auf {0}": "in {0}", "wie man es ausspricht (freiwillig)": "how to pronounce it (optional)",
    "Bitte Deutsch und die Fremdsprache ausfüllen.": "Please fill in both English and the foreign language.",
    "„{0}“ gibt es schon.": "“{0}” is already there.",
    "✓ „{0}“ gespeichert – kommt gleich dran. Du kannst direkt das nächste eingeben.": "✓ “{0}” saved – it comes up next. You can enter the next one right away.",
    "Eigenes Wort für {0}": "Your own word for {0}", "Art": "Type", "Deutsch": "English", "Aussprache": "Pronunciation",
    "Tipp: Wörter in fremder Schrift kannst du aus einem Wörterbuch kopieren und hier einfügen.": "Tip: you can copy words in a foreign script from a dictionary and paste them here.",
    "🔊 Probehören": "🔊 Preview", "Schließen": "Close", "Speichern": "Save",
    "Alle eigenen Wörter ansehen oder löschen →": "See or delete all your words →",
    // Karteikarten
    "Alle Themen": "All topics", "{0} · Stufe {1}": "{0} · Level {1}",
    "Noch {0} · {1}/{2} begonnen · {3} sicher": "{0} left · {1}/{2} started · {3} learned",
    "Für heute geschafft! 🎉": "Done for today! 🎉",
    "Die nächsten Wiederholungen kommen, wenn sie fällig sind.": "Your next reviews show up when they are due.",
    "Du hast schon alle Wörter hier angefangen. Eigene fügst du mit ＋ hinzu.": "You have already started all the words here. Add your own with ＋.",
    "➕ 10 neue Karten": "➕ 10 new cards", "Eigenes Wort": "My word", "Neu · {0}": "New · {0}",
    "Was heißt das auf Deutsch?": "What does this mean in English?", "Wie heißt das auf {0}?": "How do you say this in {0}?",
    "Aufdecken": "Show answer",
    // Sätze
    "Deutsch → {0} (tippen)": "English → {0} (type)", "{0} → Deutsch (verstehen)": "{0} → English (understand)",
    "Noch {0} · {1}/{2} begonnen": "{0} left · {1}/{2} started",
    "Für heute alle Sätze geschafft! 🎉": "All sentences done for today! 🎉",
    "Du hast schon alle Sätze angefangen.": "You have already started all the sentences.", "➕ 5 neue Sätze": "➕ 5 new sentences",
    "Übersetze {0}:": "Translate into {0}:", "Was bedeutet dieser Satz?": "What does this sentence mean?",
    "Deine Übersetzung …": "Your translation …", "Deine Übersetzung auf Deutsch …": "Your translation in English …",
    "Deutsche Übersetzungen können unterschiedlich klingen – bewerte dich ruhig selbst.": "There are many ways to say it in English – feel free to grade yourself.",
    "✓ Richtig!": "✓ Correct!", "≈ Fast richtig": "≈ Almost right", "Die Lösung:": "The answer:", "✗ Noch nicht ganz": "✗ Not quite",
    "Abweichungen: ": "Differences: ", "Gelb umrandet = Vorschlag. Du kannst selbst wählen.": "Yellow outline = suggestion. You can pick any.",
    "Weiß ich nicht": "I don't know", "Prüfen": "Check",
    // Hören
    "Wörter": "Words", "Noch {0} · {1}/{2} gehört": "{0} left · {1}/{2} heard", "Für heute alles gehört! 🎉": "All done listening for today! 🎉",
    "➕ 10 neue dazu": "➕ 10 more", "Hör gut zu – was bedeutet das?": "Listen carefully – what does it mean?",
    "Dieser Browser kann leider nicht vorlesen.": "Sorry, this browser can't read text aloud.", "Nochmal anhören": "Listen again",
    "✗ Gemeint war: {0}": "✗ It was: {0}", " · kommt {0} wieder": " · back {0}", " · kommt gleich nochmal": " · coming again soon",
    "Tippe auf 🔊 zum Anhören.": "Tap 🔊 to listen.", "Weiter": "Next",
    // Dialoge
    "So übst du: 1. ganz anhören · 2. jede Zeile mit 🎙 nachsprechen · 3. Rollenspiel – du sprichst eine Rolle.":
      "How to practice: 1. listen to the whole dialogue · 2. repeat each line with 🎙 · 3. role play – you speak one part.",
    "{0} Zeilen": "{0} lines", "{0}× geübt": "practiced {0}×", "noch nicht geübt": "not practiced yet",
    "Anhören": "Listen", "Langsam": "Slow", "Nachsprechen": "Repeat", "Erst das Original, dann du …": "First the original, then you …",
    "🎙 Aufnahme läuft – sprich die markierte Zeile und tippe auf ⏹.": "🎙 Recording – say the highlighted line, then tap ⏹.",
    "🎤 Du bist dran – sprich die gelbe Zeile!": "🎤 Your turn – say the yellow line!", "So klingt es richtig:": "This is how it sounds:",
    "Hör zu …": "Listen …", "Rollenspiel geschafft! Dialog jetzt {0}× geübt. 👏": "Role play done! Dialogue practiced {0}× now. 👏",
    "Ich spreche A": "I speak A", "Ich spreche B": "I speak B", "‹ Alle Dialoge": "‹ All dialogues",
    "▶ Ganz anhören": "▶ Play all", "🎭 Rollenspiel": "🎭 Role play", "„{0}“ ist jetzt {1}× geübt.": "“{0}” practiced {1}× now.",
    "✓ Als geübt zählen": "✓ Mark as practiced",
    // Alphabet
    "Für diese Sprache gibt es keine Alphabet-Übung.": "There is no alphabet practice for this language.",
    "Üben": "Practice", "Übersicht": "Overview",
    "Tippe auf ein Zeichen: du hörst das Beispielwort. Blauer Rand = geübt, grüner Rand = sicher.": "Tap a character to hear the example word. Blue outline = practiced, green outline = learned.",
    "Für heute alle Zeichen geübt! 🎉": "All characters practiced for today! 🎉", "➕ 10 neue Zeichen": "➕ 10 new characters",
    "Wie wird das ausgesprochen?": "How is this pronounced?",
    // Grammatik
    "{0} – Grammatik auf einen Blick": "{0} – grammar at a glance",
    "Die wichtigsten Regeln für den Anfang. Bei Beispielen kannst du auf 🔊 tippen.": "The most important rules for beginners. Tap 🔊 next to an example to hear it.",
    // Statistik
    "Lernserie": "Streak", "Tag am Stück": "day in a row", "Tage am Stück": "days in a row", "Lern heute, dann startet sie": "Study today to start one",
    "Heute gelernt": "Studied today", "Wörter & Sätze begonnen": "Words & sentences started", "in allen Sprachen": "in all languages",
    "heute": "today", "{0}/{1} begonnen · {2} sicher": "{0}/{1} started · {2} learned", "{0}/{1} geübt": "{0}/{1} practiced",
    "{0}/{1} gehört · {2} sicher": "{0}/{1} heard · {2} learned",
    "{0}/{1} begonnen · {2} sicher · {3} heute fällig": "{0}/{1} started · {2} learned · {3} due today",
    "Letzte 14 Tage": "Last 14 days", "{0} – nach Themen": "{0} – by topic", "Alle Sprachen": "All languages",
    "Dein Lernstand wird automatisch auf diesem Gerät gespeichert. Unter Einstellungen kannst du ihn sichern oder mit dem PC abgleichen.":
      "Your progress is saved automatically on this device. In Settings you can back it up or sync it with the desktop app.",
    // Eigene Wörter
    "＋ Neues Wort für {0}": "＋ New word for {0}", "  (Satz)": "  (sentence)", "Löschen": "Delete",
    "„{0}“ löschen? Der Lernstand dazu bleibt erhalten.": "Delete “{0}”? Your progress for it is kept.",
    "Du hast für {0} noch keine eigenen Wörter. Tippe oben auf ＋.": "You have no words of your own for {0} yet. Tap ＋ at the top.",
    // Sichern und Abgleich
    "Sprachtrainer-Lernstand": "Sprachtrainer progress", "Lernstand gespeichert: {0}": "Progress saved: {0}",
    "Das ist keine Sprachtrainer-Datei.": "This is not a Sprachtrainer file.",
    "Übernommen: {0} neue und {1} neuere Karten": "Imported: {0} new and {1} newer cards", ", {0} eigene Wörter": ", {0} words of your own",
    // Einstellungen
    "Tagesziel (Karten pro Tag)": "Daily goal (cards per day)", "Neue Wörter pro Tag": "New words per day",
    "Abfragerichtung Karteikarten": "Flashcard direction", "Gemischt": "Mixed",
    "Deutsch → Fremdsprache": "English → foreign language", "Fremdsprache → Deutsch": "Foreign language → English",
    "Automatisch vorlesen": "Read aloud automatically", "Aussprache sofort zeigen": "Show pronunciation right away",
    "Sprechtempo": "Speaking speed", "langsam": "slow", "normal": "normal", "flott": "fast", "Stimme für {0}": "Voice for {0}",
    "wie in den iOS-Einstellungen": "as set in iOS Settings", "automatisch (beste)": "automatic (best)", "🔊 Stimme testen": "🔊 Test voice",
    "Kein Ton? Lautlos-Schalter seitlich am iPhone ausschalten und lauter stellen. Bessere Stimmen: iOS-Einstellungen → Bedienungshilfen → Gesprochene Inhalte → Stimmen → {0} → eine „Erweitert“- oder „Premium“-Stimme laden.":
      "No sound? Turn off the silent switch on the side of your iPhone and turn the volume up. Better voices: iOS Settings → Accessibility → Spoken Content → Voices → {0} → download an “Enhanced” or “Premium” voice.",
    "Tipp: Auf iPhone/iPad klingen die „Erweitert“- bzw. „Premium“-Stimmen viel natürlicher (iOS-Einstellungen → Bedienungshilfen → Gesprochene Inhalte → Stimmen).":
      "Tip: on iPhone/iPad the “Enhanced” and “Premium” voices sound much more natural (iOS Settings → Accessibility → Spoken Content → Voices).",
    "Auf diesem Gerät ist keine Stimme für {0} installiert.": "There is no voice for {0} installed on this device.",
    "Lernstand sichern und mit dem PC abgleichen": "Back up your progress and sync with the desktop app",
    "„Sichern“ erzeugt eine Datei mit deinem Lernstand und deinen eigenen Wörtern (z. B. per AirDrop oder in „Dateien“ ablegen). „Übernehmen“ liest eine Datei vom PC oder einem anderen Gerät ein – pro Karte gewinnt der neuere Stand, nichts geht verloren.":
      "“Back up” creates a file with your progress and your own words (save it e.g. via AirDrop or in “Files”). “Import” reads a file from the desktop app or another device – for each card the newer state wins, nothing gets lost.",
    "💾 Sichern": "💾 Back up", "📥 Übernehmen": "📥 Import",
    // Mehr und Hilfe
    "Schrift und besondere Laute üben": "Practice the script and special sounds",
    "Spickzettel mit Beispielen zum Anhören": "Cheat sheet with examples to listen to",
    "Lernserie, Tagesziel, Fortschritt": "Streak, daily goal, progress",
    "Wörter und Sätze hinzufügen oder löschen": "Add or delete words and sentences",
    "Tagesziel, Stimme, App-Sprache, Sichern": "Daily goal, voice, app language, backup",
    "Aussprache lesen, App installieren": "Reading the pronunciation, installing the app",
    "So liest du die blaue Aussprache-Zeile ({0})": "How to read the blue pronunciation line ({0})",
    "Als App auf den Home-Bildschirm": "Add it to your Home Screen as an app",
    "iPhone/iPad: Diese Seite in Safari öffnen → unten (iPad: oben) auf das Teilen-Symbol □↑ tippen → „Zum Home-Bildschirm“ → „Hinzufügen“.":
      "iPhone/iPad: open this page in Safari → tap the Share icon □↑ at the bottom (iPad: at the top) → “Add to Home Screen” → “Add”.",
    "Danach startet der Sprachtrainer wie eine App – auch ohne Internet. Dein Lernstand bleibt auf dem Gerät.":
      "After that, Sprachtrainer opens like an app – even without internet. Your progress stays on the device.",
    "Bedienung": "How to use it",
    "Karteikarten: Aufdecken, dann ehrlich bewerten. „Nochmal“ kommt gleich wieder, „Leicht“ erst in einigen Tagen.":
      "Flashcards: show the answer, then rate yourself honestly. “Again” comes back right away, “Easy” only after a few days.",
    "🎙 Nachsprechen nimmt dich auf, „Vergleichen“ spielt erst das Original und dann dich.":
      "🎙 Repeat records you, “Compare” plays the original first and then you.",
    "Mit Tastatur (iPad): Leertaste = aufdecken, 1–4 = bewerten, P = anhören, L = langsam.":
      "With a keyboard (iPad): Space = show answer, 1–4 = rate, P = listen, L = slow.",
    "App auf Deutsch oder Englisch: oben links auf die Flagge tippen oder in den Einstellungen.":
      "App in English or German: tap the flag at the top left, or go to Settings.",
    // Ton-Test und Aktualisieren
    "Kein Ton? Lautlos-Modus aus und lauter stellen. Hilft das nicht: Einstellungen → 🩺 Ton-Test.":
      "No sound? Turn off silent mode and turn the volume up. If that doesn't help: Settings → 🩺 Sound test.",
    "🩺 Ton-Test": "🩺 Sound test",
    "Kein Ton? Der Ton-Test findet in drei kurzen Schritten heraus, woran es liegt.": "No sound? The sound test finds out why in three quick steps.",
    "🩺 Ton-Test starten": "🩺 Start sound test",
    "Lautstärke hoch, dann nacheinander tippen:": "Turn the volume up, then tap one after the other:",
    "① Wort wie sonst": "① Word as usual", "② Piepton": "② Beep", "③ Wort mit Ton-Trick": "③ Word with sound trick",
    "läuft …": "playing …", "Sprachausgabe gestartet": "speech started", "Sprachausgabe nicht gestartet": "speech did not start",
    "Piepton abgespielt": "beep played", "Piepton blockiert: {0}": "beep blocked: {0}",
    "Was hast du gehört?": "What did you hear?", "Auswerten": "Check result", "Test beenden": "End test",
    "✓ Der Ton funktioniert.": "✓ Sound works.",
    "✓ Behoben: Mit dem Ton-Trick ist die Sprache zu hören. Die App benutzt ihn ab jetzt immer.":
      "✓ Fixed: with the sound trick the speech is audible. The app uses it from now on.",
    "Dein Gerät spielt Töne ab, nur die Sprachausgabe bleibt stumm. Häufigste Ursache ist der Lautlos-Modus (Glocke durchgestrichen): ausschalten (Schalter an der Seite, Aktionstaste oder Kontrollzentrum) und den Test wiederholen. Bleibt es still: iOS-Einstellungen → Bedienungshilfen → Gesprochene Inhalte → Stimmen → {0} → eine Stimme laden.":
      "Your device plays sounds, only the speech stays silent. The most common cause is silent mode (crossed-out bell): turn it off (switch on the side, Action button or Control Center) and run the test again. If it stays silent: iOS Settings → Accessibility → Spoken Content → Voices → {0} → download a voice.",
    "Gar nichts zu hören: Während des Tests die Lauter-Taste drücken, Bluetooth-Kopfhörer prüfen und den Lautlos-Modus ausschalten. Dann den Test wiederholen.":
      "Nothing at all: press the volume-up button during the test, check Bluetooth headphones and turn off silent mode. Then run the test again.",
    "Für die Fehlersuche:": "For troubleshooting:",
    "iPhone-Ton-Trick (stille Begleitspur)": "iPhone sound trick (silent background track)",
    "Home-Bildschirm": "Home Screen", "Browser": "Browser", "Stimmen": "voices",
    "✓ Neue Version geladen.": "✓ New version loaded.", "Version {0}": "Version {0}",
    "Erst mit „🎙 Nachsprechen“ dich selbst aufnehmen – dann spielt „⇄ Vergleichen“ das Original und dich nacheinander.":
      "First record yourself with “🎙 Repeat” – then “⇄ Compare” plays the original and you one after the other.",
    "🔇 Dieser Browser hat keine Stimme für {0}, deshalb bleibt „Anhören“ stumm. Unter Linux fehlt meist das Paket „speech-dispatcher“ (mit „espeak-ng“). Mit Ton geht es im Sprachtrainer-Programm für den PC oder auf dem Handy.":
      "🔇 This browser has no voice for {0}, so “Listen” stays silent. On Linux the package “speech-dispatcher” (with “espeak-ng”) is usually missing. Sound works in the Sprachtrainer desktop app or on your phone.",
    "🔇 Dieser Browser hat keine Stimme für {0}, deshalb bleibt „Anhören“ stumm. Installiere in den Einstellungen deines Geräts eine Stimme für diese Sprache oder nimm einen anderen Browser.":
      "🔇 This browser has no voice for {0}, so “Listen” stays silent. Install a voice for this language in your device settings, or use another browser.",
    "Aufgenommene Stimme (klingt überall gleich)": "Recorded voice (sounds the same everywhere)",
    "📥 Aufnahmen für {0} offline speichern ({1} MB)": "📥 Save recordings for {0} offline ({1} MB)",
    "📥 Speichere Aufnahmen … {0} %": "📥 Saving recordings … {0} %",
    "✓ Aufnahmen für {0} sind offline gespeichert": "✓ Recordings for {0} are saved offline",
    "{0} Aufnahmen konnten nicht geladen werden. Internet prüfen und nochmal tippen.": "{0} recordings could not be loaded. Check your internet connection and tap again.",
    "Dieser Browser kann keine Dateien offline speichern.": "This browser cannot save files offline.",
    "Aufnahme abgespielt": "Recording played", "Aufnahme nicht abgespielt": "Recording did not play",
    "Die Aussprache ist mit Piper-Stimmen aufgenommen (Lizenzen: siehe README auf GitHub). Für eigene Wörter und den Deutschkurs nimmt die App die Stimme des Geräts.":
      "The pronunciation is recorded with Piper voices (licenses: see the README on GitHub). For your own words and the German course the app uses your device's voice.",
  };
  function t(text, ...werte) {
    const s = UI === "en" && EN[text] !== undefined ? EN[text] : text;
    return werte.length ? s.replace(/\{(\d)\}/g, (_, i) => werte[Number(i)]) : s;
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
  // deutsche (privjet) und englische (privyet) Umschrift auf eine gemeinsame Form bringen
  const UMSCHRIFT = [["schtsch", "sh"], ["shch", "sh"], ["tsch", "ch"], ["sch", "sh"], ["zh", "zh"], ["kh", "h"],
    ["tz", "c"], ["ts", "c"], ["ja", "ya"], ["ju", "yu"], ["jo", "e"], ["yo", "e"], ["je", "e"], ["ye", "e"], ["w", "v"], ["j", "i"],
    ["y", "i"], ["'", ""]];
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

  // aussprache: eine Umschrift oder eine Liste (deutsche und englische), es zählt die beste
  function pruefen(eingabe, loesung, aussprache) {
    const a = grundform(eingabe), b = grundform(loesung);
    const umschriften = [].concat(aussprache || []).filter(Boolean);
    if (!a) return ["falsch", 0, t("Keine Antwort eingegeben.")];
    if (a === b) return ["richtig", 1, ""];
    const stufe = (x, hinweis) => [x >= 0.9 ? "richtig" : x >= 0.7 ? "fast" : "falsch", x, hinweis];
    if (kyrillisch(b) && !kyrillisch(a)) {
      const a2 = ersetze(ohneAkzente(a), UMSCHRIFT);
      const b2 = ersetze(lateinAusKyrillisch(b), UMSCHRIFT);
      let x = aehnlichkeit(a2, b2);
      for (const aus of umschriften) {
        const c2 = ersetze(ohneAkzente(grundform(aus.replace(/-/g, ""))), UMSCHRIFT).split("ss").join("s");
        x = Math.max(x, aehnlichkeit(a2.split("ss").join("s"), c2));
      }
      return stufe(x, t("In Umschrift verglichen (nur ungefähr)."));
    }
    if (fremdeSchrift(b) && !fremdeSchrift(a)) {
      if (!umschriften.length) return ["falsch", 0, t("Bitte in der Schrift der Sprache antworten.")];
      const x = Math.max(...umschriften.map((aus) => aehnlichkeit(umschriftAsien(a), umschriftAsien(grundform(aus)))));
      return stufe(x, t("In Umschrift verglichen (nur ungefähr, Töne zählen nicht)."));
    }
    const a2 = ohneAkzente(a), b2 = ohneAkzente(b);
    if (a2 === b2) return ["richtig", 0.98, t("Richtig, achte nur auf die Akzente.")];
    const x = aehnlichkeit(a2, b2);
    if (x >= 0.85) return ["fast", x, t("Fast! Vergleiche genau mit der Lösung.")];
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
    if (tage <= 0) return t("gleich nochmal");
    if (tage === 1) return t("morgen");
    if (tage < 30) return t("in {0} Tagen", tage);
    const m = Math.round(tage / 30);
    return m > 1 ? t("in {0} Monaten", m) : t("in 1 Monat");
  }

  // =====================================================================  Lernstand (wie Fortschritt in lernen.py)
  const SPEICHER = "sprachtrainer-fortschritt";
  const EIGENE = "sprachtrainer-eigene";
  const STANDARD = {
    sprache: "ru", sprache_en: "ru", oberflaeche: "", tagesziel: 20, neue_pro_tag: 10, richtung: "gemischt", satz_richtung: "de-ziel",
    autoplay: true, aussprache_zeigen: true, uebersetzung_zeigen: true, tempo: 0.9, stimmen: {},
    ton_begleitung: false, aufnahmen: true,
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
      catch (e) { meldung(t("Speichern hat nicht geklappt – ist der Speicher voll?")); }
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
    // englische Oberfläche: eigene Fassung der Inhalte (englische Bedeutungen, dazu der Deutschkurs)
    ordner() { return UI === "en" ? "daten/en/" : "daten/"; },
    async indexLaden() { this.index = await (await fetch(this.ordner() + "sprachen.json")).json(); },
    async laden(code) {
      const schluessel = UI + ":" + code;
      if (!this.cache[schluessel]) {
        const d = await (await fetch(`${this.ordner()}${code}.json`)).json();
        d.basisVokabeln = d.vokabeln.map((k) => Object.assign(k, { art: "v" }));
        d.basisSaetze = d.saetze.map((k) => Object.assign(k, { art: "s" }));
        d.alphabet.forEach((z) => { z.art = "a"; });
        d.dialoge.forEach((dd) => { dd.zeilen = dd.zeilen.map(([wer, ziel, aus, de]) => ({ wer, ziel, aus, de })); });
        if (d.ton) d.ton.menge = new Set(d.ton.dateien);
        this.cache[schluessel] = d;
      }
      const d = this.cache[schluessel];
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
        const k = { id, art, de: w.de, ziel: w.ziel, aus: w.aus || "", kat: art === "s" ? t("Sätze") : t("Eigene Wörter"), stufe: 1, eigen: true };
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

  // Zwischenspeicher für die Tondateien – bleibt bei App-Updates erhalten (siehe sw.js)
  const TON_CACHE = "ton-sprachtrainer";

  const Ton = {
    generation: 0, stimmen: [],
    da: "speechSynthesis" in window,
    // Safari spricht erst, nachdem einmal *beim Tippen* gesprochen wurde. Vorher bleibt jede Ansage
    // hängen und blockiert alle späteren – deshalb wird vor dem ersten Tippen nichts automatisch vorgelesen.
    warm: false, echtLaeuft: false, aktuell: null, hinweisGezeigt: false,
    letzte: { gestartet: false, fehler: "" }, // für den Ton-Test: was die letzte Ansage gemacht hat
    stimmenGeladen: false,
    // Hat der Browser eine Stimme für die Sprache? Das iPhone meldet manchmal keine und spricht trotzdem –
    // dort wird deshalb nie „keine Stimme“ angenommen.
    ohneStimme(sprachcode, text) {
      if (text && this.datei(text)) return false;
      if (!this.da) return true;
      if (IOS || !this.stimmenGeladen) return false;
      return !this.stimmenFuer(sprachcode).length;
    },
    ohneStimmeHinweis(name) {
      const linux = /Linux/.test(navigator.userAgent) && !/Android/.test(navigator.userAgent);
      return linux
        ? t("🔇 Dieser Browser hat keine Stimme für {0}, deshalb bleibt „Anhören“ stumm. Unter Linux fehlt meist das Paket „speech-dispatcher“ (mit „espeak-ng“). Mit Ton geht es im Sprachtrainer-Programm für den PC oder auf dem Handy.", name)
        : t("🔇 Dieser Browser hat keine Stimme für {0}, deshalb bleibt „Anhören“ stumm. Installiere in den Einstellungen deines Geräts eine Stimme für diese Sprache oder nimm einen anderen Browser.", name);
    },
    // iPhone-Ton-Trick: Läuft während der Ansage ein (stummes) Audio-Element, gilt die Seite als
    // Medien-Wiedergabe – das ist auch im Lautlos-Modus zu hören. Wird per Ton-Test eingeschaltet.
    begleitung: null,
    begleitungStart() {
      try {
        if (!this.begleitung) { this.begleitung = new Audio(STILLE); this.begleitung.loop = true; this.begleitung.setAttribute("playsinline", ""); }
        const p = this.begleitung.play();
        if (p) p.catch(() => {});
      } catch (e) { /* egal */ }
    },
    begleitungStopp() { try { if (this.begleitung && !this.begleitung.paused) this.begleitung.pause(); } catch (e) { /* egal */ } },
    // Tondateien: alle Wörter, Sätze und Dialogzeilen sind mit den Piper-Stimmen des PC-Programms
    // aufgenommen (werkzeuge/ton_bauen.py). Ein Audio-Element spielt sie auf jedem Gerät gleich ab –
    // auch in Firefox ohne Sprachausgabe und auf dem iPhone im Lautlos-Modus.
    spieler: null, dateiEnde: null, vorgeladen: new Set(),
    datei(text) {
      const ton = App.sp && App.sp.ton;
      if (!ton || !text || !FS.get("aufnahmen")) return "";
      const s = sha1hex(ohneBetonung(text).trim()).slice(0, 12);
      return ton.menge.has(s) ? ton.ordner + s + ".mp3" : "";
    },
    audio() {
      if (!this.spieler) { this.spieler = new Audio(); this.spieler.setAttribute("playsinline", ""); this.spieler.preload = "auto"; }
      return this.spieler;
    },
    vorladen(text) { // die Datei schon holen, während man die Karte liest – dann startet „Anhören“ sofort
      const d = this.datei(text);
      if (d && !this.vorgeladen.has(d)) { this.vorgeladen.add(d); fetch(d).catch(() => this.vorgeladen.delete(d)); }
    },
    dateiSpielen(url, langsam, text) {
      return new Promise((fertig) => {
        const a = this.audio();
        const letzte = this.letzte = { gestartet: false, fehler: "", datei: true };
        let erledigt = false, zeit = 0;
        const ende = (ok) => {
          if (erledigt) return;
          erledigt = true; clearTimeout(zeit);
          if (this.dateiEnde === ende) { this.dateiEnde = null; this.echtLaeuft = false; }
          fertig(ok);
        };
        if (this.dateiEnde) this.dateiEnde(false);
        this.dateiEnde = ende;
        this.echtLaeuft = true;
        a.onplaying = () => { letzte.gestartet = true; };
        a.onended = () => ende(true);
        a.onerror = () => { letzte.fehler = "file " + (a.error ? a.error.code : "?"); ende("fehler"); };
        a.muted = false;
        a.src = url;
        // langsam: wie im PC-Programm etwa 1,6-mal so lang; die Tonhöhe bleibt gleich
        const tempo = langsam ? 0.65 : Math.max(0.75, Math.min(1.25, (Number(FS.get("tempo")) || 0.9) / 0.9));
        a.defaultPlaybackRate = tempo; a.playbackRate = tempo;
        a.preservesPitch = a.mozPreservesPitch = a.webkitPreservesPitch = true;
        zeit = setTimeout(() => ende(true), 6000 + geschaetzteDauer(text) * 3000);
        const p = a.play();
        if (p) p.catch((e) => {
          if (erledigt) return;
          letzte.fehler = (e && e.name) || "play";
          if (e && e.name === "NotAllowedError") { this.keinTon(); ende(false); } else ende("fehler");
        });
      });
    },
    async offlineAnzahl(sp) {
      const ordner = new URL(sp.ton.ordner, location.href).href;
      return (await (await caches.open(TON_CACHE)).keys()).filter((r) => r.url.startsWith(ordner)).length;
    },
    async offlineSpeichern(sp, knopf) {
      if (!window.caches) { meldung(t("Dieser Browser kann keine Dateien offline speichern.")); return; }
      knopf.disabled = true;
      const cache = await caches.open(TON_CACHE);
      const da = new Set((await cache.keys()).map((r) => r.url));
      const fehlt = sp.ton.dateien.map((s) => new URL(sp.ton.ordner + s + ".mp3", location.href).href).filter((u) => !da.has(u));
      let fehler = 0;
      for (let i = 0; i < fehlt.length; i += 8) {
        await Promise.all(fehlt.slice(i, i + 8).map((u) => cache.add(u).catch(() => { fehler++; })));
        knopf.textContent = t("📥 Speichere Aufnahmen … {0} %", Math.round((Math.min(fehlt.length, i + 8) * 100) / fehlt.length));
      }
      knopf.disabled = false;
      if (fehler) { knopf.textContent = t("📥 Aufnahmen für {0} offline speichern ({1} MB)", sp.name, String(sp.ton.mb).replace(".", UI === "en" ? "." : ",")); meldung(t("{0} Aufnahmen konnten nicht geladen werden. Internet prüfen und nochmal tippen.", fehler), 6000); }
      else knopf.textContent = t("✓ Aufnahmen für {0} sind offline gespeichert", sp.name);
    },
    init() {
      // Beim ersten Tippen das Audio-Element freischalten: Das iPhone spielt sonst nur ab, was direkt beim Tippen startet
      const freischalten = () => {
        if (!this.da) this.warm = true;
        const a = this.audio();
        if (this.dateiEnde || !a.paused) return;
        a.src = STILLE;
        const p = a.play();
        if (p) p.catch(() => {});
      };
      for (const art of ["touchend", "click", "keydown"]) document.addEventListener(art, freischalten, { capture: true, passive: true, once: true });
      if (!this.da) return;
      const lade = () => {
        this.stimmen = speechSynthesis.getVoices() || [];
        if (this.stimmen.length) this.stimmenGeladen = true;
      };
      lade();
      if (speechSynthesis.addEventListener) speechSynthesis.addEventListener("voiceschanged", lade);
      // Kommen nach kurzer Zeit keine Stimmen, hat der Browser wohl keine (z. B. Firefox unter Linux ohne speech-dispatcher)
      setTimeout(() => {
        lade();
        if (this.stimmenGeladen) return;
        this.stimmenGeladen = true;
        if (App.sp && this.ohneStimme(App.sp.sprachcode)) App.neuZeichnen();
      }, 1500);
      // Ton auch bei eingeschaltetem Lautlos-Schalter (Safari 16.4+)
      audioSitzung("playback");
      const aufwaermen = () => {
        if (this.warm) return;
        this.warm = true;
        try { speechSynthesis.speak(new SpeechSynthesisUtterance("")); } catch (e) { /* egal */ }
        // Audio-Element beim ersten Tippen freischalten, damit die Begleitspur später starten darf
        if (IOS) { this.begleitungStart(); setTimeout(() => { if (!this.echtLaeuft) this.begleitungStopp(); }, 400); }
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
    // Vorlesen: die aufgenommene Datei, sonst (eigene Wörter, Deutschkurs, offline ohne Datei) die Stimme des Geräts.
    // Der Ton-Trick im Ton-Test (mitTrick) prüft immer die Stimme des Geräts.
    sprich(text, langsam, mitTrick) {
      const datei = !mitTrick && this.datei(text);
      if (!datei) return this.sprichGeraet(text, langsam, mitTrick);
      const gen = this.generation;
      return this.dateiSpielen(datei, langsam, text).then((ok) => {
        if (ok !== "fehler") return ok;
        return gen === this.generation && this.da && !this.ohneStimme(App.sp.sprachcode) ? this.sprichGeraet(text, langsam) : false;
      });
    },
    sprichGeraet(text, langsam, mitTrick) {
      return new Promise((fertig) => {
        if (!this.da || !text) return fertig(false);
        if (this.ohneStimme(App.sp.sprachcode)) { this.letzte = { gestartet: false, fehler: "no-voice" }; meldung(this.ohneStimmeHinweis(App.sp.name), 9000); return fertig(false); }
        const begleiten = mitTrick || (IOS && FS.get("ton_begleitung"));
        const letzte = this.letzte = { gestartet: false, fehler: "" };
        const u = new SpeechSynthesisUtterance(ohneBetonung(text));
        u.lang = App.sp.sprachcode;
        const v = this.stimme(u.lang);
        if (v) u.voice = v;
        u.rate = langsam ? 0.55 : Number(FS.get("tempo")) || 0.9;
        let erledigt = false, gestartet = false;
        const ende = (ok) => {
          if (erledigt) return;
          erledigt = true; clearTimeout(t); clearTimeout(w);
          if (this.aktuell === u) { this.aktuell = null; this.echtLaeuft = false; if (begleiten) this.begleitungStopp(); }
          fertig(ok);
        };
        u.onstart = () => { gestartet = true; letzte.gestartet = true; };
        u.onend = () => ende(true);
        u.onerror = (e) => {
          letzte.fehler = (e && e.error) || "?";
          if (e && e.error && !/interrupted|canceled/.test(e.error)) this.keinTon();
          ende(false);
        };
        const t = setTimeout(() => ende(true), 4000 + geschaetzteDauer(text) * 2500);
        // Startet die Stimme gar nicht, einmal sagen, woran es liegen kann
        const w = setTimeout(() => { if (!gestartet && !erledigt) this.keinTon(); }, 3500);
        this.aktuell = u; // Safari vergisst sonst manchmal die Ansage, bevor sie fertig ist
        this.echtLaeuft = true;
        if (begleiten) this.begleitungStart();
        if (speechSynthesis.paused) speechSynthesis.resume();
        speechSynthesis.speak(u);
      });
    },
    keinTon() {
      if (this.hinweisGezeigt) return;
      this.hinweisGezeigt = true;
      meldung(IOS
        ? t("Kein Ton? Lautlos-Modus aus und lauter stellen. Hilft das nicht: Einstellungen → 🩺 Ton-Test.")
        : t("Kein Ton? Lautstärke prüfen. Für diese Sprache ist vielleicht keine Stimme installiert (Einstellungen → Stimme)."), 10000);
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
      if (!this.da && !this.datei(text)) { this.stopp(); meldung(t("Dieser Browser kann nicht vorlesen.")); return Promise.resolve(false); }
      if (!this.warm) { this.stopp(); return Promise.resolve(false); } // vor dem ersten Tippen nicht automatisch vorlesen
      // Nichts läuft (oder nur eine Datei): sofort abspielen, noch während des Tippens (das verlangt Safari)
      if (!this.echtLaeuft || this.dateiEnde) { this.stopp(); return this.sprich(text, langsam); }
      return this.anhalten().then((weiter) => (weiter ? this.sprich(text, langsam) : false));
    },
    stopp() {
      this.generation++;
      if (this.dateiEnde) { try { this.spieler.pause(); } catch (e) { /* egal */ } this.dateiEnde(false); }
      if (this.da && this.echtLaeuft) { speechSynthesis.cancel(); this.echtLaeuft = false; this.aktuell = null; }
      this.begleitungStopp();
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
    Ton.vorladen(text);
    const vergleich = el("button", { class: "knopf klein" + (Rekorder.hat(text) ? "" : " noch-leer"), disabled: !Rekorder.verfuegbar() }, t("⇄ Vergleichen"));
    const aufnahme = el("button", { class: "knopf klein", disabled: !Rekorder.verfuegbar() }, t("🎙 Nachsprechen"));
    aufnahme.onclick = async () => {
      const frei = Rekorder.entsperren();
      if (Rekorder.laeuft()) {
        await Rekorder.stopp();
        aufnahme.textContent = t("🎙 Nachsprechen");
        aufnahme.classList.remove("aufnahme");
        vergleich.classList.remove("noch-leer");
        meldung(t("Das war deine Aufnahme. „Vergleichen“ spielt erst das Original, dann dich."));
        await frei;
        Rekorder.abspielen();
      } else {
        try {
          await Rekorder.start(text);
          aufnahme.textContent = t("⏹ Stopp");
          aufnahme.classList.add("aufnahme");
          meldung(t("🎙 Aufnahme läuft – sprich nach und tippe dann auf Stopp."), 6000);
        } catch (e) {
          meldung(t("Kein Zugriff aufs Mikrofon. Bitte in den Einstellungen erlauben."), 6000);
        }
      }
    };
    vergleich.onclick = () => {
      if (!Rekorder.hat(text)) {
        meldung(t("Erst mit „🎙 Nachsprechen“ dich selbst aufnehmen – dann spielt „⇄ Vergleichen“ das Original und dich nacheinander."), 6000);
        return;
      }
      Rekorder.entsperren();
      Ton.ablauf([["sprich", text, false], ["pause", 0.4], ["aufnahme"]]);
    };
    reihe.append(
      el("button", { class: "knopf klein", onclick: () => Ton.sag(text) }, t("🔊 Anhören")),
      el("button", { class: "knopf klein", onclick: () => Ton.sag(text, true) }, t("🐢 Langsam")),
      aufnahme, vergleich);
    if (Ton.ohneStimme(App.sp.sprachcode, text)) return [reihe, el("p", { class: "klein gedimmt", text: Ton.ohneStimmeHinweis(App.sp.name) })];
    return reihe;
  }

  function notenLeiste(zustand, vorschlag, beiNote) {
    return el("div", { class: "noten" }, [1, 2, 3, 4].map((n) => el("button", {
      class: `note n${n}${n === vorschlag ? " vorschlag" : ""}`, onclick: () => beiNote(n),
    }, t(NOTEN[n]), el("small", { text: abstandText(FS.naechsterAbstand(zustand, n)[0]) }))));
  }

  function tageszielInfo() {
    const ziel = Number(FS.get("tagesziel")) || 20, n = FS.amTag(heuteISO()), serie = FS.serie();
    return el("span", { class: "rechts" }, t("Heute {0}/{1}", n, ziel), serie ? `  🔥 ${serie}` : "");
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
      // Wer die App schon benutzt hat, behält Deutsch; sonst entscheidet die Sprache des Geräts
      const schonBenutzt = !!FS.daten.einstellungen.sprache || Object.keys(FS.daten.karten).length > 0;
      UI = FS.get("oberflaeche") || (schonBenutzt || /^de\b/i.test(navigator.language || "de") ? "de" : "en");
      Ton.init();
      this.texteSetzen();
      $("#sprachknopf").onclick = () => this.sprachwahl();
      $("#wortknopf").onclick = () => this.wortBlatt();
      $("#blatt-hintergrund").onclick = () => this.blattZu();
      window.addEventListener("hashchange", () => this.zeige());
      document.addEventListener("keydown", (e) => this.taste(e));
      try {
        await Inhalte.indexLaden();
        await this.spracheSetzen(this.gemerkteSprache());
      } catch (e) {
        $("#inhalt").innerHTML = "";
        $("#inhalt").append(el("p", { class: "leer" }, t("Die Lerninhalte konnten nicht geladen werden. Bitte einmal mit Internet öffnen.")));
        return;
      }
      this.aktualisierenEinrichten();
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
      try {
        if (sessionStorage.getItem("sprachtrainer-aktualisiert")) { sessionStorage.removeItem("sprachtrainer-aktualisiert"); meldung(t("✓ Neue Version geladen.")); }
      } catch (e) { /* egal */ }
    },
    // Neue Version: sobald der Service-Worker sie geladen hat, einmal neu laden. Sonst sähe man sie erst
    // beim übernächsten Öffnen. Auch beim Zurückkehren in die App (iPhone schließt sie oft nicht) nachsehen.
    version: "",
    aktualisierenEinrichten() {
      if (window.caches) caches.keys().then((namen) => { const n = namen.find((x) => x.startsWith("sprachtrainer-")); if (n) this.version = n.slice(14); }).catch(() => {});
      if (!("serviceWorker" in navigator) || location.protocol === "file:") return;
      const hatteVersion = !!navigator.serviceWorker.controller;
      let neuGeladen = false;
      navigator.serviceWorker.addEventListener("controllerchange", () => {
        if (!hatteVersion || neuGeladen) return;
        neuGeladen = true;
        try { sessionStorage.setItem("sprachtrainer-aktualisiert", "1"); } catch (e) { /* egal */ }
        location.reload();
      });
      navigator.serviceWorker.register("sw.js").then((reg) => {
        document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") reg.update().catch(() => {}); });
      }).catch(() => {});
    },
    // Beschriftungen, die nicht zu einer Seite gehören (Navigation, Kopfzeile)
    texteSetzen() {
      document.documentElement.lang = UI;
      $("#sprachknopf").setAttribute("aria-label", t("Sprache wählen"));
      $("#wortknopf").setAttribute("aria-label", t("Eigenes Wort hinzufügen"));
      $("#navi").setAttribute("aria-label", t("Bereiche"));
      $("#navi").replaceChildren(...SEITEN.map(([name, symbol, text, art]) => el("a", {
        href: "#" + name, class: art || "", "data-seite": name,
      }, el("span", { class: "symbol", text: symbol }), el("span", { text: t(text) }))));
    },
    // jede Oberfläche merkt sich ihren eigenen Kurs (Englisch gibt es nur auf Deutsch, Deutsch nur auf Englisch)
    gemerkteSprache() {
      const code = FS.get(UI === "en" ? "sprache_en" : "sprache");
      return Inhalte.index.some((s) => s.code === code) ? code : Inhalte.index[0].code;
    },
    async oberflaecheSetzen(ui) {
      if (ui === UI) return;
      const vorher = UI;
      UI = ui;
      try {
        await Inhalte.indexLaden();
        await this.spracheSetzen(this.gemerkteSprache());
      } catch (e) {
        UI = vorher;
        meldung(t("Die Lerninhalte konnten nicht geladen werden. Bitte einmal mit Internet öffnen."));
        return;
      }
      FS.set("oberflaeche", ui);
      this.texteSetzen();
      this.zeige();
    },
    async spracheSetzen(code) {
      Ton.stopp();
      Rekorder.abbrechen();
      this.sp = await Inhalte.laden(code);
      FS.set(UI === "en" ? "sprache_en" : "sprache", code);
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
      $("#seitentitel").textContent = t(TITEL[this.seite]);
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
      this.blattAuf(el("h2", { text: t("Sprache wählen") }), el("div", { class: "liste sprachliste" }, Inhalte.index.map((s) =>
        el("button", {
          class: "listeneintrag" + (this.sp && s.code === this.sp.code ? " aktiv" : ""),
          onclick: async () => { this.blattZu(); await this.spracheSetzen(s.code); },
        }, el("span", { text: `${s.flagge}  ${s.name}`, class: "titel" }),
        el("span", { class: "pfeil klein gedimmt", text: t("{0} Wörter", s.vokabeln) })))),
      el("div", { class: "untertitel", text: "🌐 Sprache der App · App language" }), this.oberflaecheWahl(() => this.blattZu()));
    },
    // Umschalter Deutsch/English (im Sprach-Blatt und in den Einstellungen)
    oberflaecheWahl(vorher) {
      return el("div", { class: "knopfreihe voll" }, [["de", "🇩🇪 Deutsch"], ["en", "🇬🇧 English"]].map(([ui, text]) =>
        el("button", { class: "knopf" + (UI === ui ? " haupt" : ""), "aria-pressed": UI === ui ? "true" : "false",
          lang: ui, onclick: () => { if (vorher) vorher(); this.oberflaecheSetzen(ui); } }, text)));
    },
    wortBlatt() {
      const sp = this.sp;
      const art = el("select", {}, el("option", { value: "v" }, t("Wort (Karteikarten)")), el("option", { value: "s" }, t("Satz (Sätze-Training)")));
      const de = el("input", { type: "text", placeholder: t("z. B. Katze"), autocomplete: "off" });
      const ziel = el("input", { type: "text", placeholder: t("auf {0}", sp.name), autocomplete: "off", autocapitalize: "off" });
      const aus = el("input", { type: "text", placeholder: t("wie man es ausspricht (freiwillig)"), autocomplete: "off", autocapitalize: "off" });
      const info = el("p", { class: "klein" });
      const speichern = () => {
        const w = { art: art.value, de: de.value.trim(), ziel: ziel.value.trim(), aus: aus.value.trim() };
        if (!w.de || !w.ziel) { info.textContent = t("Bitte Deutsch und die Fremdsprache ausfüllen."); return; }
        const id = kartenId(w.art, w.ziel);
        if (sp.vokabeln.concat(sp.saetze).some((k) => k.id === id)) { info.textContent = t("„{0}“ gibt es schon.", w.ziel); return; }
        const alle = Inhalte.eigeneAlle();
        (alle[sp.code] = alle[sp.code] || []).push(w);
        Inhalte.eigeneSpeichern(alle);
        Inhalte.eigeneEinmischen(sp);
        this.zustand = {};
        info.textContent = t("✓ „{0}“ gespeichert – kommt gleich dran. Du kannst direkt das nächste eingeben.", w.ziel);
        de.value = ziel.value = aus.value = "";
        de.focus();
        this.neuZeichnen(true);
      };
      this.blattAuf(el("h2", { text: t("Eigenes Wort für {0}", `${sp.flagge} ${sp.name}`) }), el("div", { class: "formular" },
        el("label", {}, t("Art"), art), el("label", {}, t("Deutsch"), de), el("label", {}, sp.name, ziel), el("label", {}, t("Aussprache"), aus),
        el("p", { class: "klein gedimmt" }, t("Tipp: Wörter in fremder Schrift kannst du aus einem Wörterbuch kopieren und hier einfügen.")),
        info,
        el("div", { class: "knopfreihe voll" },
          el("button", { class: "knopf", onclick: () => Ton.sag(ziel.value.trim()) }, t("🔊 Probehören")),
          el("button", { class: "knopf", onclick: () => this.blattZu() }, t("Schließen")),
          el("button", { class: "knopf haupt", onclick: speichern }, t("Speichern"))),
        el("a", { href: "#eigene", class: "klein", onclick: () => this.blattZu() }, t("Alle eigenen Wörter ansehen oder löschen →"))));
      setTimeout(() => de.focus(), 50);
    },
  };

  function info(text) { return el("div", { class: "infozeile" }, el("span", { text }), tageszielInfo()); }

  function ueberschrift(sp) {
    if (UI === "en") return sp.name;
    return sp.name.endsWith("isch") ? `ins ${sp.name.slice(0, -4)}ische` : `ins ${sp.name}`;
  }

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
      el("option", { value: "" }, t("Alle Themen")),
      kats.map((kat) => {
        const stufe = sp.vokabeln.find((x) => x.kat === kat).stufe;
        return el("option", { value: kat, selected: kat === Z.thema }, mehrereStufen && stufe > 1 ? t("{0} · Stufe {1}", kat, stufe) : kat);
      }));
    const kopf = el("div", { class: "infozeile" }, themaWahl, el("span", { text: t("Noch {0} · {1}/{2} begonnen · {3} sicher", s.rest, st.gesehen, st.gesamt, st.sicher) }), tageszielInfo());
    if (!k) {
      return [kopf, el("div", { class: "karte" }, el("div", { class: "frage", text: t("Für heute geschafft! 🎉") }),
        el("div", { class: "hinweis", text: t("Die nächsten Wiederholungen kommen, wenn sie fällig sind.") })),
      el("div", { class: "knopfreihe" }, el("button", { class: "knopf haupt", onclick: () => {
        if (!s.mehrNeue(10)) meldung(t("Du hast schon alle Wörter hier angefangen. Eigene fügst du mit ＋ hinzu."));
        App.neuZeichnen();
      } }, t("➕ 10 neue Karten")))];
    }
    const zustand = FS.zustand(sp.code, k.id);
    let kat = k.eigen ? t("Eigenes Wort") : k.stufe > 1 ? t("{0} · Stufe {1}", k.kat, k.stufe) : k.kat;
    if (!zustand) kat = t("Neu · {0}", kat);
    const zielSeite = Z.richtung === "ziel-de";
    const karte = el("div", { class: "karte" }, el("div", { class: "kategorie", text: kat }),
      el("div", { class: "hinweis", text: zielSeite ? t("Was heißt das auf Deutsch?") : t("Wie heißt das auf {0}?", sp.name) }),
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
      : el("div", { class: "knopfreihe voll" }, el("button", { class: "knopf haupt", onclick: aufdecken }, t("Aufdecken")));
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
      el("option", { value: "de-ziel", selected: richtung === "de-ziel" }, t("Deutsch → {0} (tippen)", sp.name)),
      el("option", { value: "ziel-de", selected: richtung === "ziel-de" }, t("{0} → Deutsch (verstehen)", sp.name)));
    const kopf = el("div", { class: "infozeile" }, wahl, el("span", { text: t("Noch {0} · {1}/{2} begonnen", s.rest, st.gesehen, st.gesamt) }), tageszielInfo());
    if (!k) {
      return [kopf, el("div", { class: "karte" }, el("div", { class: "frage-satz", text: t("Für heute alle Sätze geschafft! 🎉") })),
        el("div", { class: "knopfreihe" }, el("button", { class: "knopf haupt", onclick: () => {
          if (!s.mehrNeue(5)) meldung(t("Du hast schon alle Sätze angefangen."));
          App.neuZeichnen();
        } }, t("➕ 5 neue Sätze")))];
    }
    const deZiel = richtung === "de-ziel";
    const karte = el("div", { class: "karte" },
      el("div", { class: "hinweis", text: deZiel ? t("Übersetze {0}:", ueberschrift(sp)) : t("Was bedeutet dieser Satz?") }),
      el("div", { class: "frage-satz", text: deZiel ? k.de : k.ziel }));
    if (!deZiel && k.aus && (FS.get("aussprache_zeigen") || Z.ergebnis)) karte.append(el("div", { class: "aussprache", text: k.aus }));
    const feld = el("input", {
      type: "text", class: "eingabe", value: Z.eingabe || "", disabled: !!Z.ergebnis, autocomplete: "off", autocapitalize: "off", spellcheck: "false",
      placeholder: deZiel ? t("Deine Übersetzung …") + (UMSCHRIFT_TIPP[sp.code] ? ` (${t(UMSCHRIFT_TIPP[sp.code])})` : "") : t("Deine Übersetzung auf Deutsch …"),
      onkeydown: (e) => { if (e.key === "Enter") { e.preventDefault(); pruefe(false); } },
    });
    karte.append(feld);
    function pruefe(weissNicht) {
      const eingabe = weissNicht ? "" : feld.value.trim();
      Z.eingabe = eingabe;
      const [loesung, aus] = deZiel ? [k.ziel, k.aus] : [k.de, ""];
      let [ergebnis, , hinweis] = pruefen(eingabe, loesung, deZiel ? [k.aus, k.aus_de] : "");
      if (!eingabe) { ergebnis = "falsch"; hinweis = ""; }
      if (!deZiel && eingabe) hinweis = t("Deutsche Übersetzungen können unterschiedlich klingen – bewerte dich ruhig selbst.");
      Z.ergebnis = { ergebnis, hinweis, loesung, aus, leer: !eingabe, markiert: eingabe && ergebnis !== "richtig" && deZiel ? unterschiedeHTML(eingabe, loesung) : "" };
      Z.vorschlag = vorgeschlageneNote(ergebnis);
      Z.vorlesen = true;
      feld.blur();
      App.neuZeichnen();
    }
    if (Z.ergebnis) {
      const e = Z.ergebnis;
      const texte = { richtig: t("✓ Richtig!"), fast: t("≈ Fast richtig"), falsch: e.leer ? t("Die Lösung:") : t("✗ Noch nicht ganz") };
      karte.append(el("div", { class: e.leer ? "fast" : e.ergebnis, text: texte[e.ergebnis] }), el("div", { class: "antwort-satz", text: e.loesung }));
      if (e.aus) karte.append(el("div", { class: "aussprache", text: e.aus }));
      if (e.markiert) karte.append(el("div", { class: "de-text", html: t("Abweichungen: ") + e.markiert }));
      if (e.hinweis) karte.append(el("div", { class: "gedimmt klein", text: e.hinweis }));
      if (Z.vorlesen && FS.get("autoplay")) { Z.vorlesen = false; Ton.sag(k.ziel); }
    } else if (!deZiel && Z.vorlesen && FS.get("autoplay")) { Z.vorlesen = false; Ton.sag(k.ziel); }
    const unten = Z.ergebnis
      ? el("div", {}, notenLeiste(FS.zustand(sp.code, k.id), Z.vorschlag, (n) => { s.bewertet(n); App.neuZeichnen(); }),
        el("p", { class: "klein gedimmt", style: "text-align:center", text: t("Gelb umrandet = Vorschlag. Du kannst selbst wählen.") }))
      : el("div", { class: "knopfreihe voll" }, el("button", { class: "knopf", onclick: () => pruefe(true) }, t("Weiß ich nicht")),
        el("button", { class: "knopf haupt", onclick: () => pruefe(false) }, t("Prüfen")));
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
      el("option", { value: "v", selected: Z.art === "v" }, t("Wörter")), el("option", { value: "s", selected: Z.art === "s" }, t("Sätze")));
    const kopf = el("div", { class: "infozeile" }, wahlArt, el("span", { text: t("Noch {0} · {1}/{2} gehört", s.rest, st.gesehen, st.gesamt) }), tageszielInfo());
    if (!k) {
      return [kopf, el("div", { class: "karte" }, el("div", { class: "frage-satz", text: t("Für heute alles gehört! 🎉") })),
        el("div", { class: "knopfreihe" }, el("button", { class: "knopf haupt", onclick: () => { s.mehrNeue(10); App.neuZeichnen(); } }, t("➕ 10 neue dazu")))];
    }
    if (neu !== true && Z.vorlesen && Z.gewaehlt === null) { Z.vorlesen = false; Ton.sag(k.ziel); }
    const karte = el("div", { class: "karte" },
      el("div", { class: "hinweis", text: !Ton.da && !Ton.datei(k.ziel) ? t("Dieser Browser kann leider nicht vorlesen.") : Ton.ohneStimme(sp.sprachcode, k.ziel) ? Ton.ohneStimmeHinweis(sp.name) : t("Hör gut zu – was bedeutet das?") }),
      el("button", { class: "riesig", "aria-label": t("Nochmal anhören"), onclick: () => Ton.sag(k.ziel) }, "🔊"),
      el("button", { class: "knopf klein", onclick: () => Ton.sag(k.ziel, true) }, t("🐢 Langsam")));
    if (Z.gewaehlt !== null) {
      const richtig = Z.optionen[Z.gewaehlt] === k.de;
      karte.append(el("div", { class: richtig ? "richtig" : "falsch", text: (richtig ? t("✓ Richtig!") : t("✗ Gemeint war: {0}", k.de)) + (Z.tage > 0 ? t(" · kommt {0} wieder", abstandText(Z.tage)) : t(" · kommt gleich nochmal")) }),
        el("div", { class: "antwort-satz", text: k.ziel }), k.aus ? el("div", { class: "aussprache", text: k.aus }) : null);
    } else if (neu === true) {
      karte.append(el("div", { class: "gedimmt klein", text: t("Tippe auf 🔊 zum Anhören.") }));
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
      ? el("div", { class: "knopfreihe voll unten-fest" }, el("button", { class: "knopf haupt", onclick: () => { Z.karte = undefined; Z.gewaehlt = null; App.neuZeichnen(); } }, t("Weiter")))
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
      return [el("p", { class: "hinweis", text: t("So übst du: 1. ganz anhören · 2. jede Zeile mit 🎙 nachsprechen · 3. Rollenspiel – du sprichst eine Rolle.") }),
        el("div", { class: "liste" }, sp.dialoge.map((d, i) => {
          const n = FS.dialogAnzahl(sp.code, d.id);
          return el("button", { class: "listeneintrag", onclick: () => { Z.offen = i; App.neuZeichnen(); } },
            el("div", {}, el("div", { class: "titel", text: d.stufe > 1 ? t("{0} · Stufe {1}", d.titel, d.stufe) : d.titel }),
              el("div", { class: "klein gedimmt", text: `${t("{0} Zeilen", d.zeilen.length)} · ${n ? t("{0}× geübt", n) : t("noch nicht geübt")}` })),
            el("span", { class: "pfeil", text: "›" }));
        }))];
    }
    const d = sp.dialoge[Z.offen];
    const ausZeigen = FS.get("aussprache_zeigen"), deZeigen = FS.get("uebersetzung_zeigen");
    const zeilen = d.zeilen.map((z, i) => {
      const knoepfe = el("div", { class: "zeilenknoepfe" },
        el("button", { "aria-label": t("Anhören"), onclick: () => zeileHoeren(i) }, "🔊"),
        el("button", { "aria-label": t("Langsam"), onclick: () => zeileHoeren(i, true) }, "🐢"),
        el("button", { "aria-label": t("Nachsprechen"), class: Z.aufnahmeZeile === i ? "aufnahme" : "", disabled: !Rekorder.verfuegbar(), onclick: () => zeileAufnahme(i) },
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
          meldung(t("Erst das Original, dann du …"));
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
        meldung(t("🎙 Aufnahme läuft – sprich die markierte Zeile und tippe auf ⏹."), 6000);
      } catch (e) { meldung(t("Kein Zugriff aufs Mikrofon. Bitte in den Einstellungen erlauben."), 6000); }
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
          marken.push([i, "dran", t("🎤 Du bist dran – sprich die gelbe Zeile!")], [i, "aktiv", t("So klingt es richtig:")]);
        } else { schritte.push(["sprich", z.ziel, false]); marken.push([i, "aktiv", t("Hör zu …")]); }
        schritte.push(["pause", 0.5]); marken.push([i, null, null]);
      });
      Ton.ablauf(schritte, (n) => { const [i, art, text] = marken[n]; markiere(art ? i : null, art); if (text) meldung(text, 8000); })
        .then((ok) => {
          markiere(null);
          if (ok) { const n = FS.dialogGeuebt(sp.code, d.id, d.zeilen.length); meldung(t("Rollenspiel geschafft! Dialog jetzt {0}× geübt. 👏", n)); }
        });
    }
    const schalter = el("div", { class: "schalter" },
      el("label", {}, el("input", { type: "checkbox", checked: ausZeigen, onchange: (e) => { FS.set("aussprache_zeigen", e.target.checked); App.neuZeichnen(); } }), t("Aussprache")),
      el("label", {}, el("input", { type: "checkbox", checked: deZeigen, onchange: (e) => { FS.set("uebersetzung_zeigen", e.target.checked); App.neuZeichnen(); } }), t("Deutsch")));
    const rolle = el("select", { onchange: (e) => { Z.rolle = e.target.value; } },
      el("option", { value: "A", selected: Z.rolle === "A" }, t("Ich spreche A")), el("option", { value: "B", selected: Z.rolle === "B" }, t("Ich spreche B")));
    return [
      el("div", { class: "infozeile" }, el("button", { class: "knopf klein", onclick: () => { Ton.stopp(); Z.offen = null; App.neuZeichnen(); } }, t("‹ Alle Dialoge")),
        el("b", { text: d.titel })),
      schalter,
      el("div", { class: "knopfreihe" },
        el("button", { class: "knopf haupt klein", onclick: ganz }, t("▶ Ganz anhören")),
        rolle, el("button", { class: "knopf klein", onclick: rollenspiel }, t("🎭 Rollenspiel")),
        el("button", { class: "knopf klein", onclick: () => { Ton.stopp(); markiere(null); } }, "⏹")),
      ...zeilen,
      el("div", { class: "knopfreihe voll" },
        el("button", { class: "knopf", onclick: () => { const n = FS.dialogGeuebt(sp.code, d.id, d.zeilen.length); meldung(t("„{0}“ ist jetzt {1}× geübt.", d.titel, n)); } }, t("✓ Als geübt zählen"))),
    ];
  };
  Tasten.dialoge = (taste) => { if (taste === "Escape") { Ton.stopp(); return true; } return false; };

  // ---------- Alphabet
  Seiten.alphabet = function () {
    const sp = App.sp;
    const Z = App.zustand.alphabet || (App.zustand.alphabet = { reiter: "ueben" });
    if (!sp.alphabet.length) return el("p", { class: "leer", text: t("Für diese Sprache gibt es keine Alphabet-Übung.") });
    const reiter = el("div", { class: "reiter" },
      el("button", { class: Z.reiter === "ueben" ? "aktiv" : "", onclick: () => { Z.reiter = "ueben"; App.neuZeichnen(); } }, t("Üben")),
      el("button", { class: Z.reiter === "uebersicht" ? "aktiv" : "", onclick: () => { Z.reiter = "uebersicht"; App.neuZeichnen(); } }, t("Übersicht")));
    if (Z.reiter === "uebersicht") {
      const gruppen = [];
      for (const z of sp.alphabet) if (!gruppen.includes(z.gruppe)) gruppen.push(z.gruppe);
      return [reiter, el("p", { class: "klein gedimmt", text: t("Tippe auf ein Zeichen: du hörst das Beispielwort. Blauer Rand = geübt, grüner Rand = sicher.") }),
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
    const kopf = el("div", { class: "infozeile" }, el("span", { text: t("Noch {0} · {1}/{2} begonnen · {3} sicher", s.rest, st.gesehen, st.gesamt, st.sicher) }));
    if (!z) {
      return [reiter, kopf, el("div", { class: "karte" }, el("div", { class: "frage-satz", text: t("Für heute alle Zeichen geübt! 🎉") })),
        el("div", { class: "knopfreihe" }, el("button", { class: "knopf haupt", onclick: () => { s.mehrNeue(10); App.neuZeichnen(); } }, t("➕ 10 neue Zeichen")))];
    }
    const zu = FS.zustand(sp.code, z.id);
    const karte = el("div", { class: "karte" }, el("div", { class: "kategorie", text: zu ? z.gruppe : t("Neu · {0}", z.gruppe) }),
      el("div", { class: "hinweis", text: t("Wie wird das ausgesprochen?") }), el("div", { class: "zeichen", text: z.zeichen }));
    if (Z.aufgedeckt) {
      karte.append(el("div", { class: "trenner" }), el("div", { class: "antwort", text: z.laut }),
        z.beispiel ? el("div", { class: "frage-satz", text: z.beispiel }) : null, z.bedeutung ? el("div", { class: "aussprache", text: z.bedeutung }) : null);
    }
    const unten = Z.aufgedeckt
      ? notenLeiste(zu, null, (n) => { s.bewertet(n); App.neuZeichnen(); })
      : el("div", { class: "knopfreihe voll" }, el("button", { class: "knopf haupt", onclick: () => aufdecken() }, t("Aufdecken")));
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
    const teile = [el("h2", { class: "gram-titel", style: "font-size:22px;margin-top:4px", text: t("{0} – Grammatik auf einen Blick", `${sp.flagge} ${sp.name}`) }),
      el("p", { class: "klein gedimmt", text: t("Die wichtigsten Regeln für den Anfang. Bei Beispielen kannst du auf 🔊 tippen.") })];
    for (const zeile of sp.grammatik) {
      if (zeile.startsWith("! ")) teile.push(el("div", { class: "gram-titel", text: zeile.slice(2) }));
      else if (zeile.startsWith("- ")) teile.push(el("div", { class: "gram-punkt", text: "•  " + zeile.slice(2) }));
      else if (zeile.startsWith("> ")) {
        const text = sprechtext(zeile.slice(2), fremd);
        teile.push(el("div", { class: "gram-beispiel" }, el("span", { text: zeile.slice(2) }),
          text ? el("button", { "aria-label": t("Anhören"), onclick: () => Ton.sag(text) }, "🔊") : null));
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
      el("div", { class: "kachel" }, el("div", { class: "klein", text: t("Lernserie") }), el("div", { class: "zahl orange", text: serie ? `${serie} 🔥` : "0" }),
        el("div", { class: "klein gedimmt", text: serie ? (serie === 1 ? t("Tag am Stück") : t("Tage am Stück")) : t("Lern heute, dann startet sie") })),
      el("div", { class: "kachel" }, el("div", { class: "klein", text: t("Heute gelernt") }), el("div", { class: "zahl", text: `${n} / ${ziel}` }), balken(Math.min(n, ziel), ziel, "blau")),
      el("div", { class: "kachel" }, el("div", { class: "klein", text: t("Wörter & Sätze begonnen") }), el("div", { class: "zahl gruen", text: String(begonnen) }),
        el("div", { class: "klein gedimmt", text: t("in allen Sprachen") })));
    const tage = [];
    for (let i = 13; i >= 0; i--) tage.push(plusTage(heute, -i));
    const werte = tage.map((t) => FS.amTag(t));
    const max = Math.max(ziel, ...werte) * 1.15;
    const diagramm = el("div", { class: "diagramm kachel" }, tage.map((tag, i) => el("div", { class: "tag" },
      werte[i] ? el("div", { class: "wert", text: String(werte[i]) }) : null,
      el("div", { class: "saeule" + (werte[i] >= ziel ? " ziel" : ""), style: `height:${(100 * werte[i]) / max}%` }),
      el("div", { text: tag === heute ? t("heute") : (UI === "en" ? ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"] : ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"])[new Date(tag + "T12:00").getDay()] }))),
    el("div", { class: "ziellinie", style: `bottom:calc(${(100 * ziel) / max}% * 0.78 + 26px)` }));
    const zeile = (name, wert, gesamt, text, klasse) => el("div", { class: "zeile" }, el("div", { class: "name", text: name }), balken(wert, gesamt, klasse), el("div", { class: "text", text }));
    const themen = [];
    const mehrereStufen = new Set(sp.vokabeln.map((x) => x.stufe)).size > 1;
    const kats = [];
    for (const x of sp.vokabeln) if (!kats.includes(x.kat)) kats.push(x.kat);
    for (const kat of kats) {
      const karten = sp.vokabeln.filter((x) => x.kat === kat);
      const st = FS.statistik(sp.code, karten);
      themen.push(zeile(mehrereStufen && karten[0].stufe > 1 ? t("{0} · Stufe {1}", kat, karten[0].stufe) : kat, st.gesehen, st.gesamt, t("{0}/{1} begonnen · {2} sicher", st.gesehen, st.gesamt, st.sicher)));
    }
    let st = FS.statistik(sp.code, sp.saetze);
    themen.push(zeile(t("Sätze"), st.gesehen, st.gesamt, t("{0}/{1} begonnen · {2} sicher", st.gesehen, st.gesamt, st.sicher), "blau"));
    const geuebt = sp.dialoge.filter((d) => FS.dialogAnzahl(sp.code, d.id)).length;
    themen.push(zeile(t("Dialoge"), geuebt, sp.dialoge.length, t("{0}/{1} geübt", geuebt, sp.dialoge.length), "lila"));
    st = FS.statistik(sp.code, sp.vokabeln.concat(sp.saetze).map((k) => ({ id: "h-" + k.id })));
    themen.push(zeile(t("Hören"), st.gesehen, st.gesamt, t("{0}/{1} gehört · {2} sicher", st.gesehen, st.gesamt, st.sicher), "blau"));
    if (sp.alphabet.length) {
      st = FS.statistik(sp.code, sp.alphabet);
      themen.push(zeile(t("Alphabet & Laute"), st.gesehen, st.gesamt, t("{0}/{1} begonnen · {2} sicher", st.gesehen, st.gesamt, st.sicher), "lila"));
    }
    const alle = Inhalte.index.map((s) => {
      const karten = FS.daten.karten[s.code] || {};
      let b = 0, sicher = 0, faellig = 0;
      for (const [id, z] of Object.entries(karten)) {
        if (!/^[vs]-/.test(id)) continue;
        b++; if (z.intervall >= SICHER_AB) sicher++; if (z.faellig <= heute) faellig++;
      }
      const gesamt = s.vokabeln + s.saetze;
      return zeile(`${s.flagge} ${s.name}`, b, gesamt, t("{0}/{1} begonnen · {2} sicher · {3} heute fällig", b, gesamt, sicher, faellig));
    });
    return [kacheln, el("div", { class: "untertitel", text: t("Letzte 14 Tage") }), diagramm,
      el("div", { class: "untertitel", text: t("{0} – nach Themen", `${sp.flagge} ${sp.name}`) }), el("div", { class: "kachel" }, themen),
      el("div", { class: "untertitel", text: t("Alle Sprachen") }), el("div", { class: "kachel" }, alle),
      el("p", { class: "klein gedimmt", text: t("Dein Lernstand wird automatisch auf diesem Gerät gespeichert. Unter Einstellungen kannst du ihn sichern oder mit dem PC abgleichen.") })];
  };

  // ---------- Eigene Wörter
  Seiten.eigene = function () {
    const sp = App.sp;
    const alle = Inhalte.eigeneAlle();
    const liste = alle[sp.code] || [];
    return [el("div", { class: "knopfreihe voll" }, el("button", { class: "knopf haupt", onclick: () => App.wortBlatt() }, t("＋ Neues Wort für {0}", sp.name))),
      liste.length ? el("div", { class: "liste" }, liste.map((w, i) => el("div", { class: "listeneintrag" },
        el("div", { style: "flex:1;min-width:0" }, el("div", { class: "titel", text: w.ziel }), w.aus ? el("div", { class: "aussprache klein", text: w.aus }) : null,
          el("div", { class: "de-text", text: `${w.de}${w.art === "s" ? t("  (Satz)") : ""}` })),
        el("button", { class: "knopf klein", "aria-label": t("Anhören"), onclick: () => Ton.sag(w.ziel) }, "🔊"),
        el("button", { class: "knopf klein", "aria-label": t("Löschen"), onclick: () => {
          if (!confirm(t("„{0}“ löschen? Der Lernstand dazu bleibt erhalten.", w.ziel))) return;
          liste.splice(i, 1);
          alle[sp.code] = liste;
          Inhalte.eigeneSpeichern(alle);
          Inhalte.eigeneEinmischen(sp);
          App.zustand = {};
          App.neuZeichnen();
        } }, "🗑"))))
        : el("p", { class: "leer", text: t("Du hast für {0} noch keine eigenen Wörter. Tippe oben auf ＋.", sp.name) })];
  };

  // ---------- Einstellungen, Sichern, Abgleich
  function lernstandSichern() {
    const daten = Object.assign({}, FS.daten, { eigene_woerter: Inhalte.eigeneAlle() });
    const name = `sprachtrainer-lernstand-${heuteISO()}.json`;
    const datei = new File([JSON.stringify(daten, null, 1)], name, { type: "application/json" });
    if (navigator.canShare && navigator.canShare({ files: [datei] })) {
      navigator.share({ files: [datei], title: t("Sprachtrainer-Lernstand") }).catch(() => {});
      return;
    }
    const a = el("a", { href: URL.createObjectURL(datei), download: name });
    document.body.append(a);
    a.click();
    a.remove();
    meldung(t("Lernstand gespeichert: {0}", name));
  }
  function lernstandLaden(datei) {
    const leser = new FileReader();
    leser.onload = () => {
      let daten;
      try { daten = JSON.parse(leser.result); if (!daten || typeof daten !== "object" || !daten.karten) throw new Error(); }
      catch (e) { meldung(t("Das ist keine Sprachtrainer-Datei.")); return; }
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
      meldung(t("Übernommen: {0} neue und {1} neuere Karten", zahl.neu, zahl.aktualisiert) + (woerter ? t(", {0} eigene Wörter", woerter) : "") + ".", 6000);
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
      optionen.map(([wert, text]) => el("option", { value: wert, selected: String(FS.get(name)) === String(wert) }, t(text))));
    const stimmen = Ton.stimmenFuer(sp.sprachcode);
    const gewaehlt = (FS.get("stimmen") || {})[sp.sprachcode] || "";
    const stimmwahl = el("select", { onchange: (e) => { const s = Object.assign({}, FS.get("stimmen")); s[sp.sprachcode] = e.target.value; FS.set("stimmen", s); } },
      el("option", { value: "" }, IOS ? t("wie in den iOS-Einstellungen") : t("automatisch (beste)")), stimmen.map((v) => el("option", { value: v.name, selected: v.name === gewaehlt }, `${v.name} (${v.lang})`)));
    let offline = null;
    if (sp.ton && window.caches) {
      offline = el("button", { class: "knopf klein", onclick: () => Ton.offlineSpeichern(sp, offline) }, t("📥 Aufnahmen für {0} offline speichern ({1} MB)", sp.name, String(sp.ton.mb).replace(".", UI === "en" ? "." : ",")));
      Ton.offlineAnzahl(sp).then((n) => { if (n >= sp.ton.dateien.length) offline.textContent = t("✓ Aufnahmen für {0} sind offline gespeichert", sp.name); }).catch(() => {});
    }
    const datei = el("input", { type: "file", accept: ".json,application/json", hidden: true, onchange: (e) => { if (e.target.files[0]) lernstandLaden(e.target.files[0]); e.target.value = ""; } });
    const zeile = (text, feld) => el("div", { class: "einstellung" }, el("span", { text }), feld);
    return [
      el("div", { class: "untertitel", text: "🌐 Sprache der App · App language" }),
      el("div", { class: "kachel" }, App.oberflaecheWahl()),
      el("div", { class: "kachel" },
        zeile(t("Tagesziel (Karten pro Tag)"), zahl("tagesziel", 5, 300)),
        zeile(t("Neue Wörter pro Tag"), zahl("neue_pro_tag", 0, 100)),
        zeile(t("Abfragerichtung Karteikarten"), auswahl("richtung", [["gemischt", "Gemischt"], ["de-ziel", "Deutsch → Fremdsprache"], ["ziel-de", "Fremdsprache → Deutsch"]], () => { App.zustand = {}; })),
        zeile(t("Automatisch vorlesen"), schalter("autoplay")),
        zeile(t("Aussprache sofort zeigen"), schalter("aussprache_zeigen")),
        zeile(t("Sprechtempo"), auswahl("tempo", [[0.7, "langsam"], [0.9, "normal"], [1.05, "flott"]])),
        sp.ton ? zeile(t("Aufgenommene Stimme (klingt überall gleich)"), el("input", { type: "checkbox", checked: !!FS.get("aufnahmen"), onchange: (e) => { FS.set("aufnahmen", e.target.checked); App.neuZeichnen(); } })) : null,
        !sp.ton || !FS.get("aufnahmen") || stimmen.length ? zeile(t("Stimme für {0}", sp.name), stimmwahl) : null,
        IOS || FS.get("ton_begleitung") ? zeile(t("iPhone-Ton-Trick (stille Begleitspur)"), schalter("ton_begleitung")) : null,
        el("div", { class: "knopfreihe" }, el("button", { class: "knopf klein", onclick: () => Ton.sag(sp.vokabeln[0] ? sp.vokabeln[0].ziel : "") }, t("🔊 Stimme testen")), offline)),
      el("div", { class: "untertitel", text: t("🩺 Ton-Test") }),
      tonTestKachel(),
      el("p", { class: "klein gedimmt", text: IOS
        ? t("Kein Ton? Lautlos-Schalter seitlich am iPhone ausschalten und lauter stellen. Bessere Stimmen: iOS-Einstellungen → Bedienungshilfen → Gesprochene Inhalte → Stimmen → {0} → eine „Erweitert“- oder „Premium“-Stimme laden.", sp.name)
        : stimmen.length
          ? t("Tipp: Auf iPhone/iPad klingen die „Erweitert“- bzw. „Premium“-Stimmen viel natürlicher (iOS-Einstellungen → Bedienungshilfen → Gesprochene Inhalte → Stimmen).")
          : sp.ton && FS.get("aufnahmen") ? "" : t("Auf diesem Gerät ist keine Stimme für {0} installiert.", sp.name) }),
      el("div", { class: "untertitel", text: t("Lernstand sichern und mit dem PC abgleichen") }),
      el("div", { class: "kachel" },
        el("p", { class: "klein", text: t("„Sichern“ erzeugt eine Datei mit deinem Lernstand und deinen eigenen Wörtern (z. B. per AirDrop oder in „Dateien“ ablegen). „Übernehmen“ liest eine Datei vom PC oder einem anderen Gerät ein – pro Karte gewinnt der neuere Stand, nichts geht verloren.") }),
        el("div", { class: "knopfreihe voll" },
          el("button", { class: "knopf", onclick: lernstandSichern }, t("💾 Sichern")),
          el("button", { class: "knopf", onclick: () => datei.click() }, t("📥 Übernehmen"))), datei),
    ];
  };

  // ---------- Ton-Test: findet auf dem Gerät heraus, warum nichts zu hören ist
  let piepUrl = "";
  function piepton() { // kurzer Ton als WAV-Datei, läuft über ein Audio-Element statt über die Sprachausgabe
    if (piepUrl) return piepUrl;
    const rate = 22050, n = Math.floor(rate * 0.45), d = new DataView(new ArrayBuffer(44 + n * 2));
    const schreib = (o, x) => { for (let i = 0; i < x.length; i++) d.setUint8(o + i, x.charCodeAt(i)); };
    schreib(0, "RIFF"); d.setUint32(4, 36 + n * 2, true); schreib(8, "WAVE"); schreib(12, "fmt "); d.setUint32(16, 16, true);
    d.setUint16(20, 1, true); d.setUint16(22, 1, true); d.setUint32(24, rate, true); d.setUint32(28, rate * 2, true);
    d.setUint16(32, 2, true); d.setUint16(34, 16, true); schreib(36, "data"); d.setUint32(40, n * 2, true);
    for (let i = 0; i < n; i++) d.setInt16(44 + i * 2, Math.round(Math.sin((2 * Math.PI * 660 * i) / rate) * 12000 * Math.min(1, i / 300, (n - i) / 300)), true);
    piepUrl = URL.createObjectURL(new Blob([d.buffer], { type: "audio/wav" }));
    return piepUrl;
  }
  function geraetInfo() {
    const ua = navigator.userAgent;
    const os = ua.match(/OS (\d+)_(\d+)/), safari = ua.match(/Version\/(\d+(\.\d+)?)/);
    const system = IOS ? `iOS ${os ? os[1] + "." + os[2] : safari ? safari[1] : "?"}` : (navigator.platform || "?");
    const alleinstehend = navigator.standalone || (window.matchMedia && matchMedia("(display-mode: standalone)").matches);
    const passend = Ton.da ? Ton.stimmenFuer(App.sp.sprachcode) : [];
    const anzahl = Ton.da ? (speechSynthesis.getVoices() || []).length : 0;
    return [system, alleinstehend ? t("Home-Bildschirm") : t("Browser"),
      `${anzahl} ${t("Stimmen")}, ${App.sp.sprachcode}: ${passend.length}${passend.length ? " (" + passend.slice(0, 2).map((v) => v.name).join(", ") + ")" : ""}`,
      `audioSession: ${navigator.audioSession ? navigator.audioSession.type : "–"}`,
      `Trick ${FS.get("ton_begleitung") ? "✓" : "✗"}`, `MP3 ${App.sp.ton ? (FS.get("aufnahmen") ? "✓" : "aus") : "–"}`, t("Version {0}", App.version || "?")].join(" · ");
  }
  function tonTestKachel() {
    const sp = App.sp, Z = App.zustand.tonTest;
    const wort = sp.vokabeln[0] ? sp.vokabeln[0].ziel : "";
    if (!Z) {
      return el("div", { class: "kachel" }, el("p", { class: "klein", text: t("Kein Ton? Der Ton-Test findet in drei kurzen Schritten heraus, woran es liegt.") }),
        el("div", { class: "knopfreihe" }, el("button", { class: "knopf haupt klein", onclick: () => { App.zustand.tonTest = { ergebnis: {}, gehoert: {} }; App.neuZeichnen(); } }, t("🩺 Ton-Test starten"))));
    }
    const fertig = (nr, text) => { Z.ergebnis[nr] = text; App.neuZeichnen(); };
    const sprachErgebnis = () => (Ton.letzte.datei
      ? (Ton.letzte.gestartet ? t("Aufnahme abgespielt") : t("Aufnahme nicht abgespielt"))
      : (Ton.letzte.gestartet ? t("Sprachausgabe gestartet") : t("Sprachausgabe nicht gestartet"))) + (Ton.letzte.fehler ? ` (${Ton.letzte.fehler})` : "");
    const schritte = {
      1: () => { Z.mitDatei = !!Ton.datei(wort); Ton.sag(wort).then(() => fertig(1, sprachErgebnis())); },
      2: () => {
        Ton.stopp();
        const a = new Audio(piepton());
        a.setAttribute("playsinline", "");
        a.play().then(() => fertig(2, t("Piepton abgespielt"))).catch((e) => fertig(2, t("Piepton blockiert: {0}", (e && e.name) || "?")));
      },
      3: () => { Ton.stopp(); Ton.sprich(wort, false, true).then(() => fertig(3, sprachErgebnis())); },
    };
    const namen = { 1: t("① Wort wie sonst"), 2: t("② Piepton"), 3: t("③ Wort mit Ton-Trick") };
    const zeilen = [1, 2, 3].map((nr) => el("div", { class: "einstellung" },
      el("button", { class: "knopf klein", onclick: () => { Z.ergebnis[nr] = t("läuft …"); schritte[nr](); App.neuZeichnen(); } }, "▶ " + namen[nr]),
      el("span", { class: "klein gedimmt", text: Z.ergebnis[nr] || "" })));
    const haken = [1, 2, 3].map((nr) => el("label", {}, el("input", { type: "checkbox", checked: !!Z.gehoert[nr], onchange: (e) => { Z.gehoert[nr] = e.target.checked; } }), " " + namen[nr]));
    const teile = [el("p", { class: "klein", text: t("Lautstärke hoch, dann nacheinander tippen:") }), zeilen,
      el("p", { class: "klein", text: t("Was hast du gehört?") }), el("div", { class: "schalter" }, haken),
      el("div", { class: "knopfreihe" },
        el("button", { class: "knopf haupt klein", onclick: () => { Z.auswertung = true; tonTestAuswerten(Z); App.neuZeichnen(); } }, t("Auswerten")),
        el("button", { class: "knopf klein", onclick: () => { Ton.stopp(); App.zustand.tonTest = null; App.neuZeichnen(); } }, t("Test beenden")))];
    if (Z.auswertung) {
      teile.push(el("p", { text: Z.rat }),
        el("p", { class: "klein gedimmt", text: `${t("Für die Fehlersuche:")} ${geraetInfo()} · ①${Z.ergebnis[1] || "–"} ②${Z.ergebnis[2] || "–"} ③${Z.ergebnis[3] || "–"} · ${[1, 2, 3].map((n) => (Z.gehoert[n] ? "✓" : "✗")).join("")}` }));
    }
    return el("div", { class: "kachel" }, teile);
  }
  function tonTestAuswerten(Z) {
    const g = Z.gehoert;
    if (g[1]) Z.rat = t("✓ Der Ton funktioniert.");
    else if (g[3]) { FS.set("ton_begleitung", true); if (Z.mitDatei) FS.set("aufnahmen", false); Z.rat = t("✓ Behoben: Mit dem Ton-Trick ist die Sprache zu hören. Die App benutzt ihn ab jetzt immer."); }
    else if (g[2]) Z.rat = t("Dein Gerät spielt Töne ab, nur die Sprachausgabe bleibt stumm. Häufigste Ursache ist der Lautlos-Modus (Glocke durchgestrichen): ausschalten (Schalter an der Seite, Aktionstaste oder Kontrollzentrum) und den Test wiederholen. Bleibt es still: iOS-Einstellungen → Bedienungshilfen → Gesprochene Inhalte → Stimmen → {0} → eine Stimme laden.", App.sp.name);
    else Z.rat = t("Gar nichts zu hören: Während des Tests die Lauter-Taste drücken, Bluetooth-Kopfhörer prüfen und den Lautlos-Modus ausschalten. Dann den Test wiederholen.");
  }

  // ---------- Mehr (auf dem iPhone) und Hilfe
  Seiten.mehr = function () {
    const punkt = (ziel, symbol, text, unter) => el("a", { class: "listeneintrag", href: "#" + ziel },
      el("span", { style: "font-size:24px", text: symbol }), el("div", {}, el("div", { class: "titel", text: t(text) }), el("div", { class: "klein gedimmt", text: t(unter) })), el("span", { class: "pfeil", text: "›" }));
    return el("div", { class: "liste" },
      punkt("alphabet", "🔤", "Alphabet & Laute", "Schrift und besondere Laute üben"),
      punkt("grammatik", "📘", "Grammatik", "Spickzettel mit Beispielen zum Anhören"),
      punkt("statistik", "📊", "Statistik", "Lernserie, Tagesziel, Fortschritt"),
      punkt("eigene", "➕", "Eigene Wörter", "Wörter und Sätze hinzufügen oder löschen"),
      punkt("einstellungen", "⚙️", "Einstellungen", "Tagesziel, Stimme, App-Sprache, Sichern"),
      punkt("hilfe", "ℹ️", "Hilfe", "Aussprache lesen, App installieren"));
  };
  Seiten.hilfe = function () {
    const sp = App.sp;
    return [el("div", { class: "untertitel", text: t("So liest du die blaue Aussprache-Zeile ({0})", sp.name) }),
      el("div", { class: "kachel legende" }, sp.legende.split(" · ").map((teil) => el("div", { text: "• " + teil }))),
      el("div", { class: "untertitel", text: t("Als App auf den Home-Bildschirm") }),
      el("div", { class: "kachel" },
        el("p", { text: t("iPhone/iPad: Diese Seite in Safari öffnen → unten (iPad: oben) auf das Teilen-Symbol □↑ tippen → „Zum Home-Bildschirm“ → „Hinzufügen“.") }),
        el("p", { text: t("Danach startet der Sprachtrainer wie eine App – auch ohne Internet. Dein Lernstand bleibt auf dem Gerät.") })),
      el("div", { class: "untertitel", text: t("Bedienung") }),
      el("div", { class: "kachel" },
        el("p", { text: t("Karteikarten: Aufdecken, dann ehrlich bewerten. „Nochmal“ kommt gleich wieder, „Leicht“ erst in einigen Tagen.") }),
        el("p", { text: t("🎙 Nachsprechen nimmt dich auf, „Vergleichen“ spielt erst das Original und dann dich.") }),
        el("p", { text: t("Mit Tastatur (iPad): Leertaste = aufdecken, 1–4 = bewerten, P = anhören, L = langsam.") }),
        el("p", { text: t("App auf Deutsch oder Englisch: oben links auf die Flagge tippen oder in den Einstellungen.") }),
        el("p", { text: t("Kein Ton? Lautlos-Modus aus und lauter stellen. Hilft das nicht: Einstellungen → 🩺 Ton-Test.") }),
        el("p", { class: "klein gedimmt", text: t("Die Aussprache ist mit Piper-Stimmen aufgenommen (Lizenzen: siehe README auf GitHub). Für eigene Wörter und den Deutschkurs nimmt die App die Stimme des Geräts.") })),
      el("p", { class: "klein gedimmt", style: "text-align:center", text: t("Version {0}", App.version || "?") })];
  };

  // =====================================================================  Los geht's
  window.Sprachtrainer = { pruefen, kartenId, FS, aehnlichkeit, unterschiedeHTML, sprechtext, App, t, EN, Inhalte, Ton, ui: () => UI };
  App.start();
})();
