# Tellerpaar – Kochen mit dem, was da ist

Web-App (PWA) für einen gemeinsamen Haushalt: Einmal kochen, zwei Ziele. Schlägt Gerichte vor, die zu Vorrat, Zeit und jeder Person passen. Reines HTML/JS, ein kleiner Schritt bündelt die Dateien.

## Aufbau
- `public/` – die App (wird genau so ausgeliefert)
  - `js/logic.js` Bedarf, Portionen, Auswahl, Lernen · `js/foods.js` Zutaten erkennen, Mengen, Abneigungen
  - `js/app.js` Oberfläche · `js/store.js` Datenbank und KI-Aufruf · `js/ui.js` Helfer
  - `js/*-data.js` erzeugt, nicht von Hand ändern
- `tools/kochbuch-*.txt` Kochbuch, `tools/foods.txt` Zutaten → `npm run build` erzeugt die Daten und prüft jedes Gericht
- `npm test` – Tests der Logik
- `supabase/schema.sql` Datenbank · `supabase/functions/kochfeld-koch/` KI-Funktion (API-Key bleibt auf dem Server)

## Konten, Freunde, Kosten
- Anmeldung mit Nutzername und Passwort, ohne E-Mail. Passwort vergessen: einmaliger Rückholcode.
- Jeder Haushalt ist per Row Level Security getrennt. Freunde sehen nur Nutzernamen und zugeschickte Rezepte (`friendships`, `shares`, nur über Funktionen erreichbar).
- KI-Limit steht in der Datenbank (`ai_limit`, `bump_ai_usage`): Gratis-Küchen zusammen höchstens 3 $ im Monat, jede Plus-Küche höchstens 0,80 $. Tarif `betreiber`: 40 pro Tag, ohne Monatsdeckel.
- Gefrorenes: Auftauzeiten in `thawHours` (`js/foods.js`).

## Nach jeder Änderung in `public/js`
`npm run build` ausführen: Ausgeliefert wird nur `js/bundle.js`. So passen beim Update nie alte und neue Dateien zusammen.

## Neues Gericht ins Kochbuch
Block in `tools/kochbuch-3.txt` ergänzen (Mengen in Gramm für 1 Portion; p Eiweiß, c Beilage, v Gemüse, f Fett, s Würze, ? optional), dann `npm run build && npm test`.

## Online stellen (Cloudflare)
Das Repo ist in Cloudflare unter Workers & Pages verbunden, Einstellungen stehen in `wrangler.jsonc`. Jeder Push auf `main` geht automatisch online. Danach die Adresse in Supabase unter Authentication → URL Configuration eintragen.

## Lokal testen
`npx wrangler dev`

## Nährwerte
Bundeslebensmittelschlüssel (BLS) 4.0, Max Rubner-Institut, CC BY 4.0, ergänzt um übliche Standardwerte.

## Plus und iPhone
Gratis: Kochbuch, Vorrat, Kochmodus, alle Allergiefunktionen. Plus: Wochenplan mit Einkaufsliste, zweites Ziel, Rezepte einlesen, KI-Ideen. Kauf im Browser: `supabase/functions/kochfeld-kasse/`. iPhone: `store/IPHONE.md`, `store/ABO-EINRICHTEN.md`.

## Stand
`START.md` (Schritte des Besitzers), `ABNAHME.md`, `MAENGEL.md`.
