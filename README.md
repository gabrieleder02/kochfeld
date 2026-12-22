# Kochfeld – Kochen mit dem, was da ist

Web-App (PWA) für einen gemeinsamen Haushalt: schlägt sofort echte Gerichte vor, die zu Vorrat, Lust, Zeit und jeder Person passen. Kein Build nötig, reines HTML/JS.

## Aufbau
- `public/` – die App (wird genau so ausgeliefert)
  - `js/logic.js` Bedarf, Portionen, Auswahl, Lernen · `js/foods.js` Zutaten erkennen, Mengen, Abneigungen
  - `js/app.js` Oberfläche · `js/store.js` Datenbank und KI-Aufruf · `js/ui.js` Helfer
  - `js/*-data.js` erzeugt, nicht von Hand ändern
- `tools/kochbuch-*.txt` Kochbuch, `tools/foods.txt` Zutaten → `npm run build` erzeugt die Daten und prüft jedes Gericht
- `npm test` – Tests der Logik
- `supabase/schema.sql` Datenbank · `supabase/functions/kochfeld-koch/` KI-Funktion (API-Key bleibt auf dem Server)

## Neues Gericht ins Kochbuch
Block in `tools/kochbuch-3.txt` ergänzen (Mengen in Gramm für 1 Portion; p Eiweiß, c Beilage, v Gemüse, f Fett, s Würze, ? optional), dann `npm run build && npm test`.

## Online stellen (Cloudflare)
Das Repo ist in Cloudflare unter Workers & Pages verbunden, Einstellungen stehen in `wrangler.jsonc`. Jeder Push auf `main` geht automatisch online. Danach die Adresse in Supabase unter Authentication → URL Configuration eintragen.

## Lokal testen
`npx wrangler dev`

## Nährwerte
Bundeslebensmittelschlüssel (BLS) 4.0, Max Rubner-Institut, CC BY 4.0, ergänzt um übliche Standardwerte.

## Später App Store
Gleicher Code mit Capacitor verpacken. Vorher: Datenschutzerklärung (Unverträglichkeiten sind Gesundheitsdaten), Konto löschen in der App, Abo über In-App-Kauf.
