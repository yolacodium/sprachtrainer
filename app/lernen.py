"""Lernstand speichern, Wiederholung nach Lernstand planen und Antworten prüfen."""

from __future__ import annotations

import datetime as dt
import difflib
import json
import os
import random
import re
import unicodedata
from pathlib import Path

from inhalte import BETONUNG, Karte

DATEN_ORDNER = Path(os.environ.get("XDG_DATA_HOME", Path.home() / ".local/share")) / "sprachtrainer"
FORTSCHRITT_DATEI = DATEN_ORDNER / "fortschritt.json"

STANDARD_EINSTELLUNGEN = {
    "sprache": "ru",
    "tagesziel": 20,
    "neue_pro_tag": 10,
    "richtung": "gemischt",  # gemischt | de-ziel | ziel-de
    "satz_richtung": "de-ziel",  # de-ziel | ziel-de
    "autoplay": True,
    "aussprache_zeigen": True,
    "uebersetzung_zeigen": True,
}

SICHER_AB_TAGEN = 21  # ab diesem Abstand gilt eine Karte als "sicher"

NOTEN = {1: "Nochmal", 2: "Schwer", 3: "Gut", 4: "Leicht"}


def heute() -> dt.date:
    return dt.date.today()


class Fortschritt:
    def __init__(self, pfad: Path = FORTSCHRITT_DATEI):
        self.pfad = pfad
        self.daten = {"version": 1, "einstellungen": {}, "karten": {}, "verlauf": {}, "dialoge": {}}
        if pfad.exists():
            try:
                geladen = json.loads(pfad.read_text(encoding="utf-8"))
                self.daten.update(geladen)
            except (json.JSONDecodeError, OSError) as fehler:
                kaputt = pfad.with_suffix(f".kaputt-{dt.datetime.now():%Y%m%d-%H%M%S}.json")
                pfad.rename(kaputt)
                print(f"Fortschritt war nicht lesbar ({fehler}), gesichert als {kaputt}")
        for schluessel, wert in STANDARD_EINSTELLUNGEN.items():
            self.daten["einstellungen"].setdefault(schluessel, wert)

    # ---------- Speichern ----------
    def speichern(self) -> None:
        self.pfad.parent.mkdir(parents=True, exist_ok=True)
        tmp = self.pfad.with_suffix(".tmp")
        tmp.write_text(json.dumps(self.daten, ensure_ascii=False, indent=1), encoding="utf-8")
        os.replace(tmp, self.pfad)

    # ---------- Einstellungen ----------
    def get(self, name: str):
        return self.daten["einstellungen"].get(name, STANDARD_EINSTELLUNGEN.get(name))

    def set(self, name: str, wert) -> None:
        self.daten["einstellungen"][name] = wert
        self.speichern()

    # ---------- Karten ----------
    def zustand(self, sprache: str, karten_id: str) -> dict | None:
        return self.daten["karten"].get(sprache, {}).get(karten_id)

    def ist_faellig(self, sprache: str, karte: Karte, tag: dt.date) -> bool:
        z = self.zustand(sprache, karte.id)
        return z is not None and z["faellig"] <= tag.isoformat()

    def neue_heute(self, sprache: str, tag: dt.date, art: str) -> int:
        t = tag.isoformat()
        return sum(
            1
            for kid, z in self.daten["karten"].get(sprache, {}).items()
            if z.get("erstmals") == t and kid.startswith(art + "-")
        )

    @staticmethod
    def naechster_abstand(z: dict | None, note: int) -> tuple[int, float]:
        """Gibt (Abstand in Tagen, Leichtigkeit) nach einer Bewertung zurück."""
        abstand = z["intervall"] if z else 0
        ease = z["ease"] if z else 2.5
        if note == 1:
            abstand, ease = 0, max(1.3, ease - 0.2)
        elif note == 2:
            abstand = 1 if abstand < 1 else max(abstand + 1, round(abstand * 1.2))
            ease = max(1.3, ease - 0.15)
        elif note == 3:
            abstand = 1 if abstand == 0 else (3 if abstand < 3 else max(abstand + 1, round(abstand * ease)))
        else:
            abstand = 4 if abstand == 0 else max(abstand + 2, round(abstand * ease * 1.3))
            ease += 0.15
        return min(abstand, 365), round(ease, 2)

    def bewerten(self, sprache: str, karte: Karte, note: int, tag: dt.date | None = None) -> dict:
        tag = tag or heute()
        karten = self.daten["karten"].setdefault(sprache, {})
        z = karten.get(karte.id)
        abstand, ease = self.naechster_abstand(z, note)
        if z is None:
            z = {"intervall": 0, "ease": 2.5, "wdh": 0, "richtig": 0, "falsch": 0, "erstmals": tag.isoformat()}
            karten[karte.id] = z
        z["intervall"] = abstand
        z["ease"] = ease
        z["wdh"] += 1
        z["richtig" if note >= 2 else "falsch"] += 1
        z["zuletzt"] = tag.isoformat()
        z["faellig"] = (tag + dt.timedelta(days=abstand)).isoformat()
        self.zaehle(sprache, 1, tag)
        return z

    # ---------- Verlauf / Statistik ----------
    def zaehle(self, sprache: str, anzahl: int, tag: dt.date | None = None) -> None:
        tag = tag or heute()
        eintrag = self.daten["verlauf"].setdefault(tag.isoformat(), {})
        eintrag[sprache] = eintrag.get(sprache, 0) + anzahl
        self.speichern()

    def am_tag(self, tag: dt.date, sprache: str | None = None) -> int:
        eintrag = self.daten["verlauf"].get(tag.isoformat(), {})
        if sprache:
            return eintrag.get(sprache, 0)
        return sum(eintrag.values())

    def serie(self, tag: dt.date | None = None) -> int:
        """Wie viele Tage am Stück gelernt wurde (heute zählt mit, wenn schon gelernt)."""
        tag = tag or heute()
        if self.am_tag(tag) == 0:
            tag -= dt.timedelta(days=1)
        tage = 0
        while self.am_tag(tag) > 0:
            tage += 1
            tag -= dt.timedelta(days=1)
        return tage

    def karten_statistik(self, sprache: str, karten: list[Karte], tag: dt.date | None = None) -> dict:
        tag = tag or heute()
        gesehen = sicher = faellig = 0
        for k in karten:
            z = self.zustand(sprache, k.id)
            if z is None:
                continue
            gesehen += 1
            if z["intervall"] >= SICHER_AB_TAGEN:
                sicher += 1
            if z["faellig"] <= tag.isoformat():
                faellig += 1
        return {"gesamt": len(karten), "gesehen": gesehen, "sicher": sicher, "faellig": faellig, "neu": len(karten) - gesehen}

    # ---------- Dialoge ----------
    def dialog_geuebt(self, sprache: str, dialog_id: str, zeilen: int) -> int:
        eintrag = self.daten["dialoge"].setdefault(sprache, {}).setdefault(dialog_id, {"geuebt": 0})
        eintrag["geuebt"] += 1
        eintrag["zuletzt"] = heute().isoformat()
        self.zaehle(sprache, zeilen)
        return eintrag["geuebt"]

    def dialog_anzahl(self, sprache: str, dialog_id: str) -> int:
        return self.daten["dialoge"].get(sprache, {}).get(dialog_id, {}).get("geuebt", 0)

    # ---------- Abgleich mit dem iPhone/iPad ----------
    def zusammenfuehren(self, andere: dict) -> dict:
        """Übernimmt einen Lernstand von einem anderen Gerät (z. B. aus der Web-App).

        Je Karte gewinnt der neuere Stand; Lerntage und Dialoge werden nicht doppelt gezählt.
        Einstellungen bleiben, wie sie hier sind. Gibt eine kleine Zählung zurück.
        """
        neu = geaendert = 0
        for sprache, karten in (andere.get("karten") or {}).items():
            hier = self.daten["karten"].setdefault(sprache, {})
            for kid, z in karten.items():
                alt = hier.get(kid)
                if alt is None:
                    hier[kid] = z
                    neu += 1
                elif (z.get("zuletzt", ""), z.get("wdh", 0)) > (alt.get("zuletzt", ""), alt.get("wdh", 0)):
                    hier[kid] = z
                    geaendert += 1
        for tag, je_sprache in (andere.get("verlauf") or {}).items():
            eintrag = self.daten["verlauf"].setdefault(tag, {})
            for sprache, n in je_sprache.items():
                eintrag[sprache] = max(eintrag.get(sprache, 0), n)
        for sprache, dialoge in (andere.get("dialoge") or {}).items():
            hier = self.daten["dialoge"].setdefault(sprache, {})
            for did, d in dialoge.items():
                if d.get("geuebt", 0) > hier.get(did, {}).get("geuebt", 0):
                    hier[did] = d
        self.speichern()
        return {"neu": neu, "aktualisiert": geaendert}


