---
name: produktbilder
description: Erzeugt und prüft Produktbilder für Etsy, Instagram und die Website – Wandbilder im Rahmen und Poster-Ansichten aller Farbthemen. Nutzen, wenn neue Listing-Bilder, Social-Media-Bilder oder Vorher/Nachher-Vergleiche nach Design-Änderungen gebraucht werden.
---

# Produktbilder erzeugen

1. `npm run produktbilder` (alle Sportarten) oder `npm run produktbilder -- <run|trail|bike|tri|hybrid>`.
   Die Bilder landen in `produktbilder/` (nicht im Git):
   - `<sport>-<thema>-wand.png`: 2000 × 2000 px, Poster im Rahmen an der Wand
   - `<sport>-<thema>-poster.jpg`: Posteransicht mit Wasserzeichen
2. Steht bei einem Bild „(ohne Karte)“, ist der Kartendienst ausgefallen. Das Bild ist dann unbrauchbar, später erneut erzeugen.
3. Sieh dir die Bilder an und empfiehl die 3 stärksten für Etsy (Kontrast, Strecke gut erkennbar, keine abgeschnittenen Texte).
4. Für eigene echte Strecken (wirken am besten!): eine Bestellung mit meiner eigenen GPX-Datei anlegen (`/bestellung`) und `produktbild.png` verwenden.

## Hinweise
- Demo-Strecken: echte Straßen, aber künstliche Zeit- und Pulswerte. Auf Etsy nicht als „echter Kundenlauf“ ausgeben.
- Kundenposter nur mit **ausdrücklicher Erlaubnis** des Kunden zeigen. Name und Start/Ziel nahe einer Wohnung sonst unkenntlich machen.
