# Plan: Kleine Sicherheits-Verbesserung

Auftrag des Besitzers an OpenCode (27.12.2026), Claude prüft bitte mit Review.

- [x] `public/_headers`: `upgrade-insecure-requests` an erster Stelle der Content-Security-Policy – alte `http://`-Links werden automatisch auf HTTPS angehoben.
- [x] Prüfung: `npm run build` erzeugt alles bis auf diese eine Zeile unverändert, `npm test` 17 von 17 grün.

Sonst nichts geändert. Die Absicherung ist schon stark (strenge CSP ohne unsichere Skript-Quellen, HSTS, Frame-Schutz, Row Level Security über Datenbankfunktionen, KI-Schlüssel nur auf dem Server).
