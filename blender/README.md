# SPURWERK-Mockups mit Blender

Hier entstehen fotorealistische Wandbilder der Poster: ein echter Raum mit Sonnenlicht, Rahmen, Glas, Tisch und Pflanzen. Gerendert wird mit Blender (Cycles). Die fertigen Bilder landen in `website/mockups/` und laufen dort als Poster-Auswahl.

| Datei/Ordner | Zweck |
|---|---|
| `szene.py` | baut die Szene (Raum, Licht, Rahmen, Glas, Möbel, Kameras) |
| `render_alle.py` | rendert alle Varianten ohne Blender-Fenster |
| `assets/` | Poly-Haven-Dateien (lädst du herunter, werden **nicht** committet) |
| `poster/` | Poster-Bilder `neon.png`, `holz.png`, `hell.png` |

---

## Schritt 0: Blender installieren

1. Blender **4.2 LTS oder neuer** von https://www.blender.org/download/ herunterladen und installieren.
2. Testen im Terminal:
   ```
   "C:\Program Files\Blender Foundation\Blender 4.2\blender.exe" --version
   ```
   (Bei einer neueren Version die Zahl im Pfad anpassen.)

---

## Schritt 1: Dateien von Poly Haven herunterladen

Alle Dateien sind **CC0**: gemeinfrei, auch kommerziell frei nutzbar, keine Namensnennung nötig. Die Autoren stehen trotzdem unten als Nachweis.

**Am einfachsten automatisch** (lädt alles in die richtigen Ordner, ca. 385 MB, überspringt Vorhandenes):

```
python blender/assets_laden.py
```

Oder von Hand – so lädst du eine Datei:
1. Den Link öffnen.
2. Oben rechts die Auflösung **2K** wählen.
3. Das Format aus der Tabelle wählen und herunterladen.
4. Die Datei in den genannten Ordner legen. ZIP-Dateien dort entpacken.

### 1 Raum-Licht (HDRI)

| Was | Name auf Poly Haven | Link | Format | Ordner |
|---|---|---|---|---|
| Leerer, warmer Raum mit Fenster und Sonnenfleck | Lebombo | https://polyhaven.com/a/lebombo | **HDR**, 2K | `blender/assets/hdri/` |

Ergebnis: `blender/assets/hdri/lebombo_2k.hdr`

### 2 Texturen (Wände, Boden, Rahmenholz)

Für jede Textur lädst du **4 Bilder** einzeln herunter (Format **JPG**, bei Displacement **PNG**):
- **Diffuse** (Farbe)
- **Normal (GL)** (Relief)
- **Rough** (Glanz)
- **Displacement** (feine Tiefe)

Jede Textur kommt in einen eigenen Unterordner mit ihrem Namen.

| Wofür | Name auf Poly Haven | Link | Ordner |
|---|---|---|---|
| Wand: weißer Putz | White Stucco | https://polyhaven.com/a/white_stucco | `blender/assets/texturen/white_stucco/` |
| Wand: Sichtbeton | Concrete Slab Wall | https://polyhaven.com/a/concrete_slab_wall | `blender/assets/texturen/concrete_slab_wall/` |
| Wand: roter Ziegel | Red Brick | https://polyhaven.com/a/red_brick | `blender/assets/texturen/red_brick/` |
| Boden: helles Fischgrät-Parkett | Herringbone Parquet | https://polyhaven.com/a/herringbone_parquet | `blender/assets/texturen/herringbone_parquet/` |
| Rahmen: Eiche | Oak Veneer 01 | https://polyhaven.com/a/oak_veneer_01 | `blender/assets/texturen/oak_veneer_01/` |
| Rahmen: Nussbaum | Walnut Veneer | https://polyhaven.com/a/walnut_veneer | `blender/assets/texturen/walnut_veneer/` |

Beispiel, wie ein Ordner danach aussieht:
```
blender/assets/texturen/white_stucco/
  white_stucco_diff_2k.jpg
  white_stucco_nor_gl_2k.jpg
  white_stucco_rough_2k.jpg
  white_stucco_disp_2k.png
```
Die Dateinamen kannst du so lassen, wie Poly Haven sie liefert. `szene.py` sucht automatisch nach `_diff_`, `_nor_gl_`, `_rough_` und `_disp_`.

Die Rahmen „Schwarz matt“ und „Weiß lackiert“ brauchen keine Textur, die baut das Skript selbst.

### 3 Modelle (Möbel, Pflanzen, Deko)

Format **Blend**, 2K. Die ZIP-Datei entpacken, sodass die `.blend`-Datei direkt im Ordner liegt (der Unterordner `textures/` bleibt daneben).

| Wofür | Name auf Poly Haven | Link | Größe in echt | Ordner |
|---|---|---|---|---|
| Kleiner Holztisch unter dem Poster | Small Wooden Table 01 | https://polyhaven.com/a/small_wooden_table_01 | 92 × 44 × 53 cm | `blender/assets/modelle/small_wooden_table_01/` |
| *(Alternative)* langes Sideboard | Modern Wooden Cabinet | https://polyhaven.com/a/modern_wooden_cabinet | 244 × 52 × 68 cm | `blender/assets/modelle/modern_wooden_cabinet/` |
| Große Zimmerpflanze im Topf (links, auf dem Boden) | Potted Plant 02 | https://polyhaven.com/a/potted_plant_02 | 84 cm hoch | `blender/assets/modelle/potted_plant_02/` |
| Kleine Pflanze im Topf (auf dem Tisch) | Potted Plant 04 | https://polyhaven.com/a/potted_plant_04 | 27 cm hoch | `blender/assets/modelle/potted_plant_04/` |
| Vase (rechts auf dem Tisch) | Ceramic Vase 01 | https://polyhaven.com/a/ceramic_vase_01 | 40 cm hoch | `blender/assets/modelle/ceramic_vase_01/` |
| Bücher (rechts auf dem Tisch) | Decorative Book Set 01 | https://polyhaven.com/a/decorative_book_set_01 | Set, das Skript nimmt nur einen Stapel | `blender/assets/modelle/decorative_book_set_01/` |

