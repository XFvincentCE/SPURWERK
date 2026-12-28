"""Rendert die Raum-Fotos für das Wand-Studio der Website.

Für jede Kombination aus Wand × Rahmen × Größe × Passepartout entsteht in website/mockups/:
    <wand>-<rahmen>-<groesse>-<pp|ohne>.jpg         Raumfoto, Posterfläche = reines Licht (wird im Browser mit dem Poster multipliziert)
    <wand>-<rahmen>-<groesse>-<pp|ohne>-glas.jpg    nur die Spiegelung im Glas über dem Poster (wird im Browser addiert)
    mockups.json                                   Liste aller Bilder mit der Lage des Posters im Bild (in Prozent)

So kann die Website jedes Poster-Design in jedes Foto legen, mit echtem Sonnenlicht, Schatten und Glas-Spiegelung.

Aufruf:
    blender -b -P blender/render_alle.py -- --schnell                 (Test: wenige Samples, kleine Bilder)
    blender -b -P blender/render_alle.py --                            (alle 72 Bilder in voller Qualität)
    blender -b -P blender/render_alle.py -- --wand putz --rahmen eiche (nur eine Auswahl, Komma = mehrere)
    blender -b -P blender/render_alle.py -- --neu                      (auch schon vorhandene Bilder neu rendern)
Statt `blender -b -P` geht auch `python blender/render_alle.py` (mit `pip install bpy`).
"""
import json
import os
import sys

import bpy
import numpy as np
from bpy_extras.object_utils import world_to_camera_view

HIER = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HIER)
sys.modules["__main__"].SPURWERK_IMPORT = True  # szene.py nur laden, nicht selbst starten
import szene  # noqa: E402

ZIEL = os.path.join(HIER, "..", "website", "mockups")
# Rahmen-Namen der Website (shop.js) -> Namen in szene.py
RAHMEN_WEB = {"black": "schwarz", "white": "weiss", "oak": "eiche", "walnut": "nussbaum"}


def argumente():
    a = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []

    def liste(name, alle):
        return a[a.index(name) + 1].split(",") if name in a else alle

    return {
        "waende": liste("--wand", list(szene.WAENDE)),
        "rahmen": liste("--rahmen", list(RAHMEN_WEB.values())),
        "groessen": liste("--groesse", list(szene.GROESSEN)),
        "pp": liste("--passepartout", ["pp", "ohne"]),
        "schnell": "--schnell" in a,
        "neu": "--neu" in a,
        "breite": int(a[a.index("--breite") + 1]) if "--breite" in a else 1200,
    }


def poster_farbe(wert):
    m = bpy.data.materials["Poster"]
    b = m.node_tree.nodes["Principled BSDF"]
    for l in list(b.inputs["Base Color"].links):
        m.node_tree.links.remove(l)
    b.inputs["Base Color"].default_value = (wert, wert, wert, 1)


def poster_rechteck():
    """Lage des Posters im Kamerabild: (links, oben, rechts, unten) von 0 bis 1."""
    s = bpy.context.scene
    bpy.context.view_layer.update()
    p = s.objects["Poster"]
    xs, ys = [], []
    for v in p.data.vertices:
        c = world_to_camera_view(s, s.camera, p.matrix_world @ v.co)
        xs.append(c.x)
        ys.append(c.y)
    return min(xs), 1 - max(ys), max(xs), 1 - min(ys)


def render_pixel(datei):
    bpy.context.scene.render.filepath = datei
    bpy.ops.render.render(write_still=True)
    img = bpy.data.images.load(datei)
    w, h = img.size
    px = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)[::-1, :, :3]  # oben = Zeile 0
    bpy.data.images.remove(img)
    os.remove(datei)
    return px


def speichere_jpg(px, datei, qualitaet=84):
    h, w, _ = px.shape
    img = bpy.data.images.new("ausgabe", w, h, alpha=False)
    rgba = np.ones((h, w, 4), np.float32)
    rgba[:, :, :3] = np.clip(px, 0, 1)
    img.pixels.foreach_set(rgba[::-1].ravel())
    img.filepath_raw = datei
    img.file_format = "JPEG"
    s = bpy.context.scene.render.image_settings
    alt = s.file_format, s.quality, s.color_mode
    s.file_format, s.quality, s.color_mode = "JPEG", qualitaet, "RGB"
    img.save_render(datei)
    s.file_format, s.quality, s.color_mode = alt
    bpy.data.images.remove(img)


