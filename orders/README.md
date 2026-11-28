# Bestellungen (privat)

Jede Bestellung bekommt einen eigenen Ordner, zum Beispiel `2026-001/`. Der Inhalt dieses Ordners wird **nie** zu GitHub hochgeladen (siehe `.gitignore`), nur diese README.

```
2026-001/
  auftrag.json      Einstellungen fürs Poster (Sportart, Thema, Texte, Format)
  notizen.md        Wünsche des Kunden und Verlauf
  strecke.gpx       GPX-Datei des Kunden
  vorschau.jpg      mit Wasserzeichen → zur Freigabe an den Kunden
  poster-A3.png     Druckdatei, erst nach Freigabe liefern
  poster.pdf        Druckdatei als PDF
  produktbild.png   Poster im Rahmen, z. B. für Bewertungen oder Instagram (nur mit Erlaubnis des Kunden)
```

Ablauf: `npm run neue-bestellung -- "Name" run`, dann GPX-Datei ablegen, `auftrag.json` ausfüllen und `npm run render -- orders/2026-001/auftrag.json` ausführen. Oder einfach `/bestellung` in Claude Code eingeben.

Alte Bestellungen nach Abschluss und Ablauf der Gewährleistung löschen (Datenschutz). Rechnungsbelege bewahrst du getrennt auf.
