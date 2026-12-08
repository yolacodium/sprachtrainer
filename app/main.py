#!/usr/bin/env python3
"""Sprachtrainer – Vokabeln, Sätze und Dialoge mit Aussprache lernen (GTK4, Tokyo Night)."""

from __future__ import annotations

import datetime as dt
import random
import re
import sys
import warnings
from pathlib import Path

import gi

gi.require_version("Gtk", "4.0")
gi.require_version("Gdk", "4.0")
from gi.repository import Gdk, Gio, GLib, Gtk, Pango  # noqa: E402

HIER = Path(__file__).resolve().parent
PROJEKT = HIER.parent
sys.path.insert(0, str(HIER))

from audio import Rekorder, Sprecher  # noqa: E402
from inhalte import (  # noqa: E402
    Dialog,
    Karte,
    Sprache,
    Zeichen,
    eigenes_wort_speichern,
    karten_id,
    lade_alle,
    lade_sprache,
)
from lernen import (  # noqa: E402
    DATEN_ORDNER,
    NOTEN,
    SICHER_AB_TAGEN,
    Fortschritt,
    Sitzung,
    abstand_text,
    fremde_schrift,
    heute,
    pruefen,
    unterschiede_markup,
    vorgeschlagene_note,
)

APP_ID = "de.sprachtrainer.App"
EIGENE_ORDNER = DATEN_ORDNER / "eigene"  # selbst hinzugefügte Wörter, je Sprache eine Datei

# Tipp für das Eingabefeld, wenn die Sprache eine eigene Schrift hat
UMSCHRIFT_TIPP = {
    "ru": "kyrillisch oder in Umschrift, z. B. privet",
    "zh": "chinesisch oder in Pinyin ohne Töne, z. B. ni hao",
    "ja": "japanisch oder in Umschrift, z. B. konnichiwa",
    "ko": "koreanisch oder in Umschrift, z. B. annyeonghaseyo",
}

# Tokyo Night
BG, BG_DUNKEL, FLAECHE, RAND = "#1a1b26", "#16161e", "#24283b", "#292e42"
TEXT, TEXT2, KOMMENTAR = "#c0caf5", "#a9b1d6", "#565f89"
BLAU, CYAN, GRUEN, ROT, ORANGE, GELB, LILA = "#7aa2f7", "#7dcfff", "#9ece6a", "#f7768e", "#ff9e64", "#e0af68", "#bb9af7"

CSS = f"""
window, window.background {{ background-color: {BG}; color: {TEXT}; }}
headerbar {{ background: {BG_DUNKEL}; color: {TEXT}; border-bottom: 1px solid {RAND}; box-shadow: none; min-height: 46px; }}
headerbar button, headerbar menubutton > button, headerbar dropdown > button {{ background: {FLAECHE}; }}
label {{ color: {TEXT}; }}
button {{ background: {RAND}; background-image: none; color: {TEXT}; border: none; border-radius: 10px;
          padding: 8px 14px; box-shadow: none; text-shadow: none; outline-color: {BLAU}; }}
button:hover {{ background: #3b4261; }}
button:active {{ background: #414868; }}
button:disabled, button:disabled label {{ color: {KOMMENTAR}; background: {BG_DUNKEL}; }}
button.haupt {{ background: {BLAU}; color: {BG}; font-weight: bold; font-size: 16px; padding: 12px 28px; }}
button.haupt label {{ color: {BG}; }}
button.haupt:hover {{ background: #89b4fa; }}
button.nochmal {{ background: {ROT}; }} button.schwer {{ background: {ORANGE}; }}
button.gut {{ background: {GRUEN}; }} button.leicht {{ background: {BLAU}; }}
button.nochmal label, button.schwer label, button.gut label, button.leicht label {{ color: {BG}; }}
button.nochmal:hover, button.schwer:hover, button.gut:hover, button.leicht:hover {{ opacity: 0.85; }}
button.note {{ padding: 8px 10px; min-width: 120px; }}
button.vorschlag {{ box-shadow: 0 0 0 3px {GELB}; }}
button.aufnahme {{ background: {ROT}; }} button.aufnahme label {{ color: {BG}; }}
button.klein {{ padding: 4px 10px; border-radius: 8px; }}
stackswitcher button {{ background: transparent; padding: 6px 16px; }}
stackswitcher button:checked {{ background: {BLAU}; }}
stackswitcher button:checked label {{ color: {BG}; font-weight: bold; }}
popover > contents, popover.menu > contents {{ background: {FLAECHE}; color: {TEXT}; border: 1px solid {RAND}; border-radius: 12px; }}
popover > arrow {{ background: {FLAECHE}; border: 1px solid {RAND}; }}
popover listview row, popover row {{ padding: 6px 10px; border-radius: 8px; }}
popover listview row:hover, popover row:hover {{ background: {RAND}; }}
popover listview row:selected, popover row:selected {{ background: #3b4261; }}
entry {{ background: {BG_DUNKEL}; color: {TEXT}; border: 1px solid #3b4261; border-radius: 10px;
         padding: 10px 12px; font-size: 20px; box-shadow: none; caret-color: {BLAU}; }}
entry:focus-within {{ border-color: {BLAU}; outline: none; box-shadow: 0 0 0 1px {BLAU}; }}
entry:disabled {{ color: {TEXT2}; background: {BG_DUNKEL}; }}
spinbutton {{ background: {BG_DUNKEL}; color: {TEXT}; border: 1px solid #3b4261; border-radius: 8px; }}
spinbutton > text {{ color: {TEXT}; }}
spinbutton button {{ background: transparent; padding: 4px 8px; }}
switch {{ background: #3b4261; border: none; }}
switch:checked {{ background: {BLAU}; }}
switch slider {{ background: {TEXT}; border: none; box-shadow: none; }}
levelbar trough {{ background: {BG_DUNKEL}; border: none; border-radius: 6px; min-height: 10px; padding: 0; }}
levelbar block.filled {{ background: {GRUEN}; border: none; border-radius: 6px; }}
levelbar block.empty {{ background: transparent; border: none; }}
levelbar.blau block.filled {{ background: {BLAU}; }}
levelbar.lila block.filled {{ background: {LILA}; }}
separator {{ background: {RAND}; min-height: 1px; }}
scrolledwindow, viewport, list, listview {{ background: transparent; }}
list row {{ border-radius: 10px; padding: 10px 12px; margin: 2px 0; }}
list row:hover {{ background: {FLAECHE}; }}
list row:selected {{ background: #3b4261; }}
tooltip {{ background: {BG_DUNKEL}; color: {TEXT}; border: 1px solid {RAND}; }}

.karte {{ background: {FLAECHE}; border-radius: 18px; padding: 30px 34px; border: 1px solid {RAND}; }}
.frage, .antwort, .frage-satz, .antwort-satz, .dialog-ziel {{ font-family: "Noto Sans", sans-serif; }}
.kategorie {{ color: {KOMMENTAR}; font-size: 12px; font-weight: bold; letter-spacing: 2px; }}
.hinweis {{ color: {TEXT2}; font-size: 15px; }}
.frage {{ font-size: 40px; font-weight: bold; }}
.frage-satz {{ font-size: 28px; font-weight: bold; }}
.antwort {{ font-size: 34px; font-weight: bold; color: {GRUEN}; }}
.antwort-satz {{ font-size: 26px; font-weight: bold; color: {GRUEN}; }}
.aussprache {{ font-size: 19px; color: {CYAN}; font-style: italic; }}
.gedimmt {{ color: {KOMMENTAR}; }}
.klein {{ font-size: 13px; }}
.de-text {{ color: {TEXT2}; font-size: 15px; }}
.richtig {{ color: {GRUEN}; font-size: 20px; font-weight: bold; }}
.fast {{ color: {GELB}; font-size: 20px; font-weight: bold; }}
.falsch {{ color: {ROT}; font-size: 20px; font-weight: bold; }}
.status {{ color: {TEXT2}; font-size: 13px; padding: 6px 14px; background: {BG_DUNKEL}; border-top: 1px solid {RAND}; }}
.info {{ color: {TEXT2}; font-size: 14px; }}
.titel {{ font-size: 22px; font-weight: bold; color: {BLAU}; }}
.untertitel {{ font-size: 15px; font-weight: bold; color: {TEXT2}; }}
.dialogzeile {{ background: {FLAECHE}; border-radius: 14px; padding: 12px 16px; border: 2px solid transparent; }}
.dialogzeile.aktiv {{ border-color: {BLAU}; }}
.dialogzeile.dran {{ border-color: {GELB}; background: #2f3549; }}
.dialog-ziel {{ font-size: 21px; font-weight: bold; }}
.sprecher {{ font-size: 15px; font-weight: bold; border-radius: 99px; min-width: 34px; min-height: 34px; }}
.sprecher-a {{ background: {LILA}; color: {BG}; }}
.sprecher-b {{ background: {CYAN}; color: {BG}; }}
.kachel {{ background: {FLAECHE}; border-radius: 16px; padding: 18px 22px; border: 1px solid {RAND}; }}
.zahl {{ font-size: 38px; font-weight: bold; color: {BLAU}; }}
.zahl.orange {{ color: {ORANGE}; }} .zahl.gruen {{ color: {GRUEN}; }}
.legende {{ color: {TEXT2}; font-size: 14px; }}
stacksidebar {{ background: {BG_DUNKEL}; border-right: 1px solid {RAND}; }}
stacksidebar list {{ background: transparent; padding: 10px 8px; }}
stacksidebar row {{ padding: 11px 14px; margin: 2px 0; border-radius: 10px; }}
stacksidebar row:hover {{ background: {FLAECHE}; }}
stacksidebar row:selected {{ background: {BLAU}; }}
stacksidebar row:selected label {{ color: {BG}; font-weight: bold; }}
stacksidebar label {{ font-size: 15px; }}
.zeichen {{ font-family: "Noto Sans", "Noto Sans CJK JP", sans-serif; font-size: 72px; font-weight: bold; }}
.kachel-zeichen {{ font-family: "Noto Sans", "Noto Sans CJK JP", sans-serif; font-size: 30px; font-weight: bold; }}
button.zeichen-knopf {{ background: {FLAECHE}; border: 1px solid {RAND}; padding: 10px 6px; min-width: 92px; }}
button.zeichen-knopf:hover {{ background: #3b4261; }}
button.zeichen-knopf.sicher {{ border-color: {GRUEN}; }}
button.zeichen-knopf.begonnen {{ border-color: {BLAU}; }}
button.wahl {{ background: {FLAECHE}; border: 1px solid {RAND}; padding: 14px 18px; font-size: 18px; }}
button.wahl:hover {{ background: #3b4261; }}
button.wahl.richtig-wahl {{ background: {GRUEN}; }} button.wahl.richtig-wahl label {{ color: {BG}; }}
button.wahl.falsch-wahl {{ background: {ROT}; }} button.wahl.falsch-wahl label {{ color: {BG}; }}
button.riesig {{ font-size: 54px; padding: 18px 40px; border-radius: 26px; background: {FLAECHE}; border: 1px solid {RAND}; }}
.gram-titel {{ font-size: 19px; font-weight: bold; color: {BLAU}; margin-top: 12px; }}
.gram-punkt {{ font-family: "Noto Sans", sans-serif; font-size: 16px; color: {TEXT}; }}
.gram-text {{ font-family: "Noto Sans", sans-serif; font-size: 15px; color: {TEXT2}; }}
.gram-beispiel {{ font-family: "Noto Sans", sans-serif; font-size: 17px; color: {CYAN}; }}
.beispielzeile {{ background: {FLAECHE}; border-radius: 10px; padding: 8px 12px; }}
.formular-titel {{ font-size: 18px; font-weight: bold; color: {BLAU}; }}
"""


# ---------------------------------------------------------------- Hilfen

def label(text: str = "", klassen=(), xalign: float = 0.5, wrap: bool = True, markup: bool = False) -> Gtk.Label:
    lab = Gtk.Label()
    if markup:
        lab.set_markup(text)
    else:
        lab.set_text(text)
    lab.set_wrap(wrap)
    lab.set_wrap_mode(Pango.WrapMode.WORD_CHAR)
    lab.set_xalign(xalign)
    lab.set_justify(Gtk.Justification.CENTER if xalign == 0.5 else Gtk.Justification.LEFT)
    for k in klassen:
        lab.add_css_class(k)
    return lab


def knopf(text: str, cb=None, klassen=(), tooltip: str | None = None) -> Gtk.Button:
    b = Gtk.Button(label=text)
    b.set_focus_on_click(False)
    for k in klassen:
        b.add_css_class(k)
    if cb:
        b.connect("clicked", lambda *_: cb())
    if tooltip:
        b.set_tooltip_text(tooltip)
    return b


def box(vertikal: bool = True, abstand: int = 12, **kw) -> Gtk.Box:
    return Gtk.Box(orientation=Gtk.Orientation.VERTICAL if vertikal else Gtk.Orientation.HORIZONTAL, spacing=abstand, **kw)