def eine_variante(wand, rahmen, groesse, pp, opt):
    name = f"{wand}-{rahmen}-{groesse}-{pp}"
    meldungen = szene.baue(poster="__weiss__", rahmen=rahmen, wand=wand, groesse=groesse,
                           passepartout=(pp == "pp"), schnell=opt["schnell"])
    s = bpy.context.scene
    r = s.render
    r.resolution_percentage = 100
    seite = r.resolution_y / r.resolution_x
    r.resolution_x = opt["breite"]
    r.resolution_y = round(opt["breite"] * seite)
    r.image_settings.file_format = "PNG"
    r.image_settings.color_depth = "8"
    tmp = os.path.join(ZIEL, f"_tmp_{name}.png")

    links, oben, rechts, unten = poster_rechteck()
    # 1) Poster weiß: zeigt, wie viel Licht wo auf das Poster fällt (+ Spiegelung)
    poster_farbe(1.0)
    r.use_border = False
    hell = render_pixel(tmp)
    # 2) Poster schwarz, nur der Posterbereich: zeigt allein die Spiegelung im Glas
    poster_farbe(0.0)
    rand = 0.01
    r.use_border, r.use_crop_to_border = True, False
    r.border_min_x, r.border_max_x = max(0, links - rand), min(1, rechts + rand)
    r.border_min_y, r.border_max_y = max(0, 1 - unten - rand), min(1, 1 - oben + rand)
    dunkel = render_pixel(tmp)
    r.use_border = False

    h, w, _ = hell.shape
    x0, x1 = int(round(links * w)), int(round(rechts * w))
    y0, y1 = int(round(oben * h)), int(round(unten * h))
    licht = hell.copy()
    # Licht = (Poster weiß) − (Spiegelung), gerechnet in linearen Werten, dann wieder sRGB
    lin = lambda c: np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    srgb = lambda c: np.where(c <= 0.0031308, c * 12.92, 1.055 * np.clip(c, 0, None) ** (1 / 2.4) - 0.055)
    licht[y0:y1, x0:x1] = srgb(np.clip(lin(hell[y0:y1, x0:x1]) - lin(dunkel[y0:y1, x0:x1]), 0, 1))
    speichere_jpg(licht, os.path.join(ZIEL, f"{name}.jpg"))
    speichere_jpg(dunkel[y0:y1, x0:x1], os.path.join(ZIEL, f"{name}-glas.jpg"), 80)
    # kleines Vorschaubild der Wand für den Auswahl-Knopf (Ausschnitt oben links, mit Sonnenlicht)
    k = min(h, w) * 2 // 5
    schritt = max(1, k // 96)
    speichere_jpg(licht[:k:schritt, :k:schritt], os.path.join(ZIEL, f"wand-{wand}.jpg"), 80)
    return {
        "bild": f"{name}.jpg", "glas": f"{name}-glas.jpg",
        # Lage des Posters in Prozent: links, oben, Breite, Höhe (exakt die Pixel der Ausschnitte)
        "poster": [round(100 * x0 / w, 3), round(100 * y0 / h, 3), round(100 * (x1 - x0) / w, 3), round(100 * (y1 - y0) / h, 3)],
    }, [m for m in meldungen if "Poster fehlt" not in m]


def main():
    opt = argumente()
    os.makedirs(ZIEL, exist_ok=True)
    liste_datei = os.path.join(ZIEL, "mockups.json")
    liste = json.load(open(liste_datei)) if os.path.exists(liste_datei) else {}
    alle_meldungen = set()
    jobs = [(w, ra, g, p) for w in opt["waende"] for ra in opt["rahmen"] for g in opt["groessen"] for p in opt["pp"]]
    for i, (wand, rahmen, groesse, pp) in enumerate(jobs, 1):
        name = f"{wand}-{rahmen}-{groesse}-{pp}"
        if name in liste and not opt["neu"] and os.path.exists(os.path.join(ZIEL, f"{name}.jpg")):
            print(f"SPURWERK: [{i}/{len(jobs)}] {name} gibt es schon – übersprungen (--neu rendert neu)")
            continue
        print(f"SPURWERK: [{i}/{len(jobs)}] rendere {name} …", flush=True)
        eintrag, meldungen = eine_variante(wand, rahmen, groesse, pp, opt)
        liste[name] = eintrag
        alle_meldungen.update(meldungen)
        with open(liste_datei, "w") as f:  # nach jedem Bild speichern, falls abgebrochen wird
            json.dump(dict(sorted(liste.items())), f, indent=1)
    print(f"SPURWERK: fertig, {len(liste)} Raum-Fotos in website/mockups/")
    if alle_meldungen:
        print("SPURWERK: Hinweise (Ersatz statt echter Datei – bitte assets_laden.py ausführen):",
              *sorted(alle_meldungen), sep="\n  - ")


main()
