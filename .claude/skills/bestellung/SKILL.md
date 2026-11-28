---
name: bestellung
description: Wickelt eine Poster-Bestellung ab – Ordner anlegen, GPX prüfen, Vorschau mit Wasserzeichen rendern, nach Freigabe Druckdateien erzeugen und Liefertext schreiben. Nutzen, wenn eine neue Etsy-Bestellung kommt, eine GPX-Datei eines Kunden verarbeitet werden soll oder eine Freigabe/Änderung zu einer Bestellung ansteht.
---

# Bestellung abwickeln

Ziel: Vom Eingang bis zur Lieferung ohne Fehler im Namen, Datum oder in der Strecke.

## Ablauf

1. **Bestellung finden oder anlegen**
   - Gibt es schon einen Ordner in `orders/` für diesen Kunden? Dann damit weiterarbeiten.
   - Sonst: `npm run neue-bestellung -- "<Name>" <run|trail|bike|tri|hybrid>`.
   - Frag nach, falls unklar: Sportart, Titel (Rennname), Ort, Datum, Name auf dem Poster, Zeile unten rechts, Farbthema (papier, nacht, marine, salbei, kontrast), Format (A4/A3/A2).

2. **GPX-Datei prüfen** (liegt im Bestellordner, z. B. `strecke.gpx`)
   - Ist sie lesbar, hat sie Zeitangaben und passt die Distanz zur Angabe des Kunden?
   - **Datenschutz:** Liegt der Start an einer Wohnadresse? Dann weise mich darauf hin, ob der Kunde die ersten und letzten Meter gekürzt haben möchte.
   - Halbe oder abgebrochene Aufzeichnungen (Uhr zu spät gestartet) erkennen und mir melden.

3. **`auftrag.json` ausfüllen** mit den Angaben aus Schritt 1. Rechtschreibung von Namen und Orten genau übernehmen.

4. **Vorschau rendern:** Setze `"nurVorschau": true` in `auftrag.json` und führe `npm run render -- orders/<nr>/auftrag.json` aus.
   - Bei der Warnung „Ohne Karte gerendert“: kurz warten und erneut ausführen. **Niemals ohne Karte liefern.**
   - `vorschau.jpg` ansehen und prüfen: Titel, Datum, Name, Kennzahlen plausibel? Strecke vollständig?

5. **Nachricht an den Kunden** (Deutsch, freundlich, kurz) mit der Bitte um Freigabe oder Änderungswünsche schreiben. Dazu `/kundenservice` nutzen. Status in `notizen.md` auf „Vorschau gesendet“ setzen.

6. **Nach Freigabe:** `"nurVorschau"` entfernen und erneut rendern. Das erzeugt `poster-<Format>.png`, `poster.pdf` und `produktbild.png`.
   - Endkontrolle am PNG: Auflösung (A3 = 3508 × 4961 px), OSM-Hinweis vorhanden, kein Wasserzeichen.
   - Liefertext schreiben (Download-Hinweis, Drucktipp: matt, 200 g/m² oder mehr, „ohne Ränder/randlos“ drucken lassen).
   - Status in `notizen.md` auf „geliefert“ setzen und eine Zeile mit Datum, Bestellnummer, Kanal und Preis in `orders/bestellungen.csv` ergänzen (siehe `/finanzen`).

## Nicht tun
- Nichts aus `orders/` committen, hochladen oder an externe Dienste senden.
- Keine Druckdatei vor der Freigabe herausgeben.
- Keine Veranstalter-Logos oder Markennamen ins Design setzen. Der Rennname als Titel ist ok, wenn der Kunde ihn will.
