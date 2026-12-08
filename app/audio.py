"""Vorlesen mit Piper (offline) und Aufnehmen der eigenen Stimme zum Vergleichen."""

from __future__ import annotations

import hashlib
import os
import shutil
import signal
import subprocess
import threading
import wave
from pathlib import Path
from typing import Callable

CACHE = Path(os.environ.get("XDG_CACHE_HOME", Path.home() / ".cache")) / "sprachtrainer"

try:
    from piper_tts import PiperVoice, SynthesisConfig

    PIPER_DA = True
except ImportError:  # pragma: no cover - nur ohne venv
    PIPER_DA = False


def _abspieler() -> list[str] | None:
    for prog in ("pw-play", "paplay", "aplay"):
        pfad = shutil.which(prog)
        if pfad:
            return [pfad]
    return None


class Sprecher:
    """Erzeugt Sprachaudio mit Piper, legt es im Cache ab und spielt es ab."""

    def __init__(self, stimmen_ordner: Path):
        self.ordner = stimmen_ordner
        self.stimmen: dict[str, "PiperVoice"] = {}
        self.lade_sperre = threading.Lock()
        self.prozess: subprocess.Popen | None = None
        self.prozess_sperre = threading.Lock()
        self.abspieler = _abspieler()
        self.generation = 0  # erhöht sich bei jedem Stopp, damit alte Abläufe abbrechen
        (CACHE / "audio").mkdir(parents=True, exist_ok=True)

    # ---------- Status ----------
    def stimme_da(self, stimme: str) -> bool:
        return PIPER_DA and (self.ordner / f"{stimme}.onnx").exists() and self.abspieler is not None

    def problem(self, stimme: str) -> str | None:
        if not PIPER_DA:
            return "Piper ist nicht installiert – starte das Programm über ~/sprachtrainer/sprachtrainer."
        if not (self.ordner / f"{stimme}.onnx").exists():
            return f"Stimme {stimme} fehlt in {self.ordner}."
        if self.abspieler is None:
            return "Kein Abspielprogramm gefunden (pw-play/paplay)."
        return None

    # ---------- Erzeugen ----------
    def _stimme(self, stimme: str) -> "PiperVoice":
        with self.lade_sperre:
            if stimme not in self.stimmen:
                self.stimmen[stimme] = PiperVoice.load(self.ordner / f"{stimme}.onnx")
            return self.stimmen[stimme]

    def vorladen(self, stimme: str) -> None:
        if self.stimme_da(stimme):
            threading.Thread(target=self._stimme, args=(stimme,), daemon=True).start()

    def wav(self, text: str, stimme: str, langsam: bool = False) -> Path:
        tempo = 1.6 if langsam else 1.0
        schluessel = hashlib.sha1(f"{stimme}|{tempo}|{text}".encode()).hexdigest()[:16]
        ziel = CACHE / "audio" / f"{stimme}-{schluessel}.wav"
        if not ziel.exists():
            tmp = ziel.with_suffix(f".{threading.get_ident()}.tmp")
            with wave.open(str(tmp), "wb") as datei:
                self._stimme(stimme).synthesize_wav(text, datei, syn_config=SynthesisConfig(length_scale=tempo))
            os.replace(tmp, ziel)
        return ziel

    @staticmethod
    def dauer(pfad: Path) -> float:
        with wave.open(str(pfad), "rb") as w:
            return w.getnframes() / float(w.getframerate())

    # ---------- Abspielen ----------
    def _spiele_blockierend(self, pfad: Path, generation: int) -> bool:
        with self.prozess_sperre:
            if generation != self.generation:
                return False
            self.prozess = subprocess.Popen(
                [*self.abspieler, str(pfad)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL
            )
            prozess = self.prozess
        prozess.wait()
        return generation == self.generation

    def stopp(self) -> None:
        with self.prozess_sperre:
            self.generation += 1
            if self.prozess and self.prozess.poll() is None:
                self.prozess.terminate()

    def sprich(self, text: str, stimme: str, langsam: bool = False, fertig: Callable[[bool], None] | None = None) -> None:
        """Spricht den Text im Hintergrund. fertig(ok) wird danach im Hintergrund-Thread aufgerufen."""
        self.stopp()
        generation = self.generation
        self.ablauf([("sprich", text, stimme, langsam)], fertig, generation)

    def ablauf(self, schritte: list[tuple], fertig: Callable[[bool], None] | None = None, generation: int | None = None,
               bei_schritt: Callable[[int], None] | None = None) -> None:
        """Führt nacheinander Schritte aus: ("sprich", text, stimme, langsam), ("pause", sekunden),
        ("datei", pfad), ("warte_fuer", text, stimme) = so lange Pause, wie man zum Nachsprechen
        des Textes braucht. bei_schritt(i) meldet, welcher Schritt gerade läuft."""
        if generation is None:
            self.stopp()
            generation = self.generation

        def arbeit():
            ok = True
            try:
                for i, schritt in enumerate(schritte):
                    if generation != self.generation:
                        ok = False
                        break
                    if bei_schritt:
                        bei_schritt(i)
                    if schritt[0] == "sprich":
                        _, text, stimme, langsam = schritt
                        pfad = self.wav(text, stimme, langsam)
                        ok = self._spiele_blockierend(pfad, generation)
                    elif schritt[0] == "datei":
                        ok = self._spiele_blockierend(Path(schritt[1]), generation)
                    elif schritt[0] in ("pause", "warte_fuer"):
                        if schritt[0] == "warte_fuer":
                            sekunden = self.dauer(self.wav(schritt[1], schritt[2])) * 1.5 + 1.5
                        else:
                            sekunden = schritt[1]
                        ende = threading.Event()
                        # in kleinen Stücken warten, damit Stopp schnell greift
                        while sekunden > 0 and generation == self.generation:
                            ende.wait(min(0.1, sekunden))
                            sekunden -= 0.1
                        ok = generation == self.generation
                    if not ok:
                        break
            except Exception as fehler:  # Audio darf das Programm nie abstürzen lassen
                print("Audio-Fehler:", fehler)
                ok = False
            if fertig:
                fertig(ok)

        threading.Thread(target=arbeit, daemon=True).start()


class Rekorder:
    """Nimmt mit pw-record die eigene Stimme auf, damit man sie mit dem Original vergleichen kann."""

    def __init__(self):
        self.programm = shutil.which("pw-record") or shutil.which("parecord")
        self.datei = CACHE / "meine-aufnahme.wav"
        self.prozess: subprocess.Popen | None = None

    @property
    def verfuegbar(self) -> bool:
        return self.programm is not None

    @property
    def laeuft(self) -> bool:
        return self.prozess is not None and self.prozess.poll() is None

    @property
    def hat_aufnahme(self) -> bool:
        return self.datei.exists() and self.datei.stat().st_size > 1000

    def start(self) -> None:
        if not self.verfuegbar or self.laeuft:
            return
        self.datei.parent.mkdir(parents=True, exist_ok=True)
        self.datei.unlink(missing_ok=True)
        befehl = [self.programm, "--rate", "44100", "--channels", "1", str(self.datei)]
        if self.programm.endswith("parecord"):
            befehl = [self.programm, "--file-format=wav", "--channels=1", str(self.datei)]
        self.prozess = subprocess.Popen(befehl, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

    def stopp(self) -> None:
        if self.laeuft:
            self.prozess.send_signal(signal.SIGINT)
            try:
                self.prozess.wait(timeout=3)
            except subprocess.TimeoutExpired:
                self.prozess.kill()
        self.prozess = None
