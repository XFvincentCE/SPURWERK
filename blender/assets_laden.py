"""Lädt alle Poly-Haven-Dateien (CC0) für die Blender-Mockups in blender/assets/.

    python blender/assets_laden.py

Nutzt die offizielle Schnittstelle api.polyhaven.com. Es werden keine persönlichen Daten gesendet.
Vorhandene Dateien werden übersprungen. Liste und Quellen: blender/README.md
"""
import json
import os
import sys
import urllib.request

HIER = os.path.dirname(os.path.abspath(__file__))
ZIEL = os.path.join(HIER, "assets")
RES = "2k"

HDRI = ["lebombo"]
TEXTUREN = ["white_stucco", "concrete_slab_wall", "red_brick", "herringbone_parquet", "oak_veneer_01", "walnut_veneer"]
MODELLE = ["small_wooden_table_01", "modern_wooden_cabinet", "potted_plant_02", "potted_plant_04", "ceramic_vase_01", "decorative_book_set_01"]
# Textur-Karten: Name bei Poly Haven -> gewünschtes Format
KARTEN = {"Diffuse": "jpg", "nor_gl": "jpg", "Rough": "jpg", "Displacement": "png"}

opener = urllib.request.build_opener()
opener.addheaders = [("User-Agent", "Mozilla/5.0 (texture-downloader)")]


def api(pfad):
    with opener.open(f"https://api.polyhaven.com/{pfad}") as r:
        return json.load(r)


def lade(url, datei):
    if os.path.exists(datei) and os.path.getsize(datei) > 0:
        return "da"
    os.makedirs(os.path.dirname(datei), exist_ok=True)
    with opener.open(url) as r, open(datei + ".teil", "wb") as f:
        while True:
            block = r.read(1 << 16)
            if not block:
                break
            f.write(block)
    os.replace(datei + ".teil", datei)
    return "neu"


def main():
    fehler = []
    for name in HDRI:
        try:
            f = api(f"files/{name}")["hdri"][RES]["hdr"]
            print(lade(f["url"], os.path.join(ZIEL, "hdri", os.path.basename(f["url"]))), "HDRI", name)
        except Exception as e:  # weiter mit den anderen Dateien
            fehler.append(f"{name}: {e}")
    for name in TEXTUREN:
        try:
            files = api(f"files/{name}")
            for karte, fmt in KARTEN.items():
                if karte not in files:
                    print("  (keine Karte", karte, "für", name + ")")
                    continue
                url = files[karte][RES][fmt]["url"]
                lade(url, os.path.join(ZIEL, "texturen", name, os.path.basename(url)))
            print("ok  Textur", name)
        except Exception as e:
            fehler.append(f"{name}: {e}")
    for name in MODELLE:
        try:
            b = api(f"files/{name}")["blend"][RES]["blend"]
            ordner = os.path.join(ZIEL, "modelle", name)
            lade(b["url"], os.path.join(ordner, os.path.basename(b["url"])))
            for rel, inc in b.get("include", {}).items():  # Texturen, die das Modell braucht
                lade(inc["url"], os.path.join(ordner, *rel.split("/")))
            print("ok  Modell", name)
        except Exception as e:
            fehler.append(f"{name}: {e}")
    if fehler:
        print("\nFehlgeschlagen (bitte erneut starten oder von Hand laden):")
        for f in fehler:
            print("  -", f)
        sys.exit(1)
    print("\nFertig. Alle Dateien liegen in", ZIEL)


if __name__ == "__main__":
    main()
