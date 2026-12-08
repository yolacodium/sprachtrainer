#!/usr/bin/env python3
"""Baut die Web-App (für iPhone/iPad) im Ordner docs/ aus den Lerninhalten in daten/.

Aufruf:  ~/sprachtrainer/.venv/bin/python ~/sprachtrainer/werkzeuge/web_bauen.py

- schreibt docs/daten/<sprache>.json und docs/daten/sprachen.json
  (mit denselben Karten-Kennungen wie das PC-Programm, damit Lernstände austauschbar sind)
- zeichnet die App-Symbole (docs/icons/*.png)
- setzt im Service-Worker (docs/sw.js) eine neue Versionsnummer, damit iPhones die neuen Inhalte laden
Nach Änderungen an daten/*.txt einfach erneut ausführen.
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

DOCS = PROJEKT / "docs"


def daten_schreiben() -> list[Path]:
    ziel = DOCS / "daten"
    ziel.mkdir(parents=True, exist_ok=True)
    sprachen = lade_alle(PROJEKT / "daten")
    index = []
    dateien = []
    for code, sp in sprachen.items():
        karte = lambda k: {"id": k.id, "de": k.de, "ziel": k.ziel, "aus": k.aus, "kat": k.kat, "stufe": k.stufe}  # noqa: E731
        inhalt = {
            "code": code, "name": sp.name, "flagge": sp.flagge, "sprachcode": sp.sprachcode, "legende": sp.legende,
            "vokabeln": [karte(k) for k in sp.vokabeln],
            "saetze": [karte(k) for k in sp.saetze],
            "dialoge": [{"id": d.id, "titel": d.titel, "stufe": d.stufe,
                         "zeilen": [[z.wer, z.ziel, z.aus, z.de] for z in d.zeilen]} for d in sp.dialoge],
            "alphabet": [{"id": z.id, "zeichen": z.zeichen, "laut": z.laut, "beispiel": z.beispiel,
                          "bedeutung": z.bedeutung, "gruppe": z.gruppe} for z in sp.alphabet],
            "grammatik": [g for g in sp.grammatik if g.strip()],
        }
        pfad = ziel / f"{code}.json"
        pfad.write_text(json.dumps(inhalt, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        dateien.append(pfad)
        index.append({"code": code, "name": sp.name, "flagge": sp.flagge, "sprachcode": sp.sprachcode,
                      "vokabeln": len(sp.vokabeln), "saetze": len(sp.saetze), "dialoge": len(sp.dialoge)})
        print(f"  {code}: {len(sp.vokabeln)} Wörter, {len(sp.saetze)} Sätze, {len(sp.dialoge)} Dialoge, "
              f"{len(sp.alphabet)} Zeichen")
    pfad = ziel / "sprachen.json"
    pfad.write_text(json.dumps(index, ensure_ascii=False, indent=1), encoding="utf-8")
    dateien.append(pfad)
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
