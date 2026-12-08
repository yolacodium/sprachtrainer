"""Liest die Lerninhalte aus daten/<sprache>.txt (und eigene Wörter des Nutzers)."""

from __future__ import annotations

import hashlib
import unicodedata
from dataclasses import dataclass, field
from pathlib import Path

BETONUNG = "́"  # kombinierender Akut, markiert im Russischen die Betonung


@dataclass
class Karte:
    id: str
    art: str  # "v" = Vokabel, "s" = Satz
    de: str
    ziel: str
    aus: str
    kat: str = ""
    stufe: int = 1
    eigen: bool = False


@dataclass
class Zeichen:
    """Ein Buchstabe oder Laut für den Alphabet-Trainer."""
    id: str
    zeichen: str
    laut: str
    beispiel: str
    bedeutung: str
    gruppe: str = ""
    art: str = "a"


@dataclass
class DialogZeile:
    wer: str
    ziel: str
    aus: str
    de: str


@dataclass
class Dialog:
    id: str
    titel: str
    stufe: int = 1
    zeilen: list[DialogZeile] = field(default_factory=list)


@dataclass
class Sprache:
    code: str
    name: str
    flagge: str
    stimme: str
    legende: str
    sprachcode: str = ""  # z. B. ru-RU, für die Stimmen im Browser/iPhone
    oberflaeche: str = "de"  # Sprache der Erklärungen; "en" = nur in der englischen Web-App
    vokabeln: list[Karte] = field(default_factory=list)
    saetze: list[Karte] = field(default_factory=list)
    dialoge: list[Dialog] = field(default_factory=list)
    alphabet: list[Zeichen] = field(default_factory=list)
    grammatik: list[str] = field(default_factory=list)

    @property
    def anzeige(self) -> str:
        return f"{self.flagge}  {self.name}"

    def kategorien(self) -> list[str]:
        gesehen: list[str] = []
        for k in self.vokabeln:
            if k.kat not in gesehen:
                gesehen.append(k.kat)
        return gesehen


def ohne_betonung(text: str) -> str:
    return unicodedata.normalize("NFC", unicodedata.normalize("NFD", text).replace(BETONUNG, ""))


def karten_id(art: str, text: str) -> str:
    schluessel = ohne_betonung(text).strip().lower()
    return f"{art}-{hashlib.sha1(schluessel.encode()).hexdigest()[:10]}"


def _lies(pfad: Path, sprache: Sprache, ids: set[str], eigen: bool = False) -> dict[str, str]:
    info: dict[str, str] = {}
    abschnitt = ""
    kategorie = "Eigene Wörter" if eigen else ""
    stufe = 1
    dialog: Dialog | None = None
    gruppe = ""

    for nr, roh in enumerate(pfad.read_text(encoding="utf-8").splitlines(), 1):
        zeile = roh.strip()
        if abschnitt == "grammatik" and not (zeile.startswith("[") and zeile.endswith("]")):
            if not zeile.startswith("#"):
                sprache.grammatik.append(zeile)
            continue
        if not zeile or zeile.startswith("#"):
            continue
        if zeile.startswith("[") and zeile.endswith("]"):
            kopf = zeile[1:-1].strip()
            name, _, rest = kopf.partition(":")
            name, rest = name.strip().lower(), rest.strip()
            if name == "stufe":
                stufe = int(rest or 1)
                continue
            abschnitt = name
            if abschnitt == "vokabeln":
                kategorie = rest or ("Eigene Wörter" if eigen else "Allgemein")
            elif abschnitt == "dialog":
                dialog = Dialog(id=karten_id("d", rest), titel=rest or "Dialog", stufe=stufe)
                sprache.dialoge.append(dialog)
            elif abschnitt == "alphabet":
                gruppe = rest
            continue

        if abschnitt == "info":
            schluessel, _, wert = zeile.partition("=")
            info[schluessel.strip()] = wert.strip()
            continue

        teile = [t.strip() for t in zeile.split("|")]
        if len(teile) < 2:
            print(f"{pfad.name}:{nr}: Zeile übersprungen (zu wenige Teile): {zeile}")
            continue
        if abschnitt in ("vokabeln", "saetze") or (eigen and abschnitt == ""):
            art = "s" if abschnitt == "saetze" else "v"
            de, ziel = teile[0], teile[1]
            aus = teile[2] if len(teile) > 2 else ""
            kid = karten_id(art, ziel)
            if kid in ids:
                continue
            ids.add(kid)
            kat = (kategorie or "Allgemein") if art == "v" else "Sätze"
            karte = Karte(kid, art, de, ziel, aus, kat, stufe, eigen)
            (sprache.vokabeln if art == "v" else sprache.saetze).append(karte)
        elif abschnitt == "dialog" and dialog is not None:
            wer, ziel = teile[0], teile[1]
            aus = teile[2] if len(teile) > 2 else ""
            de = teile[3] if len(teile) > 3 else ""
            dialog.zeilen.append(DialogZeile(wer, ziel, aus, de))
        elif abschnitt == "alphabet":
            zeichen, laut = teile[0], teile[1]
            beispiel = teile[2] if len(teile) > 2 else ""
            bedeutung = teile[3] if len(teile) > 3 else ""
            zid = karten_id("a", zeichen)
            if zid in ids:
                continue
            ids.add(zid)
            sprache.alphabet.append(Zeichen(zid, zeichen, laut, beispiel, bedeutung, gruppe))
    return info


