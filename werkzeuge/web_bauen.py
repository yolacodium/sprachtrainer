#!/usr/bin/env python3
"""Baut die Web-App (für iPhone/iPad) im Ordner docs/ aus den Lerninhalten in daten/.

Aufruf:  ~/sprachtrainer/.venv/bin/python ~/sprachtrainer/werkzeuge/web_bauen.py

- schreibt docs/daten/<sprache>.json und docs/daten/sprachen.json
  (mit denselben Karten-Kennungen wie das PC-Programm, damit Lernstände austauschbar sind)
- schreibt dasselbe für die englische Oberfläche nach docs/daten/en/ (Bedeutungen, Grammatik und
  Aussprache auf Englisch aus daten/englisch/, dazu der Deutschkurs daten/de.txt)
- zeichnet die App-Symbole (docs/icons/*.png)
- trägt die mit werkzeuge/ton_bauen.py aufgenommenen Tondateien (docs/ton/) in die Inhalte ein
- setzt im Service-Worker (docs/sw.js) eine neue Versionsnummer, damit iPhones die neuen Inhalte laden
Nach Änderungen an daten/*.txt erst ton_bauen.py (neue Aufnahmen), dann dieses Skript ausführen.
"""

from __future__ import annotations

import hashlib
import json
import math
import re
import sys
from pathlib import Path

PROJEKT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(PROJEKT / "app"))

from inhalte import lade_alle  # noqa: E402

sys.path.insert(0, str(PROJEKT / "werkzeuge"))
from englisch import Englisch, aussprache_en, lade_woerterbuch  # noqa: E402
from ton_bauen import TON, texte  # noqa: E402

DOCS = PROJEKT / "docs"