class Sitzung:
    """Eine Lernrunde: erst fällige Karten, dann neue bis zum Tageslimit."""

    def __init__(self, fortschritt: Fortschritt, sprache: str, karten: list[Karte], neue_limit: int):
        self.fs = fortschritt
        self.sprache = sprache
        self.alle = karten
        tag = heute()
        faellige = [k for k in karten if fortschritt.ist_faellig(sprache, k, tag)]
        random.shuffle(faellige)
        faellige.sort(key=lambda k: fortschritt.zustand(sprache, k.id)["faellig"])
        art = karten[0].art if karten else "v"
        frei = max(0, neue_limit - fortschritt.neue_heute(sprache, tag, art))
        # eigene Wörter zuerst, sonst in der Reihenfolge der Datei (Grundstufe vor Stufe 2)
        neue = sorted((k for k in karten if fortschritt.zustand(sprache, k.id) is None),
                      key=lambda k: not getattr(k, "eigen", False))[:frei]
        self.anzahl_faellig = len(faellige)
        self.anzahl_neu = len(neue)
        # neue Karten zwischen die Wiederholungen mischen
        self.schlange: list[Karte] = []
        while faellige or neue:
            for _ in range(2):
                if faellige:
                    self.schlange.append(faellige.pop(0))
            if neue:
                self.schlange.append(neue.pop(0))
        self.erledigt = 0

    def mehr_neue(self, anzahl: int) -> int:
        schon = {k.id for k in self.schlange}
        neue = [k for k in self.alle if self.fs.zustand(self.sprache, k.id) is None and k.id not in schon][:anzahl]
        self.schlange.extend(neue)
        self.anzahl_neu += len(neue)
        return len(neue)

    def aktuelle(self) -> Karte | None:
        return self.schlange[0] if self.schlange else None

    def bewertet(self, note: int) -> None:
        karte = self.schlange.pop(0)
        self.fs.bewerten(self.sprache, karte, note)
        self.erledigt += 1
        if note == 1:  # nach ein paar Karten nochmal zeigen
            self.schlange.insert(min(len(self.schlange), 3), karte)

    def rest(self) -> int:
        return len(self.schlange)


