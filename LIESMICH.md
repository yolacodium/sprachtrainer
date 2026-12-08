# Sprachtrainer

Ein Lernprogramm für **11 Sprachen** – am PC als eigenes Fenster (GTK4, Tokyo-Night-Farben) und auf
**iPhone/iPad als Web-App** (siehe `VEROEFFENTLICHEN.md`). Alles läuft offline.

| Sprache | Wörter | Sätze | Dialoge | Alphabet | Grammatik |
|---|---|---|---|---|---|
| 🇷🇺 Russisch · 🇬🇧 Englisch · 🇪🇸 Spanisch · 🇫🇷 Französisch | ~200 (Stufe 1 + 2) | 50 | 8 | ✓ | ✓ |
| 🇮🇹 Italienisch · 🇧🇷 Portugiesisch · 🇳🇱 Niederländisch · 🇸🇪 Schwedisch | ~100 (Stufe 1) | 25 | 4 | ✓ | ✓ |
| 🇨🇳 Chinesisch · 🇯🇵 Japanisch · 🇰🇷 Koreanisch | ~100 (Stufe 1) | 25 | 4 | Schriftzeichen | ✓ |

## Starten

- **SUPER + K**
- Über rofi: `Sprachtrainer` eintippen
- Im Terminal: `~/sprachtrainer/sprachtrainer`

Die Sprache wählst du oben links. Jede Sprache hat ihren eigenen Lernstand.

## Bereiche (links in der Seitenleiste)

| Bereich | Was du machst |
|---|---|
| 🃏 **Karteikarten** | Wort ansehen/anhören → `Leertaste` aufdecken → mit `1`–`4` bewerten. Oben kannst du ein **Thema** wählen. |
| ✍ **Sätze** | Satz übersetzen und tippen → `Enter` prüft → `Enter` übernimmt den Vorschlag (oder `1`–`4`) |
| 👂 **Hören** | Du hörst ein Wort oder einen Satz und wählst die richtige Bedeutung aus 4 Antworten (`1`–`4`) |
| 💬 **Dialoge** | Alltagsgespräche anhören, Zeile für Zeile nachsprechen, Rollenspiel (du sprichst A oder B) |
| 🔤 **Alphabet** | Buchstaben bzw. Schriftzeichen lernen (Üben) oder alle auf einen Blick ansehen (Übersicht, anklicken = anhören) |
| 📘 **Grammatik** | Spickzettel: die wichtigsten Regeln mit Beispielen zum Anhören |
| 📊 **Statistik** | Lernserie, Tagesziel, letzte 14 Tage, Fortschritt pro Thema und Sprache |

Bewertung: **1 Nochmal** (kommt gleich wieder) · **2 Schwer** · **3 Gut** · **4 Leicht**.
Was du gut kannst, kommt in immer größeren Abständen wieder; was du nicht weißt, bald wieder.
Neue Karten kommen erst aus **Stufe 1**, dann aus **Stufe 2**.

## Tasten

| Taste | Wirkung |
|---|---|
| `Leertaste` | Karte aufdecken |
| `1` `2` `3` `4` | bewerten / im Hören eine Antwort wählen |
| `Enter` | Satz prüfen / Vorschlag übernehmen / weiter |
| `P` | vorlesen |
| `L` | langsam vorlesen |
| `R` | Nachsprechen: Aufnahme starten, nochmal `R` = stoppen und anhören |
| `V` | Vergleichen: erst Original, dann deine Aufnahme |
| `Esc` | Audio stoppen |
| `Strg+Q` | beenden |

## Tippen in fremden Schriften

- **Russisch:** kyrillisch **oder** in Umschrift (z. B. `privet`, `menja sowut anna`).
- **Chinesisch, Japanisch, Koreanisch:** in der echten Schrift **oder** einfach so, wie es in der blauen
  Aussprache-Zeile steht (z. B. `ni hao`, `konnichiwa`, `annyeonghaseyo`). Das wird nur ungefähr verglichen, Töne zählen nicht.
- Akzente (é, ñ, å …) darfst du weglassen – das zählt als richtig, mit dem Hinweis „achte auf die Akzente“.

## Aussprache-Zeile

