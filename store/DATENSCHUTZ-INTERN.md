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
| Plus im Browser | Abo-Stand, Kundennummer; Name, E-Mail, Zahlungsdaten nur bei Stripe | Käufer | Vertrag, Steuerrecht | Stripe (Irland), Supabase | Konto; Rechnungen 8 Jahre bei Stripe |
| Plus auf dem iPhone | Zufallskennung, Abo-Stand | Käufer | Vertrag | Apple, RevenueCat (USA) | mit dem Konto |
| Kündigung und Widerruf | Name, Nutzername, E-Mail, Zeit, Angaben | Vertragspartner | Vertrag, Nachweis | Supabase | 3 Jahre nach Jahresende |
| Zähler | Tagessummen ohne Kennung | niemand bestimmbar | entfällt | Supabase | bleibt |
| Betrieb | IP-Adresse, Zugriffe | Besucher | berechtigtes Interesse | Cloudflare, Supabase | Anbieterfrist |

## Schutz (Art. 32)
Verschlüsselte Übertragung, Passwörter nur als Hash, Zugriffsregeln je Zeile, tägliche Sicherung mit 7 Tagen, Schlüssel nur auf dem Server, strenge Inhaltsregeln im Browser, Mengen- und Kostengrenzen, Tests vor jeder Veröffentlichung, automatische Löschung.

## Schwellenprüfung zur Folgenabschätzung (Art. 35)
Stand 30.12.2026, KI-Entwurf. Pflicht ist sie nach Art. 35 Abs. 3 lit. b bei **umfangreicher** Verarbeitung von Gesundheitsdaten.
- **Vor der Öffnung:** Körperdaten und Allergien liegen nur auf dem Gerät. Keine Folgenabschätzung nötig.
- **Nach der Öffnung, kleiner Kreis:** freiwillige Angaben, kein Tracking, keine Bewertung von Personen, keine Weitergabe an Werbung. Eher nicht umfangreich, aber ein Grenzfall. Deshalb hier die Kurzfassung:

| Risiko | Folge | Schutz | Rest |
|---|---|---|---|
| Fremde lesen Allergien oder Gewicht | peinlich, Nachteile | Regeln je Zeile, zwei fremde Küchen im Test gegeneinander | gering |
| Filter übersieht ein Allergen | Gesundheit | sperrt im Zweifel, über 300 Testpaare, Packungshinweis | mittel |
| Angaben über andere ohne deren Willen | Vertrauensbruch | Körperdaten trägt jede Person selbst ein | gering |
| KI-Anbieter bekommt Allergien | Abfluss in die USA | eigene Zustimmung, keine Namen, kein Gewicht | gering |

- **Vollständig ausarbeiten**, sobald 1.000 Küchen Körperdaten speichern (eigener Vorsichtswert, keine gesetzliche Grenze) oder neue Gesundheitsdaten dazukommen.

## Verträge zur Auftragsverarbeitung
- [ ] Supabase: im Dashboard unter Organization → Legal Documents den DPA anfordern und unterschreiben
- [ ] Stripe, Cloudflare und Anthropic: prüfen, dass der DPA Teil der angenommenen Bedingungen ist, und als PDF ablegen

## Datenpanne
1. Zugang schließen: Schlüssel tauschen, Funktion abschalten
2. Aufschreiben: wann, was, wie viele Personen, welche Daten
3. Bei Risiko für Betroffene **innerhalb von 72 Stunden** dem Bayerischen Landesamt für Datenschutzaufsicht melden (lda.bayern.de)
4. Bei hohem Risiko die Betroffenen sofort informieren

## Anfragen von Nutzern
Innerhalb eines Monats beantworten. Identität prüfen: Die Person soll sich in der App anmelden und den Export selbst nutzen.
