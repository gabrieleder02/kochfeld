# Kochfeld – Kochen mit dem, was da ist

Web-App (PWA) für einen gemeinsamen Haushalt: schlägt Rezepte aus Vorrat, Lust und Zeit vor, passend zu jedem Profil, mit Portionen und Nährwerten pro Person. Lernt aus Einzelbewertungen (Ursache statt Streichen) und aus „satt geworden?“.

## Aufbau
- `index.html`, `css/`, `js/` – App (reines HTML/JS, kein Build)
- `js/logic.js` – Bedarf, Portionen, Sättigung, Lernen, Wochenbilanz
- `supabase/schema.sql` – Datenbank mit Zugriffsschutz und Live-Abgleich
- `supabase/functions/kochfeld-ai/` – KI-Funktion (Claude), API-Key bleibt auf dem Server
- `package.sh` – baut das Netlify-Paket

Live: https://kochfeld.netlify.app · Supabase-Projekt: kochform (epmdydkjmxpyollbzpjz)

## Einrichten (einmalig, ca. 15 Min)
1. **Supabase:** supabase.com → New project → Region **Frankfurt (eu-central-1)**.
2. **SQL Editor** → Inhalt von `supabase/schema.sql` einfügen → Run.
3. **Authentication → Sign In / Providers → Email:** „Confirm email“ aus (einfacher) oder unter URL Configuration die Netlify-Adresse als Site URL eintragen.
4. **Edge Functions → Deploy a new function → Via Editor:** Name `kochfeld-ai`, Code aus `supabase/functions/kochfeld-ai/index.ts` einfügen → Deploy.
5. **Edge Functions → Secrets:** `ANTHROPIC_API_KEY` = Key von console.anthropic.com (Guthaben aufladen, z. B. 5 $).
   Optional: `KOCHFELD_MODEL` (Standard `claude-opus-5-5`, günstiger `claude-sonnet-5-5`), `KOCHFELD_MAX_PER_DAY` (Standard 40).
6. **Project Settings → API:** URL und anon/publishable Key in `js/config.js` eintragen.
7. `bash package.sh` → `out/kochfeld-netlify.zip` auf app.netlify.com per Drag & Drop hochladen.
8. Auf dem iPhone in Safari öffnen → Teilen → „Zum Home-Bildschirm“.

## Lokal testen
`python3 -m http.server 8000` → http://localhost:8000

## Nährwerte
Aktuell: KI liefert Werte pro 100 g je Zutat, die App rechnet Summen und Portionen selbst.
Geplant: Abgleich mit BLS 4.0 (Max Rubner-Institut, CC BY 4.0, kommerziell nutzbar mit Quellenangabe).

## Später App Store
Gleicher Code mit Capacitor als iOS-/Android-App verpacken. Vorher: Datenschutzerklärung (Unverträglichkeiten = Gesundheitsdaten), Konto-Löschung in der App, Abo über In-App-Kauf.
