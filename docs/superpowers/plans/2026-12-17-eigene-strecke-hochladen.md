# Eigene Strecke hochladen – Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Kunden laden im Wand-Studio der Website eine GPX-, TCX- oder FIT-Datei hoch und sehen sofort ihr eigenes Poster (mit Wasserzeichen) flach und an der 3D-Wand.

**Architecture:** Alles im Browser. `js/activity.js` erkennt das Format und liefert die gleiche Analyse wie `parseGPX`. `website/upload.js` lädt Karte (`js/map.js`), zeichnet SVG (`js/poster.js`), macht ein JPEG mit Wasserzeichen und setzt es als `studioState.poster`. Bestellen legt im Shopify-Shop die Variante mit Notizen in den Warenkorb.

**Tech Stack:** Reines HTML/JS (ES-Module), Three.js-Studio vorhanden, Tests per Node (`node --test`) und Browser-Skript (`browser-automation`).

**Spec:** `docs/superpowers/specs/2026-12-17-eigene-strecke-hochladen-design.md`

## Global Constraints
- Datei wird nie hochgeladen; nur Overpass bekommt den Kartenausschnitt.
- Kein „Strava“ in Knöpfen/Überschriften, nur im Anleitungstext; keine fremden Logos.
- Vorschau immer mit Wasserzeichen „PREVIEW · SPURWERK“.
- OSM-Hinweis bleibt auf dem Poster (`poster.js` macht das).
- Website-Texte auf Englisch (wie die restliche Seite).
- Schriften lokal (Archivo, Fraunces) in `website/vendor/fonts/` mit OFL-Lizenz.

## Review Focus
- Datei ohne Zeitangaben (Routen-GPX aus Planern) → Poster ohne Zeit, kein Absturz. Test in Task 1.
- Falsche Datei (Foto, leere Datei) → verständliche Fehlermeldung im Studio. Test in Task 3.
- Kartendienst antwortet nicht → Poster ohne Straßen plus Hinweis „Map could not load, try again“. Test in Task 3 (Overpass blockiert).
- Sehr große Datei (Ultra, 50 000 Punkte) → keine Hänger; Punkte vor dem Zeichnen ausdünnen ist erlaubt. Test in Task 1 (Laufzeit).
- Triathlon/Hybrid gewählt nach Upload → Hinweis „send your files by email“, Upload-Poster bleibt für Lauf/Trail/Rad.

---

### Task 1: Dateien lesen (GPX, TCX, FIT)

**Files:**
- Create: `js/activity.js`, `js/fit.js`, `tools/test/activity.test.mjs`, `tools/test/make-fit.mjs` (Testdatei-Erzeuger mit `@garmin/fitsdk`, nur Dev)
- Modify: `js/gpx.js` (Punkt-Leser `pointsFromGPX(doc)` auslagern, `parseGPX` bleibt gleich)

**Interfaces:**
- Produces: `parseActivity(name: string, buf: ArrayBuffer): Analysis` (gleiche Form wie `analyze()`), `parseFIT(buf: ArrayBuffer): Point[]`, `parseTCX(text: string): Point[]` mit `Point = {lat, lon, ele, t, hr, cad}`.

- [ ] Test: GPX-, TCX- und FIT-Datei derselben Strecke ergeben gleiche Distanz (±1 %), Dauer, Puls-Schnitt; GPX ohne `<time>` → `hasTime === false`; FIT mit 50 000 Punkten < 1 s; Unsinn-Datei wirft Fehler mit Text „Unsupported file“.
- [ ] Test laufen lassen → schlägt fehl.
- [ ] Umsetzen: FIT-Leser (Header, Definitions-/Datennachrichten, komprimierte Zeitstempel, Nachricht 20 „record“: Felder 0 lat, 1 lon, 2/78 Höhe, 253 Zeit, 3 Puls, 4 Trittfrequenz; Semicircles × 180/2³¹; Höhe /5 − 500). TCX: `Trackpoint` → `Position/LatitudeDegrees` usw. Format nach Endung, sonst nach Inhalt.
- [ ] Tests grün.
- [ ] Commit „Upload: GPX, TCX und FIT lesen“.

### Task 2: Schriften lokal + Poster im Browser der Website

**Files:**
- Create: `website/vendor/fonts/Archivo.woff2`, `Fraunces.woff2`, `OFL-Archivo.txt`, `OFL-Fraunces.txt`
- Modify: `website/style.css` (@font-face)

- [ ] Schriften (variable, latin) herunterladen, @font-face eintragen.
- [ ] Prüfen im Browser: `document.fonts.check("700 40px Archivo")` und Fraunces → true.
- [ ] Commit.

### Task 3: Upload im Wand-Studio

**Files:**
- Create: `website/upload.js`
- Modify: `website/index.html` (Upload-Block, Anleitung, Textfelder), `website/shop.js` (eigenes Poster statt Beispielbild, Bestellknopf), `website/style.css`

**Interfaces:**
- Consumes: `parseActivity`, `loadMap`, `fit`, `mapSlots`, `render`, `THEMES`, `W`, `H`.
- Produces: Ereignis `studio:custom` mit `{ poster: dataURL | null }`; `shop.js` nutzt `customPoster` statt `posterSrc`, solange Sportart run/trail/bike.

- [ ] Browser-Test (`tools/test/upload.mjs`): Demo-GPX hochladen → `#cfg-img` src beginnt mit `data:image/jpeg`, `studioState.poster` gleich, Titel-Feld zeigt Dateiname/Track-Name, Datum gefüllt; Thema „Night“ klicken → neues Bild; Foto hochladen → Fehlermeldung sichtbar; Overpass blockiert → Hinweistext, trotzdem Bild.
- [ ] Umsetzen: Drop-Zone „Upload your activity“ (GPX, TCX, FIT), `<details>` „How do I get my file?“ (Strava im Browser → Aktivität → „…“ → „Export GPX“; Uhren-Apps: Aktivität → Export/Teilen → GPX/FIT), Felder Title/Place/Date, „Remove my route“. Wasserzeichen wie `previewCanvas()` in `js/app.js`, Bildbreite 1100 px, JPEG 0.85.
- [ ] Bestellknopf: Auf Shopify `/products/<handle>.js` lesen, Variante nach Thema+Größe wählen, `POST /cart/add.js` mit `properties` (Title, Place, Date, File = Dateiname, Distance) und zu `/cart`. Ohne Shopify: Link wie bisher.
- [ ] Screenshots Desktop + Handy ansehen.
- [ ] Commit „Website: eigene Aktivität hochladen und als Poster ansehen“.
