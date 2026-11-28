# SPURWERK einrichten (Windows/Mac, VS Code + Claude Code)

## 1. Einmalig installieren
1. **Node.js** (LTS) von nodejs.org installieren.
2. **VS Code** mit der Erweiterung **Claude Code** (Anthropic) installieren und mit deinem claude.ai-Konto anmelden.
3. Repo holen und vorbereiten (Terminal in VS Code):

```bash
git clone https://github.com/XFvincentCE/SPURWERK
```

```bash
cd SPURWERK
```

```bash
npm install
```

```bash
npx playwright install chromium
```

## 2. Starten
```bash
npm run dev
```
Dann http://localhost:8000 öffnen.

## 3. Mit Claude arbeiten
Claude liest automatisch `CLAUDE.md` (Projektwissen und Regeln) und kennt diese Befehle:

| Befehl | Wofür |
|---|---|
| `/bestellung` | Neue Bestellung vom GPX bis zur Lieferung |
| `/etsy-angebot` | Titel, Beschreibung, 13 Tags, Preis |
| `/produktbilder` | Wandbilder und Posterbilder für Etsy und Instagram |
| `/social-post` | Reels, Captions, Hashtags, Wochenplan |
| `/kundenservice` | Antworten an Kunden |
| `/rechtscheck` | Checkliste Gewerbe, Impressum, Widerruf, Marken … |
| `/design-aenderung` | Poster-Design sicher ändern, mit Vorher/Nachher |
| `/finanzen` | Einnahmen, Ausgaben, Gewinn pro Poster |

Du kannst auch einfach normal schreiben, z. B. „Neue Bestellung von Anna, Halbmarathon Stuttgart, GPX liegt im Downloads-Ordner“.

## 4. Berechtigungen (optional, empfohlen)
In `docs/claude-settings-vorschlag.json` liegt ein Vorschlag. Damit fragt Claude bei den SPURWERK-Befehlen nicht jedes Mal nach, bei `git push` aber schon, und Force-Push ist verboten.
Lies ihn durch. Wenn er passt, kopier den Inhalt nach `.claude/settings.json`.

## 5. Garmin-Daten
Wenn Garmin in Claude verbunden ist (claude.ai → Connectors), kann Claude deine eigenen Aktivitäten als GPX holen, z. B. für echte Produktbilder: „Lade meinen letzten Lauf als GPX herunter und mach daraus ein Poster im Thema Marine.“

## Wichtig
- `orders/` ist privat und wird nie hochgeladen (Kundendaten!).
- Vor jeder Lieferung prüfen, dass die Karte geladen ist (keine Warnung „Ohne Karte gerendert“).
