# Sprachtrainer aufs iPhone/iPad bringen und veröffentlichen

Der Sprachtrainer besteht aus zwei Teilen:

| Teil | Ordner | Läuft auf | Stimmen |
|---|---|---|---|
| **PC-Programm** (GTK-Fenster) | `app/` | deinem Linux-PC | Piper (offline, in `stimmen/`) |
| **Web-App** | `docs/` | iPhone, iPad, Android, jedem Browser | Tondateien, mit Piper aufgenommen (`docs/ton/`); für eigene Wörter die Stimme des Geräts |

Beide benutzen dieselben Inhalte aus `daten/*.txt` und dasselbe Lernstand-Format.

---

## 1. Web-App aufs iPhone/iPad (kostenlos über GitHub Pages)

Das machen wir zusammen – du brauchst nur ein GitHub-Konto.

1. **GitHub-Konto anlegen** auf github.com (kostenlos). Das machst du selbst.
2. **Neues Repository** anlegen: Name z. B. `sprachtrainer`, Sichtbarkeit **Public**.
   (GitHub Pages ist im kostenlosen Konto nur für öffentliche Repositorys da. Öffentlich heißt:
   Code und Inhalte kann jeder sehen. Dein Lernstand ist **nicht** dabei, der bleibt auf deinen Geräten.)
3. **Hochladen** – das erledigen wir im Terminal zusammen (`git init`, `git add`, `git commit`, `git push`).
   `.venv/` und die großen Stimmen werden durch `.gitignore` automatisch weggelassen.
4. Auf GitHub: **Settings → Pages → Build and deployment → Source: „Deploy from a branch“ →
   Branch: `main`, Ordner: `/docs` → Save.** Nach 1–2 Minuten ist die App erreichbar unter
   `https://DEIN-NAME.github.io/sprachtrainer/`
5. **Auf dem iPhone/iPad:** die Adresse in **Safari** öffnen → unten **Teilen-Knopf** (Quadrat mit Pfeil) →
   **„Zum Home-Bildschirm“** → **Hinzufügen**. Jetzt hast du ein App-Symbol und die App startet im Vollbild.
6. Einmal mit Internet öffnen – danach funktioniert alles **offline** (alle 11 Sprachen sind gespeichert).

### Bessere Stimmen auf dem iPhone

Die Web-App spricht mit den Stimmen von iOS. Die einfachen Stimmen klingen etwas blechern; bessere gibt es gratis:
**Einstellungen → Bedienungshilfen → Gesprochene Inhalte → Stimmen → Sprache wählen (z. B. Russisch) →
eine Stimme mit „Erweitert“ oder „Premium“ laden.** Danach in der App unter **Einstellungen → „Stimme für …“** auswählen.

### Mikrofon

Beim ersten **🎙 Nachsprechen** fragt Safari, ob die Seite das Mikrofon benutzen darf → **Erlauben**.
Die Aufnahme bleibt auf dem Gerät, sie wird nirgendwohin geschickt.

### Lernstand zwischen PC und iPhone abgleichen

- **iPhone → PC:** In der Web-App **Einstellungen → „💾 Sichern“** → per AirDrop, Mail oder „In Dateien sichern“
  zum PC bringen. Am PC: **Zahnrad → „📥 Übernehmen …“** und die Datei wählen.
- **PC → iPhone:** Am PC **Zahnrad → „💾 Sichern …“** → Datei aufs iPhone bringen → in der Web-App
  **Einstellungen → „📥 Übernehmen“**.
- Beim Übernehmen gewinnt je Karte der **neuere** Stand, nichts wird doppelt gezählt. Eigene Wörter kommen mit.
- Tipp: Ab und zu sichern. Wenn du Safari-Daten löschst oder die App vom Home-Bildschirm entfernst,
  ist der Lernstand auf dem iPhone weg.

### Wenn du Inhalte änderst

Nach Änderungen an `daten/*.txt` erst die neuen Texte aufnehmen, dann die Web-App bauen:

```bash
~/sprachtrainer/.venv/bin/python ~/sprachtrainer/werkzeuge/ton_bauen.py
~/sprachtrainer/.venv/bin/python ~/sprachtrainer/werkzeuge/web_bauen.py
```

Danach wieder hochladen (`git add`, `git commit`, `git push`). Die App auf dem iPhone holt sich die neue Version
beim nächsten Öffnen mit Internet (eventuell einmal schließen und wieder öffnen).

Lokal ausprobieren, ohne hochzuladen:

```bash
python -m http.server 8000 --directory ~/sprachtrainer/docs
```

und im Browser `http://localhost:8000` öffnen.

---

## 2. Lizenzen – was du wissen solltest, bevor du es anderen gibst

### Deine Inhalte und der Code

Wörter, Sätze, Dialoge, Grammatik-Seiten, Aussprache-Zeilen und der Code wurden für dich neu geschrieben.
Du kannst ihnen selbst eine Lizenz geben, z. B.:

- **Code:** GPL-3.0 (passt am besten, weil das PC-Programm Piper benutzt, das unter GPL-3.0 steht)
- **Inhalte (`daten/`):** CC BY 4.0 (andere dürfen sie nutzen, wenn sie dich nennen)

