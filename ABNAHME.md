# Abnahme
KI-Prüfung vom 30.12.2026. „Offen“ heißt: nicht belegt.

| Prüfpunkt | Ergebnis | Beleg |
|---|---|---|
| **K1 Allergiefilter** | bestanden | `npm test`: über 300 Paare aus `tools/allergie.txt`, alle Wege, jede Rezeptzutat gegen 15 Angaben. Läuft bei jedem Push |
| **K2 Auswahl** | bestanden | Von 286 Gerichten gehen mit Ersatz: Gluten 272, Laktose 247, Ei 199, Milch 148. Test verlangt je 120 |
| **K3 Gesundheitsdaten** | bestanden | `npm run test:db`, `tests/oeffnung.cjs`: zu und offen, Zustimmung, Widerruf, Löschen |
| **K3 live** | geschlossen | Fremde Anmeldung am Server abgelehnt: „Tellerpaar öffnet bald.“ |
| **K3 Folgenabschätzung** | derzeit nicht nötig, vor Wachstum neu prüfen | `store/DATENSCHUTZ-INTERN.md` |
| **K4 Zwei fremde Küchen, Rückspielen** | bestanden | `npm run test:db`: 98 von 98, echtes Postgres |
| **K4 Weckdienst** | läuft | Cloudflare weckt täglich (`src/worker.js`), schläft nicht nach 60 Tagen ein |
| **K5 Budget** | bestanden | 50 gleichzeitige Anfragen, `tests/db.mjs:74` |
| **K5 KI-Schlüssel ungültig** | KI-Knöpfe weg | `tests/oeffnung.cjs`, `tests/funktion/koch.mjs` |
| **K6 Lebensmittelsicherheit** | Regeln mit Quelle auf alle Gerichte angewendet | `public/js/sicher.js`, `npm test`. Kein Mensch hat die Gerichte dafür nachgekocht, das behauptet die App auch nicht |
| **K6 Auftauen** | Hinweis mit BfR-Quelle in Wochenplan und Einplanen | `public/js/app.js` (`tauHinweis`), `tests/zustaende.cjs` |
| **K7 Bilder** | Zeichnungen verfeinert, keine Fotos | Startseite, `store/bilder/`, `public/icons/teilen.png` angesehen. Zeigen die echte App |
| **K8 Fremde Rezepte** | bestanden | `npm run test:db`: Server lehnt Teilen ab |
| **Ansichten** | bestanden | `tests/seiten.cjs`: 112 Ansichten, `tests/zustaende.cjs`: 227 Prüfungen. 320, 390, 768, 1280 px, hell und dunkel, leer, Fehler, lang, offline |
| **Barrierefreiheit** | axe ohne Verstoß, Tastatur, Fokus, 200 % Schrift, 44 px | dieselben Tests |
| **Vorlesen mit echtem Gerät** | offen | nur mit Handy prüfbar |
| **BFSG** | gilt nicht für Kleinstunternehmen mit Dienstleistung | `store/RECHT.md` |
| **Frischer Klon** | Build, Linter, Tests grün | `npm ci && npm run build && npm run lint && npm test`, GitHub „Tests“ |
| **Weg bis zur Auslieferung** | bestanden mit nachgebautem Stripe | `npm run test:funktion`: 107, `tests/oeffnung.cjs`: 46 |
| **Echter Stripe-Kauf, Bestätigungsmail** | offen | braucht das Stripe-Konto, `START.md` 7 |
| **Ausfälle im Kauf** | bestanden | offline, keine Antwort, doppelt getippt, neu geladen: `tests/oeffnung.cjs`, `tests/funktion/kasse.mjs` |
| **Lighthouse mobil, live** | Start 96/100/100/100, Plus, Lasagne, Zwei Ziele je 100×4. Größtes Element 0,9 bis 1,1 s | Lighthouse gegen die Live-Seite |
| **Fremde Anfragen** | keine | live nur eigene Seite und Supabase, 0 Cookies |
| **Lücken in Paketen** | 0 | `npm audit` |
| **Schlüssel im Git-Verlauf** | keine geheimen | Suche über alle Commits, nur der öffentliche Supabase-Schlüssel |
| **Sicherheits-Header** | gesetzt | live: CSP, HSTS, X-Frame-Options, nosniff |
| **security-review, code-review** | keine offene Lücke | `MAENGEL.md` |
| **Datenfluss gegen Datenschutzerklärung** | deckt sich | Mitschnitt live und `tests/seiten.cjs`. Stripe, Anthropic und Apple nur laut Code verglichen |
| **Auskunft, Löschung, Fristen** | bestanden | `tests/angriff.cjs`, `npm run test:db` |
| **Recht** | je Punkt mit Quelle | `store/RECHT.md`. **Kein Anwalt hat geprüft** |
| **Ohne Betreiberangaben nur geschlossene Seite** | bestanden | `npm run test:db`, `tests/oeffnung.cjs` |
| **Anschrift an einer Stelle** | ja | `store/betreiber.json` |
| **Lizenzen** | Verkauf erlaubt | `public/lizenzen.txt`, Zeichnungen selbst erzeugt |
| **Rechnung Preise** | zweimal gerechnet | `store/ZAHLEN.md`, Dollarkurs ist Schätzung |
| **Suche** | Titel, Beschreibung, Vorschaubild, Sitemap, strukturierte Daten | `tests/seiten.cjs`, 4 Themenseiten |
| **Messen ohne Tracking** | Besuche, Klicks, Käufe, Erstattungen | Profile → Betreiber |
| **Beiträge** | 12 für 3 Kanäle, als Werbung erkennbar | `store/POSTS.md` |
| **Echtes iPhone** | offen | nur Bau in der Cloud geprüft |
| **KI mit gültigem Schlüssel** | offen | `START.md` 6 |
