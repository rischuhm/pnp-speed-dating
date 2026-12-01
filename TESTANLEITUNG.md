# Testanleitung — PnP-Speed-Dating-Rotation

Diese Anleitung führt dich einmal komplett durch die App — **ohne dass du etwas von
jemandem brauchst**. Du testest lokal auf deinem eigenen Rechner. Dauer: ca. 15 Minuten.

Voraussetzungen: **Node.js ≥ 20** und **Git** sind installiert
(prüfen mit `node --version` und `git --version` im Terminal).

---

## Schritt 0 — Projekt starten (2 Min)

```bash
git clone https://github.com/rischuhm/pnp-speed-dating.git
cd pnp-speed-dating
npm ci
npm run test   # optional: 9 Tests für den Rotationsalgorithmus, müssen alle grün sein
npm run dev
```

Der Terminal zeigt eine Adresse, meist **http://localhost:5173** — im Browser öffnen.

---

## Schritt 1 — Orga-Bereich einrichten (2 Min)

1. Auf der Startseite auf **„Orga-Bereich"** klicken.
2. Beim ersten Mal wirst du aufgefordert, einen **Passcode** zu vergeben.
   Wähle irgendeinen (z. B. `test1234`) und merke ihn dir.
   → *Erwartung: Du landest im Orga-Bereich. Beim nächsten Öffnen wirst du nach
   dem Passcode gefragt.*

## Schritt 2 — 25 Testspieler eintragen (1 Min)

1. Im Orga-Bereich zur **Spielerverwaltung**.
2. Dort gibt es ein Mehrzeilen-Feld für den **Bulk-Import**. Füge diese Liste
   komplett ein (ein Name pro Zeile) und bestätige:

```
Aldric
Bex
Cira
Dorian
Elowen
Finn
Gwenn
Hadrian
Isolde
Jorah
Kael
Lyra
Mira
Nyx
Oskar
Pip
Quinn
Ronja
Sable
Thalia
Ulric
Vesper
Wren
Xander
Yara
```

→ *Erwartung: 25 Spieler erscheinen in der Liste, alle als „anwesend" markiert.*

## Schritt 3 — Rotation berechnen (2 Min)

1. In den **Einstellungen** prüfen: 5 Tische (A–E), Kapazität 5, 5 Runden.
2. Auf **„Rotation berechnen"** klicken (dauert ca. 3 Sekunden).
3. Dir wird die **Belegungsmatrix** gezeigt (Runden × Tische mit den Nicknames).

→ *Erwartung:*
- *Jeder Spieler kommt pro Runde genau einmal vor.*
- *Jeder Spieler besucht über die 5 Runden jeden Tisch genau einmal.*
- *Der Qualitätsreport zeigt „0 harte Verletzungen". Bei 25/5/5 ist ein Rest an
  Wiederholungsbegegnungen (~20–32) mathematisch unvermeidbar — das ist okay und
  wird transparent ausgewiesen.*

**Extra-Test (optional):** Markiere 2–3 Spieler als „abwesend" und rechne neu —
die Rotation passt sich an, abwesende Spieler tauchen nirgends auf.

## Schritt 4 — Veröffentlichen (lokal, 2 Min)

1. Auf **„Veröffentlichen"** klicken → eine **ZIP-Datei** wird heruntergeladen.
2. ZIP entpacken. Darin liegt ein Ordner `data/`.
3. Diesen Ordner in das Projekt kopieren, sodass er hier liegt:
   `pnp-speed-dating/public/data/` (also `public/data/event.json` und
   `public/data/cards/…`).
4. Zurück im Browser die Seite neu laden — das ist alles.

> Hinweis: Beim „echten" Betrieb würde man `public/data/` stattdessen committen
> und pushen; der Live-Workflow übernimmt das dann automatisch. Lokal genügt das
> Kopieren.

## Schritt 5 — Persönliche Laufkarte testen (3 Min)

