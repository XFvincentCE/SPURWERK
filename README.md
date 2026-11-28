# SPURWERK – Poster-Generator


Deine Strecke als Kunstwerk: Daten-Poster für Ausdauersportler.
Macht aus einer GPX-Datei einen Kunstdruck: deine Strecke auf einer echten Straßenkarte
(OpenStreetMap), dazu Titel, Kennzahlen und Höhenprofil. Fünf Farbthemen, wahlweise mit
Strecke nach Tempo, Herzfrequenz oder Höhe eingefärbt.

## Sportarten
- **Laufen, Trail, Rad:** eine GPX-Datei
- **Triathlon:** je eine GPX-Datei für Schwimmen (optional), Rad und Laufen, dazu die Wechselzeiten T1/T2
- **Hybrid Race:** 8 Läufe und 8 Stationen mit Zeiten. Stationsnamen sind frei änderbar, es gibt keine GPX-Datei, weil in der Halle gelaufen wird.

## Starten
Einrichtung und alle Befehle: **[docs/SETUP.md](docs/SETUP.md)**

```bash
npm run dev
```
Dann http://localhost:8000 öffnen. Das Tool läuft komplett im Browser. GPX-Dateien werden nirgendwo hochgeladen.

## Export
- **PNG:** A4/A3 mit 300 dpi, A2 mit etwa 200 dpi. Diese Datei bekommt der Kunde als digitalen Download.
- **PDF:** über den Druckdialog „Als PDF speichern“ wählen und Ränder auf „Keine“ stellen.
- **SVG:** Vektorgrafik, z. B. für Druckereien.
- **Etsy-Produktbild:** 2000 × 2000 px, Poster im Rahmen an der Wand. Die Vorschau „An der Wand“ zeigt dasselbe.

## Karte
Die Straßen, Gewässer und Grünflächen lädt der Browser live über die Overpass API von OpenStreetMap.
Der Hinweis „Kartendaten © OpenStreetMap-Mitwirkende“ steht klein auf jedem Poster. Er ist durch die Lizenz (ODbL) Pflicht und darf nicht entfernt werden.
Die Demo-Strecken in `demo/` folgen echten Straßen (erzeugt mit `tools/make_demos.py`). Höhe, Zeit und Puls darin sind künstlich.

## Dateien
- `js/gpx.js`: GPX einlesen, Kennzahlen, Splits, Demo-Daten
- `js/poster.js`: Poster-Layouts und Farbthemen (`THEMES`)
- `js/map.js`: Kartendaten laden und zeichnen
- `js/app.js`: Bedienoberfläche und Export
- `css/style.css`: Design der Bedienoberfläche

## Wichtig für den Verkauf
- Keine Veranstalter-Logos und keine Markennamen wie „Ironman“ oder „Hyrox“ als Produktname oder im Design verwenden.
- Den Titel trägt der Kunde selbst ein, zum Beispiel den Namen seines Laufs.
- Schick dem Kunden vor dem Versand eine Vorschau zur Freigabe, damit Tippfehler im Namen auffallen.