Die blaue Zeile unter jedem Wort zeigt, wie man es spricht. **GROSS** = betonte Silbe.
Was die Buchstaben bedeuten, steht oben rechts unter **Aussprache-Hilfe**.

## Eigene Wörter und Sätze

Oben auf **＋ Wort** klicken: Deutsch, Fremdsprache und (wenn du willst) Aussprache eintragen →
**Probehören** → **Speichern**. Eigene Wörter kommen als Nächstes in den Karteikarten bzw. Sätzen dran.
Sie liegen in `~/.local/share/sprachtrainer/eigene/<sprache>.txt` (Knopf „Liste öffnen“ im selben Fenster).

## Web-App auf Englisch

Die Web-App (iPhone/iPad/Browser) gibt es auf **Deutsch und Englisch**. Umschalten: oben links auf die
Flagge tippen → unten **🇩🇪 Deutsch / 🇬🇧 English**, oder unter **Einstellungen → Sprache der App**.
Wer die App schon benutzt hat, behält Deutsch; neue Besucher bekommen die Sprache ihres Geräts.

- Auf Englisch sind alle Knöpfe, Bedeutungen, Grammatik-Erklärungen und Aussprache-Zeilen englisch
  (z. B. `pri-VYET` statt `pri-WJET`). Statt des Englischkurses gibt es dort einen **Deutschkurs** (`daten/de.txt`).
- Dein Lernstand gilt für beide Sprachen der App: dieselben Karten, derselbe Fortschritt.
- Das PC-Programm bleibt auf Deutsch.

Die englischen Texte stehen in `daten/englisch/`: `bedeutungen.txt` (Deutsch | Englisch für alle Bedeutungen)
und je Sprache eine Datei mit Name, Lese-Hilfe, Laut-Erklärungen und Grammatik. Fehlt eine Übersetzung,
meldet `werkzeuge/web_bauen.py` das beim Bauen.

## Lernstand mit iPhone/iPad abgleichen

Zahnrad oben rechts → **💾 Sichern …** speichert Lernstand + eigene Wörter in eine Datei,
**📥 Übernehmen …** liest eine Datei von der Web-App ein. Pro Karte gewinnt der neuere Stand.
Wie du die Web-App aufs iPhone bekommst, steht in **`VEROEFFENTLICHEN.md`**.

## Inhalte selbst erweitern

Die Inhalte stehen in `daten/<sprache>.txt` (ru, en, es, fr, it, pt, nl, sv, zh, ja, ko; dazu `de.txt`,
der Deutschkurs für die englische Web-App). Aufbau:

```
[vokabeln: Thema]          Deutsch | Fremdsprache | Aussprache
[stufe: 2]                 alles darunter gehört zu Stufe 2
[saetze]                   Deutsch | Fremdsprache | Aussprache
[dialog: Titel]            Sprecher | Text | Aussprache | Deutsch
[alphabet: Gruppe]         Zeichen | Laut | Beispiel | Bedeutung
[grammatik]                ! Überschrift   - Punkt   > Beispiel   (oder normaler Text)
```

Nach dem Speichern das Programm neu starten. Damit die Änderung auch in die Web-App kommt (auch in die
englische Fassung – neue Bedeutungen dann in `daten/englisch/bedeutungen.txt` ergänzen), erst die neuen Texte
mit Piper aufnehmen und dann die Web-App bauen:

```bash
~/sprachtrainer/.venv/bin/python ~/sprachtrainer/werkzeuge/ton_bauen.py
~/sprachtrainer/.venv/bin/python ~/sprachtrainer/werkzeuge/web_bauen.py
```

## Wo liegt was?

- Lernstand: `~/.local/share/sprachtrainer/fortschritt.json` (wird nach jeder Karte gespeichert)
- Eigene Wörter: `~/.local/share/sprachtrainer/eigene/`
- Erzeugtes Audio (Zwischenspeicher, darf gelöscht werden): `~/.cache/sprachtrainer/`
- Stimmen: `~/sprachtrainer/stimmen/` (fehlende holt `werkzeuge/stimmen_laden.py`)
- Python-Umgebung mit Piper: `~/sprachtrainer/.venv/`
- Web-App für iPhone/iPad: `~/sprachtrainer/docs/`