1. Im Orga-Bereich bei der Spielerliste den **persönlichen Link** eines Spielers
   kopieren (oder über **„Alle Laufkarten drucken"** die QR-Übersicht öffnen).
2. Link in einem **neuen privaten Browserfenster** öffnen
   (so simulierst du ein fremdes Gerät, z. B. das Handy eines Spielers).

→ *Erwartung:*
- *Du siehst nur die Karte dieses einen Spielers: Nickname, Tischfolge über alle
  Runden, aktuelle Runde hervorgehoben.*
- *Es gibt keine Möglichkeit, andere Spieler oder die Gesamtliste einzusehen.*
- *Ein Link mit verändertem/falschem Token zeigt eine freundliche Fehlerseite —
  probier das gern aus (ein Zeichen im Link ändern).*

## Schritt 6 — Notizen testen (2 Min)

1. Auf der Laufkarte in einer Runde eine Notiz eintippen (z. B. „Cira spielt gern
   DSA, Lyra leitet Cthulhu").
2. Seite **neu laden** → die Notiz muss noch da sein.
3. Zu einer anderen Runde wechseln, auch dort etwas eintragen.
4. Auf **„Notizen exportieren"** klicken → eine `.txt`-Datei wird heruntergeladen,
   die beide Notizen enthält.

→ *Hintergrund: Notizen bleiben ausschließlich lokal im Browser (IndexedDB) und
werden nie übertragen. Browserdaten löschen = Notizen weg — davor warnt die App.*

## Schritt 7 — Mobil testen (2 Min)

- **Am einfachsten:** Öffne auf dem Smartphone einfach die Live-Seite
  **https://rischuhm.github.io/pnp-speed-dating/** — die App ist öffentlich
  erreichbar, es ist keine Einrichtung nötig. (Die Orga-Daten liegen nur in
  deinem Browser; für den Orga-Bereich am Handy müsstest du dort einen eigenen
  Passcode setzen oder die Laufkarten-Links vom Rechner teilen.)
- **Lokal am Handy:** Dein Rechner und dein Handy müssen im selben WLAN sein.
  Finde die lokale IP deines Rechners (macOS: Systemeinstellungen → WLAN → Details,
  z. B. `192.168.1.42`) und öffne am Handy `http://<die-IP>:5173/#/…`
  (der Dev-Server akzeptiert Netzwerk-Zugriffe).
- **Oder schneller am Rechner:** Browser-DevTools (F12) → Geräte-Symbol →
  iPhone/Android-Viewport wählen.

→ *Erwartung: Kein horizontales Scrollen, Buttons gut antippbar, Text lesbar,
Laufkarte und Orga-Matrix funktionieren auch schmal.*

## Schritt 8 — Aufräumen

- Lokal: Dev-Server mit `Ctrl+C` stoppen; `public/data/` wieder löschen, wenn du
  willst; Browserdaten für localhost löschen, um den Passcode zurückzusetzen.
- Oder im Orga-Bereich: **„Alle Veranstaltungsdaten löschen"** (Gefahrenzone).

---

## Was bewusst NICHT getestet werden kann (Grenzen)

- Der Admin-Passcode ist nur ein clientseitiger Schutz (Obfuskation) — kein
  echter Server-Login. Das ist eine bewusste Entscheidung für statisches Hosting
  und im README dokumentiert.
- Laufkarten-Links sind so lang wie Kreditkarten-PINs hoch 4 (UUIDs) — „erraten"
  ist praktisch ausgeschlossen, aber wer den Link weiterleitet, teilt die Karte.

## Feedback

Wenn dir etwas auffällt — egal ob Bug, unklare Formulierung oder Verbesserungsidee —
notiere: **Was hast du getan? Was hast du erwartet? Was ist stattdessen passiert?**
(Screenshot hilft.) Damit kann man jeden Fund direkt nachvollziehen.
