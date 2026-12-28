# SPURWERK – Website

Reine HTML/CSS-Seite, kein Build nötig. Gleiches Design wie die Framer-Version.

## Ansehen
Im Hauptordner des Repos `npm run dev` starten und **http://localhost:8000/website/index.html** öffnen.
Oder einfach `website/index.html` im Browser öffnen.

## Dateien
- `index.html` – alle Inhalte der Startseite (Abschnitte sind mit Kommentaren markiert)
- `style.css` – Design. Farben ganz oben unter `:root` (z. B. `--pink`)
- `shop.js` – der „Gestalten“-Bereich (Design, Größe, Preis anklicken)
- `impressum.html`, `datenschutz.html` – **vor dem Veröffentlichen ausfüllen**
- `img/` – Poster- und Wandbilder aus dem Generator. Eigene Fotos einfach hier ablegen.

## Vor dem Veröffentlichen
1. Impressum und Datenschutz ausfüllen.
2. In `index.html` die Preise prüfen (Suche nach `TODO`). Im Shopify-Shop kommen Produkte und Preise aus Shopify.
3. Die drei Unsplash-Fotos am besten durch eigene Fotos ersetzen (`img/…`).
4. Google Fonts und Unsplash-Bilder werden von fremden Servern geladen. Für die DSGVO am besten herunterladen und lokal einbinden, oder in der Datenschutzerklärung nennen.

## Online stellen (kostenlos)
- **Netlify** oder **Cloudflare Pages**: Ordner `website` hochladen oder mit GitHub verbinden.
- Eigene Domain (z. B. spurwerk.de) kann dort verbunden werden.