# ---------- Antworten prüfen ----------

_KYRILLISCH_LATEIN = {
    "а": "a", "б": "b", "в": "v", "г": "g", "д": "d", "е": "e", "ё": "e", "ж": "zh", "з": "z",
    "и": "i", "й": "i", "к": "k", "л": "l", "м": "m", "н": "n", "о": "o", "п": "p", "р": "r",
    "с": "s", "т": "t", "у": "u", "ф": "f", "х": "h", "ц": "c", "ч": "ch", "ш": "sh", "щ": "sh",
    "ъ": "", "ы": "y", "ь": "", "э": "e", "ю": "yu", "я": "ya",
}

# häufige Schreibweisen für russische Wörter in lateinischer Schrift vereinheitlichen
_UMSCHRIFT = [
    ("schtsch", "sh"), ("shch", "sh"), ("tsch", "ch"), ("sch", "sh"), ("zh", "zh"), ("kh", "h"),
    ("tz", "c"), ("ts", "c"), ("ja", "ya"), ("ju", "yu"), ("jo", "e"), ("yo", "e"), ("je", "e"),
    ("w", "v"), ("j", "i"), ("'", ""),
]


def _ohne_akzente(text: str) -> str:
    """Entfernt Akzente (é → e, й → и), lässt aber Hangul-Silben und japanische Zeichen (が) heil."""
    zerlegt = unicodedata.normalize("NFD", text)
    return unicodedata.normalize("NFC", "".join(c for c in zerlegt if not "\u0300" <= c <= "\u036f"))


def _grundform(text: str) -> str:
    # Betonungszeichen nur bei kyrillischen Buchstaben entfernen (é, á usw. bleiben)
    text = re.sub(f"([Ѐ-ӿ]){BETONUNG}", r"\1", unicodedata.normalize("NFD", text.lower()))
    text = unicodedata.normalize("NFC", text).replace("ё", "е")
    text = re.sub(r"['’`´]", "", text)
    text = re.sub(r"[¿¡?!.,;:«»\"“”„()\-–—…·。、，？！：；「」『』（）〜～・]", " ", text)
    return re.sub(r"\s+", " ", text).strip()


def _kyrillisch(text: str) -> bool:
    return any("Ѐ" <= c <= "ӿ" for c in text)


def _fremde_schrift(text: str) -> bool:
    """True, wenn der Text Buchstaben einer nicht-lateinischen Schrift enthält
    (Kyrillisch, chinesische Zeichen, Kana, Hangul …)."""
    return any(c.isalpha() and not unicodedata.name(c, "").startswith("LATIN") for c in text)


def _umschrift_asien(text: str) -> str:
    """Bringt deutsche Umschrift und gängige internationale Umschriften (Pinyin,
    Hepburn, koreanische Romanisierung) auf eine gemeinsame Form."""
    text = _ohne_akzente(text).replace("-", "").replace(" ", "")
    for alt, neu in (("dsch", "J"), ("tsch", "ch"), ("sch", "sh"), ("j", "y"), ("J", "j"),
                     ("eo", "o"), ("eu", "u"), ("ou", "oo"), ("ss", "s")):
        text = text.replace(alt, neu)
    return text


