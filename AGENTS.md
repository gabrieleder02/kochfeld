# Tellerpaar – Regeln für KI-Agenten

Koch-App (PWA): reines HTML/JS, Supabase, Capacitor für iOS. Aufbau: `README.md`. Aussehen: `DESIGN.md`, vor jeder Änderung an der Oberfläche lesen.

**Achtung: Dieses Repo ist öffentlich, auch `PLAN.md`. Jeder Push auf `main` geht automatisch online.**

## Struktur
- `public/`: ausgelieferte App, `public/js`: Quellcode
- `tools/`: Bauskripte, Kochbuch, Zutaten, Logik-Tests
- `tests/`: Oberflächentest, `supabase/`: Datenbank und KI-Funktion
- `ios/`, `store/`: iPhone-App und Store

## Befehle
- Einrichten: `npm ci`
- Bauen: `npm run build` (nach jeder Änderung in `public/js` oder `tools/`, Ergebnis mit committen)
- Test: `npm test`, Oberfläche: `npm run test:ui`
- Umbenennen: `node tools/name.mjs Neuername`, Domain: `node tools/domain.mjs neue-domain.de`, Abo vorbereiten: `node tools/abo.mjs appl_…`, App-Clips für Videos: `node tools/clips.cjs`
- Lokal starten: `npx wrangler dev`
- Kein Linter vorhanden. GitHub prüft Build, Tests und ob `public/` aktuell gebaut ist.

## Code
- Deutsch, kurz und einfach antworten. Nur nötige Dateien lesen.
- Kleine Änderungen, vorhandenen Stil übernehmen, keine neuen Abhängigkeiten ohne Grund.
- `public/js/bundle.js` und `public/js/*-data.js` sind erzeugt, nie von Hand ändern.
- Gerichte stehen in `tools/kochbuch-*.txt`, Zutaten in `tools/foods.txt`.
- KI-Schlüssel bleiben auf dem Server (`supabase/functions/`). Row Level Security nie lockern.

## Zusammenarbeit (Claude in der Cloud, OpenCode auf dem Mac)
- GitHub ist der gemeinsame Stand, für alle Konten und Geräte. Vor jeder Arbeit `git pull`, dann `PLAN.md` (falls vorhanden) und `git log -5 --stat` lesen.
- Claude schreibt den Plan in `PLAN.md`, OpenCode setzt ihn um (`/build`), Claude prüft.
- Nie gleichzeitig am selben Branch arbeiten. Bei Konflikten anhalten und nachfragen, nie `git push --force`.
- `/plan`, `/build` und `/review` gelten als Erlaubnis des Besitzers zum Committen und Pushen.
- Dieses Dokument aktuell halten, wenn sich Befehle oder Regeln ändern.
- Keine Schlüssel, Passwörter oder persönlichen Daten committen.