def _schreibe(pfad: Path, inhalt) -> Path:
    pfad.parent.mkdir(parents=True, exist_ok=True)
    if isinstance(inhalt, list):
        pfad.write_text(json.dumps(inhalt, ensure_ascii=False, indent=1), encoding="utf-8")
    else:
        pfad.write_text(json.dumps(inhalt, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    return pfad


def _inhalt(code: str, sp, name: str, legende: str, grammatik: list[str],
            text=lambda t: t, aus=lambda a: a, laut=None, bedeutungen=None) -> dict:
    """Eine Sprache als JSON. text() übersetzt Erklärungen, aus() wandelt die Aussprache-Zeile um."""
    def karte(k):
        bedeutung = (bedeutungen or {}).get(k.ziel) or text(k.de)
        d = {"id": k.id, "de": bedeutung, "ziel": k.ziel, "aus": aus(k.aus), "kat": text(k.kat), "stufe": k.stufe}
        if d["aus"] != k.aus:
            d["aus_de"] = k.aus  # deutsche Umschrift: damit prüft die App getippte Antworten in Lateinschrift
        return d

    def zeichen(z):
        bezeichnung, klang = laut(z) if laut else (z.zeichen, z.laut)
        return {"id": z.id, "zeichen": bezeichnung, "laut": klang, "beispiel": z.beispiel,
                "bedeutung": text(z.bedeutung), "gruppe": text(z.gruppe)}

    return {
        "code": code, "name": name, "flagge": sp.flagge, "sprachcode": sp.sprachcode, "legende": legende,
        "vokabeln": [karte(k) for k in sp.vokabeln],
        "saetze": [karte(k) for k in sp.saetze],
        "dialoge": [{"id": d.id, "titel": text(d.titel), "stufe": d.stufe,
                     "zeilen": [[z.wer, z.ziel, aus(z.aus), text(z.de)] for z in d.zeilen]} for d in sp.dialoge],
        "alphabet": [zeichen(z) for z in sp.alphabet],
        "grammatik": [g for g in grammatik if g.strip()],
    }


def _ton(code: str, sp) -> dict | None:
    """Die aufgenommenen Tondateien einer Sprache: Ordner und Schlüssel (siehe Ton.datei in docs/app.js)."""
    ordner = TON / sp.stimme if sp.stimme else None
    if not ordner or not ordner.is_dir():
        return None
    dateien = sorted(p.stem for p in ordner.glob("*.mp3"))
    if not dateien:
        return None
    fehlt = set(texte(code, sp)) - set(dateien)
    if fehlt:
        print(f"  ⚠ {code}: {len(fehlt)} Texte ohne Tondatei – werkzeuge/ton_bauen.py ausführen")
    groesse = sum(p.stat().st_size for p in ordner.glob("*.mp3"))
    return {"ordner": f"ton/{sp.stimme}/", "mb": round(groesse / 1e6, 1), "dateien": dateien}


def _eintrag(code: str, name: str, sp) -> dict:
    return {"code": code, "name": name, "flagge": sp.flagge, "sprachcode": sp.sprachcode,
            "vokabeln": len(sp.vokabeln), "saetze": len(sp.saetze), "dialoge": len(sp.dialoge)}


def daten_schreiben() -> list[Path]:
    ziel = DOCS / "daten"
    dateien = []

    # Deutsche Oberfläche: alle Kurse für Deutschsprachige
    index = []
    for code, sp in lade_alle(PROJEKT / "daten").items():
        inhalt = _inhalt(code, sp, sp.name, sp.legende, sp.grammatik)
        if ton := _ton(code, sp):
            inhalt["ton"] = ton
        dateien.append(_schreibe(ziel / f"{code}.json", inhalt))
        index.append(_eintrag(code, sp.name, sp))
        print(f"  {code}: {len(sp.vokabeln)} Wörter, {len(sp.saetze)} Sätze, {len(sp.dialoge)} Dialoge, "
              f"{len(sp.alphabet)} Zeichen")
    dateien.append(_schreibe(ziel / "sprachen.json", index))

    # Englische Oberfläche: ohne Englischkurs, dafür mit Deutschkurs
    woerter = lade_woerterbuch(PROJEKT / "daten")
    index = []
    probleme = 0
    for code, sp in lade_alle(PROJEKT / "daten", alle=True).items():
        if code == "en":
            continue
        if sp.oberflaeche == "en":  # schon auf Englisch geschrieben (Deutschkurs)
            inhalt = _inhalt(code, sp, sp.name, sp.legende, sp.grammatik)
        else:
            en = Englisch(PROJEKT / "daten", code)
            fehlt: list[str] = []

            def text(t: str, fehlt=fehlt) -> str:
                if not t:
                    return t
                if t in woerter:
                    return woerter[t]
                links, sep, rechts = t.rpartition(" – ")  # z. B. „a-i – Kind“ (Umschrift – Bedeutung)
                if sep and rechts in woerter:
                    return f"{aussprache_en(code, links, en.fixes)} – {woerter[rechts]}"
                fehlt.append(t)
                return t

            def aus(a: str, en=en) -> str:
                return aussprache_en(code, a, en.fixes)

            def laut(z, en=en, fehlt=fehlt):
                if z.zeichen in en.laute:
                    bezeichnung, klang = en.laute[z.zeichen]
                    return bezeichnung or z.zeichen, klang
                if code != "ja":  # Kana-Laute sind reine Umschrift und werden umgewandelt
                    fehlt.append(f"[alphabet] {z.zeichen}")
                return z.zeichen, aussprache_en(code, z.laut, en.fixes)

            name = en.info.get("name", sp.name)
            inhalt = _inhalt(code, sp, name, en.info.get("legende", sp.legende), en.grammatik or sp.grammatik,
                             text, aus, laut, en.bedeutungen)
            if not en.grammatik:
                fehlt.append("[grammatik]")
            for t in dict.fromkeys(fehlt):
                print(f"  ⚠ {code}: keine englische Übersetzung für „{t}“")
            probleme += len(set(fehlt))
            # Gleiche englische Bedeutung für verschiedene Wörter macht Karten mehrdeutig
            gesehen: dict[str, str] = {}
            for k in inhalt["vokabeln"]:
                if k["de"] in gesehen:
                    print(f"  ℹ {code}: „{k['de']}“ = {gesehen[k['de']]} und {k['ziel']}")
                gesehen.setdefault(k["de"], k["ziel"])
        if ton := _ton(code, sp):
            inhalt["ton"] = ton
        dateien.append(_schreibe(ziel / "en" / f"{code}.json", inhalt))
        index.append(_eintrag(code, inhalt["name"], sp))
    dateien.append(_schreibe(ziel / "en" / "sprachen.json", index))
    print(f"  englische Oberfläche: {len(index)} Kurse, {probleme} fehlende Übersetzungen")
    return dateien


def symbole_zeichnen() -> list[Path]:
    import cairo

    ordner = DOCS / "icons"
    ordner.mkdir(parents=True, exist_ok=True)

    def zeichne(groesse: int, maskierbar: bool) -> cairo.ImageSurface:
        s = cairo.ImageSurface(cairo.FORMAT_ARGB32, groesse, groesse)
        cr = cairo.Context(s)
        cr.scale(groesse / 512, groesse / 512)
        # Hintergrund (bei "maskable" bis zum Rand, sonst abgerundet)
        cr.set_source_rgb(0x1a / 255, 0x1b / 255, 0x26 / 255)
        if maskierbar:
            cr.paint()
        else:
            r = 112
            cr.new_sub_path()
            for x, y, w in ((512 - r, r, -math.pi / 2), (512 - r, 512 - r, 0), (r, 512 - r, math.pi / 2), (r, r, math.pi)):
                cr.arc(x, y, r, w, w + math.pi / 2)
            cr.close_path()
            cr.fill()
        inset = 60 if maskierbar else 0
        cr.translate(inset, inset)
        cr.scale((512 - 2 * inset) / 512, (512 - 2 * inset) / 512)

        def blase(x, y, w, h, spitze_links: bool, farbe):
            r = 54
            cr.new_sub_path()
            cr.arc(x + w - r, y + r, r, -math.pi / 2, 0)
            cr.arc(x + w - r, y + h - r, r, 0, math.pi / 2)
            if spitze_links:
                cr.line_to(x + 120, y + h)
                cr.line_to(x + 62, y + h + 58)
                cr.line_to(x + 80, y + h)
            else:
                cr.line_to(x + w - 80, y + h)
                cr.line_to(x + w - 62, y + h + 58)
                cr.line_to(x + w - 120, y + h)
            cr.arc(x + r, y + h - r, r, math.pi / 2, math.pi)
            cr.arc(x + r, y + r, r, math.pi, 3 * math.pi / 2)
            cr.close_path()
            cr.set_source_rgb(*farbe)
            cr.fill()

        blase(176, 236, 270, 170, False, (0x7d / 255, 0xcf / 255, 0xff / 255))  # hinten, cyan
        blase(66, 92, 300, 196, True, (0x7a / 255, 0xa2 / 255, 0xf7 / 255))  # vorne, blau
        cr.set_source_rgb(0x1a / 255, 0x1b / 255, 0x26 / 255)
        cr.select_font_face("Noto Sans", cairo.FONT_SLANT_NORMAL, cairo.FONT_WEIGHT_BOLD)
        cr.set_font_size(132)
        text = "Aa"
        ext = cr.text_extents(text)
        cr.move_to(66 + 150 - ext.width / 2 - ext.x_bearing, 92 + 98 + ext.height / 2)
        cr.show_text(text)
        cr.set_font_size(92)
        text = "Я"
        ext = cr.text_extents(text)
        cr.move_to(176 + 175 - ext.width / 2 - ext.x_bearing, 236 + 112 + ext.height / 2)
        cr.show_text(text)
        return s

    dateien = []
    for name, groesse, maske in (("icon-180.png", 180, False), ("icon-192.png", 192, False),
                                 ("icon-512.png", 512, False), ("icon-maskable-512.png", 512, True)):
        pfad = ordner / name
        zeichne(groesse, maske).write_to_png(str(pfad))
        dateien.append(pfad)
    # iPhone mag beim Home-Bildschirm-Symbol keinen durchsichtigen Rand: eigene Variante ohne Rundung
    pfad = ordner / "apple-touch-icon.png"
    s = cairo.ImageSurface(cairo.FORMAT_RGB24, 180, 180)
    cr = cairo.Context(s)
    cr.set_source_surface(zeichne(180, True), 0, 0)
    cr.paint()
    s.write_to_png(str(pfad))
    dateien.append(pfad)
    return dateien


def version_setzen(dateien: list[Path]) -> str:
    h = hashlib.sha1()
    for pfad in sorted(dateien + [DOCS / n for n in ("index.html", "app.js", "style.css", "manifest.webmanifest")]):
        if pfad.exists():
            h.update(pfad.read_bytes())
    version = h.hexdigest()[:10]
    sw = DOCS / "sw.js"
    text = sw.read_text(encoding="utf-8")
    text = re.sub(r'const VERSION = "[^"]*";', f'const VERSION = "{version}";', text, count=1)
    # alle Lerninhalte offline verfügbar machen (beide Oberflächen)
    daten = sorted(str(p.relative_to(DOCS)) for p in dateien if p.suffix == ".json")
    text = re.sub(r"const DATEN = \[[^\]]*\];", "const DATEN = " + json.dumps(daten) + ";", text, count=1)
    sw.write_text(text, encoding="utf-8")
    return version


def main() -> None:
    print("Lerninhalte → docs/daten/")
    dateien = daten_schreiben()
    print("App-Symbole → docs/icons/")
    dateien += symbole_zeichnen()
    version = version_setzen(dateien)
    print(f"Fertig. Version {version}. Zum Ausprobieren:  cd {DOCS} && python -m http.server 8000")


if __name__ == "__main__":
    main()
