# Strava-Button einrichten

Der Button „Connect with Strava“ im Wand-Studio erscheint erst, wenn eine Strava-App eingerichtet ist.

## 1. Strava-App anlegen (einmalig, ca. 5 Minuten)
1. Mit deinem Strava-Konto auf https://www.strava.com/settings/api gehen.
2. Ausfüllen:
   - **Application Name:** SPURWERK (das Wort „Strava“ darf nicht im Namen stehen)
   - **Category:** z. B. „Visualizer“
   - **Website:** deine Shop-Adresse
   - **Authorization Callback Domain:** zum Testen `localhost`, später die Netlify-Adresse (siehe 3.)
   - **Icon:** dein SPURWERK-Logo (nie das Strava-Logo)
3. Danach zeigt Strava **Client ID** (öffentlich) und **Client Secret** (geheim!).

## 2. Lokal testen
1. Datei `.env.example` kopieren und `.env` nennen.
2. In `.env` die Client ID und das Client Secret eintragen. `.env` wird nie committet.
   Das Secret bitte nicht in den Chat kopieren.
3. Server neu starten (`npm run dev`) und http://localhost:8000/website/index.html öffnen → Wall studio.

Am Anfang darf nur **dein eigenes** Strava-Konto die App nutzen. Damit Kunden sie nutzen können,
die App bei Strava zur Prüfung einreichen (Developer-Programm, Formular auf der API-Seite).

## 3. Für den Shop (Netlify)
Die Website läuft auf Shopify. Der Login braucht einen kleinen Server: die Funktion in `netlify/functions/`.
1. Projekt bei Netlify anlegen (kostenlos), dieses Repo verbinden. `netlify.toml` ist fertig.
2. Bei Netlify unter „Environment variables“ eintragen:
   `STRAVA_CLIENT_ID`, `STRAVA_CLIENT_SECRET`,
   `ALLOWED_RETURN` = `https://spurwerk.myshopify.com` (plus eigene Domain, mit Komma getrennt).
3. In Strava die **Authorization Callback Domain** auf die Netlify-Adresse ändern (z. B. `spurwerk-api.netlify.app`).
4. Im Shopify-Theme beim Strava-Block `data-api` auf die Netlify-Adresse setzen.

## Datenschutz (bitte prüfen lassen)
- Berechtigung nur `activity:read`: Privatzonen bleiben ausgeblendet, „Only me“-Aktivitäten erscheinen nicht.
- Aktivitätsdaten gehen direkt von Strava in den Browser des Kunden, nicht über Netlify.
- Der Zugangsschlüssel liegt nur im Browser-Tab (sessionStorage) und läuft nach 6 Stunden ab. „Disconnect“ zieht ihn bei Strava zurück.
- In die Datenschutzerklärung gehören Strava, Netlify (Login) und OpenStreetMap/Overpass (Karte).
- Strava-API-Vereinbarung und Brand Guidelines beachten: https://www.strava.com/legal/api und https://developers.strava.com/guidelines/