def balken(klasse: str | None = None) -> Gtk.LevelBar:
    lb = Gtk.LevelBar()
    for name in (Gtk.LEVEL_BAR_OFFSET_LOW, Gtk.LEVEL_BAR_OFFSET_HIGH, Gtk.LEVEL_BAR_OFFSET_FULL):
        lb.remove_offset_value(name)
    lb.set_hexpand(True)
    lb.set_valign(Gtk.Align.CENTER)
    if klasse:
        lb.add_css_class(klasse)
    return lb


def taste_zahl(keyval: int) -> int | None:
    for n in range(1, 5):
        if keyval in (getattr(Gdk, f"KEY_{n}"), getattr(Gdk, f"KEY_KP_{n}")):
            return n
    return None


ENTER = (Gdk.KEY_Return, Gdk.KEY_KP_Enter, Gdk.KEY_ISO_Enter)


# ---------------------------------------------------------------- Bausteine

class AudioLeiste(Gtk.Box):
    """Anhören, langsam anhören, selbst nachsprechen (Aufnahme) und vergleichen."""

    def __init__(self, fenster: "Fenster"):
        super().__init__(orientation=Gtk.Orientation.HORIZONTAL, spacing=8, halign=Gtk.Align.CENTER)
        self.f = fenster
        self.text: str | None = None
        self.aufnahme_text: str | None = None
        self.b_hoeren = knopf("🔊  Anhören", self.anhoeren, tooltip="Vorlesen  (Taste P)")
        self.b_langsam = knopf("🐢  Langsam", lambda: self.anhoeren(True), tooltip="Langsam vorlesen  (Taste L)")
        self.b_aufnahme = knopf("🎙  Nachsprechen", self.aufnahme,
                                tooltip="Dich selbst aufnehmen, nochmal drücken zum Beenden  (Taste R)")
        self.b_vergleich = knopf("⇄  Vergleichen", self.vergleichen,
                                 tooltip="Erst das Original, dann deine Aufnahme  (Taste V)")
        for b in (self.b_hoeren, self.b_langsam, self.b_aufnahme, self.b_vergleich):
            self.append(b)
        self.setze(None)

    def setze(self, text: str | None) -> None:
        if self.f.rekorder.laeuft:
            self.f.rekorder.stopp()
            self._aufnahme_knopf(False)
        self.text = text
        da = text is not None and self.f.audio_ok()
        self.b_hoeren.set_sensitive(da)
        self.b_langsam.set_sensitive(da)
        self.b_aufnahme.set_sensitive(text is not None and self.f.rekorder.verfuegbar)
        self.b_vergleich.set_sensitive(da and self.aufnahme_text == text and self.f.rekorder.hat_aufnahme)

    def _aufnahme_knopf(self, laeuft: bool) -> None:
        if laeuft:
            self.b_aufnahme.set_label("⏹  Stopp")
            self.b_aufnahme.add_css_class("aufnahme")
        else:
            self.b_aufnahme.set_label("🎙  Nachsprechen")
            self.b_aufnahme.remove_css_class("aufnahme")

    def anhoeren(self, langsam: bool = False) -> None:
        if self.text and self.f.audio_ok(melden=True):
            self.f.sprich(self.text, langsam)

    def aufnahme(self) -> None:
        r = self.f.rekorder
        if not self.text or not r.verfuegbar:
            return
        if r.laeuft:
            r.stopp()
            self._aufnahme_knopf(False)
            self.aufnahme_text = self.text
            if r.hat_aufnahme:
                self.f.status("Das ist deine Aufnahme. Mit „Vergleichen“ (V) hörst du Original und dich direkt nacheinander.")
                self.f.sprecher.ablauf([("datei", r.datei)])
            self.setze(self.text)
        else:
            self.f.sprecher.stopp()
            r.start()
            self._aufnahme_knopf(True)
            self.f.status("🎙 Aufnahme läuft – sprich jetzt nach und drück dann R (oder Stopp).", dauer=0)

    def vergleichen(self) -> None:
        r = self.f.rekorder
        if self.text and self.aufnahme_text == self.text and r.hat_aufnahme and self.f.audio_ok(melden=True):
            self.f.status("Erst das Original, dann du …")
            self.f.sprecher.ablauf([("sprich", self.text, self.f.sprache.stimme, False), ("pause", 0.5), ("datei", r.datei)])

    def taste(self, keyval: int) -> bool:
        k = Gdk.keyval_to_lower(keyval)
        aktionen = {Gdk.KEY_p: self.anhoeren, Gdk.KEY_l: lambda: self.anhoeren(True),
                    Gdk.KEY_r: self.aufnahme, Gdk.KEY_v: self.vergleichen}
        if k in aktionen and self.text:
            aktionen[k]()
            return True
        return False


class BewertungsLeiste(Gtk.Box):
    """Die vier Knöpfe Nochmal/Schwer/Gut/Leicht mit dem nächsten Termin darunter."""

    def __init__(self, bei_note):
        super().__init__(orientation=Gtk.Orientation.HORIZONTAL, spacing=10, halign=Gtk.Align.CENTER, homogeneous=True)
        self.labels: dict[int, Gtk.Label] = {}
        self.knoepfe: dict[int, Gtk.Button] = {}
        for note, klasse in ((1, "nochmal"), (2, "schwer"), (3, "gut"), (4, "leicht")):
            b = Gtk.Button()
            b.set_focus_on_click(False)
            b.add_css_class(klasse)
            b.add_css_class("note")
            lab = Gtk.Label()
            lab.set_justify(Gtk.Justification.CENTER)
            b.set_child(lab)
            b.connect("clicked", lambda _b, n=note: bei_note(n))
            b.set_tooltip_text(f"Taste {note}")
            self.labels[note] = lab
            self.knoepfe[note] = b
            self.append(b)

    def aktualisiere(self, zustand: dict | None, vorschlag: int | None = None) -> None:
        for note, lab in self.labels.items():
            tage, _ = Fortschritt.naechster_abstand(zustand, note)
            lab.set_markup(f"<b>{note} · {NOTEN[note]}</b>\n<small>{abstand_text(tage)}</small>")
            if note == vorschlag:
                self.knoepfe[note].add_css_class("vorschlag")
            else:
                self.knoepfe[note].remove_css_class("vorschlag")


# ---------------------------------------------------------------- Seite: Karteikarten

class KartenSeite(Gtk.Box):
    def __init__(self, fenster: "Fenster"):
        super().__init__(orientation=Gtk.Orientation.VERTICAL, spacing=18)
        self.f = fenster
        self.set_margin_top(18)
        self.set_margin_bottom(18)
        self.set_margin_start(28)
        self.set_margin_end(28)
        self.sitzung: Sitzung | None = None
        self.karte = None
        self.richtung = "ziel-de"

        kopf = box(False, 14)
        self.themen: list[str | None] = [None]
        self.thema = Gtk.DropDown.new_from_strings(["Alle Themen"])
        self.thema.set_tooltip_text("Nur ein Thema lernen")
        self.thema.connect("notify::selected", self.thema_gewechselt)
        self.info = label("", ["info"], xalign=0)
        self.info.set_hexpand(True)
        self.ziel_text = label("", ["info"], xalign=1, wrap=False)
        self.ziel_balken = balken()
        self.ziel_balken.set_size_request(160, -1)
        self.ziel_balken.set_hexpand(False)
        kopf.append(self.thema)
        kopf.append(self.info)
        kopf.append(self.ziel_text)
        kopf.append(self.ziel_balken)
        self.append(kopf)

        karte = box(True, 10, valign=Gtk.Align.CENTER)
        karte.add_css_class("karte")
        karte.set_vexpand(True)
        self.kat = label("", ["kategorie"])
        self.hinweis = label("", ["hinweis"])
        self.frage = label("", ["frage"])
        self.frage_aus = label("", ["aussprache"])
        self.trenner = Gtk.Separator()
        self.trenner.set_margin_top(10)
        self.trenner.set_margin_bottom(10)
        self.antwort = label("", ["antwort"])
        self.antwort_aus = label("", ["aussprache"])
        for w in (self.kat, self.hinweis, self.frage, self.frage_aus, self.trenner, self.antwort, self.antwort_aus):
            karte.append(w)
        self.append(karte)

        self.audio = AudioLeiste(fenster)
        self.append(self.audio)

        self.knoepfe = Gtk.Stack()
        self.knoepfe.set_transition_type(Gtk.StackTransitionType.CROSSFADE)
        aufdecken = knopf("Aufdecken   ␣ Leertaste", self.aufdecken, ["haupt"])
        aufdecken.set_halign(Gtk.Align.CENTER)
        self.knoepfe.add_named(aufdecken, "aufdecken")
        self.bewertung = BewertungsLeiste(self.bewerten)
        self.knoepfe.add_named(self.bewertung, "bewerten")
        fertig = box(False, 10, halign=Gtk.Align.CENTER)
        fertig.append(knopf("➕  10 neue Karten", lambda: self.mehr(10), ["haupt"]))
        self.knoepfe.add_named(fertig, "fertig")
        self.append(self.knoepfe)

    # -- Ablauf
    def sprache_gesetzt(self) -> None:
        sp = self.f.sprache
        mehrere_stufen = len({k.stufe for k in sp.vokabeln}) > 1
        namen, self.themen = ["Alle Themen"], [None]
        for kat in sp.kategorien():
            stufe = next(k.stufe for k in sp.vokabeln if k.kat == kat)
            namen.append(f"{kat}  · Stufe {stufe}" if mehrere_stufen and stufe > 1 else kat)
            self.themen.append(kat)
        self._thema_sperre = True
        self.thema.set_model(Gtk.StringList.new(namen))
        self.thema.set_selected(0)
        self._thema_sperre = False

    def thema_gewechselt(self, *_):
        if getattr(self, "_thema_sperre", False) or not hasattr(self.f, "sprache"):
            return
        self.neu_starten()

    def karten_auswahl(self) -> list[Karte]:
        sp = self.f.sprache
        i = self.thema.get_selected()
        thema = self.themen[i] if 0 <= i < len(self.themen) else None
        return [k for k in sp.vokabeln if thema is None or k.kat == thema]

    def neu_starten(self) -> None:
        sp = self.f.sprache
        self.sitzung = Sitzung(self.f.fs, sp.code, self.karten_auswahl(), int(self.f.fs.get("neue_pro_tag")))
        self.zeige()

    def info_aktualisieren(self) -> None:
        s = self.sitzung
        if s:
            stat = self.f.fs.karten_statistik(self.f.sprache.code, self.karten_auswahl())
            self.info.set_text(
                f"Noch {s.rest()} in dieser Runde  ·  {stat['gesehen']}/{stat['gesamt']} begonnen  ·  {stat['sicher']} sicher")
        self.f.tagesziel_anzeigen(self.ziel_text, self.ziel_balken)

    def zeige(self) -> None:
        fs, sp = self.f.fs, self.f.sprache
        self.karte = karte = self.sitzung.aktuelle()
        self.info_aktualisieren()
        for w in (self.trenner, self.antwort, self.antwort_aus):
            w.set_visible(False)
        if karte is None:
            self.kat.set_text("")
            self.hinweis.set_text("")
            self.frage.set_text("Für heute alles geschafft! 🎉")
            self.frage_aus.set_text("Die nächsten Wiederholungen kommen, wenn sie fällig sind.\n"
                                    "Wenn du noch Lust hast, hol dir neue Karten dazu.")
            self.frage_aus.set_visible(True)
            self.audio.setze(None)
            self.knoepfe.set_visible_child_name("fertig")
            return

        zustand = fs.zustand(sp.code, karte.id)
        richtung = fs.get("richtung")
        if zustand is None:
            richtung = "ziel-de"  # neue Wörter zuerst ansehen und anhören
        elif richtung == "gemischt":
            richtung = random.choice(["ziel-de", "de-ziel"])
        self.richtung = richtung

        kat = karte.kat.upper()
        if karte.stufe > 1:
            kat += f"  ·  STUFE {karte.stufe}"
        elif karte.eigen:
            kat = "EIGENES WORT"
        self.kat.set_text(f"NEU  ·  {kat}" if zustand is None else kat)
        if richtung == "ziel-de":
            self.hinweis.set_text("Was heißt das auf Deutsch?")
            self.frage.set_text(karte.ziel)
            self.frage_aus.set_text(karte.aus)
            self.frage_aus.set_visible(bool(karte.aus) and fs.get("aussprache_zeigen"))
            self.audio.setze(karte.ziel)
            if fs.get("autoplay") and self.f.sichtbar(self):
                self.audio.anhoeren()
        else:
            self.hinweis.set_text(f"Wie heißt das auf {sp.name}?")
            self.frage.set_text(karte.de)
            self.frage_aus.set_visible(False)
            self.audio.setze(None)
        self.knoepfe.set_visible_child_name("aufdecken")

    def aufdecken(self) -> None:
        if not self.karte or self.knoepfe.get_visible_child_name() != "aufdecken":
            return
        k, fs = self.karte, self.f.fs
        self.trenner.set_visible(True)
        self.antwort.set_visible(True)
        if self.richtung == "ziel-de":
            self.antwort.set_text(k.de)
            self.frage_aus.set_visible(bool(k.aus))
        else:
            self.antwort.set_text(k.ziel)
            self.antwort_aus.set_text(k.aus)
            self.antwort_aus.set_visible(bool(k.aus))
            self.audio.setze(k.ziel)
            if fs.get("autoplay") and self.f.sichtbar(self):
                self.audio.anhoeren()
        self.bewertung.aktualisiere(fs.zustand(self.f.sprache.code, k.id))
        self.knoepfe.set_visible_child_name("bewerten")

    def bewerten(self, note: int) -> None:
        if self.knoepfe.get_visible_child_name() != "bewerten":
            return
        self.sitzung.bewertet(note)
        self.f.gelernt()
        self.zeige()

    def mehr(self, anzahl: int) -> None:
        if self.sitzung.mehr_neue(anzahl) == 0:
            self.f.status("Du hast schon alle Vokabeln hier angefangen. Eigene Wörter fügst du oben mit „＋ Wort“ hinzu.")
        self.zeige()

    def taste(self, keyval: int) -> bool:
        zustand = self.knoepfe.get_visible_child_name()
        if zustand == "aufdecken" and keyval in (Gdk.KEY_space, *ENTER):
            self.aufdecken()
            return True
        n = taste_zahl(keyval)
        if zustand == "bewerten" and n:
            self.bewerten(n)
            return True
        return self.audio.taste(keyval)


