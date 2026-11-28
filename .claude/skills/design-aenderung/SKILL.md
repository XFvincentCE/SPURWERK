---
name: design-aenderung
description: Ändert das Poster-Design sicher – neue Farbthemen, Layouts, Schriften, Kennzahlen oder Sportarten – mit Vorher/Nachher-Prüfung aller Sportarten. Nutzen bei jedem Wunsch wie „mach das Poster schöner“, „neues Thema“, „andere Schrift“, „Text verschieben“.
---

# Design sicher ändern

1. **Vorher-Bilder:** `npm run produktbilder -- <betroffene Sportart>` und kurz ansehen. Merke dir, was gut ist.
2. **Klein ändern:** Farbthemen stehen in `THEMES` in `js/poster.js`. Die Layouts sind `single` (Laufen/Trail/Rad), `triathlon` und `hybrid`. Kartenstil: `drawMap` in `js/map.js`.
   - Neues Thema: alle Felder wie bei den bestehenden Themen setzen (bg, ink, muted, street, streetMajor, water, green, route, ramp mit 4 Farben, title `serif` oder `wide`).
   - Die Strecke muss sich deutlich von Straßen und Hintergrund abheben. Text braucht genug Kontrast zum Hintergrund.
3. **Nachher-Bilder** für **alle fünf Sportarten** erzeugen (`npm run produktbilder`) und ansehen: überlappende Texte, abgeschnittene Titel (lange Titel testen, z. B. „Mein erster Halbmarathon in Reutlingen“), fehlender OSM-Hinweis, zu dünne oder zu dicke Linien.
4. Mir die wichtigsten Vorher/Nachher-Bilder zeigen und kurz sagen, was sich geändert hat.
5. Erst nach meinem OK committen.

## Regeln
- Keine fremden Marken oder Logos.
- OSM-Hinweis bleibt auf jedem Poster mit Karte.
- Druckqualität beibehalten: Koordinaten 2100 × 2970, Vektor-SVG, keine Pixelbilder im Poster.
