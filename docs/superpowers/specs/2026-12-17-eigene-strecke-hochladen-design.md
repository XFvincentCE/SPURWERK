# Eigene Strecke auf der Website hochladen – Design

## Wozu
Kunden laden auf der Website ihre Aktivität hoch (Strava-Export oder Datei von Uhr/Radcomputer).
Daraus entsteht sofort ihr Poster als Vorlage. Titel, Ort, Datum, Thema und Größe passen sie selbst an
und sehen das Ergebnis auch an der 3D-Wand. Ziel: weniger Mails hin und her, der Kunde sieht vor dem Kauf, was er bekommt.

## Ziele
- Upload von **GPX, TCX und FIT** im Wand-Studio (Ziehen oder Datei wählen).
- Kurze Anleitung „So bekommst du deine Datei“ (Strava im Browser → „…“ → „GPX exportieren“; Uhren-Apps).
- Poster wird mit dem bestehenden Generator gezeichnet (`js/gpx.js`, `js/map.js`, `js/poster.js`), **mit Wasserzeichen**.
- Felder: Titel, Ort, Datum (Datum kommt aus der Datei). Thema und Größe wie bisher.
- 3D-Wand und flache Vorschau zeigen das eigene Poster.
- „Bestellen“: im Shopify-Shop wird die passende Variante mit den Einstellungen als Bestell-Notiz in den Warenkorb gelegt.
  Lokal (ohne Shopify) führt der Knopf wie bisher zur Produktseite.
- Hinweis: Nach dem Kauf die Datei per E-Mail schicken. Druckdatei macht weiter Vincent.

## Nicht-Ziele (erst später)
- Strava-Login per Button (braucht Server, Strava-Freigabe, Logo-Pflicht).
- Triathlon (3 Dateien) und Hybrid Race (Zeiten statt Strecke) im Upload – dort bleibt die Beispielansicht mit Hinweis „Dateien per E-Mail“.
- Automatische Übertragung der Datei mit der Bestellung.
- Shopify-Theme aktualisieren (eigener Schritt nach dem lokalen Test).

## Regeln
- Die Datei wird **nur im Browser** gelesen, nie hochgeladen. Nur der Kartenausschnitt geht an OpenStreetMap (Overpass), wie im Generator.
- Kein Strava-Logo, kein „Strava“ in Knöpfen; nur im Anleitungstext.
- OSM-Hinweis steht auf jedem Poster (macht `poster.js` schon).
- Vorschau immer mit Wasserzeichen.
- Schriften Archivo und Fraunces lokal in `website/vendor/fonts/` (keine Google-Fonts-Abfrage der Kunden).

## Wege, die wir abgewogen haben
1. **Datei-Upload GPX/TCX/FIT im Browser (gewählt)** – kostenlos, kein Server, Strava geht über Export.
2. Strava verbinden (OAuth) – bequemer, aber Server, Strava-App-Freigabe und Markenregel-Konflikt.
3. Upload-App in Shopify – Datei käme automatisch mit, kostet aber Geld und Daten liegen bei Fremddienst.

## Technik (Entscheidungen von Claude)
- Eigener kleiner FIT-Leser (`js/fit.js`), keine große Fremd-Bibliothek. TCX über `parseGPX`-ähnlichen XML-Leser.
- Website importiert die Generator-Dateien aus `../js/` (eine Quelle für beides).
- Neues Modul `website/upload.js`: Datei lesen → Karte laden → SVG → Bild mit Wasserzeichen → `studioState.poster`.
