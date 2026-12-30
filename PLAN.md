# Plan: Verkaufsfertig (29.12.2026)

Umgesetzt von Claude im direkten Auftrag des Besitzers.

- [x] Allergien: freie Angaben werden verstanden, versteckte Allergene gesperrt, Unbekanntes wird gemeldet
- [x] Rezept und Kochmodus sagen bei jedem Schritt, was ersetzt oder weggelassen ist
- [x] Mahlzeit und Vorschläge passen sich an, wenn die App über Nacht offen bleibt
- [x] KI-Funktion: Zustimmung wird auf dem Server geprüft, auch misslungene Antworten zählen in den Kostendeckel
- [x] Bezahlseite kann eine Probezeit anzeigen, `store/ZAHLEN.md` misst, ob Leute dabeibleiben
- [x] Haltbarkeit gekühlter Reste begrenzt (Fisch 1, Reis 2, sonst 3 Tage)
- [x] Übersicht, Morgen-Anleitung, Reels-Gerüst, App-Clips, Umbenenn-Werkzeug
- [x] Name Tellerpaar, App-Kennung `de.tellerpaar.app`
- [x] Datenexport, Widerruf einzeln, Küche verlassen, Nutzungsbedingungen, Angriffstests, `tools/abo.mjs`
- [x] Erledigt am 29.12.2026: Bei Freigabe: Abschnitte v10 und v11 aus `supabase/schema.sql` und die umbenannten Meldungen (`bump_ai_usage`, `plans_guard`) ausführen, beide Funktionen neu ausliefern, dann erst `main`. Danach alte Projektschlüssel abschalten
- [x] iPhone-Bau in GitHub Actions läuft (`macos-26-intel`, die anderen Mac-Sorten bekommen keinen Rechner)

## Zweite Runde nach externer Kritik (29.12.2026)
- [x] Allergiefilter: unbekannte Zutaten sind gesperrt statt erlaubt, Warnung im Rezept, Rückfrage vor dem Kochen, Packungshinweis
- [x] Andere Erwachsene ohne Konto: nur Name, Portion, Vorlieben. Einladungslink `/#kueche=CODE`
- [x] Eigene Rezepte ohne KI eintippen. Eingelesene Rezepte bleiben in der eigenen Küche
- [x] Kontaktformular im Impressum, Post an den Betreiber in der App, Sperre nach 3 Meldungen
- [x] Datenbank v12: Tagessicherung, KI-Grenze je Anschluss, Kosten vorab reserviert, Kostenzähler nur noch vom Server aufrufbar
- [x] Startseite zeigt zuerst den Webstreifen: ein Topf, zwei Ziele

## Letzter Lauf (30.12.2026)
- [x] Erledigt. Stand in `ABNAHME.md`, Funde in `MAENGEL.md`, offene Schritte des Besitzers in `START.md`
