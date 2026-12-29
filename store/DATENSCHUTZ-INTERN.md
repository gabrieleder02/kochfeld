# Datenschutz intern
Pflichtunterlagen des Betreibers. Entwurf ohne anwaltliche Prüfung.

## Verzeichnis der Verarbeitungen (Art. 30 DSGVO)
| Tätigkeit | Daten | Betroffene | Grundlage | Empfänger | Löschung |
|---|---|---|---|---|---|
| Konto | Nutzername, Passwort-Hash, ggf. E-Mail | Nutzer | Vertrag | Supabase | mit dem Konto |
| Profil und Portionen | Körperdaten, Ziele, Allergien | Nutzer, eingetragene Personen | Einwilligung Art. 9 | Supabase | Widerruf oder Konto |
| Küche | Vorrat, Rezepte, Planung, Bewertungen | Nutzer | Vertrag | Supabase | mit der Küche |
| KI | siehe Datenschutzerklärung | Nutzer mit Zustimmung | Einwilligung | Anthropic (USA) | nach Anbieterfrist |
| Freunde und Meldungen | Nutzernamen, geteilte Rezepte | Nutzer | Vertrag, berechtigtes Interesse | Supabase | 12 Monate |
| Kontaktformular | Nachricht, E-Mail | Absender | berechtigtes Interesse | Supabase | 6 Monate |
| Betrieb | IP-Adresse, Zugriffe | Besucher | berechtigtes Interesse | Cloudflare, Supabase | Anbieterfrist |

## Schutz (Art. 32)
Verschlüsselte Übertragung, Passwörter nur als Hash, Zugriffsregeln je Zeile, tägliche Sicherung mit 7 Tagen, Schlüssel nur auf dem Server, strenge Inhaltsregeln im Browser, Mengen- und Kostengrenzen, Tests vor jeder Veröffentlichung, automatische Löschung.

## Vorprüfung Folgenabschätzung (Art. 35)
Gesundheitsnahe Daten, aber zu Beginn wenige Nutzer, freiwillige Angaben, keine Bewertung von Personen, kein Tracking, keine Weitergabe an Werbung. Ergebnis zum Start: voraussichtlich kein hohes Risiko. Neu prüfen ab etwa 5.000 Nutzern oder bei neuen Datenarten.

## Verträge zur Auftragsverarbeitung
- [ ] Supabase: im Dashboard unter Organization → Legal Documents den DPA anfordern und unterschreiben
- [ ] Cloudflare und Anthropic: prüfen, dass der DPA Teil der angenommenen Bedingungen ist, und als PDF ablegen

## Datenpanne
1. Zugang schließen: Schlüssel tauschen, Funktion abschalten
2. Aufschreiben: wann, was, wie viele Personen, welche Daten
3. Bei Risiko für Betroffene **innerhalb von 72 Stunden** dem Bayerischen Landesamt für Datenschutzaufsicht melden (lda.bayern.de)
4. Bei hohem Risiko die Betroffenen sofort informieren

## Anfragen von Nutzern
Innerhalb eines Monats beantworten. Identität prüfen: Die Person soll sich in der App anmelden und den Export selbst nutzen.
