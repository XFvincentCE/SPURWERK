# SPURWERK – Projektwissen für Claude

SPURWERK verkauft **Daten-Poster für Ausdauersportler**: Aus der GPX-Datei eines Laufs, einer Radtour oder eines Triathlons wird ein Kunstdruck. Die Strecke liegt auf einer OpenStreetMap-Karte, dazu kommen Titel, Kennzahlen und das Höhenprofil.
Slogan: „Deine Strecke als Kunstwerk.“ Betreiber: Vincent, Elektriker-Azubi aus der Region Reutlingen. Er betreibt das als Nebengewerbe. Verkauft wird zuerst über **Etsy**, als digitaler Download (PNG/PDF). Druck per Print-on-Demand kommt später.

## Wer ich bin und wie du mit mir arbeitest
- Ich bin Einsteiger im Programmieren und arbeite per „Vibe Coding“. Erklär kurz und auf Deutsch, ohne Fachchinesisch.
- Mach lieber **kleine, sichere Schritte** und zeig mir das Ergebnis. Riesige Umbauten auf einmal lieber nicht.
- Nach jeder sichtbaren Änderung am Poster: **rendern und das Bild anschauen** (siehe „Prüfen“), bevor du sagst, dass es fertig ist.
- Sag ehrlich, wenn etwas nicht getestet ist oder nicht funktioniert hat.
- Commit-Nachrichten auf Deutsch. Pushen nur, wenn ich es sage.

