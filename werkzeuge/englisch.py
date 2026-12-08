"""English layer for the web app: English meanings, grammar, alphabet notes and an English-style pronunciation line.

The learning content in daten/<code>.txt is written for German speakers (German meanings, German-style
pronunciation such as „pri-WJET“). This module adds what an English speaker needs, without touching those files:

- daten/englisch/bedeutungen.txt   German text | English text   (one dictionary for all languages)
- daten/englisch/<code>.txt        [info] name/legende, [alphabet] sound notes, [grammatik], [aussprache] fixes,
                                   [bedeutungen] target word | English, where one German word needs two English ones
- aussprache_en()                  turns the German-style pronunciation line into an English-style one
"""

from __future__ import annotations

import re
from pathlib import Path

VOKALE = "aeiouäöüyãõẽĩũAEIOUÄÖÜYÃÕẼĨŨ"

# Per language: replacements in this order. Each original letter group is replaced only once
# (placeholders), so "sch" → "sh" and then "sh" → "zh" do not interfere with each other.
REGELN: dict[str, list[tuple[str, str]]] = {
    "ru": [("schtsch", "shch"), ("tsch", "ch"), ("sch", "sh"), ("sh", "zh"), ("ch", "kh"),
           ("z", "ts"), ("ss", "s"), ("w", "v"), ("j", "y")],
    "es": [("tsch", "ch"), ("ch", "kh"), ("ss", "s"), ("j", "y")],
    "fr": [("sch", "sh"), ("sh", "zh"), ("ss", "s"), ("oa", "wa"), ("w", "v"), ("j", "y"),
           ("ä", "e"), ("ö", "uh")],
    "it": [("tsch", "ch"), ("dsch", "j"), ("sch", "sh"), ("ss", "s"), ("w", "v"), ("j", "y")],
    "pt": [("tsch", "ch"), ("dsch", "j"), ("sch", "sh"), ("sh", "zh"), ("ss", "s"), ("w", "v"), ("j", "y")],
    "nl": [("ch", "kh"), ("öi", "ow"), ("äi", "ay"), ("ä", "e"), ("j", "y")],
    "sv": [("sch", "sh"), ("ch", "sh"), ("w", "v"), ("j", "y"), ("oo", "oh"), ("uu", "oo"), ("ii", "ee"),
           ("ää", "eh"), ("ee", "ay"), ("ä", "e")],
    "ja": [("tsch", "ch"), ("dsch", "j"), ("sch", "sh"), ("ss", "s"), ("j", "y"),
           ("aa", "ā"), ("ii", "ī"), ("uu", "ū"), ("ee", "ē"), ("oo", "ō")],  # long vowels as in Hepburn
    "ko": [("ttsch", "jj"), ("tsch", "ch"), ("dsch", "j"), ("sch", "sh"), ("j", "y"), ("ŏ", "eo"), ("ŭ", "eu")],
    "zh": [],  # Pinyin is already the international standard
}
# German readers say "s" before a vowel like the English z ("Sonne"); "ss" is a sharp s
WEICHES_S = {"ru", "fr", "it", "pt"}


def aussprache_en(code: str, aus: str, fixes: list[tuple[str, str]] | None = None) -> str:
    if not aus or code not in REGELN:
        return aus
    text = aus
    marken: list[tuple[str, str]] = []

    def marke(neu: str) -> str:
        zeichen = chr(0xE000 + len(marken))
        marken.append((zeichen, neu))
        return zeichen

    for alt, neu in REGELN[code]:
        for a, n in ((alt.upper(), neu.upper()), (alt.capitalize(), neu.capitalize()), (alt, neu)):
            if a in text:
                text = text.replace(a, marke(n))
    if code in WEICHES_S:
        text = re.sub(f"s(?=[{VOKALE}])", lambda m: marke("z"), text)
        text = re.sub(f"S(?=[{VOKALE}])", lambda m: marke("Z"), text)
    for zeichen, neu in marken:
        text = text.replace(zeichen, neu)
    for alt, neu in fixes or []:
        text = text.replace(alt, neu)
        text = text.replace(alt.upper(), neu.upper())
    return text


def lade_woerterbuch(ordner: Path) -> dict[str, str]:
    woerter: dict[str, str] = {}
    pfad = ordner / "englisch" / "bedeutungen.txt"
    for nr, zeile in enumerate(pfad.read_text(encoding="utf-8").splitlines(), 1):
        zeile = zeile.strip()
        if not zeile or zeile.startswith("#"):
            continue
        de, sep, en = zeile.partition(" | ")
        if not sep:
            print(f"bedeutungen.txt:{nr}: keine Trennung „ | “: {zeile}")
            continue
        woerter[de.strip()] = en.strip()
    return woerter


class Englisch:
    """English additions for one language (daten/englisch/<code>.txt)."""

    def __init__(self, ordner: Path, code: str):
        self.info: dict[str, str] = {}
        self.laute: dict[str, tuple[str, str]] = {}  # character → (English label or "", English sound)
        self.grammatik: list[str] = []
        self.fixes: list[tuple[str, str]] = []
        self.bedeutungen: dict[str, str] = {}  # target word → English meaning (beats the dictionary)
        pfad = ordner / "englisch" / f"{code}.txt"
        if not pfad.exists():
            return
        abschnitt = ""
        for roh in pfad.read_text(encoding="utf-8").splitlines():
            zeile = roh.strip()
            if zeile.startswith("[") and zeile.endswith("]"):
                abschnitt = zeile[1:-1].split(":")[0].strip().lower()
                continue
            if abschnitt == "grammatik":
                if zeile and not zeile.startswith("#"):
                    self.grammatik.append(zeile)
                continue
            if not zeile or zeile.startswith("#"):
                continue
            if abschnitt == "info":
                k, _, v = zeile.partition("=")
                self.info[k.strip()] = v.strip()
            elif abschnitt == "alphabet":
                teile = [t.strip() for t in zeile.split(" | ")]
                if len(teile) == 3:
                    self.laute[teile[0]] = (teile[1], teile[2])
                elif len(teile) == 2:
                    self.laute[teile[0]] = ("", teile[1])
            elif abschnitt == "bedeutungen":
                ziel, _, en = zeile.partition(" | ")
                self.bedeutungen[ziel.strip()] = en.strip()
            elif abschnitt == "aussprache":
                alt, _, neu = zeile.partition(" | ")
                self.fixes.append((alt.strip(), neu.strip()))
