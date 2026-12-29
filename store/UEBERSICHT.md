# Tellerpaar im Überblick

**In einem Satz:** Du sagst, was da ist, und bekommst ein passendes Gericht mit der richtigen Portion für jeden am Tisch.

## Wem es nützt
- **Paare mit verschiedenen Zielen:** einmal kochen statt zweimal
- **Alle, die abends keine Idee haben:** Vorschlag in Sekunden statt langem Suchen
- **Alle, die zu viel wegwerfen:** Was weg muss, kommt zuerst dran

## Was es kann
- 286 Gerichte, sortiert nach Vorrat, Zeit, Lust, Ziel und Geräten
- Portion, Kalorien und Eiweiß je Person, lernt mit, wie satt ihr werdet
- Kochmodus mit Mengen je Schritt und Timern, auch für Ersatz und Weggelassenes
- Allergien: 12 Gruppen zum Antippen, sperrt auch oft versteckte und unbekannte Zutaten, nennt Packungen, die man lesen muss
- Wochenplan mit Auftau-Erinnerung, Meal Prep, Bewertungen je Person, Rezepte mit Freunden
- Eigene Rezepte eintippen, ganz ohne KI
- Auf Wunsch KI: neue Ideen, Rezepte anpassen, Rezept aus Foto, Link oder Text einlesen

## Was es besonders macht
Ein Topf, zwei Ziele, aus dem eigenen Vorrat. Rezepte-Apps liefern Rezepte, Kalorien-Apps zählen hinterher. Tellerpaar rechnet vor dem Kochen aus, wer wie viel bekommt.

## Technik
- Web-App ohne Framework, iPhone-App mit Capacitor aus demselben Code
- Daten bei Supabase, jede Küche sieht nur ihre eigenen. Auslieferung über Cloudflare
- Vorschläge rechnet das Handy selbst. Das kostet nichts, KI läuft nur auf Knopfdruck und mit Kostendeckel
- 22 Logik-Tests, Klick-Tests durch die ganze App und Angriffstests mit Schadcode in jedem Textfeld

## Sicherheit und Datenschutz
- Jede Küche ist in der Datenbank abgeschottet, Schlüssel liegen nur auf dem Server
- Körperdaten und KI jeweils nur mit eigener Zustimmung, einzeln widerrufbar
- Andere Erwachsene geben ihre Körperdaten selbst an, per Einladungslink
- Tägliche Sicherung, 7 Tage zurück. Höchstens 20 KI-Anfragen je Anschluss und Tag
- Daten herunterladen, Küche verlassen und Konto löschen gehen direkt in der App
- Nutzungsbedingungen, Datenschutz, Impressum, Lizenzliste und interne Pflichtunterlagen liegen vor (`DATENSCHUTZ-INTERN.md`), noch ohne anwaltliche Prüfung

## Wissenschaft
- Kalorienbedarf: Formel nach Mifflin-St Jeor (1990)
- Eiweiß: Empfehlung der International Society of Sports Nutrition (2017)
- Nährwerte: Bundeslebensmittelschlüssel 4.0 des Max Rubner-Instituts
- Schutz: kein Abnehmziel für Minderjährige und Untergewichtige

Alles sind Schätzwerte für gesunde Erwachsene, keine medizinische Beratung.

## Geld
Start gratis, damit Leute bleiben und bewerten. Danach Plus für 29,99 € im Jahr mit 14 Tagen gratis (`FAHRPLAN.md`, `ABO-EINRICHTEN.md`).

## Was offen ist
- Baut und startet im iPhone-Simulator, lief aber noch nie auf einem echten iPhone
- Noch keine fremden Nutzer, also kein Beleg, dass jemand bleibt oder zahlt
- Spuren und Rezepturen einzelner Marken kennt die App nicht
- Nur Deutsch, nur iPhone und Web
