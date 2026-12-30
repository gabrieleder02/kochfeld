# START: Was nur du tun kannst
Alles andere ist fertig und schaltet sich ein, sobald dein Schritt da ist. **Schlüssel nie in den Chat, nur dort eintragen, wo es hier steht.**

## A. Bis zum ersten Verkauf (rund 2 Stunden, plus Wartezeit)
1. **Repo privat stellen** (2 Min): GitHub → `kochfeld` → Settings → ganz unten „Change visibility“ → Private.
2. **Nebentätigkeit und Gewerbe** (45 Min, meist 20 bis 60 €): Arbeitgeber schriftlich informieren, Gewerbe bei der Gemeinde anmelden, im ELSTER-Fragebogen „Kleinunternehmer“ prüfen.
   Text: „Ich möchte ab [Datum] nebenberuflich eine Koch-App betreiben, rund 5 Stunden pro Woche, außerhalb der Arbeitszeit und ohne Bezug zu unserem Geschäft. Bitte um kurze Bestätigung.“
3. **Vertrag mit Supabase** (10 Min): supabase.com → Organization → Legal Documents → DPA anfordern und unterschreiben. Danach dort auf **Pro** stellen (25 $ im Monat): erst dann gibt es eine echte Sicherung.
4. **Domain** (15 Min, rund 10 € im Jahr): auf register.dpma.de „Tellerpaar“ suchen. Frei? tellerpaar.de kaufen und in Cloudflare hinzufügen. Dann an Claude: „Domain ist da“. Muss vor Schritt 7 passieren.
5. **Stripe** (30 Min, keine Grundgebühr): Konto anlegen, Daten und Bank eintragen. Entwickler → API-Schlüssel → geheimen Schlüssel kopieren. Supabase → Edge Functions → Secrets → Name `STRIPE_KEY`, Schlüssel einfügen. Einstellungen → Zahlungsmethoden: Karte und PayPal an, Lastschrift aus.
6. **KI einschalten** (5 Min, Guthaben ab 5 $): platform.claude.com → neuer Schlüssel mit Ausgabenlimit → Supabase, Secret `ANTHROPIC_API_KEY`. Die KI-Knöpfe erscheinen von selbst. Muss vor dem Verkauf sein, weil Plus KI enthält.
7. **Testkauf** (10 Min): In Tellerpaar anmelden → Profile → Betreiber → „Kasse prüfen“ → „Testkauf machen“. Kommt die Bestätigung per E-Mail? Dann unter Profile widerrufen. **Kommt keine Mail: nicht öffnen, Claude schreiben.**
8. **Öffnen** (1 Min): dort „Kauf öffnen“, dann „Für alle öffnen“. Ab jetzt kann jeder kaufen.

## B. Bald danach
9. **Anwalt und Haftpflicht** (Angebote einholen): Nutzungsbedingungen, Datenschutz, Allergie-Hinweise prüfen lassen, `store/RECHT.md` mitschicken.
10. **iPhone-App** (99 $ im Jahr, 2 bis 3 Stunden): `store/IPHONE.md`, Abo dort nach `store/ABO-EINRICHTEN.md`.
11. **Posten:** fertige Beiträge in `store/POSTS.md`, drei pro Woche.

## Jeden Tag 2 Minuten
Profile → „Post an den Betreiber“: Fragen, Meldungen, Kündigungen, Widerrufe. Widerrufe binnen 14 Tagen erstatten.

## Umzug Ende Februar 2027
Am selben Tag die neue Adresse ändern lassen (Claude: „Adresse ändern“), dazu Gewerbe, Stripe und Apple.