## Technik (kein Build-Schritt, reines HTML/JS)
| Datei | Zweck |
|---|---|
| `index.html`, `css/style.css` | Generator-Oberfläche |
| `js/app.js` | Steuerung, Export (PNG/PDF/SVG/Produktbild/Vorschau), Skript-API `window.spurwerk` |
| `js/poster.js` | Poster-Layouts (`single`, `triathlon`, `hybrid`) und Farbthemen `THEMES` |
| `js/map.js` | Kartendaten von der Overpass-API laden und zeichnen |
| `js/gpx.js` | GPX einlesen, Kennzahlen, Splits, Demo-Strecken |
| `js/activity.js`, `js/fit.js` | Aktivitätsdatei lesen: GPX, TCX, FIT (auch .gz) – für den Upload auf der Website |
| `website/upload.js` | Website: Kunde lädt seine Aktivität hoch → Poster mit Wasserzeichen im Wand-Studio; im Shopify-Shop landen die Angaben im Warenkorb. Test: `tools/test/upload.mjs`, `tools/test/activity.test.mjs` |
| `website/strava.js`, `netlify/functions/` | „Connect with Strava“: Login über eine kleine Netlify-Funktion, Aktivitäten direkt von Strava in den Browser. Einrichtung: `docs/STRAVA.md`. Test: `tools/test/strava.mjs`, `node --test tools/test/strava-callback.test.mjs` |
| `tools/serve.js` | lokaler Server (`npm run dev` → http://localhost:8000) |
| `tools/render.js` | Bestellung rendern: `npm run render -- orders/<nr>/auftrag.json` |
| `tools/film-druck.js` | Foto-Poster aus dem Shopify-Shop drucken: `npm run film-druck -- orders/<nr>/film.json` → `vorschau.jpg` (Wasserzeichen), `poster-<A4/A3/A2>.png` und `.pdf` in 300 dpi für den Copyshop |
| `tools/neue-bestellung.js` | Bestellordner anlegen: `npm run neue-bestellung -- "Name" run` |
| `tools/produktbilder.js` | Etsy-Bilder aller Themen: `npm run produktbilder` |
| `tools/website-poster.js` | Poster-Bilder ohne Wasserzeichen für die Website (`website/img/posters/`): `npm run website-poster` |
| `website/studio3d.js` | Wand-Studio der Website in echtem 3D (Three.js, lokal in `website/vendor/three/`, MIT-Lizenz). Holz, Putz, Boden und Raumfoto sind echte CC0-Fotos von Poly Haven in `website/img/textures/` (Lizenz in `LIZENZ.txt`); Animationen mit GSAP (lokal in `website/vendor/gsap/`) |
| `tools/texturen.py` | Holz- und Putz-Texturen für die Website erzeugen (`website/img/tex/`) |
| `tools/make_demos.py` | Demo-Strecken neu erzeugen (braucht Internet) |

Einrichtung einmalig: `npm install` und `npx playwright install chromium`.
Poster-Koordinaten: 2100 × 2970 (DIN-A-Verhältnis). Sportarten: `run`, `trail`, `bike`, `tri`, `hybrid`.

## Prüfen
- Visuell: `npm run produktbilder -- run` und die Bilder in `produktbilder/` ansehen. Bei Design-Änderungen alle fünf Sportarten und mindestens ein helles und ein dunkles Thema prüfen.
- Bestellung: `npm run render -- orders/<nr>/auftrag.json`. Wenn „Ohne Karte gerendert“ erscheint, **nicht liefern**: erneut versuchen.

## Feste Regeln (nicht brechen)
1. **Kundendaten bleiben privat.** Alles in `orders/` (GPX-Dateien, Namen, Poster) wird nie committet, nie hochgeladen und nicht an fremde Dienste geschickt. `orders/` steht in `.gitignore`. GPX-Dateien können die Wohnadresse verraten.
2. **Keine fremden Marken.** Nie „HYROX“, „IRONMAN“, „Strava“, „Garmin“ oder Veranstalter-Logos ins Design, in Produktnamen, Etsy-Titel oder Tags. Erlaubt sind neutrale Begriffe (Halbmarathon, Triathlon, Hybrid Race) und „funktioniert mit GPX-Dateien von Garmin, Strava …“ nur in der Beschreibung. Den Rennnamen trägt der Kunde selbst als Titel ein. **Ausnahme (von Vincent erlaubt, 17.12.2026):** der offizielle „Connect with Strava“-Button und „Powered by Strava“ im Wand-Studio der Website, genau nach den Strava Brand Guidelines (`website/img/strava/`). Sonst bleibt Strava aus Design, Namen und Tags draußen. **Zweite Ausnahme (von Vincent entschieden, 18.12.2026):** Im Wand-Studio der Website sind die App-Logos von Strava (Verbinden-Button statt „Connect with Strava“) und adidas Running (Upload-Button) die Buttons, unverändert aus `website/img/marken/`. Achtung: Die Strava Brand Guidelines verlangen eigentlich den offiziellen „Connect with Strava“-Button (liegt noch in `website/img/strava/`); bei der Strava-API-Prüfung kann das beanstandet werden. Markenrecht bitte prüfen lassen. Nicht auf Postern, in Produktnamen, Etsy-Titeln oder Tags. **Dritte Ausnahme (von Vincent entschieden, 28.12.2026, trotz Warnung):** Die Disziplin „Hybrid race“ heißt auf der Website, im Shopify-Shop und auf dem Beispielposter „HYROX“ (Code-Schlüssel bleibt `hybrid`, Produkt-Handle `film-poster-hybrid`). HYROX ist eine eingetragene Marke, Abmahnrisiko – bitte prüfen lassen. Zurück: Label/race in `website/film-poster.js` und Texte in `website/index.html`.
3. **OpenStreetMap-Hinweis** („Kartendaten © OpenStreetMap-Mitwirkende“) muss auf jedem Poster mit Karte stehen. Er darf nicht entfernt werden, das verlangt die ODbL-Lizenz.
4. **Vorschau vor Lieferung:** Der Kunde bekommt zuerst `vorschau.jpg` mit Wasserzeichen. Die Druckdateien gibt es erst nach seiner Freigabe.
5. Keine Rechts- oder Steuerberatung als Tatsache ausgeben. Hinweise immer mit „bitte prüfen lassen“.

## Skills (Slash-Befehle in Claude Code)
`/bestellung` · `/etsy-angebot` · `/produktbilder` · `/social-post` · `/kundenservice` · `/rechtscheck` · `/design-aenderung` · `/finanzen`
