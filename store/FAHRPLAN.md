# Kochfeld in den App Store
Stand 24.12.2026

## Fertig
- iPhone-Projekt (`ios/`), Icon, Startbild, Berechtigungstexte, Datenschutz-Manifest
- Start ohne Konto, später sichern
- Einwilligung für Körperdaten und vor der ersten KI-Nutzung; Namen gehen nicht an die KI
- Melden, blockieren, Wortfilter
- Erinnerungen fürs Auftauen und für Timer (nur in der iPhone-App)
- Entwürfe für Datenschutz, Impressum, Hilfe. Sie erscheinen, sobald `store/betreiber.json` ausgefüllt ist
- Startseite mit Kostprobe ohne Konto, Rezeptseiten unter `/rezepte/` zum Teilen und für Google (öffnen sich für Google erst mit ausgefüllter `store/betreiber.json`)

## Fehlt noch
1. Praxistest: 10 fremde Haushalte, 4 Wochen
2. Betreiberdaten, Gewerbe, rechtliche Prüfung der Texte
3. Apple-Entwicklerkonto (99 $/Jahr), Signatur, TestFlight
4. Abo scharf schalten, siehe `ABO-EINRICHTEN.md` (Technik ist fertig, aber noch aus)
5. Store-Bilder, Prüfkonto und Notizen für Apple
6. Test auf echtem iPhone
7. Supabase-Tarif prüfen: Gratis-Projekte können bei Inaktivität pausieren und haben keine Sicherungen

## Abo
- Gratis: Kochbuch, Vorrat, Kochmodus, Bewertungen, Freunde, ein geplantes Gericht gleichzeitig
- Plus: 2,99 €/Monat oder 19,99 €/Jahr: KI-Ideen, Rezepte einlesen und anpassen, Wochenplanung
- Bleibt vom Jahresabo: 19,99 € minus 19 % MwSt. minus 15 % Apple = rund 14,30 €, also 1,19 € im Monat
- 100 € im Monat: rund 85 Jahresabos (vor Steuern und Fixkosten). Bei 2 % Käufern etwa 4.200 Downloads

## Meldungen prüfen
Tabelle `reports` in Supabase. Zusage in der Hilfe: innerhalb von 24 Stunden.