# ---------------------------------------------------------------- Seite: Sätze

class SatzSeite(Gtk.Box):
    def __init__(self, fenster: "Fenster"):
        super().__init__(orientation=Gtk.Orientation.VERTICAL, spacing=16)
        self.f = fenster
        self.set_margin_top(18)
        self.set_margin_bottom(18)
        self.set_margin_start(28)
        self.set_margin_end(28)
        self.sitzung: Sitzung | None = None
        self.karte = None
        self.vorschlag = 3
        self.richtung = "de-ziel"

        kopf = box(False, 14)
        self.info = label("", ["info"], xalign=0)
        self.info.set_hexpand(True)
        self.richtung_auswahl = Gtk.DropDown.new_from_strings(["", ""])
        self.richtung_auswahl.connect("notify::selected", self.richtung_gewechselt)
        self.ziel_text = label("", ["info"], xalign=1, wrap=False)
        self.ziel_balken = balken()
        self.ziel_balken.set_size_request(160, -1)
        self.ziel_balken.set_hexpand(False)
        for w in (self.info, self.richtung_auswahl, self.ziel_text, self.ziel_balken):
            kopf.append(w)
        self.append(kopf)

        karte = box(True, 10, valign=Gtk.Align.CENTER)
        karte.add_css_class("karte")
        karte.set_vexpand(True)
        self.hinweis = label("", ["hinweis"])
        self.frage = label("", ["frage-satz"])
        self.frage_aus = label("", ["aussprache"])
        self.eingabe = Gtk.Entry()
        self.eingabe.set_margin_top(12)
        self.eingabe.set_margin_bottom(6)
        self.eingabe.connect("activate", lambda *_: self.pruefen())
        self.ergebnis = label("")
        self.loesung = label("", ["antwort-satz"])
        self.loesung_aus = label("", ["aussprache"])
        self.unterschiede = label("", ["de-text"], markup=True)
        self.extra = label("", ["gedimmt", "klein"])
        for w in (self.hinweis, self.frage, self.frage_aus, self.eingabe, self.ergebnis, self.loesung,
                  self.loesung_aus, self.unterschiede, self.extra):
            karte.append(w)
        self.append(karte)

        self.audio = AudioLeiste(fenster)
        self.append(self.audio)

        self.knoepfe = Gtk.Stack()
        self.knoepfe.set_transition_type(Gtk.StackTransitionType.CROSSFADE)
        pruef = box(False, 10, halign=Gtk.Align.CENTER)
        pruef.append(knopf("Prüfen   ⏎ Enter", self.pruefen, ["haupt"]))
        pruef.append(knopf("Weiß ich nicht", lambda: self.pruefen(weiss_nicht=True)))
        self.knoepfe.add_named(pruef, "pruefen")
        bew = box(True, 6, halign=Gtk.Align.CENTER)
        self.bewertung = BewertungsLeiste(self.bewerten)
        bew.append(self.bewertung)
        bew.append(label("Enter übernimmt den gelb markierten Vorschlag, 1–4 wählt selbst.", ["gedimmt", "klein"]))
        self.knoepfe.add_named(bew, "bewerten")
        fertig = box(False, 10, halign=Gtk.Align.CENTER)
        fertig.append(knopf("➕  5 neue Sätze", lambda: self.mehr(5), ["haupt"]))
        self.knoepfe.add_named(fertig, "fertig")
        self.append(self.knoepfe)

    def sprache_gesetzt(self) -> None:
        name = self.f.sprache.name
        self.richtung_auswahl.set_model(Gtk.StringList.new([f"Deutsch → {name}  (tippen)", f"{name} → Deutsch  (verstehen)"]))
        self.richtung_auswahl.set_selected(0 if self.f.fs.get("satz_richtung") == "de-ziel" else 1)

    def richtung_gewechselt(self, *_):
        if not hasattr(self.f, "sprache"):
            return
        neu = "de-ziel" if self.richtung_auswahl.get_selected() == 0 else "ziel-de"
        if neu != self.f.fs.get("satz_richtung"):
            self.f.fs.set("satz_richtung", neu)
            if self.karte is not None and self.knoepfe.get_visible_child_name() == "pruefen":
                self.zeige()

    def neu_starten(self) -> None:
        sp = self.f.sprache
        limit = max(3, int(self.f.fs.get("neue_pro_tag")) // 2)
        self.sitzung = Sitzung(self.f.fs, sp.code, sp.saetze, limit)
        self.zeige()

    def info_aktualisieren(self) -> None:
        stat = self.f.fs.karten_statistik(self.f.sprache.code, self.f.sprache.saetze)
        self.info.set_text(f"Noch {self.sitzung.rest()} in dieser Runde   ·   {stat['gesehen']} von {stat['gesamt']} Sätzen begonnen")
        self.f.tagesziel_anzeigen(self.ziel_text, self.ziel_balken)

    def zeige(self) -> None:
        fs, sp = self.f.fs, self.f.sprache
        self.karte = k = self.sitzung.aktuelle()
        self.info_aktualisieren()
        for w in (self.ergebnis, self.loesung, self.loesung_aus, self.unterschiede, self.extra):
            w.set_visible(False)
        self.eingabe.set_text("")
        self.eingabe.set_sensitive(True)
        if k is None:
            self.hinweis.set_text("")
            self.frage.set_text("Für heute alle Sätze geschafft! 🎉")
            self.frage_aus.set_text("Morgen geht's weiter – oder hol dir neue Sätze dazu.")
            self.frage_aus.set_visible(True)
            self.eingabe.set_visible(False)
            self.audio.setze(None)
            self.knoepfe.set_visible_child_name("fertig")
            return
        self.eingabe.set_visible(True)
        self.richtung = fs.get("satz_richtung")
        if self.richtung == "de-ziel":
            self.hinweis.set_text(f"Übersetze ins {sp.name.removesuffix('isch')}ische:" if sp.name.endswith("isch")
                                  else f"Übersetze ins {sp.name}:")
            self.frage.set_text(k.de)
            self.frage_aus.set_visible(False)
            tipp = f"  ({UMSCHRIFT_TIPP[sp.code]})" if sp.code in UMSCHRIFT_TIPP else ""
            self.eingabe.set_placeholder_text(f"Deine Übersetzung …{tipp}")
            self.audio.setze(None)
        else:
            self.hinweis.set_text("Was bedeutet dieser Satz?")
            self.frage.set_text(k.ziel)
            self.frage_aus.set_text(k.aus)
            self.frage_aus.set_visible(bool(k.aus) and fs.get("aussprache_zeigen"))
            self.eingabe.set_placeholder_text("Deine Übersetzung auf Deutsch … (oder leer lassen und Enter)")
            self.audio.setze(k.ziel)
            if fs.get("autoplay") and self.f.sichtbar(self):
                self.audio.anhoeren()
        self.knoepfe.set_visible_child_name("pruefen")
        self.bei_anzeige()

    def bei_anzeige(self) -> None:
        if self.knoepfe.get_visible_child_name() == "pruefen" and self.karte is not None:
            def fokus():
                self.eingabe.grab_focus_without_selecting()
                return False  # nur einmal ausführen (True hieße: immer wieder)
            GLib.idle_add(fokus)

    def pruefen(self, weiss_nicht: bool = False) -> None:
        if self.karte is None or self.knoepfe.get_visible_child_name() != "pruefen":
            return
        k, fs = self.karte, self.f.fs
        eingabe = "" if weiss_nicht else self.eingabe.get_text().strip()
        if self.richtung == "de-ziel":
            loesung, loesung_aus = k.ziel, k.aus
        else:
            loesung, loesung_aus = k.de, ""
        ergebnis, _, hinweis = pruefen(eingabe, loesung, loesung_aus)
        if not eingabe:
            ergebnis, hinweis = "falsch", ""
        if self.richtung == "ziel-de" and eingabe:
            hinweis = "Deutsche Übersetzungen können unterschiedlich klingen – bewerte dich ruhig selbst."
        texte = {"richtig": "✓  Richtig!", "fast": "≈  Fast richtig", "falsch": "✗  Noch nicht ganz" if eingabe else "Die Lösung:"}
        self.ergebnis.set_text(texte[ergebnis])
        for kl in ("richtig", "fast", "falsch"):
            self.ergebnis.remove_css_class(kl)
        self.ergebnis.add_css_class(ergebnis if eingabe else "fast")
        self.loesung.set_text(loesung)
        self.loesung_aus.set_text(loesung_aus)
        self.loesung_aus.set_visible(bool(loesung_aus))
        markiert = unterschiede_markup(eingabe, loesung) if eingabe and ergebnis != "richtig" else ""
        if markiert and self.richtung == "de-ziel":
            self.unterschiede.set_markup("Abweichungen:  " + markiert)
            self.unterschiede.set_visible(True)
        self.extra.set_text(hinweis)
        self.extra.set_visible(bool(hinweis))
        for w in (self.ergebnis, self.loesung):
            w.set_visible(True)
        if self.richtung == "ziel-de":
            self.frage_aus.set_visible(bool(k.aus))
        self.f.set_focus(None)  # Fokus sauber abgeben, bevor das Feld gesperrt wird
        self.eingabe.set_sensitive(False)
        self.audio.setze(k.ziel)
        if self.richtung == "de-ziel" and fs.get("autoplay") and self.f.sichtbar(self):
            self.audio.anhoeren()
        self.vorschlag = vorgeschlagene_note(ergebnis)
        self.bewertung.aktualisiere(fs.zustand(self.f.sprache.code, k.id), self.vorschlag)
        self.knoepfe.set_visible_child_name("bewerten")

    def bewerten(self, note: int) -> None:
        if self.knoepfe.get_visible_child_name() != "bewerten":
            return
        self.sitzung.bewertet(note)
        self.f.gelernt()
        self.zeige()

    def mehr(self, anzahl: int) -> None:
        if self.sitzung.mehr_neue(anzahl) == 0:
            self.f.status("Du hast schon alle Sätze dieser Sprache angefangen. Eigene fügst du oben mit „＋ Wort“ hinzu.")
        self.zeige()

    def taste(self, keyval: int) -> bool:
        zustand = self.knoepfe.get_visible_child_name()
        if zustand == "bewerten":
            if keyval in ENTER or keyval == Gdk.KEY_space:
                self.bewerten(self.vorschlag)
                return True
            n = taste_zahl(keyval)
            if n:
                self.bewerten(n)
                return True
        if zustand == "pruefen" and keyval in ENTER:
            self.eingabe.grab_focus_without_selecting()
            return True
        return self.audio.taste(keyval)


# ---------------------------------------------------------------- Seite: Dialoge

class DialogZeileWidget(Gtk.Box):
    def __init__(self, seite: "DialogSeite", index: int, zeile):
        super().__init__(orientation=Gtk.Orientation.HORIZONTAL, spacing=14)
        self.add_css_class("dialogzeile")
        self.seite, self.index, self.zeile = seite, index, zeile
        sprecher = label(zeile.wer, ["sprecher", "sprecher-a" if zeile.wer == "A" else "sprecher-b"], wrap=False)
        sprecher.set_valign(Gtk.Align.CENTER)
        self.append(sprecher)
        mitte = box(True, 3, hexpand=True)
        self.ziel = label(zeile.ziel, ["dialog-ziel"], xalign=0)
        self.aus = label(zeile.aus, ["aussprache"], xalign=0)
        self.de = label(zeile.de, ["de-text"], xalign=0)
        for w in (self.ziel, self.aus, self.de):
            mitte.append(w)
        self.append(mitte)
        rechts = box(False, 6, valign=Gtk.Align.CENTER)
        rechts.append(knopf("🔊", lambda: seite.zeile_hoeren(index), ["klein"], "Anhören"))
        rechts.append(knopf("🐢", lambda: seite.zeile_hoeren(index, True), ["klein"], "Langsam anhören"))
        self.b_aufnahme = knopf("🎙", lambda: seite.zeile_aufnahme(index), ["klein"],
                                "Nachsprechen: aufnehmen, nochmal drücken → Original und du werden abgespielt")
        rechts.append(self.b_aufnahme)
        self.append(rechts)

    def markiere(self, art: str | None) -> None:
        self.remove_css_class("aktiv")
        self.remove_css_class("dran")
        if art == "aktiv":
            self.add_css_class("aktiv")
        elif art == "dran":
            self.add_css_class("dran")


class DialogSeite(Gtk.Box):
    def __init__(self, fenster: "Fenster"):
        super().__init__(orientation=Gtk.Orientation.HORIZONTAL, spacing=20)
        self.f = fenster
        self.set_margin_top(18)
        self.set_margin_bottom(18)
        self.set_margin_start(22)
        self.set_margin_end(22)
        self.dialog: Dialog | None = None
        self.zeilen: list[DialogZeileWidget] = []
        self.aufnahme_zeile: int | None = None

        links = box(True, 8)
        links.set_size_request(230, -1)
        links.append(label("Dialoge", ["untertitel"], xalign=0))
        self.liste = Gtk.ListBox()
        self.liste.set_selection_mode(Gtk.SelectionMode.SINGLE)
        self.liste.connect("row-selected", self.dialog_gewaehlt)
        links.append(self.liste)
        links.append(label("So übst du:\n1. Ganz anhören\n2. Jede Zeile mit 🎙 nachsprechen\n"
                           "3. Rollenspiel: du sprichst eine Rolle,\n    danach hörst du, wie es richtig klingt",
                           ["gedimmt", "klein"], xalign=0))
        self.append(links)

        rechts = box(True, 12, hexpand=True)
        kopf = box(False, 12)
        self.titel = label("", ["titel"], xalign=0)
        self.titel.set_hexpand(True)
        kopf.append(self.titel)
        self.s_aus = Gtk.Switch(valign=Gtk.Align.CENTER)
        self.s_de = Gtk.Switch(valign=Gtk.Align.CENTER)
        kopf.append(label("Aussprache", ["info"], wrap=False))
        kopf.append(self.s_aus)
        kopf.append(label("Deutsch", ["info"], wrap=False))
        kopf.append(self.s_de)
        self.s_aus.connect("notify::active", self.sichtbarkeit)
        self.s_de.connect("notify::active", self.sichtbarkeit)
        rechts.append(kopf)

        scroll = Gtk.ScrolledWindow(vexpand=True)
        scroll.set_policy(Gtk.PolicyType.NEVER, Gtk.PolicyType.AUTOMATIC)
        self.zeilen_box = box(True, 10)
        scroll.set_child(self.zeilen_box)
        rechts.append(scroll)

        steuerung = box(False, 8, halign=Gtk.Align.CENTER)
        steuerung.append(knopf("▶  Ganzer Dialog", self.ganz_abspielen, ["haupt"]))
        self.rolle = Gtk.DropDown.new_from_strings(["Ich spreche A", "Ich spreche B"])
        self.rolle.set_selected(1)
        steuerung.append(self.rolle)
        steuerung.append(knopf("🎭  Rollenspiel", self.rollenspiel, tooltip="Du sprichst deine Zeilen, danach hörst du sie zum Vergleich"))
        steuerung.append(knopf("⏹  Stopp", self.stopp, tooltip="Taste Esc"))
        steuerung.append(knopf("✓  Geübt", self.geuebt, tooltip="Diesen Dialog als geübt zählen"))
        rechts.append(steuerung)
        self.append(rechts)

    def sprache_gesetzt(self) -> None:
        self.stopp()
        while (zeile := self.liste.get_first_child()) is not None:
            self.liste.remove(zeile)
        self.zeilen_labels: list[Gtk.Label] = []
        for d in self.f.sprache.dialoge:
            inhalt = box(True, 2)
            inhalt.append(label(d.titel, xalign=0))
            zahl = label("", ["gedimmt", "klein"], xalign=0)
            inhalt.append(zahl)
            self.zeilen_labels.append(zahl)
            self.liste.append(inhalt)
        self.zaehler_aktualisieren()
        aus, de = bool(self.f.fs.get("aussprache_zeigen")), bool(self.f.fs.get("uebersetzung_zeigen"))
        self.s_aus.set_active(aus)
        self.s_de.set_active(de)
        erste = self.liste.get_row_at_index(0)
        if erste:
            self.liste.select_row(erste)

    def zaehler_aktualisieren(self) -> None:
        for d, lab in zip(self.f.sprache.dialoge, self.zeilen_labels):
            n = self.f.fs.dialog_anzahl(self.f.sprache.code, d.id)
            lab.set_text(f"{len(d.zeilen)} Zeilen · {n}× geübt" if n else f"{len(d.zeilen)} Zeilen · noch nicht geübt")

    def dialog_gewaehlt(self, _liste, zeile) -> None:
        self.stopp()
        while (kind := self.zeilen_box.get_first_child()) is not None:
            self.zeilen_box.remove(kind)
        self.zeilen = []
        if zeile is None:
            self.dialog = None
            return
        self.dialog = self.f.sprache.dialoge[zeile.get_index()]
        self.titel.set_text(self.dialog.titel)
        for i, z in enumerate(self.dialog.zeilen):
            w = DialogZeileWidget(self, i, z)
            self.zeilen.append(w)
            self.zeilen_box.append(w)
        self.sichtbarkeit()

    def sichtbarkeit(self, *_):
        aus, de = self.s_aus.get_active(), self.s_de.get_active()
        if hasattr(self.f, "fs"):
            self.f.fs.daten["einstellungen"]["uebersetzung_zeigen"] = de
        for w in self.zeilen:
            w.aus.set_visible(aus and bool(w.zeile.aus))
            w.de.set_visible(de and bool(w.zeile.de))

    def markiere(self, index: int | None, art: str | None = None) -> bool:
        for w in self.zeilen:
            w.markiere(art if w.index == index else None)
        return False

    # -- Abspielen
    def zeile_hoeren(self, index: int, langsam: bool = False) -> None:
        if not self.f.audio_ok(melden=True):
            return
        z = self.dialog.zeilen[index]
        self.markiere(index, "aktiv")
        self.f.sprecher.sprich(z.ziel, self.f.sprache.stimme, langsam,
                               fertig=lambda ok: GLib.idle_add(self.markiere, None))

    def zeile_aufnahme(self, index: int) -> None:
        r = self.f.rekorder
        if not r.verfuegbar:
            self.f.status("Aufnehmen geht nicht: pw-record wurde nicht gefunden.")
            return
        if r.laeuft:
            vorher = self.aufnahme_zeile
            r.stopp()
            self.aufnahme_zeile = None
            for w in self.zeilen:
                w.b_aufnahme.set_label("🎙")
                w.b_aufnahme.remove_css_class("aufnahme")
            if vorher is not None and r.hat_aufnahme and self.f.audio_ok():
                z = self.dialog.zeilen[vorher]
                self.f.status("Erst das Original, dann du …")
                self.markiere(vorher, "aktiv")
                self.f.sprecher.ablauf([("sprich", z.ziel, self.f.sprache.stimme, False), ("pause", 0.5), ("datei", r.datei)],
                                       fertig=lambda ok: GLib.idle_add(self.markiere, None))
            if vorher == index:
                return
        self.f.sprecher.stopp()
        self.aufnahme_zeile = index
        r.start()
        w = self.zeilen[index]
        w.b_aufnahme.set_label("⏹")
        w.b_aufnahme.add_css_class("aufnahme")
        self.markiere(index, "dran")
        self.f.status("🎙 Aufnahme läuft – sprich die markierte Zeile und drück dann ⏹.", dauer=0)

    def ganz_abspielen(self) -> None:
        if not self.dialog or not self.f.audio_ok(melden=True):
            return
        schritte, info = [], []
        for i, z in enumerate(self.dialog.zeilen):
            schritte += [("sprich", z.ziel, self.f.sprache.stimme, False), ("pause", 0.6)]
            info += [(i, "aktiv"), (i, "aktiv")]
        self.f.sprecher.ablauf(schritte, fertig=lambda ok: GLib.idle_add(self.markiere, None),
                               bei_schritt=lambda n: GLib.idle_add(self.markiere, *info[n]))

    def rollenspiel(self) -> None:
        if not self.dialog or not self.f.audio_ok(melden=True):
            return
        rolle = "A" if self.rolle.get_selected() == 0 else "B"
        stimme = self.f.sprache.stimme
        schritte, info = [], []
        for i, z in enumerate(self.dialog.zeilen):
            if z.wer == rolle:
                schritte += [("warte_fuer", z.ziel, stimme), ("sprich", z.ziel, stimme, False)]
                info += [(i, "dran", "🎤 Du bist dran – sprich die gelb markierte Zeile!"), (i, "aktiv", "So klingt es richtig:")]
            else:
                schritte.append(("sprich", z.ziel, stimme, False))
                info.append((i, "aktiv", "Hör zu …"))
            schritte.append(("pause", 0.5))
            info.append((i, None, None))

        def schritt(n):
            i, art, text = info[n]
            self.markiere(i, art)
            if text:
                self.f.status(text, dauer=0)
            return False

        def fertig(ok):
            self.markiere(None)
            if ok:
                n = self.f.fs.dialog_geuebt(self.f.sprache.code, self.dialog.id, len(self.dialog.zeilen))
                self.zaehler_aktualisieren()
                self.f.gelernt()
                self.f.status(f"Rollenspiel geschafft! Dialog jetzt {n}× geübt. 👏")
            else:
                self.f.status("")
            return False

        self.f.sprecher.ablauf(schritte, fertig=lambda ok: GLib.idle_add(fertig, ok),
                               bei_schritt=lambda n: GLib.idle_add(schritt, n))

    def stopp(self) -> None:
        self.f.sprecher.stopp()
        if self.f.rekorder.laeuft:
            self.f.rekorder.stopp()
        self.aufnahme_zeile = None
        for w in self.zeilen:
            w.b_aufnahme.set_label("🎙")
            w.b_aufnahme.remove_css_class("aufnahme")
        self.markiere(None)

    def geuebt(self) -> None:
        if not self.dialog:
            return
        n = self.f.fs.dialog_geuebt(self.f.sprache.code, self.dialog.id, len(self.dialog.zeilen))
        self.zaehler_aktualisieren()
        self.f.gelernt()
        self.f.status(f"„{self.dialog.titel}“ ist jetzt {n}× geübt.")

    def taste(self, keyval: int) -> bool:
        if keyval == Gdk.KEY_Escape:
            self.stopp()
            return True
        return False


# ---------------------------------------------------------------- Seite: Hören

class HoerSeite(Gtk.Box):
    """Hör-Training: nur zuhören und die richtige Bedeutung auswählen."""

    def __init__(self, fenster: "Fenster"):
        super().__init__(orientation=Gtk.Orientation.VERTICAL, spacing=18)
        self.f = fenster
        for seite in ("top", "bottom"):
            getattr(self, f"set_margin_{seite}")(18)
        for seite in ("start", "end"):
            getattr(self, f"set_margin_{seite}")(28)
        self.sitzung: Sitzung | None = None
        self.karte: Karte | None = None
        self.pool: list[Karte] = []
        self.optionen: list[str] = []
        self.richtig_index = 0
        self.beantwortet = False

        kopf = box(False, 14)
        self.art = Gtk.DropDown.new_from_strings(["Wörter", "Sätze"])
        self.art.set_tooltip_text("Wörter oder ganze Sätze hören")
        self.art.connect("notify::selected", lambda *_: self.neu_starten() if hasattr(self.f, "sprache") else None)
        self.info = label("", ["info"], xalign=0)
        self.info.set_hexpand(True)
        self.ziel_text = label("", ["info"], xalign=1, wrap=False)
        self.ziel_balken = balken()
        self.ziel_balken.set_size_request(160, -1)
        self.ziel_balken.set_hexpand(False)
        for w in (self.art, self.info, self.ziel_text, self.ziel_balken):
            kopf.append(w)
        self.append(kopf)

        karte = box(True, 12, valign=Gtk.Align.CENTER)
        karte.add_css_class("karte")
        karte.set_vexpand(True)
        self.hinweis = label("", ["hinweis"])
        self.b_play = knopf("🔊", self.abspielen, ["riesig"], "Nochmal anhören  (Taste P)")
        self.b_play.set_halign(Gtk.Align.CENTER)
        self.b_langsam = knopf("🐢  Langsam", lambda: self.abspielen(True), ["klein"], "Langsam anhören  (Taste L)")
        self.b_langsam.set_halign(Gtk.Align.CENTER)
        self.ergebnis = label("")
        self.loesung = label("", ["antwort-satz"])
        self.loesung_aus = label("", ["aussprache"])
        for w in (self.hinweis, self.b_play, self.b_langsam, self.ergebnis, self.loesung, self.loesung_aus):
            karte.append(w)
        self.append(karte)

        self.wahl_grid = Gtk.Grid(column_spacing=10, row_spacing=10, column_homogeneous=True)
        self.wahl_knoepfe: list[Gtk.Button] = []
        for i in range(4):
            b = Gtk.Button()
            b.set_focus_on_click(False)
            b.add_css_class("wahl")
            lab = Gtk.Label()
            lab.set_wrap(True)
            lab.set_justify(Gtk.Justification.CENTER)
            b.set_child(lab)
            b.set_hexpand(True)
            b.connect("clicked", lambda _b, n=i: self.waehlen(n))
            self.wahl_grid.attach(b, i % 2, i // 2, 1, 1)
            self.wahl_knoepfe.append(b)
        self.append(self.wahl_grid)

        self.unten = Gtk.Stack()
        self.unten.set_transition_type(Gtk.StackTransitionType.CROSSFADE)
        self.unten.add_named(label("Wähle mit der Maus oder mit den Tasten 1–4.   P = nochmal anhören · L = langsam",
                                   ["gedimmt", "klein"]), "waehlen")
        weiter = knopf("Weiter   ⏎ Enter", self.weiter, ["haupt"])
        weiter.set_halign(Gtk.Align.CENTER)
        self.unten.add_named(weiter, "weiter")
        fertig = box(False, 10, halign=Gtk.Align.CENTER)
        fertig.append(knopf("➕  10 neue dazu", lambda: self.mehr(10), ["haupt"]))
        self.unten.add_named(fertig, "fertig")
        self.append(self.unten)

    def _karten(self) -> list[Karte]:
        sp = self.f.sprache
        quelle = sp.vokabeln if self.art.get_selected() == 0 else sp.saetze
        # eigene Kennung, damit Hören getrennt von den Karteikarten wiederholt wird
        return [Karte(f"h-{k.id}", "h", k.de, k.ziel, k.aus, k.kat, k.stufe, k.eigen) for k in quelle]

    def neu_starten(self) -> None:
        self.pool = self._karten()
        self.sitzung = Sitzung(self.f.fs, self.f.sprache.code, self.pool, max(5, int(self.f.fs.get("neue_pro_tag"))))
        self.zeige()

    def info_aktualisieren(self) -> None:
        if self.sitzung:
            stat = self.f.fs.karten_statistik(self.f.sprache.code, self.pool)
            self.info.set_text(f"Noch {self.sitzung.rest()} in dieser Runde  ·  {stat['gesehen']}/{stat['gesamt']} "
                               f"schon gehört  ·  {stat['sicher']} sicher")
        self.f.tagesziel_anzeigen(self.ziel_text, self.ziel_balken)

    def zeige(self) -> None:
        self.karte = k = self.sitzung.aktuelle()
        self.info_aktualisieren()
        self.beantwortet = False
        for w in (self.ergebnis, self.loesung, self.loesung_aus):
            w.set_visible(False)
        if k is None:
            self.hinweis.set_text("Für heute alles gehört! 🎉\nHol dir neue dazu oder übe morgen weiter.")
            for w in (self.b_play, self.b_langsam, self.wahl_grid):
                w.set_visible(False)
            self.unten.set_visible_child_name("fertig")
            return
        for w in (self.b_play, self.b_langsam, self.wahl_grid):
            w.set_visible(True)
        problem = None if self.f.audio_ok() else self.f.sprecher.problem(self.f.sprache.stimme)
        self.hinweis.set_text(f"Ohne Ton geht das Hör-Training nicht: {problem}" if problem
                              else "Hör gut zu – was bedeutet das?")
        # drei falsche Antworten, möglichst aus demselben Thema
        gleich = [x.de for x in self.pool if x.kat == k.kat and x.de != k.de]
        andere = [x.de for x in self.pool if x.de != k.de]
        random.shuffle(gleich)
        random.shuffle(andere)
        wahl: list[str] = []
        for d in gleich + andere:
            if d not in wahl:
                wahl.append(d)
            if len(wahl) == 3:
                break
        wahl.append(k.de)
        random.shuffle(wahl)
        self.optionen = wahl
        self.richtig_index = wahl.index(k.de)
        for i, b in enumerate(self.wahl_knoepfe):
            b.remove_css_class("richtig-wahl")
            b.remove_css_class("falsch-wahl")
            b.set_visible(i < len(wahl))
            if i < len(wahl):
                b.get_child().set_text(f"{i + 1}   {wahl[i]}")
        self.unten.set_visible_child_name("waehlen")
        if self.f.sichtbar(self):
            self.abspielen()

    def bei_anzeige(self) -> None:
        if self.karte is not None and not self.beantwortet:
            self.abspielen()

    def abspielen(self, langsam: bool = False) -> None:
        if self.karte and self.f.audio_ok(melden=True):
            self.f.sprich(self.karte.ziel, langsam)

    def waehlen(self, n: int) -> None:
        if self.beantwortet or self.karte is None or n >= len(self.optionen):
            return
        self.beantwortet = True
        k = self.karte
        richtig = n == self.richtig_index
        self.wahl_knoepfe[self.richtig_index].add_css_class("richtig-wahl")
        if not richtig:
            self.wahl_knoepfe[n].add_css_class("falsch-wahl")
        note = 3 if richtig else 1
        tage, _ = Fortschritt.naechster_abstand(self.f.fs.zustand(self.f.sprache.code, k.id), note)
        self.sitzung.bewertet(note)
        for kl in ("richtig", "falsch"):
            self.ergebnis.remove_css_class(kl)
        self.ergebnis.add_css_class("richtig" if richtig else "falsch")
        self.ergebnis.set_text(("✓  Richtig!" if richtig else f"✗  Gemeint war: {k.de}")
                               + (f"   ·   kommt {abstand_text(tage)} wieder" if tage > 0 else "   ·   kommt gleich nochmal"))
        self.loesung.set_text(k.ziel)
        self.loesung_aus.set_text(k.aus)
        self.loesung_aus.set_visible(bool(k.aus))
        self.ergebnis.set_visible(True)
        self.loesung.set_visible(True)
        self.unten.set_visible_child_name("weiter")
        self.f.gelernt()

    def weiter(self) -> None:
        if self.beantwortet:
            self.zeige()

    def mehr(self, anzahl: int) -> None:
        if self.sitzung.mehr_neue(anzahl) == 0:
            self.f.status("Du hast schon alles hier mindestens einmal gehört.")
        self.zeige()

    def taste(self, keyval: int) -> bool:
        n = taste_zahl(keyval)
        if n and not self.beantwortet and self.karte is not None:
            self.waehlen(n - 1)
            return True
        if self.beantwortet and (keyval in ENTER or keyval == Gdk.KEY_space):
            self.weiter()
            return True
        k = Gdk.keyval_to_lower(keyval)
        if k == Gdk.KEY_p:
            self.abspielen()
            return True
        if k == Gdk.KEY_l:
            self.abspielen(True)
            return True
        return False


# ---------------------------------------------------------------- Seite: Alphabet

class AlphabetSeite(Gtk.Box):
    """Buchstaben, Schriftzeichen und besondere Laute: üben (mit Wiederholung) und Übersicht."""

    def __init__(self, fenster: "Fenster"):
        super().__init__(orientation=Gtk.Orientation.VERTICAL, spacing=14)
        self.f = fenster
        for seite in ("top", "bottom"):
            getattr(self, f"set_margin_{seite}")(18)
        for seite in ("start", "end"):
            getattr(self, f"set_margin_{seite}")(28)
        self.sitzung: Sitzung | None = None
        self.zeichen_akt: Zeichen | None = None
        self.kacheln: dict[str, Gtk.Button] = {}

        kopf = box(False, 14)
        self.innen = Gtk.Stack()
        self.innen.set_transition_type(Gtk.StackTransitionType.CROSSFADE)
        self.innen.set_vexpand(True)
        modus = Gtk.StackSwitcher(stack=self.innen)
        self.info = label("", ["info"], xalign=0)
        self.info.set_hexpand(True)
        kopf.append(modus)
        kopf.append(self.info)
        self.append(kopf)

        ueben = box(True, 16)
        karte = box(True, 10, valign=Gtk.Align.CENTER)
        karte.add_css_class("karte")
        karte.set_vexpand(True)
        self.gruppe = label("", ["kategorie"])
        self.hinweis = label("", ["hinweis"])
        self.zeichen = label("", ["zeichen"])
        self.trenner = Gtk.Separator()
        self.trenner.set_margin_top(8)
        self.trenner.set_margin_bottom(8)
        self.laut = label("", ["antwort"])
        self.beispiel = label("", ["frage-satz"])
        self.bedeutung = label("", ["aussprache"])
        for w in (self.gruppe, self.hinweis, self.zeichen, self.trenner, self.laut, self.beispiel, self.bedeutung):
            karte.append(w)
        ueben.append(karte)
        self.audio = AudioLeiste(fenster)
        ueben.append(self.audio)
        self.knoepfe = Gtk.Stack()
        self.knoepfe.set_transition_type(Gtk.StackTransitionType.CROSSFADE)
        aufdecken = knopf("Aufdecken   ␣ Leertaste", self.aufdecken, ["haupt"])
        aufdecken.set_halign(Gtk.Align.CENTER)
        self.knoepfe.add_named(aufdecken, "aufdecken")
        self.bewertung = BewertungsLeiste(self.bewerten)
        self.knoepfe.add_named(self.bewertung, "bewerten")
        fertig = box(False, 10, halign=Gtk.Align.CENTER)
        fertig.append(knopf("➕  10 neue Zeichen", lambda: self.mehr(10), ["haupt"]))
        self.knoepfe.add_named(fertig, "fertig")
        ueben.append(self.knoepfe)
        self.innen.add_titled(ueben, "ueben", "Üben")

        scroll = Gtk.ScrolledWindow(vexpand=True)
        scroll.set_policy(Gtk.PolicyType.NEVER, Gtk.PolicyType.AUTOMATIC)
        self.uebersicht = box(True, 10)
        scroll.set_child(self.uebersicht)
        self.innen.add_titled(scroll, "uebersicht", "Übersicht")
        self.innen.connect("notify::visible-child", lambda *_: self.kacheln_faerben())
        self.append(self.innen)

    def sprache_gesetzt(self) -> None:
        sp = self.f.sprache
        while (kind := self.uebersicht.get_first_child()) is not None:
            self.uebersicht.remove(kind)
        self.kacheln = {}
        self.uebersicht.append(label("Klick auf ein Zeichen: du hörst das Beispielwort.   "
                                     "Blauer Rand = schon geübt · grüner Rand = sicher", ["gedimmt", "klein"], xalign=0))
        gruppen: list[str] = []
        for z in sp.alphabet:
            if z.gruppe not in gruppen:
                gruppen.append(z.gruppe)
        for g in gruppen:
            if g:
                self.uebersicht.append(label(g, ["untertitel"], xalign=0))
            fb = Gtk.FlowBox()
            fb.set_selection_mode(Gtk.SelectionMode.NONE)
            fb.set_max_children_per_line(10)
            fb.set_min_children_per_line(3)
            fb.set_row_spacing(8)
            fb.set_column_spacing(8)
            for z in (z for z in sp.alphabet if z.gruppe == g):
                b = Gtk.Button()
                b.set_focus_on_click(False)
                b.add_css_class("zeichen-knopf")
                inhalt = box(True, 2)
                oben = label(z.zeichen, ["kachel-zeichen"])
                oben.set_max_width_chars(9)
                unten = label(z.laut, ["gedimmt", "klein"])
                unten.set_max_width_chars(14)
                inhalt.append(oben)
                inhalt.append(unten)
                b.set_child(inhalt)
                b.set_tooltip_text(f"{z.zeichen}  =  {z.laut}\nBeispiel: {z.beispiel}  ({z.bedeutung})")
                b.connect("clicked", lambda _b, z=z: self.kachel_geklickt(z))
                fb.append(b)
                self.kacheln[z.id] = b
            self.uebersicht.append(fb)
        self.kacheln_faerben()
        self.neu_starten()

    def kacheln_faerben(self) -> None:
        code = self.f.sprache.code
        for zid, b in self.kacheln.items():
            z = self.f.fs.zustand(code, zid)
            b.remove_css_class("sicher")
            b.remove_css_class("begonnen")
            if z is not None:
                b.add_css_class("sicher" if z["intervall"] >= SICHER_AB_TAGEN else "begonnen")

    def kachel_geklickt(self, z: Zeichen) -> None:
        self.f.status(f"{z.zeichen}   =   {z.laut}      Beispiel:  {z.beispiel}   ({z.bedeutung})", dauer=0)
        if z.beispiel and self.f.audio_ok(melden=True):
            self.f.sprich(z.beispiel)

    def neu_starten(self) -> None:
        sp = self.f.sprache
        self.sitzung = Sitzung(self.f.fs, sp.code, sp.alphabet, max(5, int(self.f.fs.get("neue_pro_tag"))))
        self.zeige()

    def info_aktualisieren(self) -> None:
        if self.sitzung:
            stat = self.f.fs.karten_statistik(self.f.sprache.code, self.f.sprache.alphabet)
            self.info.set_text(f"Noch {self.sitzung.rest()} in dieser Runde  ·  {stat['gesehen']}/{stat['gesamt']} "
                               f"begonnen  ·  {stat['sicher']} sicher")

    def zeige(self) -> None:
        self.zeichen_akt = z = self.sitzung.aktuelle()
        self.info_aktualisieren()
        for w in (self.trenner, self.laut, self.beispiel, self.bedeutung):
            w.set_visible(False)
        self.audio.setze(None)
        if z is None:
            self.gruppe.set_text("")
            self.hinweis.set_text("")
            self.zeichen.set_text("🎉")
            self.laut.set_text("Für heute alle Zeichen geübt!")
            self.laut.set_visible(True)
            self.knoepfe.set_visible_child_name("fertig")
            return
        neu = self.f.fs.zustand(self.f.sprache.code, z.id) is None
        self.gruppe.set_text(("NEU  ·  " if neu else "") + z.gruppe.upper())
        self.hinweis.set_text("Wie wird das ausgesprochen?")
        self.zeichen.set_text(z.zeichen)
        self.knoepfe.set_visible_child_name("aufdecken")

    def aufdecken(self) -> None:
        z = self.zeichen_akt
        if z is None or self.knoepfe.get_visible_child_name() != "aufdecken":
            return
        self.laut.set_text(z.laut)
        self.beispiel.set_text(z.beispiel)
        self.bedeutung.set_text(z.bedeutung)
        for w in (self.trenner, self.laut):
            w.set_visible(True)
        self.beispiel.set_visible(bool(z.beispiel))
        self.bedeutung.set_visible(bool(z.bedeutung))
        if z.beispiel:
            self.audio.setze(z.beispiel)
            if self.f.fs.get("autoplay") and self.f.sichtbar(self):
                self.audio.anhoeren()
        self.bewertung.aktualisiere(self.f.fs.zustand(self.f.sprache.code, z.id))
        self.knoepfe.set_visible_child_name("bewerten")

    def bewerten(self, note: int) -> None:
        if self.knoepfe.get_visible_child_name() != "bewerten":
            return
        self.sitzung.bewertet(note)
        self.f.gelernt()
        self.kacheln_faerben()
        self.zeige()

    def mehr(self, anzahl: int) -> None:
        if self.sitzung.mehr_neue(anzahl) == 0:
            self.f.status("Du hast schon alle Zeichen angefangen – super!")
        self.zeige()

    def taste(self, keyval: int) -> bool:
        if self.innen.get_visible_child_name() != "ueben":
            return False
        zustand = self.knoepfe.get_visible_child_name()
        if zustand == "aufdecken" and keyval in (Gdk.KEY_space, *ENTER):
            self.aufdecken()
            return True
        n = taste_zahl(keyval)
        if zustand == "bewerten" and n:
            self.bewerten(n)
            return True
        return self.audio.taste(keyval)


# ---------------------------------------------------------------- Seite: Grammatik

def sprechtext(beispiel: str, fremd: bool) -> str:
    """Holt aus einer Beispielzeile den Teil, der vorgelesen werden soll (ohne Deutsch und Umschrift)."""
    teile = []
    for stueck in beispiel.split(" · "):
        stueck = stueck.split(" = ")[0]
        stueck = re.sub(r"\([^)]*\)", " ", stueck)  # deutsche Erklärungen in Klammern
        if fremd:
            stueck = re.sub(r"[A-Za-zÀ-ɏ̀-ͯ'’\-]+", " ", stueck)  # Pinyin/Umschrift weglassen
        stueck = stueck.replace("→", ",").replace(" – ", ", ")
        stueck = re.sub(r"\s+", " ", stueck).strip(" ,")
        if stueck:
            teile.append(stueck)
    return ", ".join(teile)


class GrammatikSeite(Gtk.ScrolledWindow):
    """Grammatik-Spickzettel aus dem [grammatik]-Abschnitt der Sprachdatei."""

    def __init__(self, fenster: "Fenster"):
        super().__init__()
        self.f = fenster
        self.set_policy(Gtk.PolicyType.NEVER, Gtk.PolicyType.AUTOMATIC)
        self.inhalt = box(True, 8)
        for seite in ("top", "bottom"):
            getattr(self.inhalt, f"set_margin_{seite}")(22)
        for seite in ("start", "end"):
            getattr(self.inhalt, f"set_margin_{seite}")(34)
        self.set_child(self.inhalt)

    def sprache_gesetzt(self) -> None:
        sp = self.f.sprache
        while (kind := self.inhalt.get_first_child()) is not None:
            self.inhalt.remove(kind)
        self.inhalt.append(label(f"{sp.anzeige} – Grammatik auf einen Blick", ["titel"], xalign=0))
        self.inhalt.append(label("Die wichtigsten Regeln für den Anfang. Bei den Beispielen kannst du auf 🔊 drücken.",
                                 ["gedimmt", "klein"], xalign=0))
        fremd = fremde_schrift("".join(k.ziel for k in sp.vokabeln[:5]))
        for zeile in sp.grammatik:
            zeile = zeile.strip()
            if not zeile:
                continue
            if zeile.startswith("! "):
                self.inhalt.append(label(zeile[2:], ["gram-titel"], xalign=0))
            elif zeile.startswith("- "):
                lab = label("•  " + zeile[2:], ["gram-punkt"], xalign=0)
                lab.set_margin_start(10)
                self.inhalt.append(lab)
            elif zeile.startswith("> "):
                reihe = box(False, 10)
                reihe.add_css_class("beispielzeile")
                reihe.set_margin_start(10)
                lab = label(zeile[2:], ["gram-beispiel"], xalign=0)
                lab.set_hexpand(True)
                reihe.append(lab)
                text = sprechtext(zeile[2:], fremd)
                if text:
                    b = knopf("🔊", lambda t=text: self.sprich(t), ["klein"], "Beispiel anhören")
                    b.set_valign(Gtk.Align.CENTER)
                    reihe.append(b)
                self.inhalt.append(reihe)
            else:
                self.inhalt.append(label(zeile, ["gram-text"], xalign=0))
        if not sp.grammatik:
            self.inhalt.append(label("Für diese Sprache gibt es noch keinen Spickzettel.", ["info"], xalign=0))

    def sprich(self, text: str) -> None:
        if self.f.audio_ok(melden=True):
            self.f.sprich(text)

    def taste(self, keyval: int) -> bool:
        return False


# ---------------------------------------------------------------- Eigenes Wort hinzufügen

class WortDialog(Gtk.Window):
    def __init__(self, fenster: "Fenster"):
        super().__init__(title="Eigenes Wort hinzufügen", transient_for=fenster, modal=True)
        self.f = fenster
        self.set_default_size(620, -1)
        sp = fenster.sprache
        inhalt = box(True, 12)
        for seite in ("top", "bottom", "start", "end"):
            getattr(inhalt, f"set_margin_{seite}")(22)
        inhalt.append(label(f"Neues Wort oder neuer Satz für {sp.anzeige}", ["formular-titel"], xalign=0))

        grid = Gtk.Grid(column_spacing=14, row_spacing=10)
        self.art = Gtk.DropDown.new_from_strings(["Wort  (kommt zu den Karteikarten)", "Satz  (kommt zum Sätze-Training)"])
        self.de = Gtk.Entry(placeholder_text="z. B. Katze", hexpand=True)
        self.ziel = Gtk.Entry(placeholder_text=f"auf {sp.name}", hexpand=True)
        self.aus = Gtk.Entry(placeholder_text="wie man es ausspricht (freiwillig)", hexpand=True)
        for r, (text, w) in enumerate((("Art", self.art), ("Deutsch", self.de), (sp.name, self.ziel), ("Aussprache", self.aus))):
            grid.attach(label(text, ["info"], xalign=0, wrap=False), 0, r, 1, 1)
            grid.attach(w, 1, r, 1, 1)
        inhalt.append(grid)
        self.de.connect("activate", lambda *_: self.ziel.grab_focus())
        self.ziel.connect("activate", lambda *_: self.aus.grab_focus())
        self.aus.connect("activate", lambda *_: self.speichern())

        inhalt.append(label("Tipp: Wörter in fremder Schrift (z. B. Kyrillisch oder Chinesisch) kannst du aus einem "
                            "Wörterbuch kopieren und hier mit Strg+V einfügen. Mit „Probehören“ prüfst du, wie die "
                            "Stimme es ausspricht.", ["gedimmt", "klein"], xalign=0))
        self.meldung = label("", ["info"], xalign=0)
        inhalt.append(self.meldung)

        knoepfe = box(False, 8, halign=Gtk.Align.END)
        knoepfe.append(knopf("🔊  Probehören", self.probe))
        knoepfe.append(knopf("Liste öffnen", self.datei_oeffnen, tooltip="Eigene Wörter ansehen, ändern oder löschen"))
        knoepfe.append(knopf("Schließen", self.close))
        knoepfe.append(knopf("Speichern", self.speichern, ["haupt"]))
        inhalt.append(knoepfe)
        self.set_child(inhalt)
        self.de.grab_focus()

    def probe(self) -> None:
        text = self.ziel.get_text().strip()
        if text and self.f.audio_ok(melden=True):
            self.f.sprich(text)

    def datei_oeffnen(self) -> None:
        pfad = EIGENE_ORDNER / f"{self.f.sprache.code}.txt"
        if not pfad.exists():
            self.meldung.set_text("Für diese Sprache hast du noch keine eigenen Wörter.")
            return
        try:
            Gio.AppInfo.launch_default_for_uri(pfad.as_uri(), None)
            self.meldung.set_text("Geöffnet. Änderungen in der Datei gelten nach einem Neustart des Programms.")
        except GLib.Error:
            self.meldung.set_text(f"Die Liste liegt hier: {pfad}")

    def speichern(self) -> None:
        de, ziel, aus = (w.get_text().strip() for w in (self.de, self.ziel, self.aus))
        if not de or not ziel:
            self.meldung.set_text("Bitte Deutsch und die Fremdsprache ausfüllen.")
            return
        art = "s" if self.art.get_selected() == 1 else "v"
        sp = self.f.sprache
        kid = karten_id(art, ziel)
        if any(k.id == kid for k in sp.vokabeln + sp.saetze):
            self.meldung.set_text(f"„{ziel}“ gibt es schon in deinen Karten.")
            return
        eigenes_wort_speichern(EIGENE_ORDNER, sp.code, de, ziel, aus, art)
        self.f.sprache_neu_laden()
        wo = "bei den Karteikarten" if art == "v" else "im Sätze-Training"
        self.meldung.set_text(f"✓  „{ziel}“ gespeichert – es kommt gleich {wo} dran. Du kannst direkt das nächste eingeben.")
        for w in (self.de, self.ziel, self.aus):
            w.set_text("")
        self.de.grab_focus()


# ---------------------------------------------------------------- Seite: Statistik

class StatistikSeite(Gtk.ScrolledWindow):
    def __init__(self, fenster: "Fenster"):
        super().__init__()
        self.f = fenster
        self.set_policy(Gtk.PolicyType.NEVER, Gtk.PolicyType.AUTOMATIC)
        self.inhalt = box(True, 18)
        for seite in ("top", "bottom", "start", "end"):
            getattr(self.inhalt, f"set_margin_{seite}")(24)
        self.set_child(self.inhalt)

        kacheln = box(False, 14, homogeneous=True)
        self.k_serie = self._kachel(kacheln, "Lernserie", "orange")
        self.k_heute = self._kachel(kacheln, "Heute gelernt", "")
        self.k_gesamt = self._kachel(kacheln, "Wörter & Sätze begonnen", "gruen")
        self.heute_balken = balken("blau")
        self.k_heute[2].append(self.heute_balken)
        self.inhalt.append(kacheln)

        self.inhalt.append(label("Letzte 14 Tage", ["untertitel"], xalign=0))
        self.diagramm = Gtk.DrawingArea()
        self.diagramm.set_content_height(170)
        self.diagramm.set_draw_func(self._zeichne)
        rahmen = box(True, 0)
        rahmen.add_css_class("kachel")
        rahmen.append(self.diagramm)
        self.inhalt.append(rahmen)

        self.sprach_titel = label("", ["untertitel"], xalign=0)
        self.inhalt.append(self.sprach_titel)
        self.raster = Gtk.Grid(column_spacing=16, row_spacing=10)
        rahmen2 = box(True, 0)
        rahmen2.add_css_class("kachel")
        rahmen2.append(self.raster)
        self.inhalt.append(rahmen2)

        self.inhalt.append(label("Alle Sprachen", ["untertitel"], xalign=0))
        self.alle_raster = Gtk.Grid(column_spacing=16, row_spacing=10)
        rahmen3 = box(True, 0)
        rahmen3.add_css_class("kachel")
        rahmen3.append(self.alle_raster)
        self.inhalt.append(rahmen3)

        self.inhalt.append(label(f"Dein Lernstand wird automatisch gespeichert in {self.f.fs.pfad}", ["gedimmt", "klein"], xalign=0))

    @staticmethod
    def _kachel(eltern: Gtk.Box, titel: str, farbe: str):
        k = box(True, 4)
        k.add_css_class("kachel")
        zahl = label("0", ["zahl"] + ([farbe] if farbe else []), xalign=0)
        unter = label("", ["gedimmt", "klein"], xalign=0)
        k.append(label(titel, ["info"], xalign=0))
        k.append(zahl)
        k.append(unter)
        eltern.append(k)
        return zahl, unter, k

    @staticmethod
    def _leeren(grid: Gtk.Grid) -> None:
        while (kind := grid.get_first_child()) is not None:
            grid.remove(kind)

    def _zeile(self, grid: Gtk.Grid, reihe: int, name: str, wert: int, gesamt: int, text: str, klasse: str | None = None):
        grid.attach(label(name, ["info"], xalign=0, wrap=False), 0, reihe, 1, 1)
        lb = balken(klasse)
        lb.set_size_request(260, -1)
        lb.set_value(wert / gesamt if gesamt else 0)
        grid.attach(lb, 1, reihe, 1, 1)
        grid.attach(label(text, ["gedimmt", "klein"], xalign=0, wrap=False), 2, reihe, 1, 1)

    def aktualisieren(self) -> None:
        fs, sp = self.f.fs, self.f.sprache
        tag = heute()
        serie = fs.serie(tag)
        self.k_serie[0].set_text(f"{serie} {'Tag' if serie == 1 else 'Tage'} 🔥" if serie else "0 Tage")
        self.k_serie[1].set_text("am Stück gelernt" if serie else "Lern heute, dann startet deine Serie")
        ziel = int(fs.get("tagesziel"))
        n = fs.am_tag(tag)
        self.k_heute[0].set_text(f"{n} / {ziel}")
        self.k_heute[1].set_text("Tagesziel erreicht! ✓" if n >= ziel else f"noch {ziel - n} bis zum Tagesziel")
        self.heute_balken.set_value(min(1.0, n / ziel) if ziel else 1)
        gesamt = 0
        for s in self.f.sprachen.values():
            gesamt += fs.karten_statistik(s.code, s.vokabeln)["gesehen"] + fs.karten_statistik(s.code, s.saetze)["gesehen"]
        self.k_gesamt[0].set_text(str(gesamt))
        self.k_gesamt[1].set_text("in allen Sprachen zusammen")

        self.sprach_titel.set_text(f"{sp.anzeige} – nach Themen")
        self._leeren(self.raster)
        reihe = 0
        mehrere_stufen = len({k.stufe for k in sp.vokabeln}) > 1
        for kat in sp.kategorien():
            karten = [k for k in sp.vokabeln if k.kat == kat]
            st = fs.karten_statistik(sp.code, karten)
            name = f"{kat}  · Stufe {karten[0].stufe}" if mehrere_stufen and karten[0].stufe > 1 else kat
            self._zeile(self.raster, reihe, name, st["gesehen"], st["gesamt"],
                        f"{st['gesehen']}/{st['gesamt']} begonnen · {st['sicher']} sicher")
            reihe += 1
        st = fs.karten_statistik(sp.code, sp.saetze)
        self._zeile(self.raster, reihe, "Sätze", st["gesehen"], st["gesamt"],
                    f"{st['gesehen']}/{st['gesamt']} begonnen · {st['sicher']} sicher", "blau")
        reihe += 1
        geuebt = sum(1 for d in sp.dialoge if fs.dialog_anzahl(sp.code, d.id))
        self._zeile(self.raster, reihe, "Dialoge", geuebt, len(sp.dialoge), f"{geuebt}/{len(sp.dialoge)} geübt", "lila")
        reihe += 1
        gehoert = [Karte(f"h-{k.id}", "h", k.de, k.ziel, k.aus) for k in sp.vokabeln + sp.saetze]
        st = fs.karten_statistik(sp.code, gehoert)
        self._zeile(self.raster, reihe, "Hören", st["gesehen"], st["gesamt"],
                    f"{st['gesehen']}/{st['gesamt']} gehört · {st['sicher']} sicher", "blau")
        if sp.alphabet:
            reihe += 1
            st = fs.karten_statistik(sp.code, sp.alphabet)
            self._zeile(self.raster, reihe, "Alphabet & Laute", st["gesehen"], st["gesamt"],
                        f"{st['gesehen']}/{st['gesamt']} begonnen · {st['sicher']} sicher", "lila")

        self._leeren(self.alle_raster)
        for reihe, s in enumerate(self.f.sprachen.values()):
            v = fs.karten_statistik(s.code, s.vokabeln)
            sa = fs.karten_statistik(s.code, s.saetze)
            alle = v["gesamt"] + sa["gesamt"]
            begonnen = v["gesehen"] + sa["gesehen"]
            faellig = v["faellig"] + sa["faellig"]
            self._zeile(self.alle_raster, reihe, s.anzeige, begonnen, alle,
                        f"{begonnen}/{alle} begonnen · {v['sicher'] + sa['sicher']} sicher · {faellig} heute fällig")
        self.diagramm.queue_draw()

    def _zeichne(self, _area, cr, breite: int, hoehe: int) -> None:
        def farbe(hexwert: str, alpha: float = 1.0):
            h = hexwert.lstrip("#")
            cr.set_source_rgba(int(h[0:2], 16) / 255, int(h[2:4], 16) / 255, int(h[4:6], 16) / 255, alpha)

        fs = self.f.fs
        tage = [heute() - dt.timedelta(days=i) for i in range(13, -1, -1)]
        werte = [fs.am_tag(t) for t in tage]
        ziel = int(fs.get("tagesziel")) or 1
        oben, unten, links = 10, 24, 6
        maximum = max(max(werte), ziel) * 1.15
        nutzbar = hoehe - oben - unten
        spalte = (breite - links * 2) / len(tage)
        cr.select_font_face("Sans")
        cr.set_font_size(11)
        for i, (t, w) in enumerate(zip(tage, werte)):
            x = links + i * spalte + spalte * 0.18
            b = spalte * 0.64
            h = nutzbar * (w / maximum)
            farbe(GRUEN if w >= ziel else BLAU, 0.9 if w else 0.0)
            if w:
                cr.rectangle(x, oben + nutzbar - h, b, h)
                cr.fill()
            farbe(RAND)
            cr.rectangle(x, oben + nutzbar - 1, b, 2)
            cr.fill()
            text = "heute" if t == heute() else ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"][t.weekday()]
            ext = cr.text_extents(text)
            farbe(TEXT2 if t == heute() else KOMMENTAR)
            cr.move_to(x + b / 2 - ext.width / 2, hoehe - 6)
            cr.show_text(text)
            if w:
                zahl = str(w)
                ext = cr.text_extents(zahl)
                farbe(TEXT)
                cr.move_to(x + b / 2 - ext.width / 2, oben + nutzbar - h - 4)
                cr.show_text(zahl)
        y = oben + nutzbar * (1 - ziel / maximum)
        farbe(GELB, 0.8)
        cr.set_line_width(1.2)
        cr.set_dash([5, 4])
        cr.move_to(links, y)
        cr.line_to(breite - links, y)
        cr.stroke()
        cr.set_dash([])
        cr.move_to(breite - links - 70, y - 4)
        cr.show_text(f"Ziel {ziel}")

    def taste(self, keyval: int) -> bool:
        return False


# ---------------------------------------------------------------- Fenster

class Fenster(Gtk.ApplicationWindow):
    def __init__(self, app: "App"):
        super().__init__(application=app, title="Sprachtrainer")
        self.set_default_size(1180, 800)
        self.fs: Fortschritt = app.fs
        self.sprachen: dict[str, Sprache] = app.sprachen
        self.sprecher = Sprecher(PROJEKT / "stimmen")
        self.rekorder = Rekorder()
        self.codes = list(self.sprachen)
        code = self.fs.get("sprache")
        if code not in self.sprachen:
            code = self.codes[0]
        self.sprache = self.sprachen[code]
        self._status_timer = 0

        kopf = Gtk.HeaderBar()
        self.auswahl = Gtk.DropDown.new_from_strings([s.anzeige for s in self.sprachen.values()])
        self.auswahl.set_tooltip_text("Sprache wählen")
        kopf.pack_start(self.auswahl)
        kopf.pack_start(knopf("＋  Wort", self.wort_hinzufuegen, tooltip="Eigenes Wort oder eigenen Satz hinzufügen"))
        kopf.set_title_widget(label("Sprachtrainer", ["untertitel"], wrap=False))

        self.stapel = Gtk.Stack()
        self.stapel.set_transition_type(Gtk.StackTransitionType.CROSSFADE)
        self.stapel.set_vexpand(True)
        self.stapel.set_hexpand(True)
        seitenleiste = Gtk.StackSidebar(stack=self.stapel)
        seitenleiste.set_size_request(190, -1)

        kopf.pack_end(self._einstellungen_knopf())
        kopf.pack_end(self._legende_knopf())
        self.set_titlebar(kopf)

        self.karten = KartenSeite(self)
        self.saetze = SatzSeite(self)
        self.hoeren = HoerSeite(self)
        self.dialoge = DialogSeite(self)
        self.alphabet = AlphabetSeite(self)
        self.grammatik = GrammatikSeite(self)
        self.statistik = StatistikSeite(self)
        for seite, name, titel in ((self.karten, "karten", "🃏   Karteikarten"), (self.saetze, "saetze", "✍   Sätze"),
                                   (self.hoeren, "hoeren", "👂   Hören"), (self.dialoge, "dialoge", "💬   Dialoge"),
                                   (self.alphabet, "alphabet", "🔤   Alphabet"), (self.grammatik, "grammatik", "📘   Grammatik"),
                                   (self.statistik, "statistik", "📊   Statistik")):
            self.stapel.add_titled(seite, name, titel)

        mitte = box(False, 0)
        mitte.set_vexpand(True)
        mitte.append(seitenleiste)
        mitte.append(self.stapel)
        haupt = box(True, 0)
        haupt.append(mitte)
        self.statuszeile = label("", ["status"], xalign=0)
        haupt.append(self.statuszeile)
        self.set_child(haupt)

        tasten = Gtk.EventControllerKey()
        tasten.set_propagation_phase(Gtk.PropagationPhase.CAPTURE)
        tasten.connect("key-pressed", self._taste)
        self.add_controller(tasten)
        self.stapel.connect("notify::visible-child", self._seite_gewechselt)
        self.connect("close-request", self._schliessen)

        self.auswahl.set_selected(self.codes.index(code))
        self.auswahl.connect("notify::selected", self._sprache_gewechselt)
        self._sprache_laden()
        self.status("Willkommen! Tasten: Leertaste = aufdecken · 1–4 = bewerten · P = anhören · L = langsam · R = nachsprechen · V = vergleichen")

    # -- Kopfleiste
    def _legende_knopf(self) -> Gtk.MenuButton:
        mb = Gtk.MenuButton(label="Aussprache-Hilfe")
        mb.set_tooltip_text("Wie die Aussprache-Zeile zu lesen ist")
        pop = Gtk.Popover()
        inhalt = box(True, 8)
        for seite in ("top", "bottom", "start", "end"):
            getattr(inhalt, f"set_margin_{seite}")(14)
        inhalt.append(label("So liest du die blaue Aussprache-Zeile", ["untertitel"], xalign=0))
        self.legende = label("", ["legende"], xalign=0)
        self.legende.set_max_width_chars(48)
        inhalt.append(self.legende)
        pop.set_child(inhalt)
        mb.set_popover(pop)
        return mb

    def _einstellungen_knopf(self) -> Gtk.MenuButton:
        mb = Gtk.MenuButton(icon_name="emblem-system-symbolic")
        mb.set_tooltip_text("Einstellungen")
        pop = Gtk.Popover()
        grid = Gtk.Grid(column_spacing=18, row_spacing=12)
        for seite in ("top", "bottom", "start", "end"):
            getattr(grid, f"set_margin_{seite}")(16)
        fs = self.fs

        def zeile(r, text, widget):
            grid.attach(label(text, xalign=0, wrap=False), 0, r, 1, 1)
            widget.set_halign(Gtk.Align.END)
            grid.attach(widget, 1, r, 1, 1)

        ziel = Gtk.SpinButton.new_with_range(5, 300, 5)
        ziel.set_value(int(fs.get("tagesziel")))
        ziel.connect("value-changed", lambda w: fs.set("tagesziel", int(w.get_value())))
        zeile(0, "Tagesziel (Karten pro Tag)", ziel)

        neu = Gtk.SpinButton.new_with_range(0, 100, 1)
        neu.set_value(int(fs.get("neue_pro_tag")))
        neu.connect("value-changed", lambda w: fs.set("neue_pro_tag", int(w.get_value())))
        zeile(1, "Neue Vokabeln pro Tag", neu)

        richtungen = ["gemischt", "de-ziel", "ziel-de"]
        richtung = Gtk.DropDown.new_from_strings(["Gemischt", "Deutsch → Fremdsprache", "Fremdsprache → Deutsch"])
        richtung.set_selected(richtungen.index(fs.get("richtung")) if fs.get("richtung") in richtungen else 0)
        richtung.connect("notify::selected", lambda w, _p: fs.set("richtung", richtungen[w.get_selected()]))
        zeile(2, "Abfragerichtung Karteikarten", richtung)

        auto = Gtk.Switch(active=bool(fs.get("autoplay")))
        auto.connect("notify::active", lambda w, _p: fs.set("autoplay", w.get_active()))
        zeile(3, "Automatisch vorlesen", auto)

        aus = Gtk.Switch(active=bool(fs.get("aussprache_zeigen")))
        aus.connect("notify::active", lambda w, _p: fs.set("aussprache_zeigen", w.get_active()))
        zeile(4, "Aussprache sofort zeigen", aus)

        grid.attach(label("Neue Vokabeln und Richtung gelten ab der nächsten Karte.", ["gedimmt", "klein"], xalign=0),
                    0, 5, 2, 1)
        grid.attach(Gtk.Separator(), 0, 6, 2, 1)
        grid.attach(label("Lernstand mit iPhone/iPad abgleichen", ["untertitel"], xalign=0), 0, 7, 2, 1)
        abgleich = box(False, 8)
        abgleich.append(knopf("💾  Sichern …", lambda: (pop.popdown(), self.lernstand_sichern()),
                              tooltip="Lernstand als Datei speichern, z. B. für die Web-App auf dem iPhone"))
        abgleich.append(knopf("📥  Übernehmen …", lambda: (pop.popdown(), self.lernstand_uebernehmen()),
                              tooltip="Eine Sicherung aus der Web-App einlesen; der neuere Stand je Karte gewinnt"))
        grid.attach(abgleich, 0, 8, 2, 1)
        pop.set_child(grid)
        pop.connect("closed", lambda *_: self._einstellungen_uebernehmen())
        mb.set_popover(pop)
        return mb

    # -- Lernstand sichern / übernehmen
    def lernstand_sichern(self) -> None:
        dlg = Gtk.FileDialog(title="Lernstand sichern", initial_name=f"sprachtrainer-lernstand-{heute().isoformat()}.json")

        def fertig(d, ergebnis):
            try:
                datei = d.save_finish(ergebnis)
            except GLib.Error:
                return  # abgebrochen
            import json
            daten = dict(self.fs.daten)
            daten["eigene_woerter"] = self._eigene_fuer_export()
            Path(datei.get_path()).write_text(json.dumps(daten, ensure_ascii=False, indent=1), encoding="utf-8")
            self.status(f"Lernstand gesichert: {datei.get_path()}")
        dlg.save(self, None, fertig)

    def _eigene_fuer_export(self) -> dict:
        return {code: [{"art": k.art, "de": k.de, "ziel": k.ziel, "aus": k.aus}
                       for k in sp.vokabeln + sp.saetze if k.eigen]
                for code, sp in self.sprachen.items() if any(k.eigen for k in sp.vokabeln + sp.saetze)}

    def lernstand_uebernehmen(self) -> None:
        dlg = Gtk.FileDialog(title="Lernstand übernehmen")
        filter_json = Gtk.FileFilter(name="Lernstand (*.json)")
        filter_json.add_pattern("*.json")
        filter_liste = Gio.ListStore.new(Gtk.FileFilter)
        filter_liste.append(filter_json)
        dlg.set_filters(filter_liste)

        def fertig(d, ergebnis):
            try:
                datei = d.open_finish(ergebnis)
            except GLib.Error:
                return
            import json
            try:
                daten = json.loads(Path(datei.get_path()).read_text(encoding="utf-8"))
                if not isinstance(daten, dict) or "karten" not in daten:
                    raise ValueError("keine Sprachtrainer-Datei")
            except (OSError, ValueError) as fehler:
                self.status(f"Konnte die Datei nicht lesen: {fehler}", dauer=0)
                return
            zahl = self.fs.zusammenfuehren(daten)
            woerter = 0
            for code, liste in (daten.get("eigene_woerter") or {}).items():
                sp = self.sprachen.get(code)
                if sp is None:
                    continue
                vorhanden = {k.id for k in sp.vokabeln + sp.saetze}
                for w in liste:
                    art = "s" if w.get("art") == "s" else "v"
                    if w.get("de") and w.get("ziel") and karten_id(art, w["ziel"]) not in vorhanden:
                        eigenes_wort_speichern(EIGENE_ORDNER, code, w["de"], w["ziel"], w.get("aus", ""), art)
                        vorhanden.add(karten_id(art, w["ziel"]))
                        woerter += 1
            self.sprachen.update(lade_alle(PROJEKT / "daten", EIGENE_ORDNER))
            self.sprache = self.sprachen[self.sprache.code]
            self._sprache_laden()
            self.status(f"Übernommen: {zahl['neu']} neue und {zahl['aktualisiert']} neuere Karten"
                        + (f", {woerter} eigene Wörter" if woerter else "") + ".")
        dlg.open(self, None, fertig)

    def _einstellungen_uebernehmen(self) -> None:
        if self.karten.knoepfe.get_visible_child_name() != "bewerten":
            self.karten.neu_starten()
        if self.saetze.knoepfe.get_visible_child_name() != "bewerten":
            self.saetze.neu_starten()
        if self.alphabet.knoepfe.get_visible_child_name() != "bewerten":
            self.alphabet.neu_starten()
        if not self.hoeren.beantwortet:
            self.hoeren.neu_starten()
        self.statistik.aktualisieren()

    def wort_hinzufuegen(self) -> None:
        WortDialog(self).present()

    def sprache_neu_laden(self) -> None:
        """Liest die aktuelle Sprache neu ein (nach einem eigenen Wort) und zeigt neue eigene Wörter sofort."""
        code = self.sprache.code
        self.sprache = self.sprachen[code] = lade_sprache(PROJEKT / "daten" / f"{code}.txt", EIGENE_ORDNER / f"{code}.txt")
        self._sprache_laden()
        for seite in (self.karten, self.saetze):
            s = seite.sitzung
            if s is None:
                continue
            schon = {k.id for k in s.schlange}
            eigene = [k for k in s.alle if k.eigen and self.fs.zustand(code, k.id) is None and k.id not in schon]
            if eigene:
                s.schlange[0:0] = eigene
                seite.zeige()

    # -- Sprache
    def _sprache_gewechselt(self, *_):
        code = self.codes[self.auswahl.get_selected()]
        if code == self.sprache.code:
            return
        self.sprecher.stopp()
        self.rekorder.stopp()
        self.fs.set("sprache", code)
        self.sprache = self.sprachen[code]
        self._sprache_laden()

    def _sprache_laden(self) -> None:
        self.legende.set_text(self.sprache.legende.replace(" · ", "\n"))
        self.sprecher.vorladen(self.sprache.stimme)
        problem = self.sprecher.problem(self.sprache.stimme)
        if problem:
            self.status("Audio aus: " + problem, dauer=0)
        self.saetze.sprache_gesetzt()
        self.karten.sprache_gesetzt()
        self.karten.neu_starten()
        self.saetze.neu_starten()
        self.hoeren.neu_starten()
        self.dialoge.sprache_gesetzt()
        self.alphabet.sprache_gesetzt()
        self.grammatik.sprache_gesetzt()
        sp = self.sprache
        for seite, da in ((self.alphabet, bool(sp.alphabet)), (self.grammatik, bool(sp.grammatik)),
                          (self.dialoge, bool(sp.dialoge)), (self.saetze, bool(sp.saetze))):
            self.stapel.get_page(seite).set_visible(da)
            if not da and self.stapel.get_visible_child() is seite:
                self.stapel.set_visible_child(self.karten)
        self.statistik.aktualisieren()
        self._seite_gewechselt()

    # -- gemeinsame Dienste
    def audio_ok(self, melden: bool = False) -> bool:
        ok = self.sprecher.stimme_da(self.sprache.stimme)
        if not ok and melden:
            self.status("Audio aus: " + (self.sprecher.problem(self.sprache.stimme) or ""), dauer=0)
        return ok

    def sprich(self, text: str, langsam: bool = False) -> None:
        self.sprecher.sprich(text, self.sprache.stimme, langsam)

    def status(self, text: str, dauer: int = 8) -> None:
        self.statuszeile.set_text(text)
        if self._status_timer:
            GLib.source_remove(self._status_timer)
            self._status_timer = 0
        if dauer:
            def leeren():
                self.statuszeile.set_text("")
                self._status_timer = 0
                return False
            self._status_timer = GLib.timeout_add_seconds(dauer, leeren)

    def tagesziel_anzeigen(self, text: Gtk.Label, lb: Gtk.LevelBar) -> None:
        ziel = int(self.fs.get("tagesziel"))
        n = self.fs.am_tag(heute())
        serie = self.fs.serie()
        flamme = f"   🔥 {serie}" if serie else ""
        text.set_text(f"Heute {n}/{ziel}{flamme}")
        lb.set_value(min(1.0, n / ziel) if ziel else 1.0)
        text.set_tooltip_text(f"Tagesziel: {ziel} Karten · Lernserie: {serie} Tage")

    def gelernt(self) -> None:
        ziel = int(self.fs.get("tagesziel"))
        n = self.fs.am_tag(heute())
        if n == ziel:
            self.status(f"🎉 Tagesziel geschafft: {ziel} Karten heute! Weiter so.")
        self.karten.info_aktualisieren()
        self.saetze.info_aktualisieren()
        self.hoeren.info_aktualisieren()
        self.alphabet.info_aktualisieren()
        self.statistik.aktualisieren()

    def sichtbar(self, seite: Gtk.Widget) -> bool:
        return self.stapel.get_visible_child() is seite

    # -- Ereignisse
    def _seite_gewechselt(self, *_):
        if not hasattr(self, "statistik"):
            return  # Fenster wird noch aufgebaut
        seite = self.stapel.get_visible_child()
        if seite is not getattr(self, "_letzte_seite", seite):
            self.sprecher.stopp()  # Ton der vorigen Seite beenden
        self._letzte_seite = seite
        if seite is self.statistik:
            self.statistik.aktualisieren()
        if seite is self.alphabet:
            self.alphabet.kacheln_faerben()
        if seite is self.saetze:
            self.saetze.bei_anzeige()
        elif seite is not self.dialoge:
            self.set_focus(None)
        if seite is self.hoeren:
            self.hoeren.bei_anzeige()

    def _taste(self, _ctrl, keyval, _code, zustand) -> bool:
        if zustand & (Gdk.ModifierType.CONTROL_MASK | Gdk.ModifierType.ALT_MASK):
            return False
        fokus = self.get_focus()
        if isinstance(fokus, Gtk.Editable) and fokus.get_mapped() and fokus.get_sensitive():
            if keyval == Gdk.KEY_Escape:
                self.sprecher.stopp()
            return False
        seite = self.stapel.get_visible_child()
        if seite.taste(keyval):
            return True
        if keyval == Gdk.KEY_Escape:
            self.sprecher.stopp()
            return True
        return False

    def _schliessen(self, *_):
        self.sprecher.stopp()
        self.rekorder.stopp()
        self.fs.speichern()
        return False


class App(Gtk.Application):
    def __init__(self, fortschritt_datei: Path | None = None, flags=Gio.ApplicationFlags.DEFAULT_FLAGS):
        super().__init__(application_id=APP_ID, flags=flags)
        self.fortschritt_datei = fortschritt_datei
        self.fenster: Fenster | None = None

    def do_startup(self):
        Gtk.Application.do_startup(self)
        einstellungen = Gtk.Settings.get_default()
        if hasattr(Gtk, "InterfaceColorScheme"):  # GTK ab 4.20
            einstellungen.set_property("gtk-interface-color-scheme", Gtk.InterfaceColorScheme.DARK)
        else:
            einstellungen.set_property("gtk-application-prefer-dark-theme", True)
        css = Gtk.CssProvider()
        css.load_from_string(CSS)
        with warnings.catch_warnings():
            warnings.simplefilter("ignore", DeprecationWarning)
            Gtk.StyleContext.add_provider_for_display(Gdk.Display.get_default(), css, Gtk.STYLE_PROVIDER_PRIORITY_USER)
        beenden = Gio.SimpleAction.new("quit", None)
        beenden.connect("activate", lambda *_: self.fenster.close() if self.fenster else self.quit())
        self.add_action(beenden)
        self.set_accels_for_action("app.quit", ["<Control>q"])
        self.fs = Fortschritt(self.fortschritt_datei) if self.fortschritt_datei else Fortschritt()
        self.sprachen = lade_alle(PROJEKT / "daten", EIGENE_ORDNER)

    def do_activate(self):
        if self.fenster is None:
            self.fenster = Fenster(self)
        self.fenster.present()


def main() -> int:
    return App().run(sys.argv[:1])


if __name__ == "__main__":
    sys.exit(main())
