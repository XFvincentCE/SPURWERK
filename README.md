# SPURWERK – Poster-Generator


Deine Strecke als Kunstwerk: Daten-Poster für Ausdauersportler.
Macht aus einer GPX-Datei ein druckfertiges Poster mit Strecke, Höhenprofil, Kennzahlen und Splits.
Die Strecke ist nach Tempo, Herzfrequenz oder Höhe eingefärbt.

## Sportarten
- **Laufen, Trail, Rad:** eine GPX-Datei
- **Triathlon:** je eine GPX-Datei für Schwimmen (optional), Rad und Laufen, dazu die Wechselzeiten T1/T2
- **Hybrid Race:** 8 Läufe und 8 Stationen mit Zeiten. Stationsnamen sind frei änderbar, es gibt keine GPX-Datei, weil in der Halle gelaufen wird.

## Starten
```bash
python -m http.server 8000
```
Dann http://localhost:8000 öffnen. Das Tool läuft komplett im Browser. GPX-Dateien werden nirgendwo hochgeladen.

## Export
- **PNG:** A4/A3 mit 300 dpi, A2 mit etwa 200 dpi. Diese Datei bekommt der Kunde als digitalen Download.
- **PDF:** über den Druckdialog „Als PDF speichern“ wählen und Ränder auf „Keine“ stellen.
- **SVG:** Vektorgrafik, z. B. für Druckereien.

## Dateien
- `js/gpx.js`: GPX einlesen, Kennzahlen, Splits, Demo-Daten
- `js/poster.js`: Poster-Layouts und Farbthemen (`THEMES`)
- `js/app.js`: Bedienoberfläche und Export
- `css/style.css`: Design der Bedienoberfläche

## Wichtig für den Verkauf
- Keine Veranstalter-Logos und keine Markennamen wie „Ironman“ oder „Hyrox“ als Produktname oder im Design verwenden.
- Den Titel trägt der Kunde selbst ein, zum Beispiel den Namen seines Laufs.
- Schick dem Kunden vor dem Versand eine Vorschau zur Freigabe, damit Tippfehler im Namen auffallen.
