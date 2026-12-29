# Tellerpaar in den App Store
Stand 24.12.2026. Start **kostenlos**, Abo später (`ABO-EINRICHTEN.md`).

## Fertig
- iPhone-Projekt, Icon, Startbild, Berechtigungstexte, Datenschutz-Manifest, ohne Kauf-Bausteine
- Start ohne Konto, Konto löschen, Einwilligung für Körperdaten und KI, melden und blockieren
- Quellen für Bedarf und Nährwerte in der App, kein Abnehmziel für Minderjährige und Untergewichtige
- Store-Texte, Datenschutzangaben, Altersfreigabe, Prüfnotizen (`eintrag.md`), 5 Store-Bilder (`bilder/`)
- Tägliche Sicherung in der Datenbank, 7 Tage zurück (Schema `sicherung`). Gegen den Verlust des ganzen Projekts hilft erst der Pro-Tarif
- Datenbank wird dreimal pro Woche geweckt (`.github/workflows/wach.yml`). GitHub schaltet das nach 60 Tagen ohne Änderung am Projekt ab
- KI-Kosten für alle fremden Küchen zusammen: höchstens 3 $ im Monat

## Fehlt noch
1. Betreiberdaten sind eingetragen (nur verschleiert in `betreiber.json`, keine Verschlüsselung). Beim Umzug ändern mit `tools/betreiber.mjs`
2. Apple-Entwicklerkonto, dann `ANLEITUNG-MAC.md`
3. Test auf echtem iPhone, TestFlight mit Freunden
4. Nebentätigkeit und Gewerbe klären, Rechtstexte prüfen lassen

## Später: Abo
- Gratis: Kochbuch, Vorrat, Kochmodus, Bewertungen, Freunde, ein geplantes Gericht gleichzeitig
- Plus: KI-Ideen, Rezepte einlesen und anpassen, Wochenplanung

**Ehrliche Rechnung** (19 % MwSt., 15 % Apple, vor Steuern):

| Jahrespreis | Bleibt im Jahr | Bleibt im Monat | Abos für 100 € im Monat |
|---|---|---|---|
| 19,99 € | 14,28 € | 1,19 € | 84 |
| 29,99 € | 21,42 € | 1,79 € | 56 |

Dazu kommen Kosten: Apple 99 € im Jahr, Domain, KI höchstens 0,80 $ je Küche im Monat. Supabase kostet ab dem Pro-Tarif 25 $ im Monat. Den braucht es spätestens mit zahlenden Kunden, weil der Gratis-Tarif keine Sicherungen hat und pausieren kann.
Empfehlung: 29,99 € im Jahr und 3,99 € im Monat, Jahresabo mit 14 Tagen gratis (laut RevenueCat-Bericht 2026 zahlen danach 43 % statt 33 % bei 5 bis 9 Tagen). Andere Koch-Apps stehen im deutschen App Store bei rund 30 bis 60 € (KptnCook, Suche vom 29.12.2026).

**Regel gegen Verluste:** Kein Geld für Werbung, bevor `ZAHLEN.md` zeigt, dass Leute nach vier Wochen noch kochen.

## Meldungen prüfen
Tabelle `reports` in Supabase. Sie erscheinen in der App unter Profile → Post an den Betreiber, zusammen mit Nachrichten aus dem Kontaktformular. Täglich nachsehen.
