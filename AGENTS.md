# Tellerpaar – Regeln für KI-Agenten

Koch-App (PWA): reines HTML/JS, Supabase, Capacitor für iOS. Aufbau: `README.md`. Aussehen: `DESIGN.md`, vor jeder Änderung an der Oberfläche lesen.

**Achtung: Dieses Repo ist öffentlich, auch `PLAN.md`. Jeder Push auf `main` geht automatisch online.**

## Struktur
- `public/`: ausgelieferte App, `public/js`: Quellcode
- `tools/`: Bauskripte, Kochbuch, Zutaten, Logik-Tests
- `src/worker.js`: weckt täglich die Datenbank, leitet nach einem Domain-Umzug um
- `tests/`: Oberfläche, Datenbank, Server-Funktionen, öffentliche Seiten. `supabase/`: Datenbank, KI, Kasse, iPhone-Abo
- `ios/`, `store/`: iPhone-App, Store, Recht, Zahlen, Beiträge. `START.md`: Schritte des Besitzers. `MAENGEL.md`, `ABNAHME.md`: Prüfstand

## Befehle
- Einrichten: `npm ci`
- Bauen: `npm run build` (nach jeder Änderung in `public/js` oder `tools/`, Ergebnis mit committen)
- Prüfen: `npm run lint`, `npm test`, `npm run test:ui`, `npm run test:funktion`, `npm run test:db` (braucht lokales Postgres 16)
- Umbenennen: `node tools/name.mjs Neuername`, Domain: `node tools/domain.mjs neue-domain.de`, Abo vorbereiten: `node tools/abo.mjs appl_…`, App-Clips für Videos: `node tools/clips.cjs`
- Lokal starten: `npx wrangler dev`
- GitHub prüft das alles bei jedem Push und ob `public/` aktuell gebaut ist.
- Datenbank und Funktionen gehen nicht automatisch live, nur die Seiten.

## Sicherheit, nie aufweichen
- Allergien: Unbekanntes sperren. Jede neue Zutat und jeder neue Weg zu einem Rezept braucht einen Test in `tools/allergie.txt` oder `tools/logic.test.mjs`.
- Körperdaten und Allergien bleiben auf dem Gerät, solange `app_settings.vertraege_ok` aus ist. Das prüft der Server.
- Eine KI-Prüfung heißt „KI-Prüfung“, nie „fachlich geprüft“. Keine erfundenen Zahlen, Bewertungen oder Quellen.
- Zahlen auf Preis- und Themenseiten kommen aus dem Code (`tools/themen.mjs`), nicht von Hand.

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
