#!/usr/bin/env python3
"""Nimmt alle Texte der Web-App mit den Piper-Stimmen des PC-Programms als MP3-Dateien auf.

Aufruf:  ~/sprachtrainer/.venv/bin/python ~/sprachtrainer/werkzeuge/ton_bauen.py [sprachcode …]

- schreibt docs/ton/<stimme>/<schlüssel>.mp3 (Schlüssel = SHA-1 des Textes ohne Betonungszeichen, wie in docs/app.js)
- erzeugt nur, was noch fehlt; Dateien zu Texten, die es nicht mehr gibt, werden gelöscht
- danach werkzeuge/web_bauen.py ausführen, damit die Web-App die Dateien kennt

Warum: Die Sprachausgabe der Browser ist unzuverlässig (Firefox unter Linux hat oft keine Stimme,
das iPhone bleibt im Lautlos-Modus stumm). Tondateien spielt jedes Gerät gleich ab.
Benötigt: Piper in .venv, die Stimmen in stimmen/ und das Programm „lame“.
"""

from __future__ import annotations

import hashlib
import io
import re
import subprocess
import sys
import time
import wave
from pathlib import Path

PROJEKT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(PROJEKT / "app"))
sys.path.insert(0, str(PROJEKT / "werkzeuge"))

from englisch import Englisch  # noqa: E402
from inhalte import lade_alle, ohne_betonung  # noqa: E402

TON = PROJEKT / "docs" / "ton"
STIMMEN = PROJEKT / "stimmen"
FREMDE_SCHRIFT = {"ru", "zh", "ja", "ko"}


def ton_schluessel(text: str) -> str:
    """Gleich berechnet wie in docs/app.js (Ton.datei)."""
    return hashlib.sha1(ohne_betonung(text).strip().encode()).hexdigest()[:12]


def sprechtext(beispiel: str, fremd: bool) -> str:
    """Der vorgelesene Teil einer Grammatik-Beispielzeile – genau wie in app/main.py und docs/app.js."""
    teile = []
    for stueck in beispiel.split(" · "):
        stueck = stueck.split(" = ")[0]
        stueck = re.sub(r"\([^)]*\)", " ", stueck)
        if fremd:
            stueck = re.sub(r"[A-Za-zÀ-ɏ̀-ͯ'’\-]+", " ", stueck)
        stueck = stueck.replace("→", ",").replace(" – ", ", ")
        stueck = re.sub(r"\s+", " ", stueck).strip(" ,")
        if stueck:
            teile.append(stueck)
    return ", ".join(teile)


def texte(code: str, sp) -> dict[str, str]:
    """Alle Texte, die die Web-App vorliest: Schlüssel → Text (mit Betonungszeichen, wie im PC-Programm)."""
    menge = [k.ziel for k in sp.vokabeln + sp.saetze]
    menge += [z.ziel for d in sp.dialoge for z in d.zeilen]
    menge += [a.beispiel for a in sp.alphabet if a.beispiel]
    for zeile in list(sp.grammatik) + Englisch(PROJEKT / "daten", code).grammatik:  # deutsche und englische Erklärungen
        if zeile.startswith("> "):
            menge.append(sprechtext(zeile[2:], code in FREMDE_SCHRIFT))
    return {ton_schluessel(t): t for t in menge if t and t.strip()}


def mp3(wav_bytes: bytes, ziel: Path) -> None:
    tmp = ziel.with_suffix(".tmp")
    subprocess.run(["lame", "--quiet", "-m", "m", "--abr", "40", "-", str(tmp)], input=wav_bytes, check=True)
    tmp.replace(ziel)


def main() -> None:
    from piper_tts import PiperVoice

    wunsch = set(sys.argv[1:])
    sprachen = lade_alle(PROJEKT / "daten", alle=True)
    gesamt_neu = 0
    for code, sp in sprachen.items():
        if wunsch and code not in wunsch:
            continue
        if not sp.stimme or not (STIMMEN / f"{sp.stimme}.onnx").exists():
            print(f"  {code}: keine Piper-Stimme – die Web-App nimmt dort die Stimme des Geräts")
            continue
        ordner = TON / sp.stimme
        ordner.mkdir(parents=True, exist_ok=True)
        soll = texte(code, sp)
        weg = [p for p in ordner.glob("*.mp3") if p.stem not in soll]
        for p in weg:
            p.unlink()
        fehlt = {s: t for s, t in soll.items() if not (ordner / f"{s}.mp3").exists()}
        print(f"  {code} ({sp.stimme}): {len(soll)} Texte, {len(fehlt)} neu, {len(weg)} gelöscht", flush=True)
        if not fehlt:
            continue
        stimme = PiperVoice.load(STIMMEN / f"{sp.stimme}.onnx")
        start = time.time()
        for i, (schluessel, text) in enumerate(fehlt.items(), 1):
            puffer = io.BytesIO()
            with wave.open(puffer, "wb") as w:
                stimme.synthesize_wav(text, w)
            mp3(puffer.getvalue(), ordner / f"{schluessel}.mp3")
            if i % 50 == 0:
                print(f"    {i}/{len(fehlt)} ({time.time() - start:.0f} s)", flush=True)
        gesamt_neu += len(fehlt)
    groesse = sum(p.stat().st_size for p in TON.rglob("*.mp3")) / 1e6 if TON.exists() else 0
    print(f"Fertig: {gesamt_neu} neue Dateien, zusammen {groesse:.1f} MB in {TON}. Jetzt web_bauen.py ausführen.")


if __name__ == "__main__":
    main()
