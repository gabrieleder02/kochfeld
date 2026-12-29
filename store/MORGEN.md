# Was nur du tun kannst
Name (Tellerpaar), Texte, Bilder, Rechtsseiten und Videos-Gerüst sind fertig. Reihenfolge einhalten: 0 bis 3 kommen **vor** dem Hochladen.

## Bis zum Store
0. **KI-Schlüssel** (5 Min): Der alte ist ungültig (geprüft am 29.12.2026), neue KI-Ideen gehen deshalb gerade nicht. Auf platform.claude.com neuen Schlüssel erstellen und ein Ausgabenlimit setzen. In Supabase unter Edge Functions → Secrets bei `ANTHROPIC_API_KEY` eintragen, nie in den Chat.
1. **Vertrag mit Supabase** (5 Min): Auftragsverarbeitung (DPA) im Dashboard unterschreiben, bevor Fremde die App nutzen (`DATENSCHUTZ-INTERN.md`).
2. **Apple-Konto** (15 Min, 99 € im Jahr): App „Apple Developer“ aufs iPhone → Account → als Einzelperson registrieren. Freigabe oft 1 bis 2 Tage. Den Händlerstatus wahrheitsgemäß angeben: Wer verkaufen will, ist Händler, dann stehen Adresse, Telefon und E-Mail im Store.
3. **Domain** (10 Min, rund 10 € im Jahr), vor dem Hochladen, weil in der jetzigen Adresse dein Name steht: tellerpaar.de kaufen (am 29.12.2026 frei) und in Cloudflare hinzufügen. Vorher auf register.dpma.de „Tellerpaar“ suchen. Dann an Claude: „Domain ist da“.
4. **iPhone-Test** (45 Min): `ANLEITUNG-MAC.md`, Schritt 2 bis 4. Fehler als Foto an Claude.
5. **Hochladen** (30 Min, nach Apples Freigabe): `ANLEITUNG-MAC.md`, Schritt 5 bis 7. Texte aus `eintrag.md` kopieren.

## Bis zum ersten Geld
6. **Arbeitgeber und Gewerbe:** Nebentätigkeit melden, Gewerbe bei der Gemeinde anmelden, Fragebogen vom Finanzamt ausfüllen.
7. **Supabase Pro** vor dem ersten zahlenden Kunden: echte Sicherung außerhalb der Datenbank. Bis dahin gibt es nur die eigene Tageskopie. Dazu einmal einen Anwalt über Nutzungsbedingungen und Datenschutz schauen lassen und nach einer Haftpflicht für Apps fragen.
8. **Abo:** Bankdaten und zwei Abos bei Apple, Konto bei RevenueCat (`ABO-EINRICHTEN.md`). Den öffentlichen Schlüssel an Claude geben, den Rest macht ein Befehl.
9. **Videos:** 3 pro Woche nach `REELS.md`.

## Jeden Tag kurz
In der App unter Profile → „Post an den Betreiber“ nachsehen: Nachrichten aus dem Impressum und Meldungen. Schnell antworten ist Pflicht, das Formular ersetzt die Telefonnummer.

## Beim Umzug (Ende Februar 2027)
Am selben Tag neue Adresse an Claude geben oder `node tools/betreiber.mjs` ausführen, dazu Apple und Gewerbe ändern.

**Regel:** Kein Geld für Werbung, bis `ZAHLEN.md` zeigt, dass Leute in Woche 4 noch kochen.
