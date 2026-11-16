# PnP-Speed-Dating-Rotation

Statische Web-App für Pen-&-Paper-Rollenspiel-Speed-Dating mit World-Café-Rotation.
Kein Server, keine Datenbank – lauffähig auf GitHub Pages.

## Features

- **Orga-Bereich** (passcodegeschützt, `#/admin`):
  - Spielerverwaltung: einzeln hinzufügen, Bulk-Import (ein Name pro Zeile), umbenennen,
    löschen, Anwesenheit umschalten
  - Einstellungen: Veranstaltungsname, Tische mit Namen und Kapazität, Rundenzahl mit
    individueller Dauer pro Runde
  - Rotationsberechnung mit Qualitätsreport (Wiederholungsbegegnungen, Belegungsabweichung)
  - Manuelle Korrektur zukünftiger Runden mit Live-Konfliktmarkierung
  - „Aktuelle Runde" setzen; vergangene Runden bleiben bei Neuberechnung gesperrt
  - Veröffentlichen als ZIP (statische JSON-Dateien für `public/data/`)
  - Druckansicht aller Laufkarten mit QR-Codes (`#/admin/druck`)
  - Backup (Export/Import des kompletten Orga-Stands als JSON)
- **Persönliche Laufkarte** (`#/karte/<token>`):
  - Zeigt nur die eigene Tischfolge (der Laufplan anderer ist nicht einsehbar)
  - Aktuelle Runde prominent, Runden-Navigation, lokaler Timer
  - Notizen pro Runde, ausschließlich lokal (IndexedDB, Fallback localStorage)
  - Export der eigenen Notizen als `.txt`, Drucken/PDF
- **Rotationsalgorithmus** (`src/lib/rotation.ts`):
  - Harte Regeln: ein Tisch pro Runde und Spieler; jeder Tisch pro Spieler maximal einmal;
    Tischkapazität nie überschritten
  - Weiche Ziele: gleichmäßige Belegung, minimale Wiederholungsbegegnungen
  - Verfahren: randomisiert-greedy Konstruktion mit Repair, danach Simulated Annealing mit
    konfliktgesteuerten Tausch-, Zeilen-Swap- und Verschiebe-Moves (inkrementelles Scoring),
    Random-Restarts, Zeitbudget ~3 s
  - Klare deutsche Fehlermeldungen bei unlösbaren Konstellationen

## Lokaler Start

```bash
npm ci
npm run dev     # Entwicklungsserver
npm run test    # Unit-Tests (Rotationsalgorithmus)
npm run build   # Produktions-Build nach dist/
```

**Du willst die App nur testen?** → Siehe [TESTANLEITUNG.md](TESTANLEITUNG.md)
(kompletter Durchlauf in ~15 Minuten, keine Vorkenntnisse nötig).

## Deployment auf GitHub Pages

Die App ist bereits live: **https://rischuhm.github.io/pnp-speed-dating/**

Bei jedem Push auf `main` baut der Workflow (`.github/workflows/deploy.yml`)
mit `npm ci && npm run test && npm run build` und veröffentlicht `dist/`
automatisch. Pages-Quelle im Repo: **Settings → Pages → „GitHub Actions"**.

## Admin-Workflow

1. `#/admin` öffnen → beim ersten Mal einen Passcode festlegen.
2. Spieler eintragen (einzeln oder als Liste), Tische/Runden prüfen.
3. „Rotation berechnen" → Belegungsmatrix und Qualitätsreport prüfen, ggf. manuell korrigieren.
4. „Veröffentlichen" → ZIP herunterladen, entpacken, den Ordner `data/` nach `public/`
   kopieren, committen und pushen:
   ```bash
   git add public/data
   git commit -m "Rotation veröffentlicht"
   git push
   ```
5. Laufkarten verteilen: Links pro Spieler kopieren (Spielerliste) oder über
   „Alle Laufkarten drucken" QR-Karten ausdrucken.
6. Während der Veranstaltung „Aktuelle Runde" setzen und erneut veröffentlichen.
   Nachzu­ kommende oder absagende Spieler: Anwesenheit umschalten, zukünftige Runden neu
   berechnen (vergangene bleiben gesperrt), erneut veröffentlichen.

## Datenschutz & Limitationen

- Keine Tracker, keine Cookies, keine Server-Kommunikation außer dem Abruf der statischen
  Dateien.
- Der Admin-Passcode ist nur ein clientseitiger Schutz (SHA-256-Hash im localStorage):
  **Obfuskation, kein echter Serverschutz.** Alle Orga-Daten sind auf dem Orga-Gerät lesbar.
- Veröffentlichte Laufkarten sind durch lange Zufalls-Links (UUID) voreinander abgeschirmt;
  wer den Link kennt, kann die Karte lesen. Links widerrufen = Link neu generieren und die
  Daten erneut veröffentlichen (die alte Datei wird nicht mehr ausgeliefert).
- Notizen der Spieler bleiben lokal auf deren Gerät (IndexedDB) und gehen bei
  Browserdaten-Löschung oder Gerätewechsel verloren.
- **Löschung aller Daten:** im Orga-Bereich „Alle Veranstaltungsdaten löschen" + den Ordner
  `public/data/` im Repo entfernen und pushen; Spieler löschen ihre Browserdaten für die Seite.
- Hinweis zum Worst Case: Bei sehr vollen Konstellationen (z. B. 25 Spieler, 5 Tische à 5,
  5 Runden) sind null Wiederholungsbegegnungen kombinatorisch unmöglich (Permutationscode-
  Schranke); der Algorithmus minimiert sie dann auf das erreichbare Maß und weist die Zahl im
  Qualitätsreport transparent aus.

## Technik

React 19 + TypeScript + Vite + Tailwind CSS + shadcn/ui, HashRouter (GitHub-Pages-sicher),
`qrcode.react` für QR-Codes, `jszip` für den Veröffentlichungs-Download, Vitest für
Algorithmus-Tests. Selbst gehostete Schriften (Fraunces, Source Sans 3) via Fontsource.
