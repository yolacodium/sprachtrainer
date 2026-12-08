# Sprachtrainer – learn languages by listening and speaking

**Sprachtrainer** (German for "language trainer") is a free app for beginners. It has flashcards with spaced repetition, sentence practice, listening exercises, everyday dialogues with role-play, alphabet and script trainers, and grammar cheat sheets.
Every word and sentence comes with **audio** and a **pronunciation line**, so you can listen, repeat and compare your own recording with the original.

### ▶ Try it: **[yolacodium.github.io/sprachtrainer](https://yolacodium.github.io/sprachtrainer/)**

Runs in the browser on iPhone, iPad, Android and desktop, and works **offline** after the first visit. No account, no ads, no tracking: your progress stays on your device.

The web app speaks **English and German**: it follows your device language, and you can switch at any time
(tap the flag at the top left, or go to *Settings → App language*). In English you can learn 11 languages, including **German**;
in German you can learn English instead. The desktop app is in German only.

---

## Languages

| | Language | Content |
|---|---|---|
| 🇷🇺 🇪🇸 🇫🇷 | Russian, Spanish, French | Level 1 + 2: ~200 words, 50 sentences, 8 dialogues |
| 🇩🇪 | German (English interface only) | Level 1: ~100 words, 25 sentences, 4 dialogues |
| 🇬🇧 | English (German interface only) | Level 1 + 2: ~200 words, 50 sentences, 8 dialogues |
| 🇮🇹 🇧🇷 🇳🇱 🇸🇪 | Italian, Portuguese (Brazil), Dutch, Swedish | Level 1: ~100 words, 25 sentences, 4 dialogues |
| 🇨🇳 🇯🇵 🇰🇷 | Chinese (Mandarin), Japanese, Korean | Level 1: ~100 words, 25 sentences, 4 dialogues |

Every language also has an **alphabet / script trainer** (Cyrillic, kana, hangul, pinyin tones and more) and a **grammar cheat sheet** with audio examples.

## Features

- **Flashcards** with spaced repetition (SM-2 style), sorted by topic and level
- **Sentences:** type the translation. The checking is forgiving: missing accents count, Russian can be typed in Latin letters, and Chinese, Japanese and Korean can be typed in romanization
- **Listening:** hear a word or sentence and choose its meaning from four answers
- **Dialogues:** listen to the whole conversation, repeat it line by line, then play one of the roles
- **Speak and compare:** record yourself and play your recording right after the original
- **Your own words:** add words and sentences, and they become flashcards right away
- **Statistics:** daily goal, streak, and progress per topic and language
- **Sync:** export your progress to a file and import it on another device (phone ↔ desktop)

## Install on iPhone / iPad

1. Open **https://yolacodium.github.io/sprachtrainer/** in **Safari**.
2. Tap **Share** → **Add to Home Screen** → **Add**.
3. Open it once while online. After that it also works offline.

**No sound?** Switch off the silent switch (ring/silent) and turn the volume up.
**Better voices:** iOS Settings → Accessibility → Spoken Content → Voices → pick the language → download an *Enhanced* or *Premium* voice.

## Desktop app (Linux)

A native GTK 4 window with offline neural voices ([Piper](https://github.com/OHF-Voice/piper1-gpl)). It uses the same content and the same progress format as the web app.

```bash
# Arch Linux; other distributions have the same packages under similar names
sudo pacman -S python-gobject gtk4 pipewire

git clone https://github.com/yolacodium/sprachtrainer.git
cd sprachtrainer
python -m venv --system-site-packages .venv
.venv/bin/pip install piper-tts
.venv/bin/python werkzeuge/stimmen_laden.py   # downloads the voices (~60 MB each) and asks first
./sprachtrainer
```

Keys: `Space` reveal · `1`–`4` rate or answer · `Enter` check / next · `P` play · `L` play slowly · `R` record · `V` compare · `Esc` stop audio

## Project layout

| Folder | Contents |
|---|---|
| `daten/` | All learning content: one plain-text file per language (`ru.txt`, `ja.txt`, …), written for German speakers; `de.txt` is the German course for English speakers |
| `daten/englisch/` | The English layer: `bedeutungen.txt` (German → English meanings) and per language the English grammar, sound notes and name |
| `app/` | Desktop app (Python, GTK 4, Piper) |
| `docs/` | Web app (plain HTML/CSS/JS, no build tools), served by GitHub Pages |
| `werkzeuge/` | Tools: `web_bauen.py` rebuilds `docs/` from `daten/` (both interfaces), `ton_bauen.py` records the web app's audio files with Piper, `englisch.py` turns the German-style pronunciation into an English-style one, `stimmen_laden.py` downloads voices |

### Adding content

Each language file uses a simple format:

```
[vokabeln: Topic]     German | foreign word | pronunciation
[stufe: 2]            everything below belongs to level 2
[saetze]              German | foreign sentence | pronunciation
[dialog: Title]       speaker | text | pronunciation | German
[alphabet: Group]     character | sound | example | meaning
[grammatik]           ! heading   - bullet   > example
```

After editing, run `.venv/bin/python werkzeuge/ton_bauen.py` (records the new texts) and then `.venv/bin/python werkzeuge/web_bauen.py` to update the web app. It also builds the English version
(`docs/daten/en/`) and lists any German text that has no English translation in `daten/englisch/bedeutungen.txt` yet.
The pronunciation lines are converted automatically from the German style (`pri-WJET`) to an English style (`pri-VYET`).

## Voices and licenses

- The **desktop app** uses Piper (GPL-3.0). Its voices are downloaded separately and each has its own license.
- The **web app** plays audio files in `docs/ton/` that were recorded with the same Piper voices (`werkzeuge/ton_bauen.py`),
  so it sounds the same in every browser. For your own words it uses the voice of your device.
- Some voices are **not for commercial use**, and this also applies to the recordings made with them:
  English *lessac* (research only), Japanese *hi_fi_captain* and Korean *kss* (CC BY-NC-SA 4.0).
  For Russian *irina* and Chinese *huayan* the license is listed as "unknown". All the others are CC0 or CC BY 4.0
  (the German *thorsten* voice, used only for the German course in the web app, is CC0).
  Details are in each voice's model card at [rhasspy/piper-voices](https://huggingface.co/rhasspy/piper-voices).

| Language | Piper voice | License of the voice data |
|---|---|---|
| Russian | ru_RU-irina-medium | unknown |
| English | en_US-lessac-medium | research only (Blizzard 2013) |
| Spanish | es_ES-davefx-medium | CC0 |
| French | fr_FR-siwis-medium | CC BY 4.0 |
| Italian | it_IT-paola-medium | CC0 |
| Portuguese | pt_BR-faber-medium | CC0 |
| Dutch | nl_NL-pim-medium | CC0 |
| Swedish | sv_SE-nst-medium | CC0 |
| Chinese | zh_CN-huayan-medium | unknown |
| Japanese | ja_JP-hi_fi_captain-medium | CC BY-NC-SA 4.0 |
| Korean | ko_KR-kss-medium | CC BY-NC-SA 4.0 |
| German (web app only) | de_DE-thorsten-medium | CC0 |

## Contributing

The content was written carefully but has **not yet been checked by native speakers**. This matters most for Chinese, Japanese and Korean, where the pronunciation lines are only approximate.
Corrections are very welcome: please open an issue or a pull request.

German documentation: [LIESMICH.md](LIESMICH.md) (how to use) · [VEROEFFENTLICHEN.md](VEROEFFENTLICHEN.md) (publishing notes)