**Bitte vor einer echten Veröffentlichung Muttersprachler drüberschauen lassen.** Die Inhalte wurden sorgfältig
geschrieben, aber nicht von Muttersprachlern geprüft. Besonders bei Chinesisch, Japanisch und Koreanisch sind die
Aussprache-Zeilen nur eine ungefähre Hilfe (Töne und Tonhöhen zeigt die Umschrift nicht genau).

### Die Web-App

Die Web-App enthält **keine** Piper-Stimmen, aber Tondateien, die mit ihnen aufgenommen sind (`docs/ton/`, etwa 16 MB,
erzeugt von `werkzeuge/ton_bauen.py`). Deshalb gilt die Tabelle unten auch für die Web-App: Was dort „nein“ oder
„unklar“ heißt, gilt auch für diese Aufnahmen. Für eigene Wörter nimmt die Web-App die Stimme des Geräts.
Wer lieber die Gerätestimme hört, schaltet in den Einstellungen „Aufgenommene Stimme“ aus.

### Das PC-Programm und die Piper-Stimmen

Piper selbst (`piper-tts` 1.9.0) steht unter **GPL-3.0-or-later**.
Die Stimmen werden **nicht** mit hochgeladen (`.gitignore`). Wer das Programm herunterlädt, holt sie mit
`werkzeuge/stimmen_laden.py` selbst. Jede Stimme hat ihre eigene Lizenz (laut ihrer Model Card auf
huggingface.co/rhasspy/piper-voices, Stand Dezember 2026):

| Sprache | Stimme | Lizenz der Aufnahmen | Kommerziell nutzbar? |
|---|---|---|---|
| Russisch | ru_RU-irina-medium | „Unknown“ | unklar |
| Englisch | en_US-lessac-medium | Forschungslizenz (Blizzard 2013) | **nein** |
| Spanisch | es_ES-davefx-medium | CC0 | ja |
| Französisch | fr_FR-siwis-medium | CC BY 4.0 | ja, mit Namensnennung |
| Italienisch | it_IT-paola-medium | CC0 | ja |
| Portugiesisch | pt_BR-faber-medium | CC0 | ja |
| Niederländisch | nl_NL-pim-medium | CC0 | ja |
| Schwedisch | sv_SE-nst-medium | CC0 | ja |
| Chinesisch | zh_CN-huayan-medium | „Unknown“ (aus lessac weitertrainiert) | unklar, eher nein |
| Japanisch | ja_JP-hi_fi_captain-medium | CC BY-NC-SA 4.0 | **nein** |
| Koreanisch | ko_KR-kss-medium | CC BY-NC-SA 4.0 | **nein** |
| Deutsch (nur Deutschkurs der Web-App) | de_DE-thorsten-medium | CC0 | ja |

Für dich privat ist das alles kein Problem. **Wenn du Geld damit verdienen willst**, musst du für Englisch,
Chinesisch, Japanisch, Koreanisch (und sicherheitshalber Russisch) andere Stimmen nehmen. Dazu in der Datei
`daten/<sprache>.txt` die Zeile `stimme = …` ändern, `werkzeuge/stimmen_laden.py` und danach `werkzeuge/ton_bauen.py` ausführen.

---

## 3. Später: eine „echte“ App im App Store

Die Web-App auf dem Home-Bildschirm fühlt sich schon fast wie eine App an. Für den App Store bräuchtest du:

- **Apple Developer Program:** 99 € pro Jahr.
- **Einen Mac mit Xcode** (oder einen gemieteten Mac in der Cloud), weil iPhone-Apps nur dort gebaut werden.
- **Capacitor** (kostenlos): verpackt den Ordner `docs/` in eine iPhone-App. Grob: `npm init`,
  `npm install @capacitor/core @capacitor/cli @capacitor/ios`, `npx cap init`, `webDir` auf `docs` stellen,
  `npx cap add ios`, `npx cap open ios`, in Xcode bauen und einreichen.
- **App-Prüfung durch Apple:** Apple lehnt Apps ab, die nur eine Webseite in einer Hülle sind
  (Richtlinie 4.2 „Minimum Functionality“). Gute Chancen haben Apps mit echtem Mehrwert – offline nutzbar,
  eigene Inhalte, Aufnahme-Funktion – das hat der Sprachtrainer.
- **Datenschutz-Angaben** im App Store („Keine Daten erhoben“ – die App schickt nichts weg) und eine
  kurze Datenschutzerklärung als Webseite.
- Für **Android** geht das mit Capacitor genauso (`@capacitor/android`); der Google Play Store kostet einmalig 25 $.

Wenn du die Seite oder App öffentlich anbietest, prüfe auch, ob du ein Impressum brauchst
(in Deutschland bei geschäftsmäßigen Angeboten Pflicht).

---

## Checkliste vor dem Veröffentlichen

- [ ] Inhalte von Muttersprachlern prüfen lassen
- [ ] Lizenz für Code und Inhalte festlegen (Datei `LICENSE` anlegen)
- [ ] Bei kommerzieller Nutzung: Stimmen mit „nein“/„unklar“ ersetzen
- [ ] `ton_bauen.py` und `web_bauen.py` ausführen, dann hochladen
- [ ] Auf iPhone und iPad einmal alle Seiten durchklicken