Beispiel:
```
blender/assets/modelle/potted_plant_02/
  potted_plant_02_2k.blend
  textures/...
```

**Fehlt eine Datei, ist das kein Problem.** `szene.py` nimmt dann einen einfachen grauen Ersatz und schreibt eine Meldung, welche Datei fehlt.

---

## Schritt 2: Poster-Bilder ablegen

Die drei Bilder in `blender/poster/` erzeugt der Generator selbst (Demo-Lauf, A4 mit 300 dpi):

```
node blender/poster_erzeugen.js
```

| Datei | Farbthema im Generator |
|---|---|
| `neon.png` | `nacht` |
| `holz.png` | `salbei` |
| `hell.png` | `papier` |

Wichtig:
- Nur Demo-Strecken verwenden, **keine Kundendaten aus `orders/`**.
- Der Hinweis „Kartendaten © OpenStreetMap-Mitwirkende“ muss auf dem Poster gut sichtbar bleiben.

---

## Schritt 3 und später: Rendern

Blender liegt bei Vincent als portable Version hier (kein Installieren nötig, zum Entfernen einfach den Ordner löschen):
`C:\Users\Vincent\Tools\blender-4.2.23-windows-x64\blender.exe`

**Ein einzelnes Bild** (Szene bauen und rendern):

```
blender -b -P blender/szene.py -- --poster neon --rahmen eiche --wand putz --schnell --bild test.png
```

| Option | Werte (Standard fett) |
|---|---|
| `--poster` | **neon**, holz, hell |
| `--rahmen` | **eiche**, nussbaum, schwarz, weiss |
| `--wand` | **putz**, beton, ziegel |
| `--groesse` | A4, **A3**, A2 |
| `--ohne-passepartout` | Passepartout weglassen |
| `--moebel` | **tisch**, sideboard |
| `--kamera` | **vorne** (50 mm, f/2.8), nah (35° auf die Rahmenecke) |
| `--format` | **hoch** (2000 × 2500), quer (1920 × 1080) |
| `--schnell` | 64 Samples, halbe Auflösung (zum Testen, ca. 10 s) |
| `--speichern datei.blend` | Szene speichern, um sie in Blender anzuschauen |

Ohne `--schnell`: 384 Samples, volle Auflösung. Gerendert wird auf der Grafikkarte (sonst CPU).
Fehlt eine Asset-Datei, nimmt das Skript einen grauen Ersatz und schreibt eine Meldung – es bricht nicht ab.

**Alle Varianten für die Website** (`render_alle.py`):

```
blender -b -P blender/render_alle.py -- --schnell     (Test, schnell und klein)
blender -b -P blender/render_alle.py --               (alle 72 Fotos in guter Qualität)
blender -b -P blender/render_alle.py -- --wand putz --rahmen eiche,schwarz --groesse A3
```

Was passiert: Für jede Wand × Rahmen × Größe × Passepartout wird das Raumfoto zweimal gerendert, einmal mit weißem und einmal mit schwarzem Poster. Daraus entstehen in `website/mockups/`:
- `<wand>-<rahmen>-<groesse>-<pp|ohne>.jpg`: das Raumfoto, die Posterfläche zeigt nur das Licht (Sonne, Schatten)
- `...-glas.jpg`: nur die Spiegelung im Glas
- `wand-<wand>.jpg`: kleines Bild für den Auswahl-Knopf
- `mockups.json`: wo das Poster im Foto liegt

Die Website (`fotoraum.js`) legt dann **jedes** Poster-Design live in das Foto, mit echtem Licht und Glas. Schon gerenderte Bilder werden übersprungen (`--neu` rendert sie neu). Im Wand-Studio erscheinen die Knöpfe „Real room photo“ erst, wenn es Fotos für diese Wand gibt.

Tipp: Erst `--schnell` mit einer Wand testen und auf der Website anschauen (`npm run dev` → http://localhost:8000/website/#studio).

---

## Quellen (alle CC0, Poly Haven)

| Datei | Autor/in |
|---|---|
| Lebombo (HDRI) | Greg Zaal |
| White Stucco | Amal Kumar |
| Concrete Slab Wall | Dimitrios Savva |
| Red Brick | Rob Tuytel |
| Herringbone Parquet | Jenelle van Heerden, Sergej Majboroda |
| Oak Veneer 01 | Jenelle van Heerden |
| Walnut Veneer | Jenelle van Heerden |
| Small Wooden Table 01 | Ulan Cabanilla |
| Modern Wooden Cabinet | Patrik Pangerl |
| Potted Plant 02 | Rico Cilliers |
| Potted Plant 04 | James Ray Cock |
| Ceramic Vase 01 | James Ray Cock |
| Decorative Book Set 01 | James Ray Cock |

Lizenz: CC0 1.0, https://polyhaven.com/license
