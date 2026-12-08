"""Lädt die Piper-Stimmen, die in daten/*.txt unter `stimme = …` stehen, nach ~/sprachtrainer/stimmen/.

Quelle: https://huggingface.co/rhasspy/piper-voices (je Stimme eine .onnx-Datei, ~60 MB, und eine kleine .onnx.json).
Vorhandene Stimmen werden übersprungen. Vor dem Laden zeigt das Skript Namen und Größe und fragt nach.

    .venv/bin/python werkzeuge/stimmen_laden.py          # alle fehlenden Stimmen
    .venv/bin/python werkzeuge/stimmen_laden.py ru ja    # nur diese Sprachen
"""
import sys
import urllib.request
from pathlib import Path

PROJEKT = Path(__file__).resolve().parent.parent
QUELLE = "https://huggingface.co/rhasspy/piper-voices/resolve/main"


def stimme_aus(datei: Path) -> str:
    for zeile in datei.read_text(encoding="utf-8").splitlines():
        if zeile.strip().startswith("stimme") and "=" in zeile:
            return zeile.split("=", 1)[1].strip()
    return ""


def adresse(stimme: str, endung: str) -> str:
    # en_US-lessac-medium → en/en_US/lessac/medium/en_US-lessac-medium.onnx
    gebiet, name, qualitaet = stimme.split("-", 2)
    return f"{QUELLE}/{gebiet.split('_')[0]}/{gebiet}/{name}/{qualitaet}/{stimme}{endung}"


def groesse(url: str) -> int:
    anfrage = urllib.request.Request(url, method="HEAD")
    with urllib.request.urlopen(anfrage, timeout=30) as antwort:
        return int(antwort.headers.get("Content-Length") or 0)


def main() -> None:
    nur = set(sys.argv[1:])
    ziel = PROJEKT / "stimmen"
    ziel.mkdir(exist_ok=True)
    fehlend = []
    for datei in sorted((PROJEKT / "daten").glob("*.txt")):
        if nur and datei.stem not in nur:
            continue
        stimme = stimme_aus(datei)
        if stimme and not (ziel / f"{stimme}.onnx").exists():
            fehlend.append(stimme)
    if not fehlend:
        print("Alle Stimmen sind schon da.")
        return
    print("Diese Stimmen fehlen (Quelle: huggingface.co/rhasspy/piper-voices):")
    gesamt = 0
    for stimme in fehlend:
        mb = groesse(adresse(stimme, ".onnx")) / 1e6
        gesamt += mb
        print(f"  {stimme:32} {mb:6.0f} MB")
    print(f"  {'zusammen':32} {gesamt:6.0f} MB")
    print("Die Lizenz jeder Stimme steht in ihrer MODEL_CARD (siehe VEROEFFENTLICHEN.md).")
    if input("Jetzt herunterladen? [j/N] ").strip().lower() not in ("j", "ja", "y", "yes"):
        print("Nichts geladen.")
        return
    for stimme in fehlend:
        for endung in (".onnx.json", ".onnx"):
            url = adresse(stimme, endung)
            teil = ziel / f"{stimme}{endung}.teil"
            print(f"Lade {stimme}{endung} …", flush=True)
            urllib.request.urlretrieve(url, teil)
            teil.rename(ziel / f"{stimme}{endung}")
    print("Fertig.")


if __name__ == "__main__":
    main()