def _latein_aus_kyrillisch(text: str) -> str:
    return "".join(_KYRILLISCH_LATEIN.get(c, c) for c in text)


def _umschrift_vereinheitlichen(text: str) -> str:
    for alt, neu in _UMSCHRIFT:
        text = text.replace(alt, neu)
    return text


def pruefen(eingabe: str, loesung: str, aussprache: str = "") -> tuple[str, float, str]:
    """Vergleicht eine getippte Antwort mit der Lösung.

    Bei Lösungen in fremder Schrift (Russisch, Chinesisch, Japanisch, Koreanisch) darf
    auch in lateinischer Umschrift getippt werden; dann zählt die Aussprache-Zeile
    (z. B. "menja sawut anna", "ni hao", "konnichiwa").
    Gibt (ergebnis, ähnlichkeit, hinweis) zurück; ergebnis ist "richtig", "fast" oder "falsch".
    """
    a, b = _grundform(eingabe), _grundform(loesung)
    if not a:
        return "falsch", 0.0, "Keine Antwort eingegeben."
    if a == b:
        return "richtig", 1.0, ""

    hinweis = ""
    if _kyrillisch(b) and not _kyrillisch(a):
        # in lateinischer Umschrift getippt
        a2 = _umschrift_vereinheitlichen(_ohne_akzente(a))
        b2 = _umschrift_vereinheitlichen(_latein_aus_kyrillisch(b))
        aehnlich = difflib.SequenceMatcher(None, a2, b2).ratio()
        if aussprache:
            # Silbentrenner entfernen: "mi-NJA sa-WUT" -> "minja sawut"
            c2 = _umschrift_vereinheitlichen(_ohne_akzente(_grundform(aussprache.replace("-", ""))))
            c2 = c2.replace("ss", "s")
            aehnlich = max(aehnlich, difflib.SequenceMatcher(None, a2.replace("ss", "s"), c2).ratio())
        hinweis = "In Umschrift verglichen (nur ungefähr)."
        if aehnlich >= 0.9:
            return "richtig", aehnlich, hinweis
        if aehnlich >= 0.7:
            return "fast", aehnlich, hinweis
        return "falsch", aehnlich, hinweis

    if _fremde_schrift(b) and not _fremde_schrift(a):
        # Chinesisch, Japanisch, Koreanisch in Umschrift getippt: mit der Aussprache-Zeile vergleichen
        if not aussprache:
            return "falsch", 0.0, "Bitte in der Schrift der Sprache antworten."
        a2 = _umschrift_asien(a)
        c2 = _umschrift_asien(_grundform(aussprache))
        aehnlich = difflib.SequenceMatcher(None, a2, c2).ratio()
        hinweis = "In Umschrift verglichen (nur ungefähr, Töne zählen nicht)."
        if aehnlich >= 0.9:
            return "richtig", aehnlich, hinweis
        if aehnlich >= 0.7:
            return "fast", aehnlich, hinweis
        return "falsch", aehnlich, hinweis

    a2, b2 = _ohne_akzente(a), _ohne_akzente(b)
    if a2 == b2:
        return "richtig", 0.98, "Richtig, achte nur auf die Akzente."
    aehnlich = difflib.SequenceMatcher(None, a2, b2).ratio()
    if aehnlich >= 0.85:
        return "fast", aehnlich, "Fast! Vergleiche genau mit der Lösung."
    return "falsch", aehnlich, ""


def unterschiede_markup(eingabe: str, loesung: str) -> str:
    """Pango-Markup der Lösung, in dem abweichende Stellen markiert sind."""
    from html import escape

    a = _grundform(eingabe)
    b_anzeige = loesung
    b = _grundform(loesung)
    if not a or _fremde_schrift(b) != _fremde_schrift(a):
        return ""  # verschiedene Schriften: Vergleich Buchstabe für Buchstabe ergibt keinen Sinn
    teile = []
    for op, i1, i2, j1, j2 in difflib.SequenceMatcher(None, _ohne_akzente(a), _ohne_akzente(b)).get_opcodes():
        stueck = escape(b[j1:j2])
        if op == "equal":
            teile.append(stueck)
        elif stueck:
            teile.append(f"<span foreground='#e0af68' underline='single'>{stueck}</span>")
    return "".join(teile)


def vorgeschlagene_note(ergebnis: str) -> int:
    return {"richtig": 3, "fast": 2, "falsch": 1}[ergebnis]


def abstand_text(tage: int) -> str:
    if tage <= 0:
        return "gleich nochmal"
    if tage == 1:
        return "morgen"
    if tage < 30:
        return f"in {tage} Tagen"
    monate = round(tage / 30)
    return f"in {monate} Monat{'en' if monate > 1 else ''}"


fremde_schrift = _fremde_schrift  # öffentlicher Name für die Oberfläche
