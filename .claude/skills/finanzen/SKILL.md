---
name: finanzen
description: Führt eine einfache Einnahmen- und Ausgabenliste für SPURWERK (orders/bestellungen.csv und orders/ausgaben.csv), wertet Umsatz, Gewinn pro Poster und Monatsverlauf aus und behält Grenzen wie die Kleinunternehmerregelung im Blick. Nutzen für „wie viel habe ich verdient“, Monatsabschluss oder Preisentscheidungen.
---

# Finanzen

## Dateien (privat, liegen in `orders/` und damit nicht im Git)
- `orders/bestellungen.csv`: `datum;bestellung;kanal;produkt;preis_brutto;gebuehren;status`
- `orders/ausgaben.csv`: `datum;beschreibung;betrag;kategorie;beleg`

Leg die Dateien mit Kopfzeile an, wenn sie fehlen. Zahlen mit Komma, Datum TT.MM.JJJJ.

## Auswertungen
- Umsatz, Gebühren, Ausgaben und Gewinn pro Monat und seit Jahresbeginn
- Gewinn pro verkauftem Poster und Zeitaufwand, wenn ich ihn nenne
- Bester Kanal und beliebtestes Thema
- Hinweis, wenn sich der Jahresumsatz einer Grenze der Kleinunternehmerregelung nähert. Die aktuellen Grenzen soll ich beim Finanzamt oder Steuerberater bestätigen lassen.

## Regeln
- Ich bin kein Steuerberater, du auch nicht: keine verbindlichen Steuerauskünfte.
- Keine Kundendaten in Auswertungen, die geteilt werden.
- Ausgabe als kurze Tabelle plus 2–3 Sätze, was auffällt.