def lade_sprache(pfad: Path, eigene: Path | None = None) -> Sprache:
    sprache = Sprache(code=pfad.stem, name=pfad.stem, flagge="", stimme="", legende="")
    ids: set[str] = set()
    info = _lies(pfad, sprache, ids)
    sprache.name = info.get("name", pfad.stem)
    sprache.flagge = info.get("flagge", "")
    sprache.stimme = info.get("stimme", "")
    sprache.legende = info.get("legende", "")
    sprache.sprachcode = info.get("sprachcode", "")
    sprache.oberflaeche = info.get("oberflaeche", "de")
    if eigene and eigene.exists():
        _lies(eigene, sprache, ids, eigen=True)
    sprache.dialoge = [d for d in sprache.dialoge if d.zeilen]
    return sprache


REIHENFOLGE = ["ru", "en", "de", "es", "fr", "it", "pt", "nl", "sv", "zh", "ja", "ko"]


def lade_alle(ordner: Path, eigene_ordner: Path | None = None, alle: bool = False) -> dict[str, Sprache]:
    """Lädt alle Kurse. Kurse mit englischer Oberfläche (z. B. Deutsch) nur mit alle=True."""
    dateien = sorted(ordner.glob("*.txt"),
                     key=lambda p: (REIHENFOLGE.index(p.stem) if p.stem in REIHENFOLGE else 99, p.stem))
    sprachen = {p.stem: lade_sprache(p, eigene_ordner / p.name if eigene_ordner else None) for p in dateien}
    return {c: s for c, s in sprachen.items() if alle or s.oberflaeche == "de"}


def eigenes_wort_speichern(eigene_ordner: Path, code: str, de: str, ziel: str, aus: str, art: str = "v") -> None:
    """Hängt ein eigenes Wort (oder einen Satz) an ~/.local/share/sprachtrainer/eigene/<code>.txt an."""
    eigene_ordner.mkdir(parents=True, exist_ok=True)
    pfad = eigene_ordner / f"{code}.txt"
    neu = not pfad.exists()
    with pfad.open("a", encoding="utf-8") as f:
        if neu:
            f.write("# Deine eigenen Wörter und Sätze. Aufbau: Deutsch | Fremdsprache | Aussprache\n"
                    "# Du kannst die Datei auch selbst bearbeiten.\n\n[vokabeln: Eigene Wörter]\n")
        abschnitt = "[saetze]" if art == "s" else "[vokabeln: Eigene Wörter]"
        zeilen = pfad.read_text(encoding="utf-8").strip().splitlines() if not neu else []
        letzter = next((z for z in reversed(zeilen) if z.startswith("[")), "[vokabeln: Eigene Wörter]")
        if letzter != abschnitt:
            f.write(f"\n{abschnitt}\n")
        rein = lambda s: s.replace("|", "/").strip()  # noqa: E731
        f.write(f"{rein(de)} | {rein(ziel)} | {rein(aus)}\n")
